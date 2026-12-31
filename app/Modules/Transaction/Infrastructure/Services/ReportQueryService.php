<?php

namespace App\Modules\Transaction\Infrastructure\Services;

use Illuminate\Support\Facades\DB;

final class ReportQueryService
{
    /**
     * @return array{period: array<string, int|string>, total_overall: float, items: array<int, array<string, mixed>>}
     */
    public function categoryBreakdown(int $userId, string $type, ?string $startDate, ?string $endDate, ?int $month, ?int $year): array
    {
        $baseQuery = DB::table('transactions')
            ->join('accounts', 'accounts.id', '=', 'transactions.account_id')
            ->where('accounts.user_id', $userId)
            ->where('transactions.type', $type)
            ->where('transactions.status', 'completed')
            ->whereNull('transactions.deleted_at');

        if ($startDate !== null && $endDate !== null) {
            $baseQuery->whereDate('transactions.transaction_date', '>=', $startDate)
                ->whereDate('transactions.transaction_date', '<=', $endDate);

            $period = [
                'start_date' => $startDate,
                'end_date' => $endDate,
            ];
            if ($month !== null) {
                $period['month'] = $month;
            }
            if ($year !== null) {
                $period['year'] = $year;
            }
        } else {
            $targetMonth = $month ?? (int) now()->month;
            $targetYear = $year ?? (int) now()->year;

            $baseQuery->whereYear('transactions.transaction_date', $targetYear)
                ->whereMonth('transactions.transaction_date', $targetMonth);

            $period = [
                'month' => $targetMonth,
                'year' => $targetYear,
            ];
        }

        $totalOverall = round((float) (clone $baseQuery)->sum('transactions.amount'), 2);

        $rows = (clone $baseQuery)
            ->leftJoin('categories', 'categories.id', '=', 'transactions.category_id')
            ->select(
                'categories.id as category_id',
                'categories.name as category_name',
                DB::raw('SUM(transactions.amount) as total_amount'),
                DB::raw('COUNT(transactions.id) as transaction_count')
            )
            ->groupBy('categories.id', 'categories.name')
            ->orderByDesc('total_amount')
            ->get();

        $items = [];
        foreach ($rows as $row) {
            $totalAmount = round((float) $row->total_amount, 2);
            $percentage = $totalOverall > 0 ? round(($totalAmount / $totalOverall) * 100, 1) : 0.0;

            $items[] = [
                'category_id' => $row->category_id !== null ? (int) $row->category_id : null,
                'category_name' => $row->category_name !== null ? (string) $row->category_name : 'Uncategorized',
                'total_amount' => $totalAmount,
                'percentage' => $percentage,
                'transaction_count' => (int) $row->transaction_count,
            ];
        }

        return [
            'period' => $period,
            'total_overall' => $totalOverall,
            'items' => $items,
        ];
    }

    /**
     * @return array<int, array<string, int|float|string>>
     */
    public function cashflowTrend(int $userId, int $months): array
    {
        $startDate = now()->startOfMonth()->subMonths($months - 1)->toDateString();
        $endDate = now()->endOfMonth()->toDateString();

        $monthExpr = match (DB::getDriverName()) {
            'pgsql' => "to_char(transactions.transaction_date, 'YYYY-MM')",
            'mysql', 'mariadb' => "DATE_FORMAT(transactions.transaction_date, '%Y-%m')",
            default => "strftime('%Y-%m', transactions.transaction_date)",
        };

        $rows = DB::table('transactions')
            ->join('accounts', 'accounts.id', '=', 'transactions.account_id')
            ->where('accounts.user_id', $userId)
            ->where('transactions.status', 'completed')
            ->whereNull('transactions.deleted_at')
            ->whereDate('transactions.transaction_date', '>=', $startDate)
            ->whereDate('transactions.transaction_date', '<=', $endDate)
            ->whereIn('transactions.type', ['income', 'expense'])
            ->selectRaw("{$monthExpr} as month_key, transactions.type, SUM(transactions.amount) as total_amount")
            ->groupByRaw("{$monthExpr}, transactions.type")
            ->get();

        $monthlyData = [];
        for ($i = 0; $i < $months; $i++) {
            $dt = now()->startOfMonth()->subMonths($months - 1 - $i);
            $key = $dt->format('Y-m');
            $monthlyData[$key] = [
                'month' => (int) $dt->month,
                'year' => (int) $dt->year,
                'month_label' => $dt->format('M Y'),
                'income' => 0.0,
                'expense' => 0.0,
                'net' => 0.0,
            ];
        }

        foreach ($rows as $row) {
            $key = (string) $row->month_key;
            if (isset($monthlyData[$key])) {
                $amount = round((float) $row->total_amount, 2);
                if ($row->type === 'income') {
                    $monthlyData[$key]['income'] = $amount;
                } elseif ($row->type === 'expense') {
                    $monthlyData[$key]['expense'] = $amount;
                }
            }
        }

        foreach ($monthlyData as $key => $data) {
            $monthlyData[$key]['net'] = round($data['income'] - $data['expense'], 2);
        }

        return array_values($monthlyData);
    }
}
