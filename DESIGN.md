# DESIGN.md — ManualMechanic "Plant Console"

<!-- impeccable:design-schema 1 -->

## Thesis
Drawn after the user's industrial dashboard reference (Vektora-style predictive maintenance). A white and blue canvas (the product's original blue), translucent light cards with white tiles inside, the 3D machine as the hero with large readings floating beside it, a floating icon menu, and Poppins throughout. Blue marks the next-step action, the active menu, model output and the first sensor series; sky blue is the second series. Red, amber and green are kept for machine status only. Stale, invalid and missing data are slate with a dashed edge, so they never read as normal.

Mode: **Operate**. Precision and scanability come before expression.

## Tokens (`frontend/src/industrial.css`)
| Role | Light | Dark |
|---|---|---|
| `--bg` canvas | `#EAF0F9` | `#0F1319` |
| `--card` (translucent card) | `rgba(248,251,255,.90)` | `rgba(25,30,39,.88)` |
| `--surface` (tiles inside cards) | `#FFFFFF` | `#212835` |
| `--glass` (unit card over the scene) | `rgba(248,251,255,.84)` + blur | `rgba(25,30,39,.84)` |
| `--text` / `--muted` / `--faint` | `#101828` / `#475467` / `#667085` | `#EEF2F8` / `#A5AFBF` / `#8691A3` |
| `--primary`, `--accent-fill` (buttons, active menu) | `#1D4ED8` | `#2563EB` |
| `--accent` (logo, flow marker, series A) | `#1D4ED8` | `#5B8DF7` |
| `--series-b` (second sensor series) | `#2E9BD6` | `#7CD0F2` |
| `--insight` (model output) | `#2563EB`; `--insight-ink #1D4ED8` for text | `#5B8DF7` |
| ok / warn / bad / stale | green / amber (awaiting a human decision) / red / slate dashed | |

Destructive buttons (`.btn.danger`) are red `#C2301E`, never blue.

Radii: controls and pills 999px, tiles 14–16px, cards 24px. Type: **Poppins** 300/400/500/600/700 from `@fontsource/poppins`, with tabular figures; big readings use weight 300. IBM Plex Mono only for code and hashes.

## Layout
- `.shell`: a 92px column holding a floating pill of 44px round icon buttons (active = blue). On hover or keyboard focus the pill widens to 232px over the page and shows each menu name; nothing below it moves. ≤900px an off-canvas drawer with labels, plus a bottom nav for technicians.
- `.topbar` 84px, transparent: blue logo tile, page title at 1.75rem, pill search (Ctrl/⌘+K), guide, round settings, theme and notification buttons, and the account photo (`AccountMenu`), which opens the profile pages, dark mode, the guide and sign-out. On phones the theme button is left to that menu.
- **Profil** (`/profile`, `/profile/appearance`, `/profile/security`): a card with the photo, name, role and section menu beside the chosen section. Clicking the photo, there or in the account menu, opens the popup to change or remove it (`PhotoButton`). The photo is cropped to 320px in the browser and kept in `localStorage` per username (`src/avatar.ts`), because the server has no field for it yet.
- **Ruang kendali** (`.control-room`): one full-width column — the map, the card deck, the machine table, then the running lists.
  - First, `.cr-hero`, across the page and about one screen tall: the FacilityMap markup is flattened (`display: contents`) into a grid so the scene can carry overlays: two large readings (`HeroReadouts`) at its top corners, the round map controls at the right edge (in a row under the scene below 1281px, with the unit card under them), previous/next machine arrows (`MachineSwitcher`) at the bottom centre, the view turns sideways and up or down by drag or button, clicking a part or sensor shows it alone (button, empty space or the panel's close brings the rest back; hover changes nothing), and the unit card (`UnitInspector`) at the bottom left — the selected unit, or the most urgent one when nothing is selected. The map's own actions, guide and part list sit in a card under the scene.
  - Next, `ControlDeck` in two columns: **Ringkasan mesin** (kritis / waspada / data bermasalah tiles, share of normal units, a line per sensor for the focus unit's last readings, each on its own scale, with the value shown on hover, touch or arrow keys), **Alur masalah** (the most urgent case on a five-stage flow with a blue marker, who acts next, "Buka C-…"), **Pemantauan** (open cases with chips), **Dugaan model** (the unit ID large, the guess, a dot meter filled to the confidence, and the "bukan persentase kerusakan" sentence).
  - Last, `ControlSide`: the machine table, then the running cases and purchases.
  - In the exploded view above 1280px the scene is inset so its labels never sit under the unit card, the readings or the map buttons.
  - Three rooms stand outside the machine floor (`FacilityZones`): the warehouse along the back edge, the supervisor and owner offices along the left edge, open side towards the machines. They fade out with the rest of the plant in the exploded view and never catch a click. Their names (`Gudang`, `R. Supervisor`, `R. Owner`) move the camera to the room and then show links to its pages, limited to the pages the role may open. In dark mode the rooms are dimmed so the machines stay the brightest thing on the map. Below a 700px canvas the overview frames the machine floor only and the rooms run off the edges.
  - The map draws a machine with stale data grey, as "Data lama", whatever its last state was (`mapPump`).
  - Below 1280px the summary and flow cards take the full width; below 900px the unit card leaves the scene and follows it.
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
- Language: Indonesia, English, 中文, 日本語, Español, Français, Deutsch or Italiano, chosen in the settings menu and on the sign-in page. Write UI text in Indonesian in the components and add its translation to every file in `frontend/src/i18n/`; the i18n test fails on a missing entry. Text from the backend stays as written.
- Ctrl/⌘+K command palette with arrow keys, Enter, Esc.
- Selection states are ink, not accent; focus rings are terracotta.
- Motion respects `prefers-reduced-motion`.

## Rules kept
- DEMO / simulasi labels on demo sessions, supplier catalogues, and PDFs.
- Chronological-split accuracy for `valve` and `accumulator` is never shown as validated.
- The 3D model (`hydraulic-unit.glb`) and its text-list fallback are unchanged.
- No gradient text, no emoji icons, no nested cards, no hero-metric template, no eyebrow labels above headings.
