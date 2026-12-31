<?php

namespace App\Modules\Transaction\Application\UseCases;

use App\Modules\Account\Domain\Repositories\AccountRepositoryInterface;
use App\Modules\Account\Domain\ValueObjects\AccountId;
use App\Modules\Transaction\Application\DTOs\TransactionOutput;
use App\Modules\Transaction\Application\DTOs\UpdateTransactionInput;
use App\Modules\Transaction\Domain\Repositories\TransactionRepositoryInterface;
use App\Modules\Transaction\Domain\ValueObjects\TransactionStatus;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\TransactionModel;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;

final class UpdateTransactionUseCase
{
    public function __construct(
        private readonly TransactionRepositoryInterface $transactionRepository,
        private readonly AccountRepositoryInterface $accountRepository,
    ) {}

    /**
     * @throws \DomainException
     * @throws AuthorizationException
     */
    public function execute(UpdateTransactionInput $input, int $actingUserId): TransactionOutput
    {
        return DB::transaction(function () use ($input, $actingUserId) {
            $transaction = $this->transactionRepository->findById($input->id);

            if (! $transaction) {
                throw new \DomainException('Transaction not found.');
            }

            $existingAccount = $this->accountRepository->findById(AccountId::fromString((string) $transaction->getAccountId()));
            if (! $existingAccount || $existingAccount->getUserId() !== $actingUserId) {
                throw new AuthorizationException('You are not authorized to update this transaction.');
            }

            if ($input->accountId !== $transaction->getAccountId()) {
                $targetAccount = $this->accountRepository->findById(AccountId::fromString((string) $input->accountId));
                if (! $targetAccount || $targetAccount->getUserId() !== $actingUserId) {
                    throw new AuthorizationException('You are not authorized to move this transaction to the target account.');
                }
            }

            $transaction->update(
                accountId: $input->accountId,
                categoryId: $input->categoryId,
                type: $input->type,
                amount: $input->amount,
                currency: $input->currency,
                transactionDate: $input->transactionDate,
                description: $input->description,
                reference: $input->reference,
            );

            if ($input->status === 'completed') {
                $transaction->updateStatus(TransactionStatus::Completed);
            } elseif ($input->status === 'pending') {
                $transaction->updateStatus(TransactionStatus::Pending);
            }

            $saved = $this->transactionRepository->save($transaction);

            // Auto-sync counterpart transaction if it's a recurring transfer
            $ref = $transaction->getReference();
            if ($ref && str_starts_with($ref, 'REC-')) {
                $isIncome = str_starts_with($ref, 'REC-IN-');
                $counterpartRef = $isIncome
                    ? str_replace('REC-IN-', 'REC-', $ref)
                    : str_replace('REC-', 'REC-IN-', $ref);

                $counterpartId = TransactionModel::query()->where('reference', $counterpartRef)->value('id');
                if ($counterpartId !== null) {
                    $counterpart = $this->transactionRepository->findById((int) $counterpartId);
                    if ($counterpart) {
                        $counterpart->update(
                            accountId: $counterpart->getAccountId(),
                            categoryId: $counterpart->getCategoryId(),
                            type: $counterpart->getType(),
                            amount: $transaction->getAmount(),
                            currency: $counterpart->getCurrency(),
                            transactionDate: $counterpart->getTransactionDate(),
                            description: $counterpart->getDescription(),
                            reference: $counterpart->getReference(),
                        );
                        $counterpart->updateStatus($transaction->getStatus());
                        $this->transactionRepository->save($counterpart);
                    }
                }
            }

            return TransactionOutput::fromDomain($saved);
        });
    }
}
