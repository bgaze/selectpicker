# @bgaze/selectpicker

A modern, framework-free (vanilla TypeScript) selectpicker: an enhanced `<select>` with multiselection,
live search, option groups, custom content and i18n. **Standalone** (works without any CSS framework), with
optional **Bootstrap 4 / 5** themes and a mobile **full-screen sheet** mode for touch ergonomics.
Published to **npm** (`@bgaze/selectpicker`) and CDN, under the **MIT** license.

## Stack

| Item        | Value                                                        |
|-------------|-------------------------------------------------------------|
| Language    | TypeScript (vanilla, `strict`) — **no jQuery, no framework** |
| Build       | Vite (library mode) → ESM + UMD/IIFE + `.d.ts`              |
| Styling     | Sass — theming driven by SCSS `$sp-*` variables             |
| Runtime dep | `@floating-ui/dom` (**only** runtime dependency)           |
| Unit tests  | Vitest + happy-dom                                          |
| E2E tests   | Playwright (real browsers, incl. mobile viewport for sheet) |
| Quality     | ESLint (flat config) + Prettier + `tsc --noEmit`           |
| CI          | GitHub Actions — lint + typecheck + unit + e2e on PR; npm publish on release |
| Targets     | Evergreen browsers (last 2 versions), ES2020 — no legacy polyfills |

## Architecture

Guiding principle: the component **owns its dropdown engine** (open/close/position/focus). Bootstrap is only
an optional **CSS theme**, never a runtime dependency; jQuery is not used at all (vanilla strict).

Source layout (`src/`):

| Path              | Responsibility                                                        |
|-------------------|----------------------------------------------------------------------|
| `index.ts`        | Single entry: exports `Selectpicker` + auto-init on `.selectpicker`   |
| `core/`           | Headless logic: `types`, `defaults`, `state`, `data`, `render`, `view`, `search`, `keyboard`, `positioning`, `events`, `sanitizer`, `source` |
| `dom/helpers.ts`  | Micro DOM helpers (replace jQuery utilities)                          |
| `themes/`         | Sass: `_variables`, `_base`, `standalone` (default), `bootstrap4`, `bootstrap5` |
| `i18n/`           | Per-locale modules registered via `registerLocale()`                  |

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
- `theme` option: `'auto' | 'standalone' | 'bootstrap4' | 'bootstrap5'` (default `'auto'`) — replaces any
  runtime framework-version sniffing.

## Conventions

- **English everywhere** — code, comments, commit messages, docs and README (public OSS project).
- **Clean-room, from scratch.** No code lineage, attribution, or references to any prior/third-party plugin;
  i18n strings and content are re-authored, never copied.
- **Vanilla strict** — no jQuery, no UI framework at runtime; the only runtime dependency is `@floating-ui/dom`.
- **Theming API is SCSS `$sp-*` variables** (`!default`) — never hard-code appearance in the base stylesheet.
- **Public-repo hygiene** — everything committed/published (repo, npm, CDN, docs) must be **self-contained**:
  never commit or reference local working directories, absolute machine paths, or personal tooling dotfiles.
- Insert real Unicode characters directly in source/strings — never escape sequences.

## Commands

Populated in the foundations phase (`package.json` scripts). Intended surface once tooling lands:

| Task       | Command                    |
|------------|----------------------------|
| Dev/build  | `npm run build`            |
| Unit tests | `npm run test`             |
| E2E tests  | `npm run test:e2e`         |
| Lint       | `npm run lint`             |
| Typecheck  | `npm run typecheck`        |

## Development phases

Foundations & tooling → headless core → render & interaction (incl. dropdown engine + sheet mode) → theming &
standalone → i18n → quality & release → **documentation last** (LLM-oriented docs first). No backward
compatibility with any earlier implementation is targeted; the public API is designed fresh for coherence.
