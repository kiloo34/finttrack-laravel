<?php

use App\Modules\Transaction\Presentation\Http\Controllers\RecurringTransactionController;
use App\Modules\Transaction\Presentation\Http\Controllers\ReportController;
use App\Modules\Transaction\Presentation\Http\Controllers\TransactionController;
use Illuminate\Support\Facades\Route;

Route::prefix('api')->middleware(['api', 'auth:sanctum'])->as('api.')->group(function () {
    Route::get('transactions/summary', [TransactionController::class, 'summary'])->name('transactions.summary');
    Route::get('transactions/{id}/attachment', [TransactionController::class, 'showAttachment'])->whereNumber('id')->name('transactions.attachment.show');
    Route::post('transactions/{id}/attachment', [TransactionController::class, 'uploadAttachment'])->whereNumber('id')->name('transactions.attachment');
    Route::apiResource('transactions', TransactionController::class)->where(['transaction' => '[0-9]+']);

    // Reports API
    Route::get('reports/category-breakdown', [ReportController::class, 'categoryBreakdown'])->name('reports.category-breakdown');
    Route::get('reports/cashflow-trend', [ReportController::class, 'cashflowTrend'])->name('reports.cashflow-trend');

    // Recurring Transactions API
    Route::post('recurring-transactions/{id}/execute', [RecurringTransactionController::class, 'execute'])->whereNumber('id')->name('recurring-transactions.execute');
    Route::apiResource('recurring-transactions', RecurringTransactionController::class)->where(['recurring_transaction' => '[0-9]+']);
});
