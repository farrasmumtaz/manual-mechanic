"""HPU stage 5: hero lighting (Lights collection only, never exported).

Opens hpu_stage4_5.blend (left untouched). Removes every existing light,
dims the studio room, and lights the HPU with:
  LGT_Key_Overhead  one warm soft area light, overhead, forward-left of the HPU
  LGT_Rim_Cool      a subtle cool area light from back-right
  LGT_Fill_Ambient  a very low, very large neutral fill + a dim world
Renders Cycles, 128 samples, denoised, 1280x720.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage5.py
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402

STAGE = 5
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage4_5.blend"))

# ------------------------------------------------------------------ remove all existing lights
removed = [o.name for o in bpy.data.objects if o.type == 'LIGHT']
for o in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(o, do_unlink=True)
for ld in list(bpy.data.lights):
    bpy.data.lights.remove(ld)

# ------------------------------------------------------------------ dim the studio room
DIM = 0.5
for m in bpy.data.materials:
    if not m.name.startswith("Studio_") or not m.use_nodes:
        continue
    for n in m.node_tree.nodes:
        if n.type == 'BSDF_PRINCIPLED' and not n.inputs["Base Color"].is_linked:
            c = n.inputs["Base Color"].default_value
            n.inputs["Base Color"].default_value = (c[0] * DIM, c[1] * DIM, c[2] * DIM, 1)
        if n.type == 'VALTORGB':
            for el in n.color_ramp.elements:
                c = el.color
                el.color = (c[0] * DIM, c[1] * DIM, c[2] * DIM, 1)

world = bpy.context.scene.world
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (0.16, 0.17, 0.19, 1)
bg.inputs["Strength"].default_value = 0.05

# ------------------------------------------------------------------ new lights
L.use_collection(L.LIGHTS_COL)


def area(name, loc, target, power, size, size_y, color, spread_deg):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = size, size_y
    ld.energy = power
    ld.color = color
    ld.spread = math.radians(spread_deg)
    ob = bpy.data.objects.new(name, ld)
    bpy.data.collections[L.LIGHTS_COL].objects.link(ob)
    ob.location = loc
    L.aim(ob, target)
    return ob


# Camera sits at +X/-Y; "forward-left" of the HPU as framed = toward -X/-Y.
area("LGT_Key_Overhead", (-0.75, -1.05, 3.05), (0.05, 0.0, 0.95), 300, 1.6, 1.1, (1.0, 0.86, 0.72), 65)
area("LGT_Rim_Cool", (1.35, 2.45, 1.95), (-0.35, 0.0, 1.0), 420, 0.6, 1.3, (0.72, 0.84, 1.0), 60)
area("LGT_Fill_Ambient", (3.6, -3.2, 1.5), (0.0, 0.0, 0.8), 35, 3.0, 3.0, (1.0, 1.0, 1.0), 180)

# ------------------------------------------------------------------ render
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 128
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.0
for col in (L.ASSET_COL, L.PROPS_COL, L.ENV_COL):
    bpy.data.collections[col].hide_render = False
sc.render.filepath = str(L.RENDERS / f"hpu_stage{STAGE}.png")
bpy.ops.render.render(write_still=True)

lights = {o.name: o.users_collection[0].name for o in bpy.data.objects if o.type == 'LIGHT'}
print("HPU_LIGHTS " + json.dumps({"removed": removed, "now": lights}))
blend = L.save_stage(STAGE)
L.report(STAGE)
print(f"HPU_SAVED {blend}")
