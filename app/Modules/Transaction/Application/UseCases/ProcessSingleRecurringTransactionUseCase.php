<?php

namespace App\Modules\Transaction\Application\UseCases;

use App\Modules\Account\Domain\Repositories\AccountRepositoryInterface;
use App\Modules\Account\Domain\ValueObjects\AccountId;
use App\Modules\Transaction\Application\DTOs\CreateTransactionInput;
use App\Modules\Transaction\Domain\Entities\RecurringTransaction;
use App\Modules\Transaction\Domain\Repositories\RecurringTransactionRepositoryInterface;
use App\Modules\Transaction\Domain\Repositories\TransactionRepositoryInterface;
use App\Modules\Transaction\Domain\Services\HolidayServiceInterface;
use App\Modules\Transaction\Domain\ValueObjects\ExecutionType;
use App\Modules\Transaction\Domain\ValueObjects\TransactionStatus;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel;
use App\Notifications\RecurringTransactionExecutedNotification;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

final class ProcessSingleRecurringTransactionUseCase
{
    public function __construct(
        private readonly RecurringTransactionRepositoryInterface $recurringRepository,
        private readonly CreateTransactionUseCase $createTransactionUseCase,
        private readonly HolidayServiceInterface $holidayService,
        private readonly TransactionRepositoryInterface $transactionRepository,
        private readonly AccountRepositoryInterface $accountRepository,
    ) {}

    public function execute(int $recurringId, ?string $overrideAmount = null, ?int $actingUserId = null): void
    {
        $recurring = $this->recurringRepository->findById($recurringId);

        if (! $recurring) {
            throw new \InvalidArgumentException('Recurring transaction not found');
        }

        if ($actingUserId !== null && $recurring->getUserId() !== $actingUserId) {
            throw new AuthorizationException('You are not authorized to execute this recurring transaction.');
        }

        $this->executeForEntity($recurring, $overrideAmount);
    }

    public function executeForEntity(RecurringTransaction $recurring, ?string $overrideAmount = null): void
    {
        Cache::lock('recurring_transaction:'.$recurring->getId(), 30)->block(5, function () use ($recurring, $overrideAmount) {
            $amount = $overrideAmount ?? $recurring->getAmount();

            $exists = $this->transactionRepository->existsSimilarTransaction(
                $recurring->getAccountId(),
                $recurring->getType(),
                $amount,
                $recurring->getNextRunDate()
            );

            if ($exists) {
                // Advance the next run date but do not create the transaction
                $recurring->advanceNextRunDate($this->holidayService);
                $this->recurringRepository->save($recurring);

                throw new \LogicException('Transaction already exists for this date. Schedule skipped to next run date.');
            }

            DB::transaction(function () use ($recurring, $amount) {
                $status = match ($recurring->getExecutionType()) {
                    ExecutionType::AutoComplete => TransactionStatus::Completed->value,
                    ExecutionType::Draft => TransactionStatus::Pending->value,
                };

                $timestamp = time();

                $input = new CreateTransactionInput(
                    accountId: $recurring->getAccountId(),
                    categoryId: $recurring->getCategoryId(),
                    type: $recurring->getType(),
                    amount: $amount,
                    currency: $recurring->getCurrency(),
                    transactionDate: $recurring->getNextRunDate(),
                    description: $recurring->getDescription() ?? 'Recurring Transaction',
                    reference: 'REC-'.$recurring->getId().'-'.$timestamp,
                    status: $status
                );

                $this->createTransactionUseCase->execute($input);

                if ($recurring->getType() === 'transfer' && $recurring->getDestinationAccountId()) {
                    $incomeInput = new CreateTransactionInput(
                        accountId: $recurring->getDestinationAccountId(),
                        categoryId: $recurring->getCategoryId(),
                        type: 'income',
                        amount: $amount,
                        currency: $recurring->getCurrency(),
                        transactionDate: $recurring->getNextRunDate(),
                        description: ($recurring->getDescription() ?? 'Recurring Transfer').' (Received)',
                        reference: 'REC-IN-'.$recurring->getId().'-'.$timestamp,
                        status: $status
                    );
                    $this->createTransactionUseCase->execute($incomeInput);
                }

                $recurring->advanceNextRunDate($this->holidayService);
                $this->recurringRepository->save($recurring);
            });
        });

        // Send notification outside DB transaction so queue/broadcast failures never rollback ledger entries
        try {
            $account = $this->accountRepository->findById(AccountId::fromString($recurring->getAccountId()));
            if ($account) {
                $user = UserModel::find($account->getUserId());
                if ($user) {
                    $user->notify(new RecurringTransactionExecutedNotification(
                        title: 'Recurring Transaction Executed',
                        message: $recurring->getDescription() ?? 'Your scheduled transaction was successfully processed.',
                        amount: $overrideAmount ?? $recurring->getAmount(),
                        type: $recurring->getType(),
                        recurringId: $recurring->getId()
                    ));
                }
            }
        } catch (\Throwable $e) {
            Log::warning('Failed to dispatch recurring transaction notification for ID '.$recurring->getId().': '.$e->getMessage());
        }
    }
}
