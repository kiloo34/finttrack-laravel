<?php

namespace App\Modules\Transaction\Presentation\Http\Controllers;

use App\Modules\Transaction\Infrastructure\Services\ReportQueryService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ReportController
{
    public function __construct(
        private readonly ReportQueryService $reportQueryService,
    ) {}

    public function categoryBreakdown(Request $request): JsonResponse
    {
        /** @var int $userId */
        $userId = (int) auth()->id();

        $data = $this->reportQueryService->categoryBreakdown(
            userId: $userId,
            type: (string) $request->input('type', 'expense'),
            startDate: $request->filled('start_date') ? (string) $request->input('start_date') : null,
            endDate: $request->filled('end_date') ? (string) $request->input('end_date') : null,
            month: $request->filled('month') ? (int) $request->input('month') : null,
            year: $request->filled('year') ? (int) $request->input('year') : null,
        );

        return response()->json([
            'status' => 'success',
            'data' => $data,
        ]);
    }

    public function cashflowTrend(Request $request): JsonResponse
    {
        /** @var int $userId */
        $userId = (int) auth()->id();

        $months = (int) $request->input('months', 6);
        if ($months < 1) {
            $months = 6;
        } elseif ($months > 12) {
            $months = 12;
        }

        return response()->json([
            'status' => 'success',
            'data' => $this->reportQueryService->cashflowTrend($userId, $months),
        ]);
    }
}
