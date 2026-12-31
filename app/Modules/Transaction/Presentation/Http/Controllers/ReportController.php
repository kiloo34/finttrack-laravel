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

        $validated = $request->validate([
            'type' => ['nullable', 'string', 'max:50'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
            'month' => ['nullable', 'integer', 'between:1,12'],
            'year' => ['nullable', 'integer', 'between:2000,2100'],
        ]);

        $data = $this->reportQueryService->categoryBreakdown(
            userId: $userId,
            type: isset($validated['type']) ? (string) $validated['type'] : 'expense',
            startDate: isset($validated['start_date']) ? (string) $validated['start_date'] : null,
            endDate: isset($validated['end_date']) ? (string) $validated['end_date'] : null,
            month: isset($validated['month']) ? (int) $validated['month'] : null,
            year: isset($validated['year']) ? (int) $validated['year'] : null,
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

        $validated = $request->validate([
            'months' => ['nullable', 'integer'],
        ]);

        $months = (int) ($validated['months'] ?? 6);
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
