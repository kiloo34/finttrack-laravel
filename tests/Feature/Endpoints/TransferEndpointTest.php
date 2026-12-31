<?php

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->user = User::factory()->create();
    $this->fromAccount = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 1000000]);
    $this->toAccount = Account::factory()->create(['user_id' => $this->user->id]);
});

it('can create a transfer and its two ledger entries', function () {
    $data = [
        'from_account_id' => $this->fromAccount->id,
        'to_account_id' => $this->toAccount->id,
        'amount' => 200000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
        'description' => 'Transfer bulanan',
    ];

    $response = $this->actingAs($this->user, 'sanctum')->postJson('/api/transfers', $data);

    $response->assertStatus(201)
        ->assertJsonPath('data.amount', 200000);

    $transferId = $response->json('data.id');

    $this->assertDatabaseHas('transfers', [
        'from_account_id' => $this->fromAccount->id,
        'to_account_id' => $this->toAccount->id,
        'amount' => 200000,
    ]);

    // Check Debit from source
    $this->assertDatabaseHas('ledger_entries', [
        'account_id' => $this->fromAccount->id,
        'direction' => 'debit',
        'amount' => 200000,
    ]);

    // Check Credit to destination
    $this->assertDatabaseHas('ledger_entries', [
        'account_id' => $this->toAccount->id,
        'direction' => 'credit',
        'amount' => 200000,
    ]);

    // Cached current_balance on both accounts must reflect the transfer
    expect((float) $this->fromAccount->fresh()->current_balance)->toBe(800000.0);
    expect((float) $this->toAccount->fresh()->current_balance)->toBe(round((float) $this->toAccount->initial_balance + 200000.0, 2));
});

it('fails to transfer between different users accounts', function () {
    $otherAccount = Account::factory()->create(['user_id' => User::factory()->create()->id]);

    $data = [
        'from_account_id' => $this->fromAccount->id,
        'to_account_id' => $otherAccount->id,
        'amount' => 200000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ];

    $response = $this->actingAs($this->user, 'sanctum')->postJson('/api/transfers', $data);

    // Should return 422 Unprocessable Entity due to validation in model/request
    $response->assertStatus(422);
});

it('prevents transferring between two accounts owned by another user', function () {
    $otherUser = User::factory()->create();
    $otherFrom = Account::factory()->create(['user_id' => $otherUser->id, 'initial_balance' => 1000000]);
    $otherTo = Account::factory()->create(['user_id' => $otherUser->id]);

    $response = $this->actingAs($this->user, 'sanctum')->postJson('/api/transfers', [
        'from_account_id' => $otherFrom->id,
        'to_account_id' => $otherTo->id,
        'amount' => 100000,
        'currency' => 'IDR',
        'transaction_date' => now()->format('Y-m-d'),
    ]);

    $response->assertStatus(422);
});
