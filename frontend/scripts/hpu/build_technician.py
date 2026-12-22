"""Stylized maintenance technician for the facility map: public/models/technician.glb.

Run: blender --background --factory-startup --python scripts/hpu/build_technician.py
Builds a chunky low-poly technician (navy coveralls, yellow hard hat, reflective stripes, wrench), rigid-skins it to a
12-bone armature, keys three looping clips (idle_sit, walk, work_repair) as NLA tracks, renders a 3x3 pose sheet to
assets-src/renders/technician_poses.png, saves assets-src/technician.blend and exports the GLB.
Z-up, metres, origin at the feet centre, facing -Y (glTF +Z).
"""
import json
import math
import struct
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "models" / "technician.glb"
BLEND = ROOT / "assets-src" / "technician.blend"
SHEET = ROOT / "assets-src" / "renders" / "technician_poses.png"
FPS = 24

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


def hexcol(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def material(name, color, rough=0.7, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    m.diffuse_color = hexcol(color)
    return m


MAT = {
    "coverall": material("TECH_Coverall", "#2b4358", 0.82),
    "coverall_dark": material("TECH_CoverallDark", "#1f3244", 0.85),
    "hat": material("TECH_HardHat", "#e5a317", 0.45),
    "boot": material("TECH_Boot", "#202428", 0.7),
    "stripe": material("TECH_Reflective", "#d9dee0", 0.3, 0.35),
    "skin": material("TECH_Skin", "#c8956f", 0.75),
    "glove": material("TECH_Glove", "#3b4147", 0.8),
    "eye": material("TECH_Eye", "#1a1d20", 0.4),
    "steel": material("TECH_WrenchSteel", "#a3abb0", 0.32, 0.85),
    "belt": material("TECH_Belt", "#2a2a26", 0.7),
}

parts = []


def finish(obj, mat, bone):
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.data.materials.append(MAT[mat])
    vg = obj.vertex_groups.new(name=bone)
    vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    for p in obj.data.polygons:
        p.use_smooth = True
    parts.append(obj)
    return obj


def box(size, loc, mat, bone, bevel=0.0, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    if bevel:
        bpy.ops.object.transform_apply(scale=True)
        md = o.modifiers.new("b", "BEVEL")
        md.width = bevel
        md.segments = 2
        bpy.ops.object.modifier_apply(modifier="b")
    return finish(o, mat, bone)


def sphere(r, loc, mat, bone, scale=(1, 1, 1), segs=14, rings=8):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=segs, ring_count=rings)
    o = bpy.context.object
    o.scale = scale
    return finish(o, mat, bone)


def limb(a, b, r, mat, bone, verts=10, r2=None):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2 if r2 else r, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return finish(o, mat, bone)


# ---- body ---------------------------------------------------------------------------------------
for side, sx in (("L", 1), ("R", -1)):
    x = 0.105 * sx
    limb((x, 0, 0.86), (x, 0, 0.47), 0.088, "coverall", f"Leg_{side}", r2=0.078)
    sphere(0.082, (x, 0, 0.47), "coverall", f"Leg_{side}", segs=10, rings=6)
    limb((x, 0, 0.47), (x, 0, 0.12), 0.077, "coverall", f"Shin_{side}", r2=0.072)
    limb((x, 0, 0.17), (x, 0, 0.12), 0.082, "stripe", f"Shin_{side}")  # reflective cuff
    box((0.135, 0.25, 0.12), (x, -0.035, 0.06), "boot", f"Shin_{side}", bevel=0.025)
    box((0.14, 0.07, 0.03), (x, -0.13, 0.015), "boot", f"Shin_{side}")  # steel toe sole lip

box((0.37, 0.23, 0.17), (0, 0, 0.885), "coverall", "Hips", bevel=0.04)
box((0.385, 0.245, 0.05), (0, 0, 0.965), "belt", "Hips", bevel=0.01)
box((0.09, 0.05, 0.09), (0.15, -0.125, 0.93), "belt", "Hips", bevel=0.012)  # tool pouch

box((0.44, 0.27, 0.36), (0, 0, 1.15), "coverall", "Spine", bevel=0.07)
box((0.2, 0.04, 0.12), (0, -0.13, 1.2), "coverall_dark", "Spine", bevel=0.01)  # chest pocket
for z in (1.06, 1.2):
    box((0.452, 0.282, 0.035), (0, 0, z), "stripe", "Spine", bevel=0.01)
for sx in (1, -1):
    box((0.04, 0.29, 0.2), (0.12 * sx, 0, 1.24), "stripe", "Spine", bevel=0.008)  # brace stripes
limb((0, 0, 1.32), (0, 0, 1.38), 0.055, "skin", "Head")

# head: slightly big for readability, simple face, hard hat
sphere(0.145, (0, 0, 1.47), "skin", "Head", scale=(1, 0.96, 1.04), segs=18, rings=10)
for sx in (1, -1):
    sphere(0.018, (0.048 * sx, -0.135, 1.475), "eye", "Head", segs=8, rings=5)
sphere(0.024, (0, -0.145, 1.44), "skin", "Head", segs=8, rings=5)  # nose
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.158, location=(0, 0, 1.5), segments=18, ring_count=9)
hat = bpy.context.object
bm = bmesh.new()
bm.from_mesh(hat.data)
bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.005], context="VERTS")
bm.to_mesh(hat.data)
bm.free()
hat.scale = (1, 1.06, 0.9)
finish(hat, "hat", "Head")
bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.19, depth=0.022, location=(0, -0.03, 1.5))
brim = bpy.context.object
brim.scale = (1, 1.12, 1)
finish(brim, "hat", "Head")
box((0.03, 0.26, 0.05), (0, 0, 1.64), "hat", "Head", bevel=0.012)  # ridge

for side, sx in (("L", 1), ("R", -1)):
    sh = (0.215 * sx, 0, 1.29)
    el = (0.25 * sx, 0, 1.03)
    wr = (0.262 * sx, -0.02, 0.79)
    sphere(0.078, sh, "coverall", f"Arm_{side}", segs=10, rings=6)
    limb(sh, el, 0.064, "coverall", f"Arm_{side}", r2=0.057)
    sphere(0.058, el, "coverall", f"Forearm_{side}", segs=10, rings=6)
    limb(el, wr, 0.055, "coverall", f"Forearm_{side}", r2=0.05)
    limb((wr[0], wr[1], 0.83), (wr[0], wr[1], 0.8), 0.058, "stripe", f"Forearm_{side}")
    sphere(0.068, (wr[0], wr[1] - 0.005, 0.745), "glove", f"Forearm_{side}", scale=(0.85, 1, 1.05), segs=10, rings=7)

# wrench, held in the right fist pointing forward
box((0.028, 0.26, 0.014), (-0.262, -0.16, 0.745), "steel", "Wrench_Bone", bevel=0.004)
bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.045, depth=0.018, location=(-0.262, -0.31, 0.745))
head = bpy.context.object
finish(head, "steel", "Wrench_Bone")
box((0.03, 0.05, 0.02), (-0.262, -0.345, 0.745), "boot", "Wrench_Bone")  # jaw opening (dark)

# join into one mesh
bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
body = bpy.context.object
body.name = "Technician"
body.data.name = "TechnicianMesh"
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(body.data)
bm.free()

# ---- armature -----------------------------------------------------------------------------------
bpy.ops.object.armature_add(location=(0, 0, 0))
rig = bpy.context.object
rig.name = "TechnicianRig"
rig.data.name = "TechnicianArmature"
bpy.ops.object.mode_set(mode="EDIT")
eb = rig.data.edit_bones
eb.remove(eb[0])
BONES = {
    "Root": ((0, 0, 0), (0, 0, 0.2), None),
    "Hips": ((0, 0, 0.86), (0, 0, 0.98), "Root"),
    "Spine": ((0, 0, 0.98), (0, 0, 1.32), "Hips"),
    "Head": ((0, 0, 1.34), (0, 0, 1.62), "Spine"),
    "Arm_L": ((0.215, 0, 1.29), (0.25, 0, 1.03), "Spine"),
    "Forearm_L": ((0.25, 0, 1.03), (0.262, -0.02, 0.79), "Arm_L"),
    "Arm_R": ((-0.215, 0, 1.29), (-0.25, 0, 1.03), "Spine"),
    "Forearm_R": ((-0.25, 0, 1.03), (-0.262, -0.02, 0.79), "Arm_R"),
    "Wrench_Bone": ((-0.262, -0.03, 0.745), (-0.262, -0.2, 0.745), "Forearm_R"),
    "Leg_L": ((0.105, 0, 0.86), (0.105, 0, 0.47), "Hips"),
    "Shin_L": ((0.105, 0, 0.47), (0.105, 0, 0.08), "Leg_L"),
    "Leg_R": ((-0.105, 0, 0.86), (-0.105, 0, 0.47), "Hips"),
    "Shin_R": ((-0.105, 0, 0.47), (-0.105, 0, 0.08), "Leg_R"),
}
for name, (h, t, parent) in BONES.items():
    b = eb.new(name)
    b.head, b.tail = h, t
    b.roll = 0
    if parent:
        b.parent = eb[parent]
        b.use_connect = False
bpy.ops.object.mode_set(mode="OBJECT")
body.parent = rig
md = body.modifiers.new("Armature", "ARMATURE")
md.object = rig

for pb in rig.pose.bones:
    pb.rotation_mode = "XYZ"


def tail_world(pb):
    bpy.context.view_layer.update()
    return rig.matrix_world @ pb.tail


# Each bone's "forward" sign: the X rotation that moves its tail toward -Y (the character's front).
SIGN = {}
for pb in rig.pose.bones:
    base = tail_world(pb).y
    pb.rotation_euler = (0.3, 0, 0)
    moved = tail_world(pb).y
    pb.rotation_euler = (0, 0, 0)
    SIGN[pb.name] = -1 if moved > base else 1
bpy.context.view_layer.update()

D = math.radians

# Wrench_Bone lies horizontal, so "forward" is ambiguous for it: find the X sign that tips its tail down instead.
_wb = rig.pose.bones["Wrench_Bone"]
_z0 = tail_world(_wb).z
_wb.rotation_euler = (SIGN["Wrench_Bone"] * 0.3, 0, 0)
WRENCH_DOWN = 1 if tail_world(_wb).z < _z0 else -1
_wb.rotation_euler = (0, 0, 0)


def pose_all(pose):
    for pb in rig.pose.bones:
        v = pose.get(pb.name, (0, 0, 0))
        fwd, twist, side = v[:3]
        loc = v[3] if len(v) > 3 else None
        pb.rotation_euler = (SIGN[pb.name] * D(fwd), D(twist), D(side))
        pb.location = (0, 0, 0)
        if loc is not None:
            # pose-bone location is in bone space; Root and Hips point +Z, so bone-local Y is world up
            pb.location = (loc[0], loc[2], -loc[1])


def key_all(frame):
    for pb in rig.pose.bones:
        pb.keyframe_insert("rotation_euler", frame=frame)
        pb.keyframe_insert("location", frame=frame)


def walk(t):
    p = 2 * math.pi * t / 24
    s, c = math.sin(p), math.cos(p)
    return {
        "Hips": (0, 6 * s, 0, (0, 0, -0.018 * math.cos(2 * p))),
        "Spine": (6, -5 * s, 0),
        "Head": (-4, 3 * s, 0),
        "Leg_L": (26 * s, 0, 0), "Leg_R": (-26 * s, 0, 0),
        "Shin_L": (-(6 + 38 * max(0.0, c)), 0, 0), "Shin_R": (-(6 + 38 * max(0.0, -c)), 0, 0),
        "Arm_L": (-20 * s, 0, 4), "Arm_R": (12 + 10 * s, 0, -4),
        "Forearm_L": (14, 0, 0), "Forearm_R": (28, 0, 0),
        "Wrench_Bone": (WRENCH_DOWN * 70, 0, 0),
    }


def idle_sit(t):
    breath = math.sin(2 * math.pi * t / 30)
    glance = 0.0
    if 14 <= t <= 46:
        glance = math.sin(math.pi * (t - 14) / 32) ** 2
    return {
        "Root": (0, 0, 0, (0, 0, -0.3)),
        "Spine": (6 + 1.5 * breath, 0, 0),
        "Head": (4 - 1.0 * breath, 28 * glance, 0),
        "Leg_L": (86, 0, 3), "Leg_R": (86, 0, -3),
        "Shin_L": (-86, 0, 0), "Shin_R": (-86, 0, 0),
        "Arm_L": (34 + breath, 0, 5), "Arm_R": (30 + breath, 0, -5),
        "Forearm_L": (40, 0, 0), "Forearm_R": (52, 0, 0),
        "Wrench_Bone": (WRENCH_DOWN * 85, 0, 0),
    }


def work_repair(t):
    turn = math.sin(2 * math.pi * t / 16) if t < 32 else 0.0
    check = math.sin(math.pi * (t - 32) / 16) if t >= 32 else 0.0
    return {
        "Hips": (0, 0, 0, (0, 0, -0.05)),
        "Spine": (24 - 9 * check, 0, 0),
        "Head": (14 - 22 * check + 4 * check * check, 0, 0),
        "Leg_L": (18, 0, 2), "Shin_L": (-26, 0, 0),
        "Leg_R": (6, 0, -2), "Shin_R": (-16, 0, 0),
        "Arm_L": (52, 0, 8), "Forearm_L": (38, 0, 0),
        "Arm_R": (66 + 9 * turn - 12 * check, 0, -6), "Forearm_R": (22 + 6 * turn, 48 * turn, 0),
        "Wrench_Bone": (WRENCH_DOWN * 55, 0, 0),
    }


CLIPS = [("idle_sit", 60, idle_sit), ("walk", 24, walk), ("work_repair", 48, work_repair)]
rig.animation_data_create()
ad = rig.animation_data
actions = {}
for name, length, fn in CLIPS:
    act = bpy.data.actions.new(name)
    ad.action = act
    for f in range(0, length + 1, 2):
        pose_all(fn(f))
        key_all(f)
    actions[name] = (act, length)
    track = ad.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, act)
    if hasattr(strip, "action_slot") and len(act.slots):
        strip.action_slot = act.slots[0]
    ad.action = None
pose_all({})
bpy.context.view_layer.update()

# ---- counts -------------------------------------------------------------------------------------
dg = bpy.context.evaluated_depsgraph_get()
m = body.evaluated_get(dg).to_mesh()
m.calc_loop_triangles()
TRIS = len(m.loop_triangles)
body.evaluated_get(dg).to_mesh_clear()
print(f"[tech] tris={TRIS}")

# ---- pose sheet ---------------------------------------------------------------------------------
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.shading.light = "STUDIO"
scene.display.shading.color_type = "MATERIAL"
scene.display.shading.show_shadows = True
scene.display.shading.show_cavity = True
scene.render.resolution_x, scene.render.resolution_y = 300, 380
scene.render.film_transparent = False
scene.world = bpy.data.worlds.new("W")
cam_data = bpy.data.cameras.new("Cam")
cam_data.type = "ORTHO"
cam_data.ortho_scale = 2.05
cam = bpy.data.objects.new("PreviewCam", cam_data)
scene.collection.objects.link(cam)
cam.location = (2.6, -3.4, 2.5)
cam.rotation_euler = (Vector((0, 0, 0.82)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam
SHEET.parent.mkdir(parents=True, exist_ok=True)
tiles = []
ad.use_nla = False
for name, (act, length) in actions.items():
    ad.action = act
    if hasattr(ad, "action_slot") and len(act.slots):
        ad.action_slot = act.slots[0]
    for f in (0, length // 3, (2 * length) // 3):
        scene.frame_set(f)
        path = str(SHEET.parent / f"_tile_{name}_{f}.png")
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(path)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(img.size[1], img.size[0], 4)
        tiles.append(px)
        bpy.data.images.remove(img)
        Path(path).unlink()
ad.action = None
ad.use_nla = True
scene.frame_set(0)
rows = [np.concatenate(tiles[i * 3:(i + 1) * 3], axis=1) for i in range(3)]
sheet = np.concatenate(rows[::-1], axis=0)  # image rows are bottom-up
out = bpy.data.images.new("sheet", sheet.shape[1], sheet.shape[0], alpha=True)
out.pixels = sheet.ravel()
out.filepath_raw = str(SHEET)
out.file_format = "PNG"
out.save()
bpy.data.objects.remove(cam)

# ---- save + export ------------------------------------------------------------------------------
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
bpy.ops.object.select_all(action="DESELECT")
rig.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(
    filepath=str(OUT), export_format="GLB", use_selection=True, export_apply=True, export_texcoords=False,
    export_skins=True, export_animations=True, export_animation_mode="NLA_TRACKS", export_cameras=False,
    export_lights=False, export_draco_mesh_compression_enable=False, export_frame_range=False,
    export_force_sampling=True, export_optimize_animation_size=True,
)
raw = OUT.read_bytes()
js = json.loads(raw[20:20 + struct.unpack("<I", raw[12:16])[0]])
print(f"[tech] wrote {OUT.name} {len(raw)} bytes; animations={[a['name'] for a in js.get('animations', [])]}; "
      f"nodes={[n['name'] for n in js['nodes']]}")
