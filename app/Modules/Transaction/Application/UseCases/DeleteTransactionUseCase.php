<?php

namespace App\Modules\Transaction\Application\UseCases;

use App\Modules\Account\Domain\Repositories\AccountRepositoryInterface;
use App\Modules\Account\Domain\ValueObjects\AccountId;
use App\Modules\Transaction\Domain\Repositories\TransactionRepositoryInterface;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;

final class DeleteTransactionUseCase
{
    public function __construct(
        private readonly TransactionRepositoryInterface $transactionRepository,
        private readonly AccountRepositoryInterface $accountRepository,
    ) {}

    /**
     * @throws \DomainException
     * @throws AuthorizationException
     */
    public function execute(int $id, int $actingUserId): void
    {
        DB::transaction(function () use ($id, $actingUserId) {
            $transaction = $this->transactionRepository->findById($id);

            if (! $transaction) {
                throw new \DomainException('Transaction not found.');
            }

            $account = $this->accountRepository->findById(AccountId::fromString((string) $transaction->getAccountId()));
            if (! $account || $account->getUserId() !== $actingUserId) {
                throw new AuthorizationException('You are not authorized to delete this transaction.');
            }

            $this->transactionRepository->delete($id);
        });
    }
}
