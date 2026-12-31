<?php

namespace App\Modules\Account\Infrastructure\Services;

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel;
use Illuminate\Database\Eloquent\Collection;

final class AccountQueryService
{
    /**
     * @return Collection<int, AccountModel>
     */
    public function listForUser(int $userId): Collection
    {
        return AccountModel::query()
            ->with(['provider', 'investmentAssets'])
            ->where('user_id', $userId)
            ->get();
    }

    public function findForUser(string $id, int $userId): ?AccountModel
    {
        return AccountModel::query()
            ->with(['provider', 'investmentAssets'])
            ->where('id', $id)
            ->where('user_id', $userId)
            ->first();
    }
}
