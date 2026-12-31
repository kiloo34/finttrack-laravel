---
name: enterprise-engineering-playbook
description: >-
  Applies battle-tested architecture, Zero-Trust security ("never trust the
  frontend or any request"), dynamic code (anti-hardcode), cost-effective cloud
  and query design, Mobile-to-4K UI/UX engineering with mandatory interactive
  HTML previews, and Git/SemVer release workflows. Use when building features,
  designing APIs, auditing or hardening security, optimizing database/scheduler
  costs, refactoring frontend UI/UX, or preparing releases across web and
  enterprise projects.
---

# Enterprise Engineering Playbook

Portable engineering knowledge base distilled from production Laravel + React/Inertia systems. Apply these 6 pillars to any web or enterprise codebase, adapting syntax to the target stack.

## Core Pillars

### 1. Zero-Trust Request & Frontend Boundary
Treat every browser state, hidden button, disabled input, query parameter, header, and API payload as untrusted attacker input.
- Frontend checks (`can()`, conditional rendering, client validation) are **UX convenience only, never security**.
- Authorize **every** web page route, JSON endpoint, export/import route, and **every ID inside bulk-action arrays** on the server within the target resource's scope (anti-IDOR).
- Reject mass-assignment: use explicit schema allowlists (`FormRequest::validated()` / Zod / DTO); ban `$request->all()` and `$guarded = []`.
- Derive actor identity (`user_id`, `author_id`, `reporter_id`, tenant/org unit) strictly from the authenticated server session.
- Enforce domain invariants and state-machine transitions server-side with row/atomic locks.
- Read full checklist: [references/zero-trust-security.md](./references/zero-trust-security.md)

### 2. Dynamic Code (Zero Hardcode)
Never hardcode business lists, navigation items, permissions/roles, workflow statuses, priorities, locales, route URLs, or operational limits.
- Load menus, RBAC, statuses, priorities, and settings dynamically from DB/config/shared props.
- Use typed route helpers (e.g., Wayfinder / named routes) instead of scattered string URLs.
- Route all UI copy through i18n (`t()` / `__()`), format dates/numbers with `Intl.DateTimeFormat(locale, ...)`, and detect OS shortcuts dynamically (`⌘K` on Apple vs `Ctrl K` on Windows/Linux).
- Never duplicate a static fallback array in middleware when a DB query or config key exists.

### 3. Modular DDD & Pragmatic CQRS
Keep business rules decoupled from HTTP, framework glue, and persistence details.
- Enforce one-way dependencies: `Presentation -> Application -> Domain <- Infrastructure`.
- Keep Presentation/Controllers thin: no direct `DB::` queries or Eloquent writes in controllers/requests.
- Use pragmatic CQRS: Write paths flow through UseCases + Domain Entities; Read paths return lean DTOs/arrays.
- Back layer boundaries with automated architecture tests so drift fails CI immediately.
- Read full patterns: [references/architecture-and-performance.md](./references/architecture-and-performance.md)

### 4. Cost-Effective Cloud, Query & Scheduler Design
Optimize for real cloud bills (compute, database queries, observability event volume).
- Cache global configuration with explicit invalidation on write; batch-load per-user overrides (`whereIn`, **2 queries total instead of `2N`**).
- Gate recurring watchdog jobs behind self-clearing Valkey/Redis flags (`when(fn () => Cache::has(...))`) with a low-frequency safety net (`daily()`).
- Always set mutex TTLs on `withoutOverlapping(10)` so crashed workers never lock jobs for 24 hours.
- Prefer lazy, cache-throttled evaluation on user activity over aggressive idle cron polling when real-time precision is unnecessary.

### 5. UI/UX Engineering & Interactive Preview Gate (`360px → 4K`)
- **Mandatory preview gate**: Before creating or refactoring frontend UI, build a standalone interactive HTML preview with viewport switcher (`390px Mobile`, `768px Tablet`, `1440px Desktop`, `4K Fluid`) plus Light/Dark toggle, and wait for user approval before editing source files.
- **Responsive baseline**: `≥ 44×44px` mobile touch targets, `≥ 16px` mobile input font-size (prevent iOS auto-zoom), `min-w-0` + `flex-wrap` (zero horizontal overflow), `max-w-[1600px]` fluid containers on 4K, and safe bottom padding (`pb-24 sm:pb-20`) around floating buttons.
- **Accessibility (WCAG 2.2 AA)**: `≥ 4.5:1` contrast, localized `aria-label` on every icon-only button, semantic `<Link>`/`<button>` keyboard navigation, and `role="tablist"` / `aria-selected` on filter tabs.
- **Scope discipline**: When asked to refine page content, never alter shared layout templates (e.g., `SettingsLayout`).
- Read full checklist & Git SOP: [references/ui-ux-and-git-sop.md](./references/ui-ux-and-git-sop.md)

### 6. Smallest Complete Change & Release Quality Gates
- Apply the **smallest complete fix** at the root cause; update all affected callers, tests, and fixtures; skip unrequested abstractions or dependencies.
- Never commit or push directly to `main`, `qa`, or `dev`:
  - Normal work branches from `dev` (`feat/*`, `fix/*`, `refactor/*`, `perf/*`, `style/*`, `docs/*`, `chore/*`).
  - Emergency production fixes branch as `hotfix/*` from `main`, then **back-sync `main -> qa` and `main -> dev`**.
- Gate every commit/PR on formatter, static analysis, full unit/feature/arch tests, dependency security audit (`composer audit --locked` / `npm audit`), and clean production build.

## Quick Verification Checklist (Any Project)
1. Can an unauthenticated user or wrong-tenant user hit any new route/ID directly? (Must return `401`/`403`/`404`.)
2. Are all inputs allowlisted (`validated()`), actor IDs derived server-side, and outputs escaped?
3. Are menus, statuses, permissions, locales, dates, and URLs dynamic (zero hardcode)?
4. Did you avoid `N+1` queries, uncached per-loop config reads, and unbounded scheduler mutexes?
5. For frontend changes: was an interactive `390px → 4K` HTML preview approved first, with `0px` overflow and accessible controls?
6. Do formatter, static analysis, tests, and build all pass with zero warnings/errors?
