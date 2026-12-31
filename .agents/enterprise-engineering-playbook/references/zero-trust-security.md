# Zero-Trust Security Checklist ("Don't Trust Your Frontend or Any Request")

Frontend controls exist solely to improve UX. Enforce every security invariant on the server as if every request came directly from `curl` or an attacker proxy.

## 1. Route & Endpoint Gatekeeping
- Require explicit authentication middleware on every private web page shell route (Inertia/SPA/SSR), JSON API route, file download, import, and export route.
- Protect routes with explicit permission/policy Gates (`can:...`) — never leave `GET` endpoints open simply because `POST`/`PUT`/`DELETE` are protected.
- Keep genuinely public or all-authenticated features (e.g., `/chat`) documented explicitly so future audits distinguish intent from omission.
- Never bypass authorization when a user has **zero roles** (avoid patterns like `&& hasAnyUserRole($userId)` that accidentally let roleless accounts through).

## 2. Anti-IDOR & Context-Scoped Authorization
- Check permission **within the exact target resource scope** (organization, workspace, project, owner), not merely whether the user owns a role somewhere in the system.
- Only use cross-scope checks (e.g., `hasPermissionInAnyScope`) on **index/listing gates** where the underlying query strictly filters returned rows by scope.
- For **bulk endpoints** (e.g., `issue_ids[]`), authorize **every single item ID** inside the payload before mutating anything.
- **Fail closed**: if a required scope identifier (`workspace_id`, `project_id`) is missing in `authorize()`, prefer returning `false` directly rather than falling back to a broader permission check.
- Separate frontend shared permissions into global `permissions` and `scoped_permissions` (e.g., `WORKSPACE:<id>`, `PROJECT:<id>`) so permissions from Resource A never unlock controls in Resource B.

## 3. Strict Input Allowlisting & Mass-Assignment Prevention
- Validate every endpoint with a dedicated Request schema / FormRequest and read only `$request->validated()`.
- **Ban**: `$request->all()`, `$guarded = []`, and raw string-interpolated SQL (`DB::raw("... $input ...")`).
- Validate UUID/integer formats, enum values, max string lengths, date ordering (`after_or_equal`), and array bounds.
- Validate cross-tenant foreign keys (e.g., parent/child relations belong to the same project/tenant and respect nesting rules via custom validation rules like `ValidParentIssue`).

## 4. Server-Derived Identity & Ownership
- Always read `actor_id`, `user_id`, `author_id`, `reporter_id`, and `org_unit_id` from the authenticated session (`$request->user()->id`).
- Ignore or forbid client-supplied ownership/audit fields and timestamps.

## 5. Domain Invariants & Concurrency Safety
- Enforce workflow state-machine transitions server-side (return `422` on invalid transition); never accept arbitrary target statuses.
- Guard critical invariants (e.g., preventing demotion/removal of the last admin or owner) inside a database transaction with **row-level locks** (`->lockForUpdate()` on selected rows before counting — PostgreSQL forbids `FOR UPDATE` directly on aggregate `COUNT(*)`).
- Protect non-idempotent mutations and heavy uploads with `Idempotency-Key` headers and atomic locks (`Cache::lock(...)`).

## 6. Output, File, Logging & Transport Hardening
- **XSS**: Never use `dangerouslySetInnerHTML`, `{!! !!}`, or raw HTML concatenation for user input; sanitize Markdown if rendered.
- **Files**: Validate MIME types, extensions, and max file sizes; store uploads on private disks and stream downloads through authorized controllers.
- **Rate Limiting**: Apply dedicated limiters for auth/password updates, global search, imports, exports, and general API traffic.
- **Audit Logging**: Record access denials (`403`) and business audit events, **stripping sensitive query parameters and tokens** (`token`, `password`, `secret`, `code`, etc.).
- **Dependency Hygiene**: Run `composer audit --locked` and `npm audit` on every release cycle; keep production sourcemaps disabled (`build.sourcemap: false`) unless uploaded privately to an error tracker.
- **Contracts**: When overriding framework/package response bindings (e.g., Fortify / Passkeys), implement the exact package interface contract and cover container resolution in a feature test.
