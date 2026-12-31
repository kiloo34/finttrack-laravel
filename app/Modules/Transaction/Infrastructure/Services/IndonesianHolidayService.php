<?php

namespace App\Modules\Transaction\Infrastructure\Services;

use App\Modules\Transaction\Domain\Services\HolidayServiceInterface;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

final class IndonesianHolidayService implements HolidayServiceInterface
{
    public function isWorkday(CarbonImmutable $date): bool
    {
        if ($date->isWeekend()) {
            return false;
        }

        return ! $this->isHoliday($date);
    }

    public function isHoliday(CarbonImmutable $date): bool
    {
        $year = $date->year;
        $dateString = $date->format('Y-m-d');
        $holidays = $this->getHolidaysForYear($year);

        return in_array($dateString, $holidays, true);
    }

    /**
     * @return string[] Array of holiday dates in Y-m-d format
     */
    private function getHolidaysForYear(int $year): array
    {
        $cacheKey = "holidays_indonesia_{$year}";
        $cached = Cache::get($cacheKey);
        if (is_array($cached)) {
            return $cached;
        }

        try {
            $response = Http::timeout(5)->get("https://dayoffapi.vercel.app/api?year={$year}");

            if ($response->successful()) {
                $data = $response->json();
                $holidayDates = [];

                if (is_array($data)) {
                    foreach ($data as $holiday) {
                        if (isset($holiday['tanggal'])) {
                            $holidayDates[] = (string) $holiday['tanggal'];
                        }
                    }
                }

                if ($holidayDates !== []) {
                    Cache::put($cacheKey, $holidayDates, now()->addDays(30));
                }

                return $holidayDates;
            }
        } catch (\Exception $e) {
            Log::warning("Failed to fetch Indonesian holidays for year {$year}: ".$e->getMessage());
        }

        // Do not cache transient API failures; only weekends will be skipped until next attempt
        return [];
    }
}
