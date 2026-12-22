"""HPU stage 1: foundation.

- Collections HPU_Asset / Studio_Env / Props / Lights.
- Fabricated 2.0 x 1.25 m skid (C-channel perimeter, cross members, fork
  pockets, deck plate, drip lip, lifting lugs, nameplate, earth boss) merged
  into part_reservoir_base.
- All 12 assemblies and 17 sensors ported from build_hydraulic_detailed.py with
  the same pivots as the shipped GLB, so the web explode view keeps working.
- Studio cyclorama, 3 area lights, front 3/4 camera; 1280x720 preview.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --python frontend/scripts/hpu/build_hpu_stage1.py
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402
from hpu_lib import M, add_box, add_cyl, add_bolt, add_fin, add_pipe, add_helix_spring, join_as  # noqa: E402

STAGE = 1
HALF_PI = math.pi / 2
X_AXIS = (0, HALF_PI, 0)   # cylinder axis along X
Y_AXIS = (HALF_PI, 0, 0)   # cylinder axis along Y

L.reset_scene()
M.init()
L.use_collection(L.ASSET_COL)


# ============================================================ skid
def build_skid():
    P = []
    LEN, WID, H = 2.0, 1.25, 0.16
    z0, z1 = 0.01, 0.17
    t, fl, ft = 0.008, 0.075, 0.010          # web, flange width, flange thickness
    pockets_x = (-0.45, 0.45)                 # fork pocket centres
    pw, ph, pz = 0.212, 0.092, 0.072          # pocket outer width/height, centre z
    pk_lo, pk_hi = pz - ph / 2, pz + ph / 2

    # Long side C-channels (y = +-), web split around the fork pocket openings.
    for s in (-1, 1):
        y = s * (WID / 2 - t / 2)
        cuts = sorted([(cx - pw / 2, cx + pw / 2) for cx in pockets_x])
        x = -LEN / 2
        for a, b in cuts + [(LEN / 2, LEN / 2)]:
            if a - x > 1e-4:
                P.append(add_box(((x + a) / 2, y, (z0 + z1) / 2), (a - x, t, H), M.BLUE))
            if b > a:
                P.append(add_box(((a + b) / 2, y, (z0 + pk_lo) / 2), (b - a, t, pk_lo - z0), M.BLUE))
                P.append(add_box(((a + b) / 2, y, (pk_hi + z1) / 2), (b - a, t, z1 - pk_hi), M.BLUE))
            x = b
        for zf in (z0 + ft / 2, z1 - ft / 2):
            P.append(add_box((0, s * (WID / 2 - fl / 2), zf), (LEN, fl, ft), M.BLUE))

    # End C-channels (x = +-).
    for s in (-1, 1):
        P.append(add_box((s * (LEN / 2 - t / 2), 0, (z0 + z1) / 2), (t, WID - 2 * t, H), M.BLUE))
        for zf in (z0 + ft / 2, z1 - ft / 2):
            P.append(add_box((s * (LEN / 2 - fl / 2), 0, zf), (fl, WID - 2 * fl, ft), M.BLUE))

    # Fork pockets: hollow rectangular tubes running across the skid (along Y).
    pt = 0.006
    for cx in pockets_x:
        P.append(add_box((cx, 0, pk_hi - pt / 2), (pw, WID, pt), M.BLUE))
        P.append(add_box((cx, 0, pk_lo + pt / 2), (pw, WID, pt), M.BLUE))
        for sx in (-1, 1):
            P.append(add_box((cx + sx * (pw / 2 - pt / 2), 0, pz), (pt, WID, ph), M.BLUE))

    # Cross members under the tank and the pump/valve end.
    for cx in (-0.85, -0.12, 0.75):
        P.append(add_box((cx, 0, 0.115), (0.06, WID - 2 * t, 0.09), M.BLUE))

    # Deck plate and drip-tray lip.
    P.append(add_box((0, 0, z1 - 0.003), (LEN - 0.016, WID - 0.016, 0.006), M.DECK))
    lip_h = 0.04
    for s in (-1, 1):
        P.append(add_box((0, s * (WID / 2 - 0.003), z1 + lip_h / 2), (LEN, 0.006, lip_h), M.BLUE))
        P.append(add_box((s * (LEN / 2 - 0.003), 0, z1 + lip_h / 2), (0.006, WID - 0.012, lip_h), M.BLUE))
    # Drain plug boss at the low corner.
    P.append(add_cyl((0.93, -0.628, 0.05), 0.018, 0.02, M.BRASS, Y_AXIS, verts=12))

    # Lifting lugs (rounded-top plates with an eye), safety yellow.
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * 0.90, sy * (WID / 2 - 0.03)
            P.append(add_box((x, y, z1 + 0.045), (0.12, 0.014, 0.09), M.YELLOW))
            P.append(add_cyl((x, y, z1 + 0.09), 0.06, 0.014, M.YELLOW, Y_AXIS, verts=24))
            P.append(add_cyl((x, y, z1 + 0.095), 0.022, 0.018, M.DARK, Y_AXIS, verts=16))

    # Nameplate and earthing boss on the front (-Y) web.
    P.append(add_box((0.20, -WID / 2 - 0.002, 0.095), (0.22, 0.004, 0.08), M.STEEL))
    P.append(add_box((0.20, -WID / 2 - 0.0045, 0.095), (0.20, 0.002, 0.012), M.DARK))
    P.append(add_cyl((-0.70, -WID / 2 - 0.008, 0.09), 0.016, 0.016, M.BRASS, Y_AXIS, verts=12))
    return P


# ============================================================ reservoir, cover, casing
base_parts = build_skid() + [
    add_box((-0.22, 0, 0.20), (1.36, 0.96, 0.06), M.BODY),
    add_box((-0.22, -0.45, 0.42), (1.36, 0.06, 0.46), M.BODY),
    add_box((-0.22, 0.45, 0.42), (1.36, 0.06, 0.46), M.BODY),
    add_box((-0.87, 0, 0.42), (0.06, 0.96, 0.46), M.BODY),
    add_box((0.43, 0, 0.42), (0.06, 0.96, 0.46), M.BODY),
    add_box((-0.22, 0, 0.36), (0.04, 0.82, 0.30), M.STEEL),
    add_cyl((-0.56, -0.22, 0.32), 0.085, 0.22, M.BRASS, X_AXIS, verts=16),
    add_cyl((0.18, 0.22, 0.34), 0.065, 0.20, M.STEEL, verts=16),
    add_box((-0.22, 0, 0.33), (1.22, 0.82, 0.22), M.OIL),
    add_box((-0.905, -0.26, 0.42), (0.03, 0.12, 0.30), M.STEEL),
    add_box((-0.92, -0.26, 0.40), (0.015, 0.06, 0.20), M.YELLOW),
]
join_as("part_reservoir_base", base_parts, (-0.2, 0, 0.35))

cover_parts = [
    add_box((-0.22, 0, 0.70), (1.42, 1.02, 0.07), M.BLUE),
    add_cyl((-0.75, 0.32, 0.78), 0.08, 0.10, M.YELLOW),
]
for bx in (-0.86, -0.22, 0.42):
    for by in (-0.44, 0.44):
        cover_parts.append(add_bolt((bx, by, 0.745)))
join_as("reservoir_cover", cover_parts, (-0.22, 0, 0.72))

join_as("casing_shell_left", [
    add_box((0.0, -0.58, 1.02), (1.76, 0.08, 0.62), M.SHELL),
    add_box((-0.84, -0.32, 1.02), (0.08, 0.56, 0.62), M.SHELL),
], (0.0, -0.52, 1.02))

join_as("casing_shell_right", [
    add_box((0.0, 0.58, 1.02), (1.76, 0.08, 0.62), M.SHELL),
    add_box((0.84, 0.32, 1.02), (0.08, 0.56, 0.62), M.SHELL),
], (0.0, 0.52, 1.02))

# ============================================================ motor, coupling
motor_parts = [
    add_cyl((-0.50, 0.0, 1.00), 0.21, 0.58, M.BLUE, X_AXIS, verts=32),
    add_cyl((-0.82, 0.0, 1.00), 0.18, 0.07, M.DARK, X_AXIS, verts=32),
    add_box((-0.52, 0.0, 1.24), (0.24, 0.22, 0.14), M.BLUE),
]
for fx in (-0.70, -0.60, -0.50, -0.40, -0.30):
    motor_parts.append(add_cyl((fx, 0.0, 1.00), 0.225, 0.02, M.STEEL, X_AXIS, verts=32))
join_as("part_motor", motor_parts, (-0.52, 0.0, 1.00))

coupling_parts = [
    add_cyl((-0.14, 0.0, 1.00), 0.11, 0.14, M.STEEL, X_AXIS),
    add_cyl((-0.14, 0.0, 1.00), 0.125, 0.04, M.DARK, X_AXIS),
]
for a in (0, HALF_PI, math.pi, 3 * HALF_PI):
    coupling_parts.append(add_bolt((-0.14, 0.125 * math.cos(a), 1.00 + 0.125 * math.sin(a)), X_AXIS))
join_as("part_coupling", coupling_parts, (-0.14, 0.0, 1.00))

# ============================================================ ML components
pump_parts = [
    add_cyl((0.06, 0.0, 1.00), 0.16, 0.26, M.STEEL, X_AXIS, verts=32),
    add_cyl((-0.07, 0.0, 1.00), 0.20, 0.035, M.DARK, X_AXIS, verts=32),
    add_cyl((0.19, 0.0, 1.00), 0.20, 0.035, M.DARK, X_AXIS, verts=32),
    add_cyl((0.06, 0.0, 1.00), 0.09, 0.16, M.BRASS, X_AXIS, verts=12),
    add_cyl((0.06, 0.0, 1.19), 0.05, 0.10, M.BRASS),
]
for i in range(6):
    a = i * math.pi / 3
    for fx in (-0.07, 0.19):
        pump_parts.append(add_bolt((fx, 0.17 * math.cos(a), 1.00 + 0.17 * math.sin(a)), X_AXIS))
join_as("comp_pump", pump_parts, (0.06, 0.0, 1.00))

valve_parts = [
    add_box((0.48, -0.05, 0.96), (0.44, 0.56, 0.24), M.STEEL),
    add_cyl((0.48, -0.20, 1.18), 0.065, 0.22, M.DARK),
    add_cyl((0.48, 0.05, 1.18), 0.065, 0.22, M.DARK),
    add_cyl((0.48, -0.20, 1.30), 0.072, 0.03, M.BLUE),
    add_cyl((0.48, 0.05, 1.30), 0.072, 0.03, M.BLUE),
    add_cyl((0.48, -0.05, 1.08), 0.028, 0.36, M.BRASS, Y_AXIS),
    add_helix_spring((0.48, -0.26, 1.08), 0.042, 0.12, 4, M.STEEL),
]
for bx in (0.30, 0.66):
    for by in (-0.28, 0.18):
        valve_parts.append(add_bolt((bx, by, 1.09)))
join_as("comp_valve", valve_parts, (0.48, -0.05, 1.02))

cooler_parts = [
    add_box((-0.18, 0.36, 0.94), (0.50, 0.26, 0.30), M.DARK),
    add_cyl((-0.44, 0.36, 1.02), 0.045, 0.08, M.BRASS, X_AXIS),
    add_cyl((0.08, 0.36, 0.86), 0.045, 0.08, M.BRASS, X_AXIS),
]
for i in range(11):
    cooler_parts.append(add_fin((-0.38 + i * 0.04, 0.36, 0.94)))
join_as("comp_cooler", cooler_parts, (-0.18, 0.36, 0.94))

join_as("comp_accumulator", [
    add_cyl((0.46, 0.36, 1.00), 0.15, 0.42, M.GLASS, verts=32),
    add_cyl((0.46, 0.36, 1.00), 0.095, 0.30, M.RUBBER, verts=32),
    add_cyl((0.46, 0.36, 1.24), 0.04, 0.07, M.BRASS),
    add_cyl((0.46, 0.36, 0.77), 0.16, 0.05, M.DARK, verts=32),
], (0.46, 0.36, 1.00))

# ============================================================ filter, piping
join_as("part_filter", [
    add_cyl((-0.58, -0.34, 0.92), 0.09, 0.24, M.YELLOW),
    add_box((-0.58, -0.34, 1.06), (0.20, 0.20, 0.07), M.STEEL),
], (-0.58, -0.34, 0.95))

join_as("part_piping", [
    add_pipe([(0.19, 0.0, 1.00), (0.30, 0.0, 1.00), (0.30, -0.05, 0.96)], 0.028, M.STEEL),
    add_pipe([(0.48, 0.18, 0.96), (0.46, 0.36, 0.79)], 0.025, M.RUBBER),
    add_pipe([(0.26, -0.05, 0.92), (0.08, 0.36, 0.86)], 0.025, M.RUBBER),
    add_pipe([(-0.44, 0.36, 1.02), (-0.58, -0.34, 1.06)], 0.024, M.RUBBER),
    add_pipe([(-0.58, -0.34, 0.80), (-0.07, 0.0, 0.92)], 0.026, M.STEEL),
], (0.0, 0.0, 0.95), bevel=0)


# ============================================================ sensors
def sensor(name, pos, mat, kind):
    x, y, z = pos
    if kind == "pressure":
        parts = [add_cyl((x, y, z), 0.038, 0.085, M.BRASS, verts=6),
                 add_cyl((x, y, z + 0.068), 0.054, 0.072, mat),
                 add_cyl((x, y, z + 0.108), 0.028, 0.022, M.DARK)]
    elif kind == "flow":
        parts = [add_box((x, y, z), (0.105, 0.105, 0.090), mat),
                 add_cyl((x, y, z + 0.062), 0.034, 0.045, M.STEEL),
                 add_cyl((x, y, z), 0.038, 0.135, M.BRASS, X_AXIS, verts=12)]
    elif kind == "temp":
        parts = [add_cyl((x, y, z), 0.024, 0.105, M.STEEL),
                 add_box((x, y, z + 0.068), (0.070, 0.070, 0.054), mat),
                 add_cyl((x, y, z + 0.030), 0.032, 0.022, M.BRASS, verts=6)]
    elif kind == "vib":
        parts = [add_box((x, y, z), (0.084, 0.084, 0.084), mat),
                 add_cyl((x, y, z + 0.062), 0.024, 0.045, M.BRASS)]
    else:
        parts = [add_box((x, y, z), (0.112, 0.084, 0.090), mat),
                 add_cyl((x, y, z + 0.062), 0.020, 0.038, M.YELLOW)]
    join_as(name, parts, pos, bevel=0.003)


SENSOR_LAYOUT = [
    ("sensor_PS1", (0.24, -0.02, 1.06), M.S_PRESS, "pressure"),
    ("sensor_PS2", (0.58, -0.18, 1.12), M.S_PRESS, "pressure"),
    ("sensor_PS3", (0.22, 0.18, 0.96), M.S_PRESS, "pressure"),
    ("sensor_PS4", (0.46, 0.24, 0.86), M.S_PRESS, "pressure"),
    ("sensor_PS5", (0.02, 0.36, 1.08), M.S_PRESS, "pressure"),
    ("sensor_PS6", (-0.42, -0.34, 1.10), M.S_PRESS, "pressure"),
    ("sensor_EPS1", (-0.52, 0.0, 1.35), M.S_VIB, "virtual"),
    ("sensor_FS1", (0.24, -0.14, 0.96), M.S_FLOW, "flow"),
    ("sensor_FS2", (-0.34, 0.36, 1.12), M.S_FLOW, "flow"),
    ("sensor_TS1", (-0.42, 0.30, 1.08), M.S_TEMP, "temp"),
    ("sensor_TS2", (0.08, 0.30, 0.94), M.S_TEMP, "temp"),
    ("sensor_TS3", (0.06, -0.16, 1.08), M.S_TEMP, "temp"),
    ("sensor_TS4", (-0.64, 0.12, 0.76), M.S_TEMP, "temp"),
    ("sensor_VS1", (0.06, 0.16, 1.08), M.S_VIB, "vib"),
    ("sensor_CE", (-0.18, 0.48, 1.12), M.S_VIRT, "virtual"),
    ("sensor_CP", (-0.06, 0.48, 1.12), M.S_VIRT, "virtual"),
    ("sensor_SE", (-0.52, -0.16, 1.24), M.S_VIRT, "virtual"),
]
for args in SENSOR_LAYOUT:
    sensor(*args)

# ============================================================ studio, save, render, report
L.build_studio()
blend = L.save_stage(STAGE)
L.render_preview(L.RENDERS / f"hpu_stage{STAGE}.png")
L.report(STAGE)
print(f"HPU_SAVED {blend}")
