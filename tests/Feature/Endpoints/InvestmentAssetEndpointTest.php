<?php

use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\AccountModel as Account;
use App\Modules\Account\Infrastructure\Persistence\Eloquent\Models\InvestmentAssetModel as InvestmentAsset;
use App\Modules\Account\Infrastructure\Services\AccountBalanceService;
use App\Modules\User\Infrastructure\Persistence\Eloquent\Models\UserModel as User;

beforeEach(function () {
    $this->artisan('db:seed', ['--class' => 'ConstantsSeeder']);
    $this->user = User::factory()->create();
    $this->investmentAccount = Account::factory()->create([
        'user_id' => $this->user->id,
        'type' => 'investment',
        'initial_balance' => 1000000,
    ]);
});

it('can create stock and mutual fund assets and calculate investment portfolio balance', function () {
    // Stock: 2 lots = 200 shares * 5000 = 1,000,000
    $this->actingAs($this->user, 'sanctum')
        ->postJson("/api/accounts/{$this->investmentAccount->id}/assets", [
            'name' => 'Bank Central Asia',
            'symbol' => 'BBCA',
            'type' => 'stock',
            'lots' => 2,
            'average_buy_price' => 4500,
            'current_market_price' => 5000,
        ])
        ->assertStatus(201);

    // Mutual fund: 100 units * 2500 = 250,000
    $this->actingAs($this->user, 'sanctum')
        ->postJson("/api/accounts/{$this->investmentAccount->id}/assets", [
            'name' => 'RDPU Pasar Uang',
            'type' => 'mutual_fund',
            'units' => 100,
            'average_buy_price' => 2000,
            'current_market_price' => 2500,
        ])
        ->assertStatus(201);

    $this->actingAs($this->user, 'sanctum')
        ->getJson("/api/accounts/{$this->investmentAccount->id}/assets")
        ->assertOk()
        ->assertJsonCount(2);

    $freshAccount = $this->investmentAccount->fresh()->load('investmentAssets');
    $balance = app(AccountBalanceService::class)->calculateFromModel($freshAccount);

    // Cash (1,000,000) + Stock (1,000,000) + Mutual Fund (250,000) = 2,250,000.00
    expect($balance)->toBe('2250000.00');
});

it('can sync market prices and rejects negative prices', function () {
    $asset = InvestmentAsset::create([
        'account_id' => $this->investmentAccount->id,
        'name' => 'BBCA',
        'symbol' => 'BBCA',
        'type' => 'stock',
        'lots' => 1,
        'units' => 100,
        'average_buy_price' => 9000,
        'current_market_price' => 9000,
    ]);

    // Reject negative market price
    $this->actingAs($this->user, 'sanctum')
        ->putJson("/api/accounts/{$this->investmentAccount->id}/assets/sync", [
            'prices' => [
                ['asset_id' => $asset->id, 'current_market_price' => -100],
            ],
        ])
        ->assertStatus(422);

    // Valid price sync
    $this->actingAs($this->user, 'sanctum')
        ->putJson("/api/accounts/{$this->investmentAccount->id}/assets/sync", [
            'prices' => [
                ['asset_id' => $asset->id, 'current_market_price' => 10500],
            ],
        ])
        ->assertOk();

    expect((float) $asset->fresh()->current_market_price)->toBe(10500.0);
});

it('prevents cross-user access or price tampering on investment assets', function () {
    $otherUser = User::factory()->create();
    $otherAccount = Account::factory()->create([
        'user_id' => $otherUser->id,
        'type' => 'investment',
    ]);
    $otherAsset = InvestmentAsset::create([
        'account_id' => $otherAccount->id,
        'name' => 'TLKM',
        'type' => 'stock',
        'lots' => 5,
        'units' => 500,
        'average_buy_price' => 3000,
        'current_market_price' => 3000,
    ]);

    $this->actingAs($this->user, 'sanctum')
        ->getJson("/api/accounts/{$otherAccount->id}/assets")
        ->assertStatus(404);

    $this->actingAs($this->user, 'sanctum')
        ->postJson("/api/accounts/{$otherAccount->id}/assets", [
            'name' => 'Hack',
            'type' => 'stock',
            'lots' => 1,
            'average_buy_price' => 100,
            'current_market_price' => 100,
        ])
        ->assertStatus(404);

    // Attempt to sync other user's asset via own account endpoint
    $this->actingAs($this->user, 'sanctum')
        ->putJson("/api/accounts/{$this->investmentAccount->id}/assets/sync", [
            'prices' => [
                ['asset_id' => $otherAsset->id, 'current_market_price' => 1],
            ],
        ])
        ->assertOk();

    expect((float) $otherAsset->fresh()->current_market_price)->toBe(3000.0);
});
