# DESIGN.md — ManualMechanic "Plant Console"

<!-- impeccable:design-schema 1 -->

## Thesis
An operations console for a maintenance office. A light grey canvas holds white rounded panels; three ink-black blocks carry what a supervisor reads first: the sidebar, the four-question status band, and the Unit Inspector. Ink is the primary action. Terracotta appears only for critical states and the single next-step CTA. Slate-violet marks model output. Stale, invalid and missing data are slate with a dashed edge, so they never read as normal.

Mode: **Operate**. Precision and scanability come before expression.

## Tokens (`frontend/src/industrial.css`)
| Role | Light | Dark |
|---|---|---|
| `--bg` canvas | `#EEEFF1` | `#0B0909` |
| `--surface` panels | `#FFFFFF` | `#161212` |
| `--ink-block` (sidebar, status band, inspector) | `#120E0D` | `#1D1817` |
| `--border` / `--border-strong` | `#E1E2E5` / `#BAC0C8` | `#2A2423` / `#433D3B` |
| `--text` | `#090606` | `#F3F1EF` |
| `--muted` | `#5B4745` warm neutral | `#C7BBB8` |
| `--primary` (buttons) | `#090606` ink | `#F3F1EF` |
| `--accent` (critical, next-step CTA) | `#CE4E25` fill; `--accent-fill #B9441F` behind white text; `--accent-ink #B03F1A` for text | `#E0663D` |
| `--insight` (model output) | `#7475AA`; `--insight-ink #5A5B91` for text | `#9A9BCF` |
| ok / warn / bad / stale | green / amber (awaiting human approval) / terracotta / slate dashed | |

The ink blocks re-scope the tokens (`.rail, .question-strip, .inspector`), so badges, plates, meters and buttons inside them need no per-component overrides.

`#CE4E25` and `#7475AA` are below 4.5:1 on white, so they are used for fills, lines and charts; the darker `-fill` / `-ink` variants carry text.

Radii: controls 10px, panels 18px, pills 999px. Type: **Plus Jakarta Sans Variable** (UI) and **IBM Plex Mono** with `tabular-nums` (IDs, readings, IDR, hashes), both from `@fontsource`.

## Layout
- `.shell`: ink sidebar 248px with a white pill for the active item; 901–1279px an icon rail of 76px; ≤900px an off-canvas drawer, plus a bottom nav for technicians.
- `.topbar` 72px, no border: the page title at 1.45rem, a pill search (Ctrl/⌘+K), guide, settings, theme and notifications as round buttons.
- **Ruang kendali** (`.control-room`) is a 12-column bento grid:
  - row 1: the status band (`QuestionStrip`) across the full width — Ada apa? · Seberapa yakin? · Apa berikutnya? · Siapa bertindak?
  - row 2: the 3D map panel (8 columns), with the map's own actions, guide and part list stacked under the scene; the sticky Unit Inspector (4 columns) beside it. With nothing selected the inspector lists the units that need attention.
  - row 3: under the map, the machine list as a table (mesin · keadaan · dugaan · keyakinan model), then "Masalah yang berjalan" and "Pembelian yang berjalan" side by side with their steppers.
  - Below 1280px everything stacks; the status band becomes 2×2, then one column.
## Primitives (`components/ui.tsx`)
- `Badge` tones: `ok`, `warn`, `bad`, `info`, `acc` (insight), `run` (in progress, ink outline), `stale` (slate, dashed, hatched).
- `StateBadge`: stale, sensor fault, ML error and no data all use the `stale` tone, never green.
- `FreshnessTag`, `freshnessOf()`: fresh / stale / invalid / missing.
- `ConfidenceMeter`: violet bar, always with the disclaimer.
- `SourceTag`: model / aturan / teknisi.
- `HashBadge`: truncated SHA-256 snapshot with a copy button (PO detail).
- **Route** (`components/Route.tsx`): 3px stepper with a ringed current stop; `caseJourney()` Terdeteksi → Diagnosis → Keputusan → Tindakan → Selesai, `poJourney()` Draf → Approval → Disetujui → Dikirim → Diterima.
- `.plate`: mono ID tablet. `.tabs`: a pill segmented control. `.supplier-compare`: barang · kirim · tiba · total per supplier, with DEMO tags.
- `.citation-chip`: manual / verified-case source under an assistant reply.

## Interaction
- Ctrl/⌘+K command palette with arrow keys, Enter, Esc.
- Selection states are ink, not accent; focus rings are terracotta.
- Motion respects `prefers-reduced-motion`.

## Rules kept
- DEMO / simulasi labels on demo sessions, supplier catalogues, and PDFs.
- Chronological-split accuracy for `valve` and `accumulator` is never shown as validated.
- The 3D model (`hydraulic-unit.glb`) and its text-list fallback are unchanged.
- No gradient text, no emoji icons, no nested cards, no hero-metric template, no eyebrow labels above headings.
