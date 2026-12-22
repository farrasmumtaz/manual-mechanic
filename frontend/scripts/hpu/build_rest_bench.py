"""Workshop rest bench for the facility map: public/models/rest_bench.glb.

Run: blender --background --factory-startup --gpu-backend opengl --python scripts/hpu/build_rest_bench.py
2.2 m wide, 0.48 m seat height, 0.45 m deep, steel frame with wood slats and a backrest. Origin at floor centre, seated
people face -Y (glTF +Z). Empties seat_slot_1..3 mark where a seated technician's origin goes (floor level, under the
hips), so the app places a sitting technician at a slot's x/z.
"""
import json
import struct
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "models" / "rest_bench.glb"
BLEND = ROOT / "assets-src" / "rest_bench.blend"
W, SEAT_H, DEPTH = 2.2, 0.48, 0.45

bpy.ops.wm.read_factory_settings(use_empty=True)


def hexcol(h):
    c = [int(h.lstrip("#")[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]


def material(name, color, rough, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexcol(color)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    return m


STEEL = material("BENCH_Steel", "#3d4a52", 0.5, 0.6)
WOOD = material("BENCH_Wood", "#8a6a4a", 0.72)
FOOT = material("BENCH_Foot", "#1d2024", 0.8)
parts = []


def box(size, loc, mat, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel:
        md = o.modifiers.new("b", "BEVEL")
        md.width = bevel
        md.segments = 1
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(mat)
    parts.append(o)


T = 0.04  # square tube
for x in (-W / 2 + 0.06, 0, W / 2 - 0.06):
    for y in (-DEPTH / 2 + 0.04, DEPTH / 2 - 0.04):
        box((T, T, SEAT_H - 0.04), (x, y, (SEAT_H - 0.04) / 2), STEEL)
        box((0.07, 0.07, 0.015), (x, y, 0.0075), FOOT)
    box((T, DEPTH, T), (x, 0, SEAT_H - 0.06), STEEL)  # seat cross-rail
    box((T, DEPTH, T), (x, 0, 0.12), STEEL)  # foot rail
    box((T, T, 0.42), (x, DEPTH / 2 - 0.04, SEAT_H + 0.19), STEEL)  # backrest post
for y in (-DEPTH / 2 + 0.04, DEPTH / 2 - 0.04):
    box((W - 0.06, T, T), (0, y, SEAT_H - 0.06), STEEL)
for i in range(4):
    y = -DEPTH / 2 + 0.06 + i * (DEPTH - 0.12) / 3
    box((W, 0.095, 0.03), (0, y, SEAT_H - 0.015), WOOD, bevel=0.006)
for z in (SEAT_H + 0.17, SEAT_H + 0.32):
    box((W, 0.025, 0.1), (0, DEPTH / 2 - 0.015, z), WOOD, bevel=0.006)

bpy.ops.object.select_all(action="DESELECT")
for p in parts:
    p.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
bench = bpy.context.object
bench.name = "RestBench"
bench.data.name = "RestBenchMesh"

slots = []
for i, x in enumerate((-0.7, 0.0, 0.7), start=1):
    e = bpy.data.objects.new(f"seat_slot_{i}", None)
    e.empty_display_type = "ARROWS"
    e.empty_display_size = 0.15
    e.location = (x, 0.03, 0)
    e.parent = bench
    bpy.context.scene.collection.objects.link(e)
    slots.append(e)

dg = bpy.context.evaluated_depsgraph_get()
m = bench.evaluated_get(dg).to_mesh()
m.calc_loop_triangles()
print(f"[bench] tris={len(m.loop_triangles)}")
bench.evaluated_get(dg).to_mesh_clear()

bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
bpy.ops.object.select_all(action="DESELECT")
bench.select_set(True)
for e in slots:
    e.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=str(OUT), export_format="GLB", use_selection=True, export_apply=True, export_texcoords=False,
    export_animations=False, export_cameras=False, export_lights=False, export_draco_mesh_compression_enable=False,
)
raw = OUT.read_bytes()
js = json.loads(raw[20:20 + struct.unpack("<I", raw[12:16])[0]])
print(f"[bench] wrote {OUT.name} {len(raw)} bytes; nodes={[(n['name'], n.get('translation')) for n in js['nodes']]}")
