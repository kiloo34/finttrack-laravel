<?php

use App\Modules\Account\Presentation\Http\Controllers\AccountController;
use App\Modules\Account\Presentation\Http\Controllers\InvestmentAssetController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->middleware(['api', 'auth:sanctum'])->as('api.')->group(function () {
    Route::apiResource('accounts', AccountController::class)->where(['account' => '[0-9]+']);
    Route::post('accounts/{account}/sync-balance', [AccountController::class, 'syncBalance'])->whereNumber('account')->name('accounts.syncBalance');
    Route::get('accounts/{account}/assets', [InvestmentAssetController::class, 'index'])->whereNumber('account')->name('accounts.assets.index');
    Route::post('accounts/{account}/assets', [InvestmentAssetController::class, 'store'])->whereNumber('account')->name('accounts.assets.store');
    Route::put('accounts/{account}/assets/sync', [InvestmentAssetController::class, 'syncPrices'])->whereNumber('account')->name('accounts.assets.sync');
});
