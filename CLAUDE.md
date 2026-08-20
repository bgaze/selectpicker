# @bgaze/selectpicker

A modern, framework-free (vanilla TypeScript) selectpicker: an enhanced `<select>` with multiselection,
live search, option groups, custom content and i18n. **Standalone** (works without any CSS framework), with
optional **Bootstrap 4 / 5** themes and a mobile **full-screen sheet** mode for touch ergonomics.
Published to **npm** (`@bgaze/selectpicker`) and CDN, under the **MIT** license.

> **This file is public.** It lives in a public repository and is published alongside the package. Keep it
> self-contained: repo-relative paths and public URLs only — no absolute or machine-local paths, no personal
> tooling, no internal process references. Anything a reader outside this repository cannot reach does not
> belong here.

## Stack

| Item        | Value                                                                        |
|-------------|------------------------------------------------------------------------------|
| Language    | TypeScript (vanilla, `strict`) — **no jQuery, no framework**                 |
| Build       | Vite (library mode) → ESM + UMD/IIFE + `.d.ts`                               |
| Styling     | Sass — theming driven by SCSS `$sp-*` variables                              |
| Runtime dep | `@floating-ui/dom` (**only** runtime dependency)                             |
| Unit tests  | Vitest + happy-dom                                                           |
| E2E tests   | Playwright (real browsers, incl. mobile viewport for sheet)                  |
| Quality     | ESLint (flat config) + Prettier + `tsc --noEmit`                             |
| CI          | GitHub Actions — lint + typecheck + unit + e2e on PR; npm publish on release |
| Targets     | Evergreen browsers (last 2 versions), ES2020 — no legacy polyfills           |

## Architecture

Guiding principle: the component **owns its dropdown engine** (open/close/position/focus). Bootstrap is only
an optional **CSS theme**, never a runtime dependency; jQuery is not used at all (vanilla strict).

Source layout (`src/`):

| Path             | Responsibility                                                                                                                               |
|------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| `index.ts`       | Single entry: exports `Selectpicker` + auto-init on `.selectpicker`                                                                          |
| `core/`          | Headless logic: `types`, `defaults`, `state`, `data`, `render`, `view`, `search`, `keyboard`, `positioning`, `events`, `sanitizer`, `source` |
| `dom/helpers.ts` | Micro DOM helpers (replace jQuery utilities)                                                                                                 |
| `themes/`        | Sass: `_variables`, `_base`, `standalone` (default), `bootstrap4`, `bootstrap5`                                                              |
| `i18n/`          | Per-locale modules registered via `registerLocale()`                                                                                         |

Build outputs land in `dist/` (`esm/`, `umd/`, `css/` one file per theme, `types/`, compiled i18n).

**Dropdown engine** (`core/positioning.ts`): wraps Floating UI (`computePosition` + `flip`/`shift`/`size`/`offset`)
and owns open/close/toggle, focus trap, outside-click/Escape. `flip` supersedes drop-up autodetection, `size`
caps the menu height to the viewport, `shift` keeps it on-screen.

**Sheet mode (mobile, first-class):** below a configurable breakpoint (`matchMedia`), the engine short-circuits
Floating UI and presents the menu as a full-screen modal panel (real backdrop element, focus trap, body
scroll-lock, close on backdrop-tap/Escape), keeping the custom UI (search, ticks, HTML content). Options:
`responsive` (`'auto' | boolean`) and `responsiveBreakpoint` (default `'768px'`). Applies to all themes.
Distinct from a native-OS `<select>` handoff (which loses the custom UI).

**Theming** is driven entirely by our own SCSS variables (`$sp-*`, declared `!default`). A **single** base
stylesheet holds every rule and consumes only those variables (no hard-coded values). A theme is a set of
variable values: `standalone` (defaults, self-contained look) and `bootstrap4` / `bootstrap5` (wiring files
that map our `$sp-*` from Bootstrap's own variables, compiled against the consumer's Bootstrap — so app-level
Bootstrap customization propagates automatically). Rendering comes from our parameterized CSS, so even the
Bootstrap themes stay self-contained at runtime. CSS custom properties are used only where runtime variation
is needed (e.g. sheet dimensions, dark mode) — they are not the theming API.

## Public API (design intent)

- Instantiate with `new Selectpicker(el, options)`; auto-init on `.selectpicker`; global `Selectpicker` (UMD/IIFE).
- Events are `CustomEvent`s namespaced `selectpicker:*` (e.g. `show`, `shown`, `hide`, `hidden`, `change`,
  `rendered`, `refreshed`, `ready`, `fetched`), payload in `event.detail`.
- **The theme is selected by which CSS you import** (`selectpicker.css` = standalone,
  `selectpicker-bootstrap4.css`, `selectpicker-bootstrap5.css`) — there is **no `theme` JS option**. The JS is
  theme-agnostic: a single stable set of class names, no framework-version sniffing; chrome (tick, caret, clear)
  is rendered in CSS.

## Conventions

- **English everywhere** — code, comments, commit messages, docs and README (public OSS project).
- **Clean-room, from scratch.** No code lineage, attribution, or references to any prior/third-party plugin;
  i18n strings and content are re-authored, never copied.
- **Vanilla strict** — no jQuery, no UI framework at runtime; the only runtime dependency is `@floating-ui/dom`.
- **Theming API is SCSS `$sp-*` variables** (`!default`) — never hard-code appearance in the base stylesheet.
- **TDD — tests ship in the same commit as the code they cover.** Test-first for pure logic (headless core:
  data, search, keyboard, sanitizer, state/val); test-alongside or e2e for DOM rendering, the dropdown engine,
  sheet mode, theming and i18n. A unit of work is done only when its tests are green — there is no trailing
  "add coverage" phase. Unit tests run on Vitest + happy-dom; browser/interaction and theming via Playwright.
- **Public-repo hygiene** — everything committed/published (repo, npm, CDN, docs) must be **self-contained**:
  never commit or reference local working directories, absolute machine paths, or personal tooling dotfiles.
- Insert real Unicode characters directly in source/strings — never escape sequences.

## Commands

`package.json` scripts:

| Task          | Command                                                        |
|---------------|----------------------------------------------------------------|
| Dev server    | `npm run dev`                                                  |
| Build         | `npm run build` (= `build:js` via Vite + `build:css` via Sass)  |
| Preview build | `npm run preview`                                              |
| Unit tests    | `npm run test` (`test:watch` while iterating)                   |
| E2E tests     | `npm run test:e2e`                                             |
| Lint          | `npm run lint` (`lint:fix` to apply)                            |
| Format        | `npm run format` (`format:check` to check only)                  |
| Typecheck     | `npm run typecheck` (src, test and node tsconfigs)              |

The CI gate (`.github/workflows/ci.yml`) runs lint + typecheck + unit + e2e on pull requests, so a red gate
locally is a red pipeline.

## Development phases

Foundations & tooling → headless core → render & interaction (incl. dropdown engine + sheet mode) → theming &
standalone → i18n → quality & release → **documentation last** (LLM-oriented docs first). No backward
compatibility with any earlier implementation is targeted; the public API is designed fresh for coherence.
