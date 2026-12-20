# Facility overview redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the toy-like 3D machine map with a realistic overview: lite detailed-HPU machines, a concrete floor with painted zones, status beacons with floor glow, chip/card labels, a warmer room, and hover lift.

**Architecture:** A decimated GLB exported from the stage 6 Blender file replaces `hydraulic-unit.glb` in overview. Floor, zone decals, beacons and labels move out of `FacilityScene.tsx` into focused components with small pure helpers that carry the testable rules. New CSS lives in its own file so other people's uncommitted `styles.css` is never touched.

**Tech Stack:** Blender 5.3 (bpy, headless), React 18, React Three Fiber, drei 9.122, three 0.170, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-21-facility-overview-redesign-design.md`

## Global Constraints
- Edit only `frontend/` (plus these docs). Never stage `SessionGate.tsx`, `main.tsx`, `styles.css`, `baru.css`, `jalur.css`, `auth.css` or their tests.
- No Draco; GLB has no images and no extensions other than ones three's GLTFLoader handles without a worker.
- Lite model: same node origin/scale as the detailed model, at most 16,000 triangles, at most 450 KB.
- Reduced motion: no pulsing, no hover lift animation.
- Machine buttons keep `aria-label="<id>, <status label>"` and `aria-pressed`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
- A pump with no or unknown `location` gets a neutral bay with no zone label (not a crash, not "undefined").
- A pump in state `sensor`, `ml_error` or `tidak ada data` gets the chip, a steady (non-pulsing) beacon in its existing colour.
- Card text never shows `undefined`: no `label`/`stale_reason` falls back to the status label.
- Dark mode: floor, walls and decals use the dark palette (no white floor in dark mode).
- One pump only (columns floor of 2) still lays out with a bay, zone and label.

---

### Task 1: Lite HPU model
**Files:** Create `frontend/scripts/hpu/build_hpu_lite.py`, `frontend/public/models/hydraulic-unit-lite.glb`, `frontend/test/hpu-lite-asset.test.tsx`. Modify `frontend/src/components/FacilityScene.tsx` (`HydraulicUnit` URL).
**Produces:** `public/models/hydraulic-unit-lite.glb`; `HydraulicUnit` loads it.
- [ ] Test `hpu-lite-asset.test.tsx`: file starts with `glTF`; size ≤ 450 KB; `images` empty; no `KHR_draco_mesh_compression`; summed index count / 3 ≤ 16000; at least 6 materials.
- [ ] Run it: FAIL (file missing).
- [ ] Script: open `assets-src/hpu_stage6.blend`, take `HPU_Asset` meshes, apply a Decimate (collapse) per mesh to hit ≤ 15k tris total, export GLB (`export_apply=True`, no texcoords, selection only) to the lite path. Never saves the .blend.
- [ ] Run Blender, then the test: PASS. Point `HydraulicUnit` at the lite URL; position y stays 0.17.
- [ ] Commit.

### Task 2: Floor, zones and bays
**Files:** Create `frontend/src/components/FacilityFloor.tsx`, `frontend/test/facility-floor.test.ts`. Modify `FacilityScene.tsx`.
**Produces:** `zoneOf(location?: string | null): 'produksi' | 'fabrikasi' | 'gudang' | null`; `ZONE_LABEL: Record<zone, string>` (`Produksi`, `Fabrikasi`, `Gudang`); `<ConcreteFloor width depth dark />`; `<MachineBay zone dark dimmed />` (painted outline in zone colour, hazard stripe border, zone name painted on floor).
- [ ] Test: `zoneOf('Area Produksi A') === 'produksi'`, `zoneOf('GUDANG') === 'gudang'`, `zoneOf(undefined) === null`, `zoneOf('Lab') === null`.
- [ ] Run: FAIL. Implement; canvas textures for concrete (noise + joints every 2 m) and bay decal. Replace slab top, `FloorMarkings` and the coloured pad with these.
- [ ] Run tests: PASS. Commit.

### Task 3: Status beacon and floor glow
**Files:** Create `frontend/src/components/StatusBeacon.tsx`, `frontend/test/status-beacon.test.ts`. Modify `FacilityScene.tsx` (remove `StatusLight`, `StatusRing`, the pole).
**Produces:** `beaconStyle(state): { color: string; pulseHz: number }` — `kritis` 2 Hz, `waspada` 1 Hz, everything else 0; colours from the existing `colors` map; `<StatusBeacon state pulse dark selected hovered />` (lamp on a short mast on the unit + additive radial glow on the floor; selection/hover ring kept).
- [ ] Test: `beaconStyle('kritis').pulseHz === 2`, `beaconStyle('waspada').pulseHz === 1`, `beaconStyle('normal').pulseHz === 0`, `beaconStyle('sensor').pulseHz === 0`.
- [ ] Run: FAIL. Implement; pulse only when `pulse` prop is true (already false under reduced motion). Run: PASS. Commit.

### Task 4: Chip and card labels
**Files:** Create `frontend/src/components/MachineLabel.tsx`, `frontend/src/components/facility-overview.css`, `frontend/test/machine-label.test.tsx`. Modify `FacilityScene.tsx`.
**Produces:** `labelMode(state, hovered): 'chip' | 'card'` — card when hovered or state is `waspada`/`kritis`; `labelReason(status: PumpStatus): string` — `stale_reason` ?? `label` ?? status label; `<MachineLabel pump hovered dimmed active onSelect />` keeping the `unit-chip` button contract.
- [ ] Test: modes for normal/hovered/waspada; `labelReason({ state: 'kritis' })` is the kritis status label, never containing `undefined`; rendering the label for a `kritis` pump shows its reason and keeps `aria-label`.
- [ ] Run: FAIL. Implement. Run: PASS. Commit.

### Task 5: Room, light and hover lift
**Files:** Modify `FacilityScene.tsx`, `FactoryProps.tsx`.
- [ ] Walls 0.7 m tall with a darker skirting band; warm key light (`#fff1dc` light, `#c9d6ff`-ish cool fill in dark); dark-mode palette for floor/walls.
- [ ] Hover: the machine group eases up 0.06 and shows drei `<Outlines>` on the lite model; snaps without easing under reduced motion.
- [ ] `npx vitest run` and `npm run build` pass. Commit.

### Task 6: Visual check
- [ ] Temporary harness (six pumps across zones and states), Brave screenshots light/dark, hover, click → explode; no console errors. Delete the harness.
