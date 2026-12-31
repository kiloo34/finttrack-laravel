<?php

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\Category\Infrastructure\Persistence\Eloquent\Models\CategoryModel as Category;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\TransactionModel as Transaction;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->user = User::factory()->create();
    $this->account = Account::factory()->create(['user_id' => $this->user->id]);
    $this->category = Category::factory()->create(['user_id' => $this->user->id, 'type' => 'expense']);
});

it('lists transactions with filtering', function () {
    $transaction1 = Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'transaction_date' => '2026-08-01',
    ]);

    $transaction2 = Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'income',
        'transaction_date' => '2026-08-05',
    ]);

    // Filter by type
    $response = $this->actingAs($this->user, 'sanctum')->getJson('/api/transactions?type=expense');
    $response->assertStatus(200)
        ->assertJsonFragment(['id' => $transaction1->id])
        ->assertJsonMissing(['id' => $transaction2->id]);
});

it('can create a transaction and its ledger entry', function () {
    $data = [
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 150000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
        'description' => 'Makan',
    ];

    $response = $this->actingAs($this->user, 'sanctum')->postJson('/api/transactions', $data);

    $response->assertStatus(201)
        ->assertJsonPath('data.amount', 150000);

    $this->assertDatabaseHas('transactions', [
        'account_id' => $this->account->id,
        'amount' => 150000,
    ]);

    $this->assertDatabaseHas('ledger_entries', [
        'account_id' => $this->account->id,
        'direction' => 'debit', // expense is debit
        'amount' => 150000,
    ]);
});

it('can update a transaction and update ledger', function () {
    $transaction = Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 50000,
    ]);

    // Seed ledger entry manually for the test
    $transaction->ledgerEntries()->create([
        'account_id' => $this->account->id,
        'direction' => 'debit',
        'amount' => 50000,
        'currency' => 'IDR',
    ]);

    $data = [
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 75000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->user, 'sanctum')->putJson("/api/transactions/{$transaction->id}", $data);

    $response->assertStatus(200);

    $this->assertDatabaseHas('transactions', [
        'id' => $transaction->id,
        'amount' => 75000,
    ]);

    $this->assertDatabaseHas('ledger_entries', [
        'transaction_id' => $transaction->id,
        'amount' => 75000,
    ]);
});

it('soft deletes transaction and its ledger entries', function () {
    $transaction = Transaction::factory()->create([
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
    ]);

    $ledger = $transaction->ledgerEntries()->create([
        'account_id' => $this->account->id,
        'direction' => 'debit',
        'amount' => 50000,
        'currency' => 'IDR',
    ]);

    $response = $this->actingAs($this->user, 'sanctum')->deleteJson("/api/transactions/{$transaction->id}");

    $response->assertStatus(204);
    $this->assertSoftDeleted('transactions', ['id' => $transaction->id]);
});

it('prevents creating, updating, or deleting another users transaction', function () {
    $otherUser = User::factory()->create();
    $otherAccount = Account::factory()->create(['user_id' => $otherUser->id]);
    $otherCategory = Category::factory()->create(['user_id' => $otherUser->id, 'type' => 'expense']);
    $otherTx = Transaction::factory()->create([
        'account_id' => $otherAccount->id,
        'category_id' => $otherCategory->id,
        'type' => 'expense',
        'amount' => 50000,
    ]);

    // Store against another user's account
    $this->actingAs($this->user, 'sanctum')->postJson('/api/transactions', [
        'account_id' => $otherAccount->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 10000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ])->assertStatus(422);

    // Store against another user's category
    $this->actingAs($this->user, 'sanctum')->postJson('/api/transactions', [
        'account_id' => $this->account->id,
        'category_id' => $otherCategory->id,
        'type' => 'expense',
        'amount' => 10000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ])->assertStatus(422);

    // Update another user's transaction
    $this->actingAs($this->user, 'sanctum')->putJson("/api/transactions/{$otherTx->id}", [
        'account_id' => $this->account->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 99999,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ])->assertStatus(403);

    // Delete another user's transaction
    $this->actingAs($this->user, 'sanctum')->deleteJson("/api/transactions/{$otherTx->id}")
        ->assertStatus(403);
});

it('recalculates both old and new account balances when moving a transaction', function () {
    $accountA = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 1000000]);
    $accountB = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 1000000]);

    $createRes = $this->actingAs($this->user, 'sanctum')->postJson('/api/transactions', [
        'account_id' => $accountA->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 250000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ])->assertStatus(201);

    $txId = $createRes->json('data.id');
    expect((float) $accountA->fresh()->current_balance)->toBe(750000.0);

    $this->actingAs($this->user, 'sanctum')->putJson("/api/transactions/{$txId}", [
        'account_id' => $accountB->id,
        'category_id' => $this->category->id,
        'type' => 'expense',
        'amount' => 250000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ])->assertOk();

    expect((float) $accountA->fresh()->current_balance)->toBe(1000000.0);
    expect((float) $accountB->fresh()->current_balance)->toBe(750000.0);
});
