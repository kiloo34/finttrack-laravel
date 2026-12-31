<?php

use App\Modules\Account\Application\UseCases\SyncAccountBalanceUseCase;
use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\Budget\Infrastructure\Persistence\Eloquent\Models\BudgetModel as Budget;
use App\Modules\Category\Infrastructure\Persistence\Eloquent\Models\CategoryModel as Category;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\TransactionModel as Transaction;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->userA = User::factory()->create();
    $this->accountA = Account::factory()->create([
        'user_id' => $this->userA->id,
        'initial_balance' => 1000000,
    ]);
    $this->accountA2 = Account::factory()->create([
        'user_id' => $this->userA->id,
        'initial_balance' => 500000,
    ]);
    $this->categoryA = Category::factory()->create([
        'user_id' => $this->userA->id,
        'type' => 'expense',
        'is_system' => false,
    ]);

    $this->userB = User::factory()->create();
    $this->accountB = Account::factory()->create([
        'user_id' => $this->userB->id,
        'initial_balance' => 5000000,
    ]);
    $this->categoryB = Category::factory()->create([
        'user_id' => $this->userB->id,
        'type' => 'expense',
    ]);
    $this->txB = Transaction::factory()->create([
        'account_id' => $this->accountB->id,
        'category_id' => $this->categoryB->id,
        'type' => 'expense',
        'amount' => 777777,
        'description' => 'Secret User B expense',
        'status' => 'completed',
    ]);
});

afterEach(function () {
    Carbon::setTestNow();
});

it('neutralizes SQL injection payloads in filters and reports without leaking data', function () {
    $payloads = [
        "' OR '1'='1",
        '1; DROP TABLE transactions; --',
        "' UNION SELECT email, password FROM users --",
        '1 OR 1=1',
        "2026-08-01' OR '1'='1",
    ];

    foreach ($payloads as $payload) {
        $encoded = urlencode($payload);

        $this->actingAs($this->userA, 'sanctum')
            ->getJson("/api/transactions?search={$encoded}&type={$encoded}&status={$encoded}")
            ->assertOk()
            ->assertJsonMissing(['id' => $this->txB->id]);

        $summaryRes = $this->actingAs($this->userA, 'sanctum')
            ->getJson("/api/transactions/summary?search={$encoded}&exclude_reference_prefix={$encoded}&type={$encoded}&status={$encoded}")
            ->assertOk();

        expect((float) $summaryRes->json('data.expense'))->toBe(0.0);

        $reportRes = $this->actingAs($this->userA, 'sanctum')
            ->getJson("/api/reports/category-breakdown?type={$encoded}")
            ->assertOk();

        expect((float) $reportRes->json('data.total_overall'))->toBe(0.0);
    }

    // Tables and User B's row must remain intact
    $this->assertDatabaseHas('transactions', ['id' => $this->txB->id]);
    $this->assertDatabaseHas('users', ['id' => $this->userB->id]);
});

it('rejects SQL injection payloads in typed query parameters with 422', function () {
    $payloads = [
        "' OR '1'='1",
        '1; DROP TABLE transactions; --',
        "' UNION SELECT email, password FROM users --",
        '1 OR 1=1',
        "2026-08-01' OR '1'='1",
    ];

    foreach ($payloads as $payload) {
        $encoded = urlencode($payload);

        foreach (['account_id', 'category_id', 'min_amount', 'max_amount', 'start_date', 'end_date'] as $param) {
            $this->actingAs($this->userA, 'sanctum')
                ->getJson("/api/transactions?{$param}={$encoded}")
                ->assertStatus(422);

            $this->actingAs($this->userA, 'sanctum')
                ->getJson("/api/transactions/summary?{$param}={$encoded}")
                ->assertStatus(422);
        }

        foreach (['start_date', 'end_date', 'month', 'year'] as $param) {
            $this->actingAs($this->userA, 'sanctum')
                ->getJson("/api/reports/category-breakdown?{$param}={$encoded}")
                ->assertStatus(422);
        }

        foreach (['account_id', 'is_active'] as $param) {
            $this->actingAs($this->userA, 'sanctum')
                ->getJson("/api/recurring-transactions?{$param}={$encoded}")
                ->assertStatus(422);
        }
    }

    $this->assertDatabaseHas('transactions', ['id' => $this->txB->id]);
    $this->assertDatabaseHas('users', ['id' => $this->userB->id]);
});

it('safely stores SQL injection strings in body fields and rejects SQLi route IDs with 404', function () {
    $payload = "'; DROP TABLE transactions; --";

    $txRes = $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/transactions', [
            'account_id' => $this->accountA->id,
            'category_id' => $this->categoryA->id,
            'type' => 'expense',
            'amount' => 10000,
            'currency' => 'IDR',
            'transaction_date' => '2026-08-10',
            'description' => $payload,
            'reference' => $payload,
        ])
        ->assertStatus(201);

    expect($txRes->json('data.description'))->toBe($payload);
    expect($txRes->json('data.reference'))->toBe($payload);

    $accRes = $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/accounts', [
            'name' => $payload,
            'type' => 'bank',
            'currency' => 'IDR',
            'initial_balance' => 100000,
        ])
        ->assertStatus(201);

    expect($accRes->json('data.name'))->toBe($payload);

    $routePayloads = [
        "/api/transactions/1' OR '1'='1",
        '/api/accounts/1; DROP TABLE accounts;--',
        '/api/transfers/1 OR 1=1',
    ];

    foreach ($routePayloads as $url) {
        $this->actingAs($this->userA, 'sanctum')
            ->getJson($url)
            ->assertStatus(404);
    }

    $this->assertDatabaseHas('transactions', ['id' => $this->txB->id]);
    $this->assertDatabaseHas('users', ['id' => $this->userB->id]);
});

it('ignores mass-assigned user_id, current_balance, and is_system forgery', function () {
    $accRes = $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/accounts', [
            'user_id' => $this->userB->id,
            'name' => 'Forged Account',
            'type' => 'bank',
            'currency' => 'IDR',
            'initial_balance' => 100000,
            'current_balance' => 999999999,
        ])
        ->assertStatus(201);

    $createdAccount = Account::findOrFail($accRes->json('data.id'));
    expect($createdAccount->user_id)->toBe($this->userA->id);
    expect((float) $createdAccount->current_balance)->toBe(100000.0);

    $catRes = $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/categories', [
            'user_id' => $this->userB->id,
            'name' => 'Forged Category',
            'type' => 'expense',
            'is_system' => true,
        ])
        ->assertStatus(201);

    $createdCategory = Category::findOrFail($catRes->json('data.id'));
    expect($createdCategory->user_id)->toBe($this->userA->id);
    expect((bool) $createdCategory->is_system)->toBeFalse();

    $budgetRes = $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/budgets', [
            'user_id' => $this->userB->id,
            'category_id' => $this->categoryA->id,
            'amount' => 500000,
            'month' => 8,
            'year' => 2026,
        ])
        ->assertStatus(201);

    $createdBudget = Budget::findOrFail($budgetRes->json('data.id'));
    expect($createdBudget->user_id)->toBe($this->userA->id);
});

it('rejects negative, zero, NaN, INF, non-numeric, and overflow amounts', function () {
    $badAmounts = [-50000, 0, 'NaN', 'INF', 'abc', 99999999999999999];

    foreach ($badAmounts as $badAmount) {
        $this->actingAs($this->userA, 'sanctum')
            ->postJson('/api/transactions', [
                'account_id' => $this->accountA->id,
                'category_id' => $this->categoryA->id,
                'type' => 'expense',
                'amount' => $badAmount,
                'currency' => 'IDR',
                'transaction_date' => '2026-08-10',
            ])
            ->assertStatus(422);

        $this->actingAs($this->userA, 'sanctum')
            ->postJson('/api/transfers', [
                'from_account_id' => $this->accountA->id,
                'to_account_id' => $this->accountA2->id,
                'amount' => $badAmount,
                'currency' => 'IDR',
                'transaction_date' => '2026-08-10',
            ])
            ->assertStatus(422);
    }
});

it('rejects disguised PHP script uploaded as a receipt image', function () {
    Storage::fake('local');

    $tx = Transaction::factory()->create([
        'account_id' => $this->accountA->id,
        'category_id' => $this->categoryA->id,
    ]);

    $fakeImage = UploadedFile::fake()->createWithContent(
        'shell.php.jpg',
        '<?php system($_GET["c"]); ?>'
    );

    $this->actingAs($this->userA, 'sanctum')
        ->postJson("/api/transactions/{$tx->id}/attachment", [
            'attachment' => $fakeImage,
        ])
        ->assertStatus(422)
        ->assertJsonValidationErrors(['attachment']);

    expect(Storage::disk('local')->allFiles('attachments'))->toBeEmpty();
});

it('rate limits brute-force API login attempts with 429', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->postJson('/api/auth/login', [
            'email' => $this->userA->email,
            'password' => 'wrong-password',
        ])->assertStatus(422);
    }

    $this->postJson('/api/auth/login', [
        'email' => $this->userA->email,
        'password' => 'wrong-password',
    ])->assertStatus(429);
});

it('excludes pending and failed transactions from reports and groups uncategorized rows', function () {
    Carbon::setTestNow('2026-08-15 10:00:00');

    // Completed categorized expense
    Transaction::factory()->create([
        'account_id' => $this->accountA->id,
        'category_id' => $this->categoryA->id,
        'type' => 'expense',
        'amount' => 400000,
        'transaction_date' => '2026-08-10',
        'status' => 'completed',
    ]);

    // Completed uncategorized expense
    Transaction::factory()->create([
        'account_id' => $this->accountA->id,
        'category_id' => null,
        'type' => 'expense',
        'amount' => 100000,
        'transaction_date' => '2026-08-11',
        'status' => 'completed',
    ]);

    // Pending & failed expenses must be ignored
    Transaction::factory()->create([
        'account_id' => $this->accountA->id,
        'category_id' => $this->categoryA->id,
        'type' => 'expense',
        'amount' => 250000,
        'transaction_date' => '2026-08-12',
        'status' => 'pending',
    ]);

    Transaction::factory()->create([
        'account_id' => $this->accountA->id,
        'category_id' => $this->categoryA->id,
        'type' => 'expense',
        'amount' => 350000,
        'transaction_date' => '2026-08-13',
        'status' => 'failed',
    ]);

    $breakdown = $this->actingAs($this->userA, 'sanctum')
        ->getJson('/api/reports/category-breakdown?type=expense&month=8&year=2026')
        ->assertOk();

    expect((float) $breakdown->json('data.total_overall'))->toBe(500000.0);
    $items = $breakdown->json('data.items');
    expect(collect($items)->pluck('category_name')->all())->toContain('Uncategorized');

    $trend = $this->actingAs($this->userA, 'sanctum')
        ->getJson('/api/reports/cashflow-trend?months=1')
        ->assertOk();

    expect((float) $trend->json('data.0.expense'))->toBe(500000.0);
});

it('includes same-day transactions created after midnight when syncing account balance', function () {
    Carbon::setTestNow('2026-08-25 14:00:00');

    $this->actingAs($this->userA, 'sanctum')
        ->postJson('/api/transactions', [
            'account_id' => $this->accountA->id,
            'category_id' => $this->categoryA->id,
            'type' => 'expense',
            'amount' => 250000,
            'currency' => 'IDR',
            'transaction_date' => '2026-08-25',
            'status' => 'completed',
        ])
        ->assertStatus(201);

    // System balance is 1,000,000 - 250,000 = 750,000; syncing with 750,000 must create no adjustment
    app(SyncAccountBalanceUseCase::class)->execute(
        accountId: (string) $this->accountA->id,
        actualBalance: '750000.00',
        categoryId: $this->categoryA->id,
    );

    expect(Transaction::where('account_id', $this->accountA->id)->count())->toBe(1);
});
