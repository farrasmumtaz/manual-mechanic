# Facility overview redesign (3D machine map)

## Intent
The supervisor sees the factory floor at a glance: which machine has a problem and where it is. The view must look
professional and match the detailed HPU model, instead of the current toy-like look. Approved by the user on 2026-12-21.

## Goals
- Every machine in overview uses a lightweight version of the detailed HPU model, so clicking no longer swaps a simple
  model for a detailed one.
- Concrete floor with joints; zones (Produksi, Fabrikasi, Gudang) painted on the floor as outlined areas with the zone name;
  a yellow-black safety border around each machine bay.
- Status: a beacon lamp on each machine plus a glow on the floor around it. Normal is calm green; waspada (yellow) and
  kritis (red) pulse. Other states (sensor, ml_error, tidak ada data) keep their existing colours.
- Labels: a small chip (name + status icon) by default; the full card (name, status, short reason) on hover, and always
  for problem machines.
- Room: half-height walls, a pipe rack along one wall, shelves and drums at the edges; warm overhead light, soft shadows,
  a darker variant in dark mode.
- Same isometric camera. Hover lifts and outlines the machine; click runs the existing explode transition.

## Non-goals
- No change to the explode/close animation, the detailed exploded view, the data or the backend.
- No new controls; zoom, rotate, pan and reset keep working as now.

## Anti-goals
- Slower first load or a janky overview on a mid-range laptop (keep the overview model small; the detailed GLB is already
  preloaded).
- Labels covering machines again.
- Anything that breaks the existing tests' contract (machine buttons, labels, keyboard access).

## Constraints
- Frontend only (`frontend/`). React Three Fiber, orthographic camera, Meshopt GLB, no Draco (CSP).
- Do not touch other people's uncommitted files (SessionGate.tsx, main.tsx, the CSS files, auth.css, their tests).
- Reduced-motion: no pulsing, no hover lift animation.

## Approaches
1. **Lightweight GLB exported from the Blender stage file (chosen).** Decimate the detailed HPU in Blender into a
   `hydraulic-unit-lite.glb` (~10-15k tris, same origin and scale), used for every overview machine. Matches the detailed
   look; one extra small file.
2. Reuse the detailed GLB for every machine. No new asset, but 6 x 62k tris and 18 materials per machine in overview is
   heavy and hurts the anti-goal on load/perf.
3. Keep the simple model and only restyle the room. Cheapest, but the click still swaps models and the machines still look
   unlike the detailed view, which is the main complaint.

## Left to the builder
Exact decimation ratio, colours within the existing palette, chip/card CSS, the shape of the beacon and glow, prop
placement, and where the zone name sits in each zone.
