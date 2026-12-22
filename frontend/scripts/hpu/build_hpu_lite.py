"""Export a decimated copy of the stage 6 HPU for the factory overview (public/models/hydraulic-unit-lite.glb).

Run: blender --background --factory-startup --python scripts/hpu/build_hpu_lite.py
Opens assets-src/hpu_stage6.blend read-only (never saves it). Every HPU_Asset mesh gets a Decimate (collapse)
modifier with one shared ratio, found by bisection so the whole unit lands at or under TARGET_TRIS.
"""
import os
from pathlib import Path

import bpy

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets-src" / "hpu_stage6.blend"
OUT = ROOT / "public" / "models" / "hydraulic-unit-lite.glb"
TARGET_TRIS = int(os.environ.get("HPU_LITE_TRIS", "14500"))

bpy.ops.wm.open_mainfile(filepath=str(SRC))
col = bpy.data.collections["HPU_Asset"]
meshes = [o for o in col.all_objects if o.type == "MESH"]


def tri_count():
    dg = bpy.context.evaluated_depsgraph_get()
    total = 0
    for o in meshes:
        ev = o.evaluated_get(dg)
        m = ev.to_mesh()
        m.calc_loop_triangles()
        total += len(m.loop_triangles)
        ev.to_mesh_clear()
    return total


mods = []
for o in meshes:
    md = o.modifiers.new("LiteDecimate", "DECIMATE")
    md.decimate_type = "COLLAPSE"
    md.use_collapse_triangulate = True
    mods.append(md)

lo, hi = 0.02, 1.0
for _ in range(14):
    mid = (lo + hi) / 2
    for md in mods:
        md.ratio = mid
    if tri_count() > TARGET_TRIS:
        hi = mid
    else:
        lo = mid
for md in mods:
    md.ratio = lo
print(f"[lite] ratio={lo:.4f} tris={tri_count()}")

bpy.ops.object.select_all(action="DESELECT")
for o in col.all_objects:
    o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.export_scene.gltf(
    filepath=str(OUT), export_format="GLB", use_selection=True, export_apply=True,
    export_texcoords=False, export_cameras=False, export_lights=False, export_animations=False,
    export_draco_mesh_compression_enable=False,
)
print(f"[lite] wrote {OUT} ({OUT.stat().st_size} bytes)")
