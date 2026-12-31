<?php

namespace App\Http\Middleware;

use App\Modules\Transaction\Application\UseCases\ProcessRecurringTransactionsUseCase;
use App\Modules\Transaction\Infrastructure\Persistence\Eloquent\Models\RecurringTransactionModel;
use Carbon\Carbon;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class ProcessDueRecurringTransactions
{
    public function __construct(
        private readonly ProcessRecurringTransactionsUseCase $processRecurringUseCase,
    ) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethod('GET') && ($request->user() ?? $request->user('sanctum'))) {
            try {
                $hasDue = RecurringTransactionModel::query()
                    ->where('is_active', true)
                    ->where('next_run_date', '<=', Carbon::today()->endOfDay()->toDateTimeString())
                    ->exists();

                if ($hasDue) {
                    $this->processRecurringUseCase->execute();
                }
            } catch (\Throwable $e) {
                Log::warning('Lazy recurring transaction check failed: '.$e->getMessage());
            }
        }

        return $next($request);
    }
}

