<?php

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\Category\Infrastructure\Persistence\Eloquent\Models\CategoryModel as Category;
use App\Modules\Ledger\Infrastructure\Persistence\Eloquent\Models\LedgerEntryModel as LedgerEntry;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\TransactionModel as Transaction;
use App\Modules\Transfer\Infrastructure\Persistence\Eloquent\Models\TransferModel as Transfer;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;
use Illuminate\Support\Facades\DB;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->user = User::factory()->create();
    $this->account = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 1000000]);
    $this->destAccount = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 200000]);
    $this->category = Category::factory()->create(['user_id' => $this->user->id, 'type' => 'expense']);
});

it('calculates transaction summary with date range, prefix exclusion, and user isolation', function () {
    $otherUser = User::factory()->create();
    $otherAccount = Account::factory()->create(['user_id' => $otherUser->id]);

    Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'income',
        'amount' => 5000000,
        'transaction_date' => '2026-08-10',
        'status' => 'completed',
    ]);

    Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'income',
        'amount' => 300000,
        'reference' => 'REC-IN-1-123456',
        'transaction_date' => '2026-08-12',
        'status' => 'completed',
    ]);

    Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 1250000,
        'transaction_date' => '2026-08-15',
        'status' => 'completed',
    ]);

    // Outside date range
    Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 999999,
        'transaction_date' => '2026-07-01',
        'status' => 'completed',
    ]);

    // Another user's transaction
    Transaction::factory()->create([
        'account_id' => $otherAccount->id,
        'type' => 'income',
        'amount' => 8888888,
        'transaction_date' => '2026-08-10',
        'status' => 'completed',
    ]);

    $response = $this->actingAs($this->user, 'sanctum')
        ->getJson('/api/transactions/summary?start_date=2026-08-01&end_date=2026-08-31&exclude_reference_prefix=REC-IN-');

    $response->assertOk();
    expect((float) $response->json('data.income'))->toBe(5000000.0);
    expect((float) $response->json('data.expense'))->toBe(1250000.0);
});

it('lists own transfers and blocks viewing another users transfer', function () {
    $ownTransfer = Transfer::create([
        'from_account_id' => $this->account->id,
        'to_account_id' => $this->destAccount->id,
        'amount' => 100000,
        'currency' => 'IDR',
        'transaction_date' => '2026-08-10',
        'description' => 'Own transfer',
    ]);

    $otherUser = User::factory()->create();
    $otherFrom = Account::factory()->create(['user_id' => $otherUser->id]);
    $otherTo = Account::factory()->create(['user_id' => $otherUser->id]);
    $otherTransfer = Transfer::create([
        'from_account_id' => $otherFrom->id,
        'to_account_id' => $otherTo->id,
        'amount' => 250000,
        'currency' => 'IDR',
        'transaction_date' => '2026-08-10',
        'description' => 'Other transfer',
    ]);

    $this->actingAs($this->user, 'sanctum')
        ->getJson('/api/transfers')
        ->assertOk()
        ->assertJsonFragment(['id' => $ownTransfer->id])
        ->assertJsonMissing(['id' => $otherTransfer->id]);

    $this->actingAs($this->user, 'sanctum')
        ->getJson("/api/transfers/{$ownTransfer->id}")
        ->assertOk()
        ->assertJsonPath('data.id', $ownTransfer->id);

    $this->actingAs($this->user, 'sanctum')
        ->getJson("/api/transfers/{$otherTransfer->id}")
        ->assertStatus(403);
});

it('backfills current_balance accurately from initial balance and ledger entries', function () {
    LedgerEntry::create([
        'account_id' => $this->account->id,
        'direction' => 'credit',
        'amount' => 500000,
        'currency' => 'IDR',
    ]);
    LedgerEntry::create([
        'account_id' => $this->account->id,
        'direction' => 'debit',
        'amount' => 200000,
        'currency' => 'IDR',
    ]);

    // Corrupt cached balance directly in DB
    DB::table('accounts')->where('id', $this->account->id)->update(['current_balance' => 0]);

    $this->artisan('account:backfill-balances')->assertExitCode(0);

    // 1,000,000 + 500,000 - 200,000 = 1,300,000.00
    expect((float) $this->account->fresh()->current_balance)->toBe(1300000.0);
});

it('returns seeded constants for authenticated verified users and redirects guests', function () {
    $this->get('/constants')->assertRedirect();

    $this->actingAs($this->user)
        ->getJson('/constants')
        ->assertOk()
        ->assertJsonStructure([
            'ACCOUNT_TYPES',
            'CATEGORY_TYPES',
            'CURRENCIES',
            'TRANSACTION_TYPES',
        ]);
});
