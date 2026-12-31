<?php

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\Category\Infrastructure\Persistence\Eloquent\Models\CategoryModel as Category;
use App\Modules\Transaction\Domain\ValueObjects\ExecutionType;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\RecurringTransactionModel as RecurringTransaction;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\TransactionModel as Transaction;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;
use Illuminate\Support\Facades\Notification;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->user = User::factory()->create();
    $this->account = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 1000000]);
    $this->destAccount = Account::factory()->create(['user_id' => $this->user->id, 'initial_balance' => 500000]);
    $this->category = Category::factory()->create(['user_id' => $this->user->id, 'type' => 'expense']);
});

it('supports full CRUD for recurring transactions', function () {
    $createRes = $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/recurring-transactions', [
            'account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'type' => 'expense',
            'amount' => 150000,
            'currency' => 'IDR',
            'description' => 'Internet Bulanan',
            'frequency' => 'monthly',
            'execution_type' => 'auto_complete',
            'next_run_date' => '2026-11-01',
            'is_active' => true,
        ])
        ->assertStatus(201);

    $id = $createRes->json('data.id');

    $this->actingAs($this->user, 'sanctum')
        ->getJson('/api/recurring-transactions')
        ->assertOk()
        ->assertJsonFragment(['description' => 'Internet Bulanan']);

    $this->actingAs($this->user, 'sanctum')
        ->putJson("/api/recurring-transactions/{$id}", [
            'account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'type' => 'expense',
            'amount' => 200000,
            'currency' => 'IDR',
            'description' => 'Internet Upgrade',
            'frequency' => 'monthly',
            'execution_type' => 'draft',
            'next_run_date' => '2026-11-05',
            'is_active' => true,
        ])
        ->assertOk();

    $this->assertDatabaseHas('recurring_transactions', [
        'id' => $id,
        'amount' => 200000,
        'description' => 'Internet Upgrade',
    ]);

    $this->actingAs($this->user, 'sanctum')
        ->deleteJson("/api/recurring-transactions/{$id}")
        ->assertOk();

    $this->assertSoftDeleted('recurring_transactions', ['id' => $id]);
});

it('prevents cross-user account or category injection on recurring transactions', function () {
    $otherUser = User::factory()->create();
    $otherAccount = Account::factory()->create(['user_id' => $otherUser->id]);
    $otherCategory = Category::factory()->create(['user_id' => $otherUser->id, 'type' => 'expense']);

    $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/recurring-transactions', [
            'account_id' => $otherAccount->id,
            'category_id' => $this->category->id,
            'type' => 'expense',
            'amount' => 50000,
            'frequency' => 'monthly',
            'execution_type' => 'auto_complete',
            'next_run_date' => '2026-11-01',
        ])
        ->assertStatus(422);

    $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/recurring-transactions', [
            'account_id' => $this->account->id,
            'destination_account_id' => $otherAccount->id,
            'category_id' => $this->category->id,
            'type' => 'transfer',
            'amount' => 50000,
            'frequency' => 'monthly',
            'execution_type' => 'auto_complete',
            'next_run_date' => '2026-11-01',
        ])
        ->assertStatus(422);

    $this->actingAs($this->user, 'sanctum')
        ->postJson('/api/recurring-transactions', [
            'account_id' => $this->account->id,
            'category_id' => $otherCategory->id,
            'type' => 'expense',
            'amount' => 50000,
            'frequency' => 'monthly',
            'execution_type' => 'auto_complete',
            'next_run_date' => '2026-11-01',
        ])
        ->assertStatus(422);
});

it('syncs counterpart transaction, ledger, and destination balance when editing a recurring transfer', function () {
    Notification::fake();

    $recurring = RecurringTransaction::create([
        'user_id' => $this->user->id,
        'account_id' => $this->account->id,
        'destination_account_id' => $this->destAccount->id,
        'category_id' => $this->category->id,
        'type' => 'transfer',
        'amount' => 100000,
        'currency' => 'IDR',
        'description' => 'Tabungan Rutin',
        'frequency' => 'monthly',
        'execution_type' => ExecutionType::Draft->value,
        'next_run_date' => now()->format('Y-m-d H:i:s'),
        'is_active' => true,
    ]);

    $this->actingAs($this->user, 'sanctum')
        ->postJson("/api/recurring-transactions/{$recurring->id}/execute")
        ->assertOk();

    $outgoing = Transaction::where('account_id', $this->account->id)->firstOrFail();
    $incoming = Transaction::where('account_id', $this->destAccount->id)->firstOrFail();

    expect($outgoing->status)->toBe('pending');
    expect($incoming->status)->toBe('pending');

    // Confirm and adjust amount on outgoing leg
    $this->actingAs($this->user, 'sanctum')
        ->putJson("/api/transactions/{$outgoing->id}", [
            'account_id' => $this->account->id,
            'category_id' => $this->category->id,
            'type' => $outgoing->type,
            'amount' => 300000,
            'currency' => 'IDR',
            'transaction_date' => now()->format('Y-m-d'),
            'description' => $outgoing->description,
            'reference' => $outgoing->reference,
            'status' => 'completed',
        ])
        ->assertOk();

    // Incoming counterpart, its ledger, and destination account balance must all sync
    $incoming->refresh();
    expect($incoming->status)->toBe('completed');
    expect((float) $incoming->amount)->toBe(300000.0);

    $this->assertDatabaseHas('ledger_entries', [
        'transaction_id' => $incoming->id,
        'account_id' => $this->destAccount->id,
        'direction' => 'credit',
        'amount' => 300000,
    ]);

    expect((float) $this->account->fresh()->current_balance)->toBe(700000.0);
    expect((float) $this->destAccount->fresh()->current_balance)->toBe(800000.0);
});
