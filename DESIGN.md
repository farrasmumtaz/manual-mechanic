# DESIGN.md — ManualMechanic "Jalur"

<!-- impeccable:design-schema 1 -->

## Thesis
Every case is a train on a line. The interface borrows the language of a commuter-rail network map: thick route lines, white station rings, one hue per component line. A case, a purchase order, and the navigation itself are all drawn as routes with stations.

Mode: **Operate**. Precision and scanability come before expression.

## Tokens (`frontend/src/jalur.css`)
| Role | Light | Dark |
|---|---|---|
| `--bg` ground | `#e9ece7` cool paper | deep blue-grey |
| `--surface` | `#fbfbf8` | raised dark |
| `--text` | `#15191d` | near-white |
| `--accent` | `#2338b8` ultramarine | lighter ultramarine |
| ok / warn / bad | green / amber / red sets (`--ok`, `--warn`, `--bad`, plus `-line` variants) | |

Component lines (case routes are coloured by fault):
`--line-pump #1f5fbf` · `--line-valve #8a3fb0` · `--line-cooler #0b8f9c` · `--line-accumulator #c2367a`.

Type: **Overpass** (UI) and **Overpass Mono** (ids, numbers, plates). Both are self-hosted variable woff2 files in `frontend/src/assets/fonts/`.

## Layout
- `.shell`: a left **rail** (236px) drawn as a line with stations, plus the main column. Below 900px the rail becomes an off-canvas drawer.
- `.topbar`: page title, a command-palette trigger (Ctrl/⌘+K), agent settings, theme, and notifications.
- **Ruang kendali** (`.control-room`): the 3D facility map on the left; on the right a 400px sticky column with **Papan Unit**, **Jalur Kasus**, and **Jalur Pengadaan**. Below 1200px the columns stack.

## Primitives
- **Route** (`components/Route.tsx`): an `<ol>` of stations with a fill track. Station states are `done`, `now` (pulses), `waiting` (amber), and `blocked` (red). `caseJourney()` maps a case status onto Terdeteksi → Diagnosis → Keputusan → Tindakan → Selesai. `poJourney()` maps a PO onto Draf → Approval → Disetujui → Dikirim → Diterima.
- **Plate**: a dark mono tablet for ids (Pump-02, C-0001, PO numbers).
- **Board row**: a status lane colour, plate, name with the suspected fault, and the state badge plus model confidence. Rows are reranked by urgency with a FLIP slide. A row whose state changed holds an amber halo until it is hovered or focused.

## Interaction
- Ctrl/⌘+K command palette: pages, units, cases, and commands (theme, LLM mode), driven by arrow keys, Enter, and Esc.
- Board: click selects the unit on the map; double-click or Enter opens the unit detail.
- Motion respects `prefers-reduced-motion`.

## Bans kept
No gradient text, no one-sided accent bars, no emoji icons (all icons are drawn SVG), no nested cards, no hero-metric template.
