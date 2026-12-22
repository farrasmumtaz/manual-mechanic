"""HPU stage 4.5: exploded-view check before export.

Opens hpu_stage4.blend (left untouched), audits every contract mesh for open
edges and inconsistent normals and fixes what it finds, then builds
Explode_Preview: XP_<name> copies that SHARE mesh data with the 29 contract
objects (a fix on one is a fix on both), moved apart along clean axes.
HPU_Asset itself stays in its rest pose. Renders:
  hpu_stage4_5_explode.png      clean-axis explode (the requested preview)
  hpu_stage4_5_app_explode.png  the web app's own explodeOffset values
  hpu_stage4_5_closeup_<part>.png  pump, valve, cooler, accumulator

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage4_5.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402

TAG = "4_5"
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage4.blend"))
REST = {n: tuple(round(v, 5) for v in bpy.data.objects[n].location) for n in L.REQUIRED}


# ------------------------------------------------------------------ 1. mesh audit + fix
def audit(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    boundary = sum(1 for e in bm.edges if e.is_boundary)
    wire = sum(1 for e in bm.edges if e.is_wire)
    loose_v = sum(1 for v in bm.verts if not v.link_faces)
    degenerate = sum(1 for f in bm.faces if f.calc_area() < 1e-10)
    bm.free()
    return {"open_edges": boundary, "wire_edges": wire, "loose_verts": loose_v, "degenerate_faces": degenerate}


def fix(obj):
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_area() < 1e-10], context='FACES')
    bmesh.ops.delete(bm, geom=[e for e in bm.edges if e.is_wire], context='EDGES')
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    # Curve-swept tubes carry end caps that are not welded to the tube: weld first.
    open_verts = list({v for e in bm.edges if e.is_boundary for v in e.verts})
    bmesh.ops.remove_doubles(bm, verts=open_verts, dist=1e-5)
    bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=64)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)       # outward, per closed piece
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


before = {n: audit(bpy.data.objects[n]) for n in L.REQUIRED}
for n in L.REQUIRED:
    fix(bpy.data.objects[n])
after = {n: audit(bpy.data.objects[n]) for n in L.REQUIRED}
bad_before = {n: v for n, v in before.items() if any(v.values())}
bad_after = {n: v for n, v in after.items() if any(v.values())}
print("HPU_AUDIT_BEFORE " + json.dumps(bad_before))
print("HPU_AUDIT_AFTER " + json.dumps(bad_after))

# Opaque parts are closed solids now: render them single-sided like Three.js
# (glTF doubleSided=false). Only the see-through glass and oil stay double-sided.
for o in bpy.data.collections[L.ASSET_COL].all_objects:
    for m in o.data.materials:
        if m and m.name.startswith("HPU_"):
            m.use_backface_culling = m.name not in ("HPU_CutawayGlass", "HPU_HydraulicOil")

# ------------------------------------------------------------------ 2. explode preview copies
XP = bpy.data.collections.get("Explode_Preview") or bpy.data.collections.new("Explode_Preview")
if XP.name not in bpy.context.scene.collection.children:
    bpy.context.scene.collection.children.link(XP)
for o in list(XP.objects):
    bpy.data.objects.remove(o, do_unlink=True)
copies = {}
for n in L.REQUIRED:
    src = bpy.data.objects[n]
    c = src.copy()                      # shares src.data: no duplicated geometry
    c.name = "XP_" + n
    XP.objects.link(c)
    copies[n] = c

UP = 0.90
CLEAN = {                                # Blender metres, Z-up
    "part_reservoir_base": (0, 0, 0),
    "reservoir_cover": (0, 0, 0.45),
    "casing_shell_left": (0, -0.75, 0),
    "casing_shell_right": (0, 0.75, 0),
    "part_motor": (-0.45, 0, UP),
    "part_coupling": (-0.15, 0, UP),
    "comp_pump": (0.12, 0, UP),
    "comp_valve": (0.55, -0.10, UP),
    "comp_cooler": (-0.20, 0.45, UP),
    "comp_accumulator": (0.60, 0.50, UP),
    "part_filter": (-0.30, -0.50, UP),
    "part_piping": (0.05, 0, 1.95),
}
SENSOR_HOST = {
    "sensor_PS1": "part_piping", "sensor_PS3": "part_piping", "sensor_PS4": "part_piping",
    "sensor_PS6": "part_piping", "sensor_PS2": "comp_valve", "sensor_FS1": "comp_valve",
    "sensor_PS5": "comp_cooler", "sensor_FS2": "comp_cooler", "sensor_TS1": "comp_cooler",
    "sensor_TS2": "comp_cooler", "sensor_CE": "comp_cooler", "sensor_CP": "comp_cooler",
    "sensor_TS3": "comp_pump", "sensor_VS1": "comp_pump", "sensor_EPS1": "part_motor",
    "sensor_SE": "part_motor", "sensor_TS4": "reservoir_cover",
}
SENSOR_LIFT = 0.12


def three_to_blender(o):                 # app offsets are glTF/Three Y-up
    return (o[0], -o[2], o[1])


APP = {  # copied from frontend/src/scene/hydraulicConfig.ts (explodeOffset, Three.js axes)
    "casing_shell_left": (0, -0.08, 1.65), "casing_shell_right": (0, -0.08, -1.65),
    "reservoir_cover": (-0.20, 0.55, 1.15), "part_reservoir_base": (0, 0, 0),
    "comp_pump": (-0.25, 1.42, 0.72), "comp_valve": (1.18, 1.52, 0.65),
    "comp_cooler": (-1.05, 1.38, -1.05), "comp_accumulator": (1.15, 1.45, -1.02),
    "part_motor": (-1.18, 0.72, 0.0), "part_coupling": (-0.62, 0.88, 0.28),
    "part_filter": (-1.02, 0.62, 0.92), "part_piping": (0.05, 0.48, 0.0),
    "sensor_PS1": (0.18, 2.02, 0.55), "sensor_PS2": (1.45, 2.15, 0.85), "sensor_PS3": (0.55, 1.88, -0.45),
    "sensor_PS4": (1.52, 1.98, -0.82), "sensor_PS5": (-0.45, 1.98, -1.25), "sensor_PS6": (-1.18, 1.32, 1.18),
    "sensor_EPS1": (-1.48, 1.38, 0.12), "sensor_VS1": (-0.35, 2.02, -0.32), "sensor_FS1": (0.68, 1.95, 1.05),
    "sensor_FS2": (-1.38, 2.02, -1.05), "sensor_TS1": (-1.52, 1.72, -0.65), "sensor_TS2": (-0.62, 1.85, -1.45),
    "sensor_TS3": (-0.35, 1.88, 1.18), "sensor_TS4": (-1.42, 1.08, -0.35), "sensor_CE": (-1.05, 2.15, -1.45),
    "sensor_CP": (-0.15, 2.18, -1.42), "sensor_SE": (-1.52, 1.65, 0.65),
}


def pose(mode):
    for n, c in copies.items():
        if mode == "clean":
            off = Vector(CLEAN[SENSOR_HOST[n]]) + Vector((0, 0, SENSOR_LIFT)) if n in SENSOR_HOST else Vector(CLEAN[n])
        else:
            off = Vector(three_to_blender(APP[n]))
        c.location = Vector(REST[n]) + off


# ------------------------------------------------------------------ 3. renders
sc = bpy.context.scene
cam = sc.camera
cam_home = (cam.location.copy(), cam.rotation_euler.copy(), cam.data.lens)
asset_col = bpy.data.collections[L.ASSET_COL]
props_col = bpy.data.collections[L.PROPS_COL]
sc.render.engine = 'CYCLES'
sc.cycles.use_denoising = True


def shoot(path, loc, target, lens, samples, res=(1280, 720)):
    cam.location = loc
    L.aim(cam, target)
    cam.data.lens = lens
    sc.cycles.samples = samples
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


asset_col.hide_render = True
XP.hide_render = False
props_col.hide_render = True             # explode shots: the machine only, in the studio

pose("clean")
shoot(L.RENDERS / f"hpu_stage{TAG}_explode.png", (4.9, -5.9, 3.6), (0.05, 0.0, 1.30), 32, 128)


# Close-ups: aim at each component's core (rest point + explode offset) and
# hide every other explode copy except that component's own sensors.
CLOSE = {  # name: (core point at rest, view direction, distance)
    "comp_pump": ((0.05, 0.0, 1.0), (0.55, -1.0, 0.40), 0.78),
    "comp_valve": ((0.49, -0.05, 1.08), (1.0, -0.55, 0.65), 1.0),
    "comp_cooler": ((-0.18, 0.36, 0.94), (0.30, -1.0, 0.70), 0.92),
    "comp_accumulator": ((0.46, 0.36, 1.0), (0.55, -0.83, 0.30), 0.95),
}
for n, (core, view_dir, dist) in CLOSE.items():
    keep = {n} | {s for s, h in SENSOR_HOST.items() if h == n}
    for m, c in copies.items():
        c.hide_render = m not in keep
    target = Vector(core) + Vector(CLEAN[n])
    shoot(L.RENDERS / f"hpu_stage{TAG}_closeup_{n}.png", target + Vector(view_dir).normalized() * dist,
          target, 50, 96, (1280, 720))
for c in copies.values():
    c.hide_render = False

pose("app")
shoot(L.RENDERS / f"hpu_stage{TAG}_app_explode.png", (5.6, -6.6, 4.0), (0.0, 0.0, 1.35), 28, 96)

# ------------------------------------------------------------------ 4. restore, verify, save
pose("clean")
asset_col.hide_render = False
props_col.hide_render = False
XP.hide_render = True
cam.location, cam.rotation_euler, cam.data.lens = cam_home
sc.cycles.samples = 160
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
sc.render.filepath = str(L.RENDERS / f"hpu_stage{TAG}.png")
vl = bpy.context.view_layer
for lc in vl.layer_collection.children:
    if lc.collection == XP:
        lc.exclude = True                # off by default; tick it on in the outliner to inspect

rest_moved = [n for n in L.REQUIRED if tuple(round(v, 5) for v in bpy.data.objects[n].location) != REST[n]]
xp_names = sorted(o.name for o in XP.objects)
shared = all(copies[n].data == bpy.data.objects[n].data for n in L.REQUIRED)
print("HPU_EXPLODE " + json.dumps({
    "rest_pose_moved": rest_moved,
    "explode_objects": len(xp_names),
    "explode_names_ok": xp_names == sorted("XP_" + n for n in L.REQUIRED),
    "meshes_shared_with_asset": shared,
    "explode_in_asset_collection": [o.name for o in XP.objects if o.name in asset_col.all_objects],
}))
path = L.ASSETS / f"hpu_stage{TAG}.blend"
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
L.report(TAG)
print(f"HPU_SAVED {path}")
