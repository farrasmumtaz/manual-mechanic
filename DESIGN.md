# DESIGN.md — ManualMechanic "Plant Console"

<!-- impeccable:design-schema 1 -->

## Thesis
Drawn after the user's industrial dashboard reference (Vektora-style predictive maintenance). A soft grey canvas, translucent light cards with white tiles inside, the 3D machine as the hero with large readings floating beside it, a floating icon menu, and Poppins throughout. Orange marks critical states, the one next-step action and the first sensor series. Blue marks model output and the second series. Stale, invalid and missing data are slate with a dashed edge, so they never read as normal.

Mode: **Operate**. Precision and scanability come before expression.

## Tokens (`frontend/src/industrial.css`)
| Role | Light | Dark |
|---|---|---|
| `--bg` canvas | `#DCDEE1` | `#111214` |
| `--card` (translucent card) / `--card-line` | `rgba(243,244,246,.86)` / white 85% | `rgba(30,31,34,.88)` |
| `--surface` (tiles inside cards) | `#FFFFFF` | `#26272B` |
| `--glass` (unit card over the scene) | `rgba(246,247,248,.80)` + blur | `rgba(30,31,34,.82)` |
| `--text` / `--muted` / `--faint` | `#141414` / `#62676D` / `#7E838A` | `#F2F2F3` / `#A9AEB4` / `#8A8F95` |
| `--primary` (buttons, active menu) | `#141414` | `#F2F2F3` |
| `--accent` (critical, next step, series A, logo) | `#F47A1F`; `--accent-fill #C9580F` behind white text; `--accent-ink #B34D0B` for text | `#FF8A33` |
| `--insight` (model output, series B) | `#3F7FE8`; `--insight-ink #2B63C4` for text | `#6E9CF0` |
| ok / warn / bad / stale | green / amber (awaiting a human decision) / red / slate dashed | |

`#F47A1F` is 2.7:1 on white, so it is used only for dots, markers, the logo and fills behind no text; buttons use `--accent-fill`.

Radii: controls and pills 999px, tiles 14–16px, cards 24px. Type: **Poppins** 300/400/500/600/700 from `@fontsource/poppins`, with tabular figures; big readings use weight 300. IBM Plex Mono only for code and hashes.

## Layout
- `.shell`: a 92px column holding a floating pill of 44px round icon buttons (label in `title` and a visually hidden span; active = ink circle). ≤900px an off-canvas drawer with labels, plus a bottom nav for technicians.
- `.topbar` 84px, transparent: orange logo tile, page title at 1.75rem, pill search (Ctrl/⌘+K), guide, and round settings, theme and notification buttons.
- **Ruang kendali** (`.control-room`): two columns, then a full-width board.
  - Left, `.cr-hero`: the FacilityMap markup is flattened (`display: contents`) into a grid so the scene can carry overlays: two large readings (`HeroReadouts`) at its top corners, the round map controls at the right edge, and the unit card (`UnitInspector`) at the bottom left — the selected unit, or the most urgent one when nothing is selected. The map's own actions, guide and part list sit in a card under the scene.
  - Right, `ControlDeck`: **Ringkasan mesin** (kritis / waspada / data bermasalah tiles, share of normal units, a dot chart of the focus unit's last readings), **Alur masalah** (the most urgent case on a five-stage flow with an orange marker, who acts next, "Buka C-…"), **Pemantauan** (open cases with chips), **Dugaan model** (the unit ID large, the guess, a dot meter filled to the confidence, and the "bukan persentase kerusakan" sentence).
  - Below: the machine table and the running cases and purchases (`ControlSide`).
  - Below 1280px the columns stack; below 900px the unit card leaves the scene and follows it.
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
