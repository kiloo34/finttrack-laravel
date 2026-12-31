<?php

use App\Modules\Transaction\Infrastructure\Services\IndonesianHolidayService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();
});

it('detects Indonesian holidays and caches successful API responses', function () {
    Http::fake([
        'dayoffapi.vercel.app/*' => Http::response([
            ['tanggal' => '2026-08-17', 'keterangan' => 'Hari Kemerdekaan'],
        ], 200),
    ]);

    $service = new IndonesianHolidayService;

    // Monday 2026-08-17 is a holiday -> not a workday
    expect($service->isHoliday(CarbonImmutable::parse('2026-08-17')))->toBeTrue();
    expect($service->isWorkday(CarbonImmutable::parse('2026-08-17')))->toBeFalse();

    // Tuesday 2026-08-18 is a regular workday (served from cache)
    expect($service->isWorkday(CarbonImmutable::parse('2026-08-18')))->toBeTrue();

    // Saturday 2026-08-15 is weekend -> not a workday
    expect($service->isWorkday(CarbonImmutable::parse('2026-08-15')))->toBeFalse();

    Http::assertSentCount(1);
});

it('does not cache empty results when the holiday API fails', function () {
    Http::fakeSequence()
        ->push('Service Unavailable', 500)
        ->push([['tanggal' => '2026-12-25', 'keterangan' => 'Natal']], 200);

    $service = new IndonesianHolidayService;

    // First call fails -> falls back to false without caching []
    expect($service->isHoliday(CarbonImmutable::parse('2026-12-25')))->toBeFalse();
    expect(Cache::has('holidays_indonesia_2026'))->toBeFalse();

    // Next call retries API and succeeds
    expect($service->isHoliday(CarbonImmutable::parse('2026-12-25')))->toBeTrue();
    expect(Cache::has('holidays_indonesia_2026'))->toBeTrue();
});
