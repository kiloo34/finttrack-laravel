# UI/UX Engineering & Git/SemVer Release SOP

## 1. Mandatory Interactive Preview Gate (Frontend)
Before creating or refactoring any screen:
1. Generate a standalone interactive HTML preview artifact with:
   - Viewport switcher: **`390px Mobile`**, **`768px Tablet`**, **`1440px Desktop`**, **`4K / Fluid`**.
   - **Light / Dark** toggle and realistic **populated + empty** states.
2. Check zero overlapping text/chips at `768px` and `1440px` (prefer `flex-wrap` over rigid `nowrap` grids).
3. Wait for explicit user approval before modifying repo UI files.
4. Keep shared layout shells (e.g., `SettingsLayout`) untouched when the task only asks to redesign content.

## 2. Mobile-to-4K & WCAG 2.2 AA Defect Prevention Checklist
Prevent the highest-impact defects uncovered in live multi-viewport audits:

| Defect | Root Cause | Standard Fix |
| :--- | :--- | :--- |
| **Card double-padding (`56px` dead space / `24px` gap under `border-b`)** | Base `Card` uses `flex flex-col gap-6` + `CardContent` uses `p-6` | Add `gap-0 overflow-hidden` on bordered cards and explicit `p-4 sm:p-5` on sections |
| **Equal-height stretch void** | CSS grid defaults to `align-items: stretch` | Add `items-start` on asymmetric 2-column dashboard grids |
| **Mobile horizontal overflow (`9px` protrusion)** | Grid children default to `min-width: auto` | Add `min-w-0` on grid/flex children and `flex-wrap` on segmented filter bars |
| **Tablet (`768px`) subtitle squeeze** | Sidebar takes ~33% width while card switches to `sm:flex-row` too early | Switch wide card headers at `lg:`/`xl:` instead of `sm:` |
| **iOS auto-zoom on input focus** | Inputs rendered `< 16px` font-size on mobile | Use `h-11 text-base sm:h-9 sm:text-sm` on mobile inputs/selects |
| **Small touch targets** | Buttons `28px–36px` tall on touch screens | Use `min-h-11 sm:min-h-9` (and `min-h-10 min-w-10` on icon buttons/pagination) |
| **Unnamed icon-only buttons (WCAG 4.1.2)** | Missing accessible name on Globe/Bell/Chevron buttons | Add localized `aria-label={t('...')}` and `title={t('...')}` on every icon button |
| **Unreachable interactive rows** | `<div className="cursor-pointer" onClick={...}>` | Use semantic `<Link href={...}>` / `<button>` for keyboard `Tab` & `Cmd+Click` |
| **Floating button (FAB) overlapping content** | Fixed bottom-right button covers table/form bottom | Compact `48×48px` circle on mobile + `pb-24 sm:pb-20` bottom safe padding on pages |
| **Broken avatar initials (`J(`)** | Naive split takes `(` from `"John (Superadmin)"` | Strip `(...)` suffixes & non-alphanumeric chars before extracting initials |
| **Synthetic bolding** | `font-bold` (`700`) used when only weights `400/500/600` are loaded | Use `font-semibold` (`600`) or load weight `700` explicitly |
| **Low-contrast `<kbd>` badge** | Muted text on muted background (`4.24:1`) | Use `bg-background text-foreground border` (`≥ 4.5:1`) |
| **Unbounded 4K stretch** | No max-width container | Wrap main content in `mx-auto w-full max-w-[1600px]` |

## 3. Git Branching & Promotion SOP
- **Hard rule**: Never commit or push directly to `main`, `qa`, or `dev`; never force-push protected branches.
- **Standard flow**:
  ```text
  feature/fix/refactor/perf/style/chore branch (from dev)
    -> PR to dev (CI passes + approval)
    -> Auto-PR dev -> qa (CI passes)
    -> UAT in QA -> Merge to qa
    -> Auto-PR qa -> main (CI passes)
    -> Reviewer manual merge to main -> Annotated SemVer tag (vX.Y.Z)
  ```
- **Hotfix flow** (critical production incidents only):
  - Branch `hotfix/<slug>` from `main` -> PR to `main` -> **immediately back-sync `main -> qa` and `main -> dev`**.
- **Dependabot hygiene**:
  - Set `target-branch: "dev"` in `.github/dependabot.yml`.
  - Disable GitHub's separate **Dependabot security updates** auto-PRs against `main` if branch flow strictly rejects non-`qa`/`hotfix/*` PRs into `main` (keep **Dependabot alerts** enabled).
- **CI Permissions**: Keep Workflow permissions set to **Read repository contents and packages** and enable **Allow GitHub Actions to create and approve pull requests** for auto-promotion PR jobs.
- **SemVer**: `PATCH` = bug/security/hotfix; `MINOR` = backward-compatible feature; `MAJOR` = breaking change.
- **Merge conflict tip for `lang/*.json`**: Merge both JSON objects union-style via Node so zero translation keys are lost, then run formatter check.
