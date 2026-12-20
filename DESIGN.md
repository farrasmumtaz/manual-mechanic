# DESIGN.md — ManualMechanic "Industrial"

<!-- impeccable:design-schema 1 -->

## Thesis
A restrained industrial control dashboard. Neutral canvas and white surfaces carry the data; ink is the primary action; terracotta appears only for critical states and the single next-step CTA; slate-violet marks model and analytics output. Stale, invalid and missing data are drawn in neutral slate with a dashed edge so they never read as normal.

Mode: **Operate**. Precision and scanability come before expression.

## Tokens (`frontend/src/industrial.css`)
| Role | Light | Dark |
|---|---|---|
| `--bg` canvas | `#F5F6F7` | `#0E0C0C` |
| `--surface` | `#FFFFFF` | `#171414` |
| `--border` / `--border-strong` | `#DBDCDE` / `#BAC0C8` | `#2C2726` / `#433D3B` |
| `--text` | `#090606` | `#F3F1EF` |
| `--muted` | `#5B4745` warm neutral | `#C7BBB8` |
| `--primary` (buttons) | `#090606` ink | `#F3F1EF` |
| `--accent` (critical, next-step CTA) | `#CE4E25` fill; `--accent-fill #B9441F` behind white text; `--accent-ink #B03F1A` for text | `#E0663D` |
| `--insight` (ML / analytics) | `#7475AA`; `--insight-ink #5A5B91` for text | `#9A9BCF` |
| ok / warn / bad / stale | green / amber (awaiting human approval) / terracotta / slate dashed | |

`#CE4E25` and `#7475AA` are below 4.5:1 on white, so they are used for fills, lines and charts; the darker `-fill` / `-ink` variants carry text.

Component lines: `--line-pump #3F5C8C` · `--line-valve #7475AA` · `--line-cooler #3D7F86` · `--line-accumulator #8C4A5E`.

Type: **Inter Variable** (UI) and **IBM Plex Mono** with `tabular-nums` (IDs, readings, IDR, hashes), both from `@fontsource`.

## Layout
- `.shell`: left rail 232px; 901–1279px an icon rail of 64px; ≤900px an off-canvas drawer, plus a bottom nav for technicians.
- `.topbar` 56px: page title, Ctrl/⌘+K palette trigger, guide, settings, theme, notifications.
- Content `.page`: max 1600px, 24px gutters (16px on phones).
- **Ruang kendali** (`.control-room`): the four-question strip across the top (`QuestionStrip`: Ada apa? · Seberapa yakin? · Apa berikutnya? · Siapa bertindak?), then the 3D map and a 400px sticky side column. Selecting a unit opens the **Unit Inspector** (`UnitInspector`) at the top of that column: state, freshness, suspected fault, source, model confidence with "bukan persentase kerusakan", four sensor sparklines against nominal, and the next-step CTA. Below 1200px the columns stack; the strip becomes 2×2, then one column.

## Primitives (`components/ui.tsx`)
- `Badge` tones: `ok`, `warn`, `bad`, `info`, `acc` (insight), `run` (in progress, ink outline), `stale` (slate, dashed, hatched).
- `StateBadge`: stale, sensor fault, ML error and no data all use the `stale` tone, never green.
- `FreshnessTag`, `freshnessOf()`: fresh / stale / invalid / missing.
- `ConfidenceMeter`: violet bar, always with the disclaimer.
- `SourceTag`: model / aturan / teknisi.
- `HashBadge`: truncated SHA-256 snapshot with a copy button (PO detail).
- **Route** (`components/Route.tsx`): thin 2px stepper; `caseJourney()` Terdeteksi → Diagnosis → Keputusan → Tindakan → Selesai, `poJourney()` Draf → Approval → Disetujui → Dikirim → Diterima.
- `.plate`: mono ID tablet. `.tabs`: filter chips. `.supplier-compare`: barang · kirim · tiba · total per supplier, with DEMO tags.
- `.citation-chip`: manual / verified-case source under an assistant reply.

## Interaction
- Ctrl/⌘+K command palette with arrow keys, Enter, Esc.
- Selection states are ink, not accent; focus rings are terracotta.
- Motion respects `prefers-reduced-motion`.

## Rules kept
- DEMO / simulasi labels on demo sessions, supplier catalogues, and PDFs.
- Chronological-split accuracy for `valve` and `accumulator` is never shown as validated.
- The 3D model (`hydraulic-unit.glb`) and its text-list fallback are unchanged.
- No gradient text, no emoji icons, no nested cards, no hero-metric template.
