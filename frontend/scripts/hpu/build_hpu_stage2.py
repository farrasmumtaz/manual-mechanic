"""HPU stage 2: mechanical shapes (clay preview).

Opens hpu_stage1.blend (left untouched) and rebuilds the mesh of every
contract object in place: same 29 names, same pivots, same collections.
Materials stay assigned for stage 6; the preview uses a view-layer clay
override that is cleared again before the .blend is saved.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage2.py
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402
from hpu_lib import M, add_box  # noqa: E402
from hpu_shapes import (  # noqa: E402
    HALF_PI, Surfaces, bolt_circle, box_rot, cone, cyl, cyl_between, ferrule, gear, helix,
    hexn, hose, lathe, replace_mesh, rigid_pipe, ring, torus,
)

STAGE = 2
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage1.blend"))
M.init()
L.use_collection(L.ASSET_COL)
B = add_box  # short alias


# ======================================================================= skid + reservoir
def skid():
    P = []
    LEN, WID, H = 2.0, 1.25, 0.16
    z0, z1 = 0.01, 0.17
    t, fl, ft = 0.008, 0.075, 0.010
    pockets_x = (-0.45, 0.45)
    pw, ph, pz = 0.212, 0.092, 0.072
    lo, hi = pz - ph / 2, pz + ph / 2
    for s in (-1, 1):
        y = s * (WID / 2 - t / 2)
        x = -LEN / 2
        for a, b in [(cx - pw / 2, cx + pw / 2) for cx in pockets_x] + [(LEN / 2, LEN / 2)]:
            if a - x > 1e-4:
                P.append(B(((x + a) / 2, y, (z0 + z1) / 2), (a - x, t, H), M.BLUE))
            if b > a:
                P.append(B(((a + b) / 2, y, (z0 + lo) / 2), (b - a, t, lo - z0), M.BLUE))
                P.append(B(((a + b) / 2, y, (hi + z1) / 2), (b - a, t, z1 - hi), M.BLUE))
            x = b
        for zf in (z0 + ft / 2, z1 - ft / 2):
            P.append(B((0, s * (WID / 2 - fl / 2), zf), (LEN, fl, ft), M.BLUE))
    for s in (-1, 1):
        P.append(B((s * (LEN / 2 - t / 2), 0, (z0 + z1) / 2), (t, WID - 2 * t, H), M.BLUE))
        for zf in (z0 + ft / 2, z1 - ft / 2):
            P.append(B((s * (LEN / 2 - fl / 2), 0, zf), (fl, WID - 2 * fl, ft), M.BLUE))
    pt = 0.006
    for cx in pockets_x:  # fork pockets: open-ended rectangular tubes
        P.append(B((cx, 0, hi - pt / 2), (pw, WID, pt), M.BLUE))
        P.append(B((cx, 0, lo + pt / 2), (pw, WID, pt), M.BLUE))
        for sx in (-1, 1):
            P.append(B((cx + sx * (pw / 2 - pt / 2), 0, pz), (pt, WID, ph), M.BLUE))
    for cx in (-0.85, -0.12, 0.75):
        P.append(B((cx, 0, 0.115), (0.06, WID - 2 * t, 0.09), M.BLUE))
    P.append(B((0, 0, z1 - 0.003), (LEN - 0.016, WID - 0.016, 0.006), M.DECK))
    for s in (-1, 1):  # drip lip
        P.append(B((0, s * (WID / 2 - 0.003), z1 + 0.02), (LEN, 0.006, 0.04), M.BLUE))
        P.append(B((s * (LEN / 2 - 0.003), 0, z1 + 0.02), (0.006, WID - 0.012, 0.04), M.BLUE))
    # Corner mounting pads: anchor plates off the end channels, gusset + anchor nut.
    for sx in (-1, 1):
        for sy in (-1, 1):
            x, y = sx * (LEN / 2 + 0.055), sy * (WID / 2 - 0.10)
            P.append(B((x, y, z0 + 0.008), (0.11, 0.16, 0.016), M.BLUE))
            P.append(B((sx * (LEN / 2 + 0.03), y, z0 + 0.06), (0.06, 0.012, 0.09), M.BLUE))
            P.append(hexn((sx * (LEN / 2 + 0.075), y + sy * 0.04, z0 + 0.024), 0.014, 0.014))
            P.append(cyl((sx * (LEN / 2 + 0.075), y + sy * 0.04, z0 + 0.04), 0.008, 0.03, M.STEEL, verts=10))
    for sx in (-1, 1):  # lifting lugs
        for sy in (-1, 1):
            x, y = sx * 0.90, sy * (WID / 2 - 0.03)
            P.append(B((x, y, z1 + 0.045), (0.12, 0.014, 0.09), M.YELLOW))
            P.append(cyl((x, y, z1 + 0.09), 0.06, 0.014, M.YELLOW, 'Y'))
            P.append(cyl((x, y, z1 + 0.095), 0.022, 0.018, M.DARK, 'Y', 16))
    P.append(B((0.20, -WID / 2 - 0.002, 0.095), (0.22, 0.004, 0.08), M.STEEL))
    P.append(B((0.20, -WID / 2 - 0.0045, 0.095), (0.20, 0.002, 0.012), M.DARK))
    P.append(cyl((-0.70, -WID / 2 - 0.008, 0.09), 0.016, 0.016, M.BRASS, 'Y', 12))
    P.append(cyl((0.93, -0.628, 0.05), 0.018, 0.02, M.BRASS, 'Y', 12))
    return P


def reservoir():
    P = []
    # Hollow tank: floor + four walls, top rim flange.
    P.append(B((-0.22, 0, 0.20), (1.36, 0.96, 0.06), M.BODY))
    P.append(B((-0.22, -0.45, 0.42), (1.36, 0.06, 0.46), M.BODY))
    P.append(B((-0.22, 0.45, 0.42), (1.36, 0.06, 0.46), M.BODY))
    P.append(B((-0.87, 0, 0.42), (0.06, 0.84, 0.46), M.BODY))
    P.append(B((0.43, 0, 0.42), (0.06, 0.84, 0.46), M.BODY))
    for s in (-1, 1):
        P.append(B((-0.22, s * 0.49, 0.6525), (1.40, 0.04, 0.025), M.BODY))
        P.append(B((-0.22 + s * 0.68, 0, 0.6525), (0.04, 1.02, 0.025), M.BODY))
    # Baffle plate with a low flow window.
    P.append(B((-0.22, 0, 0.455), (0.012, 0.82, 0.11), M.STEEL))
    for s in (-1, 1):
        P.append(B((-0.22, s * 0.265, 0.315), (0.012, 0.29, 0.17), M.STEEL))
    # Brass suction strainer (ribbed cage, end cap, threaded neck).
    P.append(cyl((-0.56, -0.22, 0.32), 0.062, 0.22, M.BRASS, 'X', 20))
    for i in range(6):
        P.append(ring((-0.655 + i * 0.038, -0.22, 0.32), 0.08, 0.06, 0.008, M.BRASS, 'X', 20))
    P.append(cyl((-0.675, -0.22, 0.32), 0.075, 0.012, M.BRASS, 'X', 20))
    P.append(hexn((-0.44, -0.22, 0.32), 0.045, 0.03, M.BRASS, 'X'))
    # Return diffuser: banded tube with conical tip.
    P.append(cyl((0.18, 0.22, 0.36), 0.05, 0.16, M.STEEL, verts=20))
    for z in (0.30, 0.35, 0.40):
        P.append(ring((0.18, 0.22, z), 0.056, 0.048, 0.008, M.STEEL, 'Z', 20))
    P.append(cone((0.18, 0.22, 0.26), 0.012, 0.05, 0.04, M.STEEL, verts=20))
    P.append(hexn((0.18, 0.22, 0.455), 0.04, 0.03, M.STEEL))
    # Oil volume.
    P.append(B((-0.22, 0, 0.33), (1.22, 0.82, 0.22), M.OIL))
    # Sight glass: bolted frame, recessed glass, level marks.
    fx = -0.91
    for dy, dz, w, h in ((0, 0.14, 0.12, 0.02), (0, -0.14, 0.12, 0.02), (-0.05, 0, 0.02, 0.26), (0.05, 0, 0.02, 0.26)):
        P.append(B((fx, -0.26 + dy, 0.42 + dz), (0.02, w, h), M.STEEL))
    P.append(B((fx + 0.004, -0.26, 0.42), (0.006, 0.08, 0.26), M.YELLOW))
    for z in (0.33, 0.42, 0.51):
        P.append(B((fx - 0.007, -0.26, z), (0.004, 0.10, 0.004), M.DARK))
    for z in (0.56, 0.28):
        P.append(hexn((fx - 0.012, -0.26, z), 0.016, 0.014, M.STEEL, 'X'))
    # Drain ball valve at the low end of the -X wall.
    P.append(cyl((-0.93, 0.30, 0.26), 0.022, 0.05, M.BRASS, 'X', 16))
    P.append(hexn((-0.965, 0.30, 0.26), 0.03, 0.03, M.BRASS, 'X'))
    P.append(cyl((-0.965, 0.30, 0.29), 0.008, 0.04, M.STEEL, verts=8))
    P.append(B((-0.965, 0.34, 0.31), (0.018, 0.09, 0.008), M.YELLOW))
    # Front clean-out cover with bolts.
    P.append(B((-0.30, -0.485, 0.40), (0.40, 0.012, 0.24), M.BODY))
    for i in range(4):
        for z in (0.30, 0.50):
            P.append(hexn((-0.46 + i * 0.107, -0.495, z), 0.012, 0.012, M.STEEL, 'Y'))
    return P


replace_mesh("part_reservoir_base", skid() + reservoir())

# ======================================================================= cover + casing
cover = [B((-0.22, 0, 0.70), (1.42, 1.02, 0.07), M.BLUE)]
for i in range(5):
    for s in (-1, 1):
        cover.append(hexn((-0.88 + i * 0.33, s * 0.475, 0.741), 0.014, 0.012))
for s in (-1, 1):
    cover.append(hexn((-0.22 + s * 0.68, 0.0, 0.741), 0.014, 0.012))
# Raised inspection hatch.
cover.append(B((-0.10, -0.30, 0.741), (0.30, 0.22, 0.012), M.BLUE))
for x in (-0.23, 0.03):
    for y in (-0.39, -0.21):
        cover.append(hexn((x, y, 0.75), 0.011, 0.01))
# Oil filler / breather cap.
cover.append(cyl((-0.75, 0.32, 0.755), 0.042, 0.04, M.STEEL, verts=20))
cover.append(cyl((-0.75, 0.32, 0.79), 0.075, 0.04, M.YELLOW, verts=24))
for i in range(12):
    a = i * math.pi / 6
    cover.append(B((-0.75 + 0.077 * math.cos(a), 0.32 + 0.077 * math.sin(a), 0.79), (0.012, 0.012, 0.036), M.YELLOW))
cover.append(cone((-0.75, 0.32, 0.822), 0.07, 0.03, 0.025, M.YELLOW, verts=24))
# Penetration collars for the suction, return and TS4 lines.
for x, y in ((0.06, 0.18), (-0.42, -0.34), (-0.64, 0.12)):
    cover.append(cyl((x, y, 0.745), 0.045, 0.02, M.STEEL, verts=20))
replace_mesh("reservoir_cover", cover)


def casing(side):
    """Open tube-frame guard with lower louvers (shell halves)."""
    s = side
    y = s * 0.58
    P = []
    for x in (-0.86, 0.0, 0.86):
        P.append(B((x, y, 1.02), (0.04, 0.04, 0.62), M.SHELL))
    for z in (0.73, 1.31):
        P.append(B((0, y, z), (1.76, 0.04, 0.04), M.SHELL))
    P.append(B((0, y, 0.92), (1.72, 0.03, 0.03), M.SHELL))
    for i in range(4):  # louvers
        P.append(box_rot((0, y - s * 0.004, 0.77 + i * 0.04), (1.68, 0.006, 0.045), M.SHELL, (s * math.radians(35), 0, 0)))
    # End frame (x = -0.84 for the left half, +0.84 for the right).
    ex = -0.84 if s < 0 else 0.84
    for yy in (s * 0.04, s * 0.32):
        P.append(B((ex, yy, 1.02), (0.04, 0.04, 0.62), M.SHELL))
    for z in (0.73, 0.92, 1.31):
        P.append(B((ex, s * 0.31, z), (0.04, 0.56, 0.04 if z != 0.92 else 0.03), M.SHELL))
    for i in range(4):
        P.append(box_rot((ex, s * 0.31, 0.77 + i * 0.04), (0.006, 0.52, 0.045), M.SHELL, (0, -s * math.radians(35), 0)))
    # Corner gussets and quarter-turn latches.
    for x in (-0.86, 0.86):
        P.append(cyl((x, y - s * 0.022, 1.20), 0.014, 0.012, M.DARK, 'Y', 12))
    return P


replace_mesh("casing_shell_left", casing(-1))
replace_mesh("casing_shell_right", casing(1))

# ======================================================================= motor + coupling
motor = [
    cyl((-0.51, 0, 1.0), 0.185, 0.50, M.BLUE, 'X', 40),                 # stator frame
    cone((-0.24, 0, 1.0), 0.185, 0.11, 0.04, M.BLUE, 'X', 40),          # drive-end shield
    cyl((-0.21, 0, 1.0), 0.07, 0.02, M.DARK, 'X', 24),                  # bearing cap
    cyl((-0.185, 0, 1.0), 0.024, 0.05, M.STEEL, 'X', 16),               # shaft
    cyl((-0.775, 0, 1.0), 0.19, 0.03, M.BLUE, 'X', 40),                 # non-drive shield
    ring((-0.835, 0, 1.0), 0.205, 0.193, 0.09, M.DARK, 'X', 40),        # fan cowl
]
for ro, ri in ((0.193, 0.17), (0.13, 0.11), (0.07, 0.05)):            # cowl grille rings
    motor.append(ring((-0.878, 0, 1.0), ro, ri, 0.006, M.DARK, 'X', 32))
motor.append(cyl((-0.878, 0, 1.0), 0.03, 0.008, M.DARK, 'X', 16))
for a in (0, HALF_PI):
    motor.append(box_rot((-0.878, 0, 1.0), (0.006, 0.38, 0.014), M.DARK, (a, 0, 0)))
for i in range(28):                                                    # axial cooling fins
    a = 2 * math.pi * i / 28
    deg = math.degrees(a) % 360
    if 245 < deg < 295:
        continue                                                        # leave the feet side bare
    motor.append(box_rot((-0.52, 0.199 * math.cos(a), 1.0 + 0.199 * math.sin(a)),
                         (0.46, 0.008, 0.03), M.BLUE, (a - HALF_PI, 0, 0)))
motor += [                                                             # terminal box
    B((-0.52, 0, 1.255), (0.18, 0.18, 0.10), M.BLUE),
    B((-0.52, 0, 1.3125), (0.19, 0.19, 0.015), M.BLUE),
    cyl((-0.52, -0.10, 1.25), 0.018, 0.03, M.DARK, 'Y', 16),
    hexn((-0.52, -0.118, 1.25), 0.022, 0.012, M.DARK, 'Y'),
]
for x in (-0.60, -0.44):
    for y in (-0.08, 0.08):
        motor.append(cyl((x, y, 1.322), 0.007, 0.006, M.STEEL, verts=8))
for x in (-0.66, -0.36):                                                # B3 feet
    motor.append(B((x, 0, 0.743), (0.08, 0.40, 0.016), M.BLUE))
    motor.append(B((x, 0, 0.79), (0.04, 0.30, 0.09), M.BLUE))
    for y in (-0.17, 0.17):
        motor.append(hexn((x, y, 0.757), 0.013, 0.012))
motor.append(torus((-0.72, 0, 1.235), 0.028, 0.008, M.STEEL, (HALF_PI, 0, 0)))  # lifting eye
motor.append(cyl((-0.72, 0, 1.205), 0.02, 0.02, M.STEEL, verts=12))
replace_mesh("part_motor", motor)

coupling = [
    cyl((-0.185, 0, 1.0), 0.05, 0.05, M.STEEL, 'X', 24),                # motor hub
    cyl((-0.1525, 0, 1.0), 0.10, 0.015, M.STEEL, 'X', 32),              # flange A
    cyl((-0.14, 0, 1.0), 0.085, 0.01, M.RUBBER, 'X', 32),               # elastomer disc
    cyl((-0.1275, 0, 1.0), 0.10, 0.015, M.STEEL, 'X', 32),              # flange B
    cyl((-0.095, 0, 1.0), 0.05, 0.05, M.STEEL, 'X', 24),                # pump hub
]
coupling += bolt_circle((-0.164, 0, 1.0), 0.078, 6, 'X', 0.011, 0.01)
coupling += bolt_circle((-0.116, 0, 1.0), 0.078, 6, 'X', 0.011, 0.01)
coupling.append(B((-0.185, 0, 1.05), (0.03, 0.012, 0.006), M.DARK))   # key
replace_mesh("part_coupling", coupling)

# ======================================================================= pump (cutaway gear pump)
pump = [
    B((-0.055, 0, 1.0), (0.02, 0.26, 0.26), M.DARK),                    # mounting flange
    cyl((-0.068, 0, 1.0), 0.035, 0.012, M.STEEL, 'X', 20),              # shaft seal cap
    B((-0.0225, 0, 1.0), (0.045, 0.22, 0.24), M.STEEL),                 # front cover
    B((0.05, 0, 1.11), (0.10, 0.22, 0.02), M.STEEL),                    # housing top
    B((0.05, 0, 0.89), (0.10, 0.22, 0.02), M.STEEL),                    # housing bottom
    B((0.05, 0.10, 1.0), (0.10, 0.02, 0.24), M.STEEL),                  # housing +Y wall (-Y open)
    B((0.125, 0, 1.0), (0.05, 0.22, 0.24), M.STEEL),                    # rear cover
    B((0.16, 0, 1.0), (0.02, 0.07, 0.07), M.STEEL),                     # outlet port flange
    B((0.05, 0.12, 1.0), (0.07, 0.02, 0.07), M.STEEL),                  # inlet port flange
]
for y, z in ((-0.10, 1.10), (-0.10, 0.90), (0.10, 1.10), (0.10, 0.90)):
    pump.append(cyl((0.04, y * 1.0, z), 0.007, 0.20, M.STEEL, 'X', 8))  # tie rods
    pump.append(hexn((0.155, y * 0.9, z * 1.0 if z > 1 else z), 0.012, 0.012, M.STEEL, 'X'))
for y in (-0.10, 0.10):
    for z in (0.90, 1.10):
        pump.append(hexn((-0.07, y, z), 0.012, 0.012, M.STEEL, 'X'))   # flange bolts
for y, z in ((-0.025, 0.975), (0.025, 0.975), (-0.025, 1.025), (0.025, 1.025)):
    pump.append(hexn((0.175, y, z), 0.007, 0.008, M.STEEL, 'X'))
    pump.append(hexn((0.05 + (y * 1.0), 0.133, z), 0.007, 0.008, M.STEEL, 'Y'))
pump += gear((0.05, 0, 1.045), 0.036, 12, 0.014, 0.08, M.BRASS, 'X')
pump += gear((0.05, 0, 0.955), 0.036, 12, 0.014, 0.08, M.BRASS, 'X', phase=math.pi / 12)
pump.append(cyl((0.04, 0, 1.045), 0.012, 0.20, M.STEEL, 'X', 12))    # drive shaft
pump.append(cyl((0.05, 0, 0.955), 0.012, 0.16, M.STEEL, 'X', 12))    # idler shaft
pump.append(cyl((-0.075, 0, 1.0), 0.016, 0.03, M.STEEL, 'X', 12))
# Support foot from the flange down to the cover.
pump.append(B((-0.055, 0, 0.80), (0.02, 0.20, 0.13), M.DARK))
pump.append(B((-0.03, 0, 0.7425), (0.08, 0.24, 0.015), M.DARK))
for s in (-1, 1):
    pump.append(box_rot((-0.035, s * 0.08, 0.78), (0.004, 0.01, 0.07), M.DARK, (0, math.radians(35), 0)))
    pump.append(B((-0.03, s * 0.09, 0.78), (0.05, 0.01, 0.06), M.DARK))
replace_mesh("comp_pump", pump)

# ======================================================================= valve manifold
valve = [B((0.48, -0.05, 0.96), (0.36, 0.56, 0.24), M.STEEL)]          # manifold block
for y, z in ((0.10, 1.02), (-0.25, 1.02), (0.10, 0.90)):
    valve.append(hexn((0.665, y, z), 0.016, 0.012, M.STEEL, 'X'))      # +X port plugs
for x in (0.36, 0.56):
    valve.append(hexn((x, -0.335, 1.03), 0.016, 0.012, M.STEEL, 'Y'))
# Relief valve cartridge on the front face.
valve += [hexn((0.42, -0.345, 0.92), 0.03, 0.03, M.STEEL, 'Y'),
          cyl((0.42, -0.39, 0.92), 0.022, 0.06, M.STEEL, 'Y', 20),
          hexn((0.42, -0.425, 0.92), 0.018, 0.012, M.STEEL, 'Y'),
          cyl((0.42, -0.445, 0.92), 0.01, 0.03, M.STEEL, 'Y', 10)]
# Directional valve body, cut open on +X to show the spool.
valve += [B((0.48, -0.05, 1.09), (0.10, 0.30, 0.02), M.STEEL),
          B((0.48, -0.05, 1.16), (0.10, 0.30, 0.02), M.STEEL),
          B((0.44, -0.05, 1.125), (0.02, 0.30, 0.05), M.STEEL)]
for y in (-0.19, 0.09):
    valve.append(B((0.48, y, 1.125), (0.10, 0.02, 0.05), M.STEEL))
valve.append(cyl((0.49, -0.05, 1.125), 0.012, 0.26, M.BRASS, 'Y', 16))   # spool
for y in (-0.13, -0.05, 0.03):
    valve.append(cyl((0.49, y, 1.125), 0.02, 0.03, M.BRASS, 'Y', 20))   # spool lands
valve.append(helix((0.49, 0.055, 1.125), 0.017, 0.06, 5, 0.0035, M.STEEL, 'Y'))
valve.append(helix((0.49, -0.155, 1.125), 0.017, 0.06, 5, 0.0035, M.STEEL, 'Y'))
for x in (0.445, 0.515):
    for y in (-0.18, 0.08):
        valve.append(cyl((x, y, 1.175), 0.007, 0.012, M.DARK, verts=8))
# Dual solenoids: tube, coil, DIN connector, manual override.
for s, yc in ((1, 0.155), (-1, -0.255)):
    valve += [cyl((0.48, yc, 1.125), 0.02, 0.13, M.STEEL, 'Y', 16),
              B((0.48, yc, 1.125), (0.085, 0.075, 0.085), M.DARK),
              B((0.48, yc, 1.19), (0.05, 0.045, 0.045), M.DARK),
              cyl((0.48, yc + s * 0.03, 1.19), 0.01, 0.02, M.DARK, 'Y', 10),
              hexn((0.48, yc + s * 0.07, 1.125), 0.014, 0.012, M.STEEL, 'Y')]
# Supports: pedestal to the deck on +X, spacer onto the cover on -X.
valve += [B((0.63, -0.05, 0.505), (0.05, 0.30, 0.67), M.BLUE),
          B((0.63, -0.05, 0.1775), (0.16, 0.36, 0.015), M.BLUE),
          B((0.33, -0.05, 0.7875), (0.06, 0.40, 0.105), M.BLUE)]
for s in (-1, 1):
    valve.append(box_rot((0.67, -0.05 + s * 0.14, 0.24), (0.06, 0.01, 0.10), M.BLUE, (0, math.radians(-35), 0)))
replace_mesh("comp_valve", valve)

# ======================================================================= cooler
cooler = [B((-0.41, 0.36, 0.94), (0.04, 0.26, 0.30), M.DARK),
          B((0.05, 0.36, 0.94), (0.04, 0.26, 0.30), M.DARK),
          B((-0.18, 0.36, 1.084), (0.42, 0.26, 0.012), M.DARK),
          B((-0.18, 0.36, 0.796), (0.42, 0.26, 0.012), M.DARK)]
for i in range(19):
    cooler.append(B((-0.37 + i * 0.021, 0.36, 0.94), (0.004, 0.24, 0.27), M.COPPER))
for y in (0.30, 0.42):
    for z in (0.86, 0.94, 1.02):
        cooler.append(cyl((-0.18, y, z), 0.009, 0.42, M.COPPER, 'X', 10))
cooler += [cyl((0.085, 0.36, 0.86), 0.02, 0.03, M.BRASS, 'X', 16),
           hexn((0.105, 0.36, 0.86), 0.026, 0.015, M.BRASS, 'X'),
           cyl((-0.445, 0.36, 1.02), 0.02, 0.03, M.BRASS, 'X', 16),
           hexn((-0.465, 0.36, 1.02), 0.026, 0.015, M.BRASS, 'X')]
for x in (-0.41, 0.05):
    cooler.append(B((x, 0.36, 0.7625), (0.04, 0.22, 0.055), M.DARK))
# Fan on the +Y face: shroud, guard, hub, blades.
cooler += [ring((-0.18, 0.505, 0.94), 0.125, 0.115, 0.03, M.DARK, 'Y', 32),
           cyl((-0.18, 0.51, 0.94), 0.035, 0.03, M.DARK, 'Y', 20)]
for a in (math.radians(45), math.radians(-45)):
    cooler.append(box_rot((-0.18, 0.522, 0.94), (0.24, 0.006, 0.008), M.DARK, (0, a, 0)))
for i in range(5):
    a = 2 * math.pi * i / 5
    cooler.append(box_rot((-0.18 + 0.07 * math.cos(a), 0.505, 0.94 + 0.07 * math.sin(a)),
                          (0.075, 0.004, 0.035), M.DARK, (math.radians(25), -a, 0)))
replace_mesh("comp_cooler", cooler, bevel=0.002)

# ======================================================================= accumulator (cutaway)
def bottle(ro, rn, z_lo, z_cl, z_ch, z_hi, n=7):
    pts = []
    phi0 = math.asin(rn / ro)
    for i in range(n + 1):
        phi = phi0 + (HALF_PI - phi0) * i / n
        pts.append((ro * math.sin(phi), z_cl - (z_cl - z_lo) * math.cos(phi)))
    for i in range(n + 1):
        phi = HALF_PI - (HALF_PI - phi0) * i / n
        pts.append((ro * math.sin(phi), z_ch + (z_hi - z_ch) * math.cos(phi)))
    return pts


outer = bottle(0.12, 0.03, -0.20, -0.12, 0.14, 0.22)
inner = bottle(0.11, 0.022, -0.19, -0.12, 0.14, 0.21)
acc_c = (0.46, 0.36, 1.0)
acc = [lathe(acc_c, outer + list(reversed(inner)), M.GLASS, 'Z', 40, math.radians(-5), math.radians(255))]
acc.append(lathe(acc_c, [(0, -0.165), (0.03, -0.16), (0.07, -0.12), (0.088, -0.04), (0.09, 0.03),
                         (0.084, 0.10), (0.06, 0.15), (0.025, 0.18), (0, 0.185)], M.RUBBER, 'Z', 28, closed=False))
acc += [cyl((0.46, 0.36, 1.225), 0.03, 0.03, M.STEEL, verts=20),        # gas valve body
        hexn((0.46, 0.36, 1.25), 0.034, 0.02, M.STEEL),
        cyl((0.46, 0.36, 1.275), 0.022, 0.03, M.YELLOW, verts=16),      # N2 charge cap
        hexn((0.46, 0.36, 0.785), 0.044, 0.03, M.STEEL),               # fluid port
        B((0.46, 0.36, 0.755), (0.12, 0.12, 0.03), M.DARK),            # adapter block
        ring((0.46, 0.36, 1.02), 0.135, 0.12, 0.03, M.DARK, 'Z', 40),  # clamp band
        B((0.62, 0.36, 1.02), (0.06, 0.03, 0.03), M.DARK),             # clamp arm
        B((0.66, 0.36, 0.595), (0.04, 0.04, 0.88), M.BLUE),            # support post
        B((0.66, 0.36, 0.1775), (0.12, 0.12, 0.015), M.BLUE)]
replace_mesh("comp_accumulator", acc)

# ======================================================================= filter
flt = [B((-0.58, -0.34, 1.06), (0.16, 0.16, 0.07), M.STEEL),
       cyl((-0.58, -0.25, 1.06), 0.03, 0.02, M.STEEL, 'Y', 20),
       cyl((-0.49, -0.34, 1.06), 0.03, 0.02, M.STEEL, 'X', 20),
       cyl((-0.58, -0.34, 1.11), 0.02, 0.03, M.YELLOW, verts=16),     # clogging indicator
       cyl((-0.58, -0.34, 1.13), 0.022, 0.012, M.DARK, verts=16),
       lathe((-0.58, -0.34, 0.0), [(0, 0.79), (0.03, 0.792), (0.07, 0.805), (0.085, 0.83),
                                    (0.085, 1.02), (0, 1.02)], M.YELLOW, 'Z', 32, closed=False),
       ring((-0.58, -0.34, 1.005), 0.094, 0.08, 0.025, M.YELLOW, 'Z', 32),
       hexn((-0.58, -0.34, 0.78), 0.016, 0.014),
       B((-0.58, -0.425, 0.915), (0.12, 0.008, 0.36), M.DARK),        # bracket
       B((-0.58, -0.40, 0.7425), (0.14, 0.06, 0.015), M.DARK)]
for x in (-0.64, -0.52):
    for y in (-0.40, -0.28):
        flt.append(cyl((x, y, 1.097), 0.008, 0.008, M.STEEL, verts=8))
replace_mesh("part_filter", flt)

# ======================================================================= piping
R_P, R_H = 0.02, 0.024
pipes = [
    # Suction: strainer -> up through cover -> pump inlet (+Y).
    rigid_pipe([(-0.425, -0.22, 0.32), (-0.30, -0.22, 0.32), (-0.30, -0.22, 0.54), (0.06, 0.18, 0.54),
                (0.06, 0.18, 1.0), (0.06, 0.13, 1.0)], 0.026, M.STEEL, bend=0.07),
    # Pressure: pump outlet -> valve P port.
    rigid_pipe([(0.17, 0, 1.0), (0.30, 0, 1.0)], R_P, M.STEEL),
    # Accumulator line: valve +Y face -> accumulator adapter.
    rigid_pipe([(0.56, 0.23, 0.88), (0.56, 0.30, 0.88), (0.56, 0.30, 0.755), (0.52, 0.36, 0.755)], 0.014, M.STEEL, bend=0.03),
    # Valve A -> FS1 (inline) -> hose to cooler inlet.
    hose([(0.172, -0.14, 0.96), (0.13, -0.175, 0.90), (0.15, -0.06, 0.81), (0.24, 0.20, 0.81),
          (0.22, 0.36, 0.86), (0.12, 0.36, 0.86)], R_H, M.RUBBER),
    # Cooler outlet -> hose over the motor's fan end -> filter inlet.
    hose([(-0.48, 0.36, 1.02), (-0.56, 0.36, 1.06), (-0.70, 0.26, 1.27), (-0.72, 0.0, 1.31),
          (-0.66, -0.20, 1.22), (-0.58, -0.20, 1.10), (-0.58, -0.24, 1.06)], R_H, M.RUBBER),
    # Filter outlet -> elbow down through cover -> inside tank -> return diffuser.
    rigid_pipe([(-0.48, -0.34, 1.06), (-0.42, -0.34, 1.06), (-0.42, -0.34, 0.60), (0.18, -0.34, 0.60),
                (0.18, 0.22, 0.60), (0.18, 0.22, 0.47)], R_P, M.STEEL, bend=0.05),
    # TS4 thermowell stub into the tank.
    rigid_pipe([(-0.64, 0.12, 0.70), (-0.64, 0.12, 0.45)], 0.008, M.STEEL),
]
pipes += ferrule((0.172, -0.14, 0.96), (0.13, -0.175, 0.90), 0.03, 0.04, M.STEEL)
pipes += ferrule((0.12, 0.36, 0.86), (0.22, 0.36, 0.86), 0.03, 0.04, M.STEEL)
pipes += ferrule((-0.48, 0.36, 1.02), (-0.56, 0.36, 1.06), 0.03, 0.04, M.STEEL)
pipes += ferrule((-0.58, -0.24, 1.06), (-0.58, -0.20, 1.10), 0.03, 0.04, M.STEEL)
# Flanged joints and fittings on the rigid lines.
pipes += [cyl((0.29, 0, 1.0), 0.035, 0.015, M.STEEL, 'X', 20),
          hexn((0.06, 0.15, 1.0), 0.032, 0.02, M.STEEL, 'Y'),
          hexn((-0.46, -0.34, 1.06), 0.028, 0.02, M.STEEL, 'X'),
          hexn((0.56, 0.245, 0.88), 0.02, 0.016, M.STEEL, 'Y')]
replace_mesh("part_piping", pipes, bevel=0)

# ======================================================================= sensors
def transducer(kind, x, y, z, mat):
    """Returns (parts, bottom_z)."""
    if kind == "pressure":
        return [hexn((x, y, z - 0.03), 0.022, 0.025, M.BRASS),
                cyl((x, y, z + 0.005), 0.026, 0.05, mat, verts=24),
                cyl((x, y, z + 0.034), 0.022, 0.008, M.DARK, verts=24),
                hexn((x, y, z + 0.045), 0.016, 0.014, M.STEEL),
                cyl((x, y, z + 0.062), 0.009, 0.022, M.DARK, verts=12)], z - 0.0425
    if kind == "flow":
        return [cyl((x, y, z), 0.032, 0.135, M.BRASS, 'X', 20),
                hexn((x - 0.06, y, z), 0.04, 0.018, M.BRASS, 'X'),
                hexn((x + 0.06, y, z), 0.04, 0.018, M.BRASS, 'X'),
                B((x, y, z + 0.035), (0.06, 0.05, 0.04), mat),
                cyl((x, y, z + 0.068), 0.04, 0.028, mat, verts=24),
                cyl((x, y, z + 0.084), 0.032, 0.004, M.DARK, verts=24),
                cyl((x + 0.04, y, z + 0.065), 0.008, 0.02, M.DARK, 'X', 10)], z - 0.032
    if kind == "temp":
        return [cyl((x, y, z - 0.03), 0.007, 0.05, M.STEEL, verts=10),
                hexn((x, y, z - 0.002), 0.02, 0.016, M.BRASS),
                cyl((x, y, z + 0.015), 0.01, 0.02, M.STEEL, verts=12),
                cyl((x, y, z + 0.045), 0.034, 0.042, mat, verts=24),
                cyl((x, y, z + 0.07), 0.037, 0.01, mat, verts=24),
                cyl((x + 0.04, y, z + 0.045), 0.008, 0.016, M.DARK, 'X', 10)], z - 0.055
    if kind == "vib":
        return [hexn((x, y, z - 0.03), 0.024, 0.012, M.STEEL),
                cyl((x, y, z), 0.02, 0.05, mat, verts=20),
                cyl((x, y, z + 0.028), 0.014, 0.006, M.DARK, verts=16),
                cyl((x + 0.028, y, z + 0.005), 0.007, 0.018, M.DARK, 'X', 10)], z - 0.036
    if kind == "power":  # motor power meter on the terminal box
        return [B((x, y, z), (0.11, 0.075, 0.06), mat),
                B((x, y, z + 0.033), (0.09, 0.055, 0.006), M.DARK),
                cyl((x - 0.03, y - 0.04, z + 0.01), 0.004, 0.006, M.YELLOW, 'Y', 8),
                torus((x + 0.065, y, z), 0.02, 0.006, M.DARK, (0, HALF_PI, 0))], z - 0.03
    # virtual telemetry module: ribbed box, status LED, stub antenna
    parts = [B((x, y, z), (0.10, 0.07, 0.05), mat),
             cyl((x - 0.03, y - 0.036, z + 0.01), 0.005, 0.004, M.YELLOW, 'Y', 10),
             cyl((x + 0.035, y, z + 0.055), 0.004, 0.06, M.DARK, verts=8),
             cyl((x + 0.035, y, z + 0.03), 0.008, 0.008, M.DARK, verts=10)]
    for i in range(4):
        parts.append(B((x - 0.03 + i * 0.02, y, z + 0.029), (0.006, 0.06, 0.008), mat))
    return parts, z - 0.025


SENSORS = [
    ("sensor_PS1", "pressure", M.S_PRESS), ("sensor_PS2", "pressure", M.S_PRESS),
    ("sensor_PS3", "pressure", M.S_PRESS), ("sensor_PS4", "pressure", M.S_PRESS),
    ("sensor_PS5", "pressure", M.S_PRESS), ("sensor_PS6", "pressure", M.S_PRESS),
    ("sensor_EPS1", "power", M.S_VIB),
    ("sensor_FS1", "flow", M.S_FLOW), ("sensor_FS2", "flow", M.S_FLOW),
    ("sensor_TS1", "temp", M.S_TEMP), ("sensor_TS2", "temp", M.S_TEMP),
    ("sensor_TS3", "temp", M.S_TEMP), ("sensor_TS4", "temp", M.S_TEMP),
    ("sensor_VS1", "vib", M.S_VIB),
    ("sensor_CE", "virtual", M.S_VIRT), ("sensor_CP", "virtual", M.S_VIRT), ("sensor_SE", "virtual", M.S_VIRT),
]
surf = Surfaces(L.ASSEMBLIES)
mounts = {}
for name, kind, mat in SENSORS:
    x, y, z = bpy.data.objects[name].location
    parts, bottom = transducer(kind, x, y, z, mat)
    # Seat the sensor: prefer a mount straight down, else the nearest side face.
    down = surf.nearest_hit((x, y, bottom - 0.001), [(0, 0, -1)], 0.5)
    side = surf.nearest_hit((x, y, z), [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0)], 0.5)
    if down and (down[1] < 0.12 or not side or down[1] < side[1] + 0.05):
        gap = down[1]
        if gap > 0.004:
            parts.append(cyl((x, y, bottom - gap / 2), 0.008, gap + 0.004, M.STEEL, verts=12))
            parts.append(hexn((x, y, bottom - gap + 0.006), 0.016, 0.012, M.STEEL))
        mounts[name] = f"down {gap:.3f} m"
    elif side:
        d, dist = side
        start = (x + d.x * 0.02, y + d.y * 0.02, z)
        end = (x + d.x * dist, y + d.y * dist, z)
        if dist > 0.024:
            parts.append(cyl_between(start, end, 0.007, M.STEEL, 12))
            parts.append(B(end, (0.03 if d.x else 0.006, 0.006 if d.x else 0.03, 0.03), M.STEEL))
        mounts[name] = f"side {tuple(round(v) for v in d)} {dist:.3f} m"
    else:
        mounts[name] = "no surface within 0.5 m"
    replace_mesh(name, parts, bevel=0)
print("HPU_MOUNTS " + str(mounts))

# ======================================================================= preview, save, report
scene = bpy.context.scene
vl = bpy.context.view_layer
clay = L.make_mat("Preview_Clay", (0.52, 0.52, 0.52), 0.0, 0.62)
vl.material_override = clay
L.render_preview(L.RENDERS / f"hpu_stage{STAGE}.png")
vl.material_override = None
for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
blend = L.save_stage(STAGE)
L.report(STAGE)
print(f"HPU_SAVED {blend}")
