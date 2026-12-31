# Architecture, Dynamic Code & Cost-Effective Performance

## 1. Modular DDD & Pragmatic CQRS
Organize each bounded context (`Identity`, `Workload`, `Collaboration`, `Chat`, `Notification`, `DashboardCatalog`, `KnowledgeBase`) into four explicit layers:

```text
app/Modules/<Module>/
├── Domain/           # Pure entities, value objects, enums, domain exceptions, repository interfaces
├── Application/      # UseCases/Commands, DTOs, read Queries, access-check services
├── Infrastructure/   # Eloquent models, repositories, migrations, seeders, cache/config adapters
└── Presentation/     # HTTP controllers, FormRequests, responses, routes
```

- **Strict dependency rule**: `Domain` never imports framework HTTP/Eloquent (except narrowly justified events); `Presentation` never calls `DB::` directly, never uses Eloquent models for writes, and never imports sibling module internals.
- **Shared kernel rule**: `App\Shared` never imports concrete `App\Modules\*` classes. Use contracts or methods on the resolved auth user model instead.
- **Enforcement**: Keep an automated architecture test (`tests/Arch/ArchitectureTest.php`) failing CI on any layer violation.
- **Pragmatic CQRS**:
  - Writes → `Controller -> FormRequest -> UseCase -> Domain -> Repository`.
  - Reads → `Controller -> Query -> lean array/DTO` (skip heavy domain hydration on listings/dashboards).

## 2. Dynamic Code Patterns (Anti-Hardcode)
- **Navigation / Menus**: Store parent-child hierarchies in DB (`menus` table with `parent_id`). Auto-promote a parent with only 1 visible child to a direct link; render `>= 2` children as a collapsible dropdown (and icon flyout when collapsed).
- **Locales & Formats**: Define `available_locales` in `config/app.php` and share via Inertia/API props. Format dates with `new Intl.DateTimeFormat(localeTag, ...)` and numbers with `tabular-nums`.
- **Keyboard Shortcuts**: Detect OS dynamically (`⌘K` on Apple platforms vs `Ctrl K` on Windows/Linux).
- **Superadmin Fallback**: Never hardcode a duplicate menu array in middleware; query active menus dynamically from the database via a method/service.

## 3. Cost-Effective Database, Cache & Scheduler Patterns

### Versioned Flexible Authorization Cache
Instead of invalidating thousands of keys on role changes, use version counters:
```text
auth:perm:v2:{userId}:g{globalVer}:u{userVer}
```
- Bump `g_ver` on role/permission/menu definition changes.
- Bump `u_ver:{userId}` on individual user-role changes.
- Always version the key prefix (`v2`, `v3`) when changing payload shape (e.g., adding `parent_id` or `scoped_permissions`).

### Batch Config Loading (`2` Queries Instead of `2N`)
- Cache organization-wide settings (`Cache::remember`) and explicitly `Cache::forget(...)` on write.
- In batch jobs (`runForAll()`), fetch all per-user overrides in one `whereIn('key', $keys)` query and merge in memory.

### Self-Clearing Watchdog Scheduler (Valkey/Redis)
Avoid running idle watchdog DB queries every 10 minutes (`144×/day`):
```php
// When dispatching work:
Cache::put('imports:recent', true, now()->addHours(2));

// In scheduler:
Schedule::command('imports:fail-stale --minutes=30')
    ->everyThirtyMinutes()
    ->when(fn (): bool => Cache::has('imports:recent'))
    ->withoutOverlapping(10);

// Safety net if cache is flushed:
Schedule::command('imports:fail-stale --minutes=30')->daily()->withoutOverlapping(10);

// Inside the watchdog command once active rows hit 0:
if (! DB::table('import_logs')->whereIn('status', ['PENDING', 'PROCESSING'])->exists()) {
    Cache::forget('imports:recent');
}
```

### Scheduler Guardrails
- Always pass a TTL to `->withoutOverlapping(10)` so killed workers never leave a 24-hour lock.
- Add `->onOneServer()` when scaling horizontally on a shared cache store (Valkey/Redis/DB).
- Match frequency to actual SLA/user config: e.g., `cron('0 8,13,18 * * *')` (`3×/day`, **-97%** vs `96×/day`) paired with a cache-throttled lazy trigger on user activity.
- Remember PostgreSQL incompatibility: **never** chain `lockForUpdate()` onto `count()`/`aggregate()` queries; lock the matching rows first, then count in PHP.
