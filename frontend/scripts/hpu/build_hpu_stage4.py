"""HPU stage 4: micro-details (exported) + maintenance bay props (render only).

Opens hpu_stage3.blend (left untouched).
Pass 1 joins small details INTO the existing contract meshes, so HPU_Asset
keeps exactly 29 objects with unchanged names, origins and transforms.
Pass 2 builds everything else in the Props collection, which is never exported.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage4.py
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402
from hpu_lib import M, add_box as B  # noqa: E402
from hpu_shapes import (  # noqa: E402
    HALF_PI, append_parts, bolt_circle, box_rot, catmull, cyl, cyl_between, hexn, hose, lathe,
    ring, rotated_group, torus,
)

STAGE = 4
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage3.blend"))
L.bind_existing_materials()
DIAL = L.pbr_mat("HPU_GaugeDial", "#f1f0ea", 0.0, 0.35)
L.use_collection(L.ASSET_COL)

# ===================================================================== PASS 1: HPU_Asset details


def nameplate(center, face, w, h, lines=4):
    """Flat brushed plate with raised dark 'engraved' text bars and rivets.
    face: '+X', '-X', '-Y', '+Z' (direction the plate faces)."""
    cx, cy, cz = center
    t, e = 0.003, 0.0006
    sgn = 1 if face[0] == '+' else -1
    ax = face[1]

    def put(u, v, du, dv, depth, off, mat):
        # u along the plate's width, v along its height, off = outward offset
        if ax == 'X':
            return B((cx + sgn * off, cy + u, cz + v), (depth, du, dv), mat)
        if ax == 'Y':
            return B((cx + u, cy + sgn * off, cz + v), (du, depth, dv), mat)
        return B((cx + u, cy + v, cz + sgn * off), (du, dv, depth), mat)

    parts = [put(0, 0, w, h, t, 0, M.STEEL)]
    pitch = h * 0.72 / lines
    for i in range(lines):
        v = h * 0.30 - i * pitch
        length = w * (0.78 if i == 0 else 0.62 - 0.08 * (i % 2))
        parts.append(put(-w * 0.06 + (0.06 * w if i == 0 else 0), v, length, pitch * 0.32, e, t / 2 + e / 2, M.DARK))
    for su in (-1, 1):
        for sv in (-1, 1):
            parts.append(put(su * (w / 2 - 0.007), sv * (h / 2 - 0.007), 0.006, 0.006, 0.002, t / 2 + 0.001, M.STEEL))
    return parts


def hose_clamp(points, t, radius):
    """Band clamp around a hose at parameter t (0..1) along its smoothed path."""
    pts = catmull(points)
    i = max(1, min(len(pts) - 2, int(t * (len(pts) - 1))))
    p, tan = pts[i], (pts[i + 1] - pts[i - 1]).normalized()
    rot = tan.to_track_quat('Z', 'Y').to_euler()
    side = rot.to_matrix() @ Vector((radius + 0.006, 0, 0))
    return [torus(tuple(p), radius + 0.003, 0.0035, M.STEEL, tuple(rot)),
            box_rot(tuple(p + side), (0.012, 0.01, 0.012), M.STEEL, tuple(rot))]


added = {}

# --- skid: rubber anti-vibration mounts, drain plug on the tank front
base = []
for sx in (-1, 1):
    for sy in (-1, 1):
        x, y = sx * 1.055, sy * 0.525
        base += [cyl((x, y, 0.004), 0.040, 0.008, M.RUBBER, verts=24),
                 cyl((x, y, 0.009), 0.045, 0.002, M.STEEL, verts=24)]
for sy in (-1, 1):
    base += [cyl((0.0, sy * 0.5875, 0.004), 0.036, 0.008, M.RUBBER, verts=24),
             cyl((0.0, sy * 0.5875, 0.009), 0.04, 0.002, M.STEEL, verts=24)]
base += [ring((0.25, -0.4815, 0.24), 0.025, 0.012, 0.003, M.STEEL, 'Y', 16),
         hexn((0.25, -0.4885, 0.24), 0.02, 0.012, M.BRASS, 'Y'),
         cyl((0.25, -0.496, 0.24), 0.008, 0.004, M.DARK, 'Y', 6)]                 # hex socket
base += nameplate((-0.9015, 0.10, 0.52), '-X', 0.14, 0.08)                         # tank capacity plate
append_parts("part_reservoir_base", base)
added["part_reservoir_base"] = "8 anti-vibration mounts, drain plug, capacity plate"

# --- cover: two lifting lugs
cover = []
for x, y in ((-0.88, 0.44), (0.40, -0.44)):
    cover += [B((x, y, 0.76), (0.07, 0.012, 0.05), M.YELLOW),
              cyl((x, y, 0.785), 0.035, 0.012, M.YELLOW, 'Y', 24),
              cyl((x, y, 0.79), 0.014, 0.014, M.DARK, 'Y', 16)]
append_parts("reservoir_cover", cover)
added["reservoir_cover"] = "2 lifting lugs"

# --- motor nameplate on the terminal box
append_parts("part_motor", nameplate((-0.4285, 0, 1.255), '+X', 0.12, 0.07))
added["part_motor"] = "nameplate"

# --- pump: tag plate on top, foot anchor bolts
pump = nameplate((0.05, 0, 1.1215), '+Z', 0.07, 0.05, lines=3)
for y in (-0.10, 0.10):
    pump.append(hexn((0.0, y, 0.756), 0.011, 0.012))
append_parts("comp_pump", pump)
added["comp_pump"] = "tag plate, 2 foot bolts"

# --- valve: pressure gauge (bezel + dial), nameplate, pedestal anchor bolts
C = Vector((0.35, -0.28, 1.19))
g = [cyl_between((0.35, -0.28, 1.08), (0.35, -0.28, 1.145), 0.007, M.BRASS, 12),
     hexn((0.35, -0.28, 1.10), 0.014, 0.014, M.BRASS),
     cyl(tuple(C), 0.05, 0.034, M.STEEL, 'Y', 32),                                  # case
     ring(tuple(C + Vector((0, -0.019, 0))), 0.054, 0.044, 0.01, M.STEEL, 'Y', 32),  # bezel
     cyl(tuple(C + Vector((0, -0.0175, 0))), 0.045, 0.002, DIAL, 'Y', 32)]          # dial face
for i in range(9):                                                                  # ticks, 270 deg sweep
    a = math.radians(-135 + i * 33.75)
    g.append(box_rot(tuple(C + Vector((0.036 * math.sin(a), -0.0192, 0.036 * math.cos(a)))),
                     (0.0022, 0.001, 0.008 if i % 2 == 0 else 0.005), M.DARK, (0, a, 0)))
a = math.radians(-135 + 270 * 0.62)                                                 # needle at ~62% scale
g += [box_rot(tuple(C + Vector((0.015 * math.sin(a), -0.0195, 0.015 * math.cos(a)))), (0.0028, 0.001, 0.034),
              M.S_TEMP, (0, a, 0)),
      cyl(tuple(C + Vector((0, -0.0198, 0))), 0.0045, 0.002, M.DARK, 'Y', 12)]
gauge = rotated_group(g, tuple(C), math.radians(35))                                # face the camera side
valve = [gauge] + nameplate((0.6615, -0.08, 0.96), '+X', 0.12, 0.06)
for x in (0.57, 0.69):
    for y in (-0.20, 0.10):
        valve.append(hexn((x, y, 0.191), 0.012, 0.012))
append_parts("comp_valve", valve)
added["comp_valve"] = "pressure gauge (bezel, dial, ticks, needle), nameplate, 4 anchor bolts"

# --- cooler nameplate
append_parts("comp_cooler", nameplate((0.0715, 0.36, 1.02), '+X', 0.14, 0.06, lines=3))
added["comp_cooler"] = "nameplate"

# --- accumulator: adapter and post-base bolts
acc = []
for dx in (-0.045, 0.045):
    for dy in (-0.045, 0.045):
        acc.append(hexn((0.46 + dx, 0.36 + dy, 0.776), 0.009, 0.01))
        acc.append(hexn((0.66 + dx, 0.36 + dy, 0.191), 0.01, 0.012))
append_parts("comp_accumulator", acc)
added["comp_accumulator"] = "8 hex bolts"

# --- filter bracket foot bolts
append_parts("part_filter", [hexn((x, -0.40, 0.756), 0.011, 0.012) for x in (-0.63, -0.53)])
added["part_filter"] = "2 foot bolts"

# --- piping: flange bolts on the pressure joint, band clamps on both long hoses
HOSE_A = [(0.172, -0.14, 0.96), (0.13, -0.175, 0.90), (0.15, -0.06, 0.81), (0.24, 0.20, 0.81),
          (0.22, 0.36, 0.86), (0.12, 0.36, 0.86)]
HOSE_B = [(-0.48, 0.36, 1.02), (-0.56, 0.36, 1.06), (-0.70, 0.26, 1.27), (-0.72, 0.0, 1.31),
          (-0.66, -0.20, 1.22), (-0.58, -0.20, 1.10), (-0.58, -0.24, 1.06)]
pip = bolt_circle((0.2815, 0, 1.0), 0.027, 4, 'X', 0.006, 0.008, M.STEEL, phase=math.pi / 4)
pip += hose_clamp(HOSE_A, 0.45, 0.024) + hose_clamp(HOSE_B, 0.30, 0.024) + hose_clamp(HOSE_B, 0.62, 0.024)
append_parts("part_piping", pip)
added["part_piping"] = "4 flange bolts, 3 hose band clamps"
print("HPU_DETAILS " + str(added))

# ===================================================================== PASS 2: Props (render only)
L.use_collection(L.PROPS_COL)
for o in list(bpy.data.objects):          # the stage 3 plain floor line is replaced by a hazard border
    if o.name.startswith("Studio_FloorLine"):
        bpy.data.objects.remove(o, do_unlink=True)


def prop_mat(name, hexcode, metallic, rough, alpha=1.0):
    return L.pbr_mat(name, hexcode, metallic, rough, alpha)


P_YEL = prop_mat("Prop_HazardYellow", "#e9b30c", 0.0, 0.5)
P_BLK = prop_mat("Prop_HazardBlack", "#141414", 0.0, 0.55)
P_STAIN = prop_mat("Prop_OilStain", "#1b130a", 0.0, 0.12, alpha=0.38)
P_RED = prop_mat("Prop_CartRed", "#a8231b", 0.2, 0.42)
P_CHROME = prop_mat("Prop_Chrome", "#d9dde1", 1.0, 0.16)
P_TYRE = prop_mat("Prop_Tyre", "#1a1a1a", 0.0, 0.85)
P_CABLE = prop_mat("Prop_CableOrange", "#e0661c", 0.0, 0.5)
P_TESTER = prop_mat("Prop_TesterBody", "#f2c214", 0.0, 0.45)
P_SCREEN = prop_mat("Prop_TesterScreen", "#0e2a33", 0.3, 0.15)
P_DRUM_B = prop_mat("Prop_DrumBlue", "#1e4f8f", 0.35, 0.45)
P_DRUM_G = prop_mat("Prop_DrumGrey", "#6f747a", 0.4, 0.5)
P_WOOD = prop_mat("Prop_PalletWood", "#a7834f", 0.0, 0.8)
props = {}


def name_last(obj, name):
    obj.name = name
    obj.data.name = name
    return obj


# --- hazard border (black/yellow diagonal stripes) around the skid footprint
def hazard_border(hx, hy, w, pitch=0.16, z=0.0012):
    verts, faces_y, faces_b = [], [], []

    def quad(pts, bucket):
        base_i = len(verts)
        verts.extend(pts)
        bucket.append((base_i, base_i + 1, base_i + 2, base_i + 3))

    sides = [((-hx, -hy), (hx, -hy)), ((hx, -hy), (hx, hy)), ((hx, hy), (-hx, hy)), ((-hx, hy), (-hx, -hy))]
    for (x0, y0), (x1, y1) in sides:
        d = Vector((x1 - x0, y1 - y0, 0))
        length = d.length
        u = d.normalized()
        n = Vector((u.y, -u.x, 0))            # outward
        o = Vector((x0, y0, z))
        quad([o - n * w / 2, o + u * length - n * w / 2, o + u * length + n * w / 2, o + n * w / 2], faces_y)
        t = 0.0
        while t + pitch * 0.5 < length - w:
            a = o + u * (t + w / 2) - n * w / 2
            quad([a + Vector((0, 0, 0.0004)), a + u * pitch * 0.5 + Vector((0, 0, 0.0004)),
                  a + u * (pitch * 0.5 + w) + n * w + Vector((0, 0, 0.0004)),
                  a + u * w + n * w + Vector((0, 0, 0.0004))], faces_b)
            t += pitch
    me = bpy.data.meshes.new("Prop_HazardBorder")
    me.from_pydata([tuple(v) for v in verts], [], faces_y + faces_b)
    me.materials.append(P_YEL)
    me.materials.append(P_BLK)
    for i, p in enumerate(me.polygons):
        p.material_index = 0 if i < len(faces_y) else 1
    obj = bpy.data.objects.new("Prop_HazardBorder", me)
    bpy.data.collections[L.PROPS_COL].objects.link(obj)
    return obj


hazard_border(1.55, 1.15, 0.10)
props["hazard border"] = 1

# --- oil stains: irregular glossy decals
random.seed(7)


def stain(x, y, r, n=28):
    verts = [(x, y, 0.0006)]
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1 + 0.28 * math.sin(3 * a + random.random()) + 0.12 * random.random()
        verts.append((x + r * k * math.cos(a), y + r * k * 0.8 * math.sin(a), 0.0006))
    faces = [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
    me = bpy.data.meshes.new("Prop_OilStain")
    me.from_pydata(verts, [], faces)
    me.materials.append(P_STAIN)
    obj = bpy.data.objects.new("Prop_OilStain", me)
    bpy.data.collections[L.PROPS_COL].objects.link(obj)
    return obj


for x, y, r in ((-1.22, 0.34, 0.16), (-1.30, 0.55, 0.07), (0.35, -0.98, 0.10), (1.45, 2.05, 0.12), (-2.85, -0.25, 0.22)):
    stain(x, y, r)
props["oil stains"] = 5

# --- tool cart with a wrench tray (local build, then turned 20 deg)
cart = []
W, D, Hc = 0.80, 0.46, 0.88
for z in (0.20, 0.55, Hc):                                  # three trays with lips
    cart.append(B((0, 0, z), (W, D, 0.012), P_RED))
    for s in (-1, 1):
        cart.append(B((0, s * (D / 2 - 0.006), z + 0.025), (W, 0.012, 0.05), P_RED))
        cart.append(B((s * (W / 2 - 0.006), 0, z + 0.025), (0.012, D, 0.05), P_RED))
for sx in (-1, 1):
    for sy in (-1, 1):
        cart.append(B((sx * (W / 2 - 0.015), sy * (D / 2 - 0.015), (0.08 + Hc) / 2 + 0.03), (0.025, 0.025, Hc - 0.05), P_RED))
        cart += [cyl((sx * (W / 2 - 0.04), sy * (D / 2 - 0.04), 0.05), 0.05, 0.035, P_TYRE, 'Y', 24),
                 cyl((sx * (W / 2 - 0.04), sy * (D / 2 - 0.04), 0.05), 0.02, 0.04, P_CHROME, 'Y', 12),
                 B((sx * (W / 2 - 0.04), sy * (D / 2 - 0.04), 0.1), (0.05, 0.05, 0.02), P_CHROME)]
cart += [cyl_between((-W / 2 - 0.08, -0.16, Hc - 0.02), (-W / 2 - 0.08, 0.16, Hc - 0.02), 0.014, P_CHROME),
         cyl_between((-W / 2, -0.16, Hc - 0.02), (-W / 2 - 0.08, -0.16, Hc - 0.02), 0.012, P_CHROME),
         cyl_between((-W / 2, 0.16, Hc - 0.02), (-W / 2 - 0.08, 0.16, Hc - 0.02), 0.012, P_CHROME)]
tz = Hc + 0.008
cart.append(B((0.12, 0, tz + 0.006), (0.46, 0.30, 0.01), P_BLK))       # foam wrench tray
for i in range(5):                                          # combination wrenches
    yy = -0.11 + i * 0.055
    L_w = 0.15 + i * 0.02
    cart += [B((0.12, yy, tz + 0.014), (L_w, 0.016 + i * 0.002, 0.005), P_CHROME),
             torus((0.12 + L_w / 2, yy, tz + 0.014), 0.011 + i * 0.0015, 0.004, P_CHROME),
             B((0.12 - L_w / 2 - 0.006, yy, tz + 0.014), (0.022, 0.028 + i * 0.003, 0.005), P_CHROME)]
for i in range(6):                                          # socket row
    r = 0.011 + i * 0.002
    cart.append(cyl((-0.25, -0.15 + i * 0.06, tz + 0.025), r, 0.04, P_CHROME, verts=16))
cart.append(B((-0.25, 0.16, tz + 0.03), (0.05, 0.05, 0.05), P_RED))      # torque wrench box stub
cart.append(cyl_between((-0.20, 0.05, tz + 0.015), (0.30, 0.17, tz + 0.015), 0.009, P_CHROME))
cart.append(B((0, 0, 0.58), (0.30, 0.22, 0.06), P_DRUM_G))              # parts bin on middle shelf
gp = rotated_group(cart, (0, 0, 0), math.radians(20))
gp.location = (1.10, 2.40, 0)
name_last(gp, "Prop_ToolCart")
props["tool cart + wrench tray"] = 1

# --- coiled test cable + handheld tester
coil = []
cx, cy = -1.40, -1.25
for i in range(5):
    coil.append(torus((cx + 0.004 * i, cy - 0.003 * i, 0.007 + 0.009 * i), 0.15 + 0.008 * i, 0.0065, P_CABLE,
                      (math.radians(2.5 * (i % 2 * 2 - 1)), 0, 0)))
tail = [(cx + 0.15, cy, 0.01), (cx + 0.32, cy + 0.12, 0.008), (cx + 0.40, cy + 0.42, 0.008),
        (-0.98, -0.98, 0.008), (-0.93, -0.88, 0.02)]
coil.append(hose(tail, 0.0065, P_CABLE))
coil += [B((-0.93, -0.88, 0.03), (0.13, 0.22, 0.045), P_TESTER),            # tester body
         B((-0.93, -0.91, 0.054), (0.09, 0.10, 0.004), P_SCREEN),
         B((-0.93, -0.82, 0.054), (0.09, 0.05, 0.004), P_BLK)]
for sx in (-1, 1):
    for sy in (-1, 1):
        coil.append(B((-0.93 + sx * 0.06, -0.88 + sy * 0.105, 0.03), (0.02, 0.02, 0.05), P_BLK))
g2 = L.join_as("Prop_TestCable", coil, (cx, cy, 0), bevel=0)
props["coiled test cable + tester"] = 1

# --- spare oil drums on a pallet, back-left corner
pal = []
px, py = -3.55, 0.20
for i in range(7):
    pal.append(B((px - 0.54 + i * 0.18, py, 0.135), (0.12, 1.0, 0.02), P_WOOD))
for i in range(3):
    pal.append(B((px, py - 0.42 + i * 0.42, 0.105), (1.2, 0.10, 0.04), P_WOOD))
    for j in range(3):
        pal.append(B((px - 0.52 + j * 0.52, py - 0.42 + i * 0.42, 0.045), (0.14, 0.12, 0.09), P_WOOD))
pal.append(B((px, py - 0.5, 0.02), (1.2, 0.012, 0.012), P_WOOD))
L.join_as("Prop_Pallet", pal, (px, py, 0), bevel=0)


def drum(x, y, z0, mat, tilt=0.0):
    r, h = 0.286, 0.88
    parts = [cyl((x, y, z0 + h / 2), r, h, mat, verts=40)]
    for zz in (0.29, 0.59):
        parts.append(ring((x, y, z0 + zz * h / 0.88), r + 0.012, r - 0.01, 0.025, mat, 'Z', 40))
    for zz in (0.006, h - 0.006):
        parts.append(ring((x, y, z0 + zz), r + 0.008, r - 0.012, 0.014, mat, 'Z', 40))
    parts += [cyl((x - 0.18, y, z0 + h + 0.004), 0.03, 0.01, P_CHROME, verts=16),
              cyl((x + 0.17, y + 0.06, z0 + h + 0.003), 0.018, 0.008, P_CHROME, verts=12)]
    return parts


drums = drum(px - 0.30, py - 0.22, 0.145, P_DRUM_B) + drum(px + 0.30, py - 0.22, 0.145, P_DRUM_B) \
    + drum(px, py + 0.28, 0.145, P_DRUM_G)
L.join_as("Prop_OilDrums", drums, (px, py, 0.145), bevel=0.003)
props["oil drums + pallet"] = 3
print("HPU_PROPS " + str(props))

# ===================================================================== render, save, report
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 160
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
sc.render.filepath = str(L.RENDERS / f"hpu_stage{STAGE}.png")
bpy.ops.render.render(write_still=True)
for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
blend = L.save_stage(STAGE)
L.report(STAGE)
print(f"HPU_SAVED {blend}")
