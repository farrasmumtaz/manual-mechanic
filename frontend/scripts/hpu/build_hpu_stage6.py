"""HPU stage 6: cinematic push-in camera + web GLB export.

Opens hpu_stage5.blend (left untouched).
A) CAM_PushIn: 240 frames @ 24 fps, eased Bezier move from the full 3/4 view
   to a close framing of comp_valve, comp_pump and the PS1/PS2 sensors, with
   subtle depth of field focused on comp_valve. Preview stills at frames
   1, 120 and 240 (Cycles, denoised, 1280x720).
B) Exports ONLY the HPU_Asset collection to
   frontend/public/models/hydraulic-unit-detailed.glb: modifiers applied, no
   textures/UVs (no image is used), no cameras/lights/animation, no Draco
   (the app decodes with MeshoptDecoder only; Draco was removed for CSP).

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage6.py
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402

STAGE = 6
GLB = L.FRONTEND / "public" / "models" / "hydraulic-unit-detailed.glb"
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage5.blend"))
sc = bpy.context.scene

# Guard frames clashed with the motor fan cowl and the cover: see hpu_fixes.py.
from hpu_fixes import rebuild_guards  # noqa: E402

rebuild_guards()

# ================================================================= A) camera move
sc.render.fps = 24
sc.frame_start, sc.frame_end = 1, 240
L.use_collection(L.ENV_COL)
for n in ("CAM_PushIn", "CAM_Target", "CAM_Focus_Valve"):
    o = bpy.data.objects.get(n)
    if o:
        bpy.data.objects.remove(o, do_unlink=True)


def empty(name, loc):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.08
    e.location = loc
    bpy.data.collections[L.ENV_COL].objects.link(e)
    return e


START_TARGET = Vector((-0.05, 0.0, 0.62))
START_CAM = Vector((3.55, -4.35, 2.35))
END_TARGET = Vector((0.32, -0.08, 1.06))          # between pump, valve, PS1/PS2
END_CAM = END_TARGET + Vector((0.45, -0.65, 0.75)).normalized() * 1.45  # high enough that the guard's top rail stays out of frame

target = empty("CAM_Target", START_TARGET)
focus = empty("CAM_Focus_Valve", (0.48, -0.05, 1.10))

cd = bpy.data.cameras.new("CAM_PushIn")
cam = bpy.data.objects.new("CAM_PushIn", cd)
bpy.data.collections[L.ENV_COL].objects.link(cam)
cd.sensor_width = 36
cd.dof.use_dof = True
cd.dof.focus_object = focus
cd.dof.aperture_fstop = 4.0                      # subtle at the wide end, gentle at the close end
tr = cam.constraints.new('TRACK_TO')
tr.target = target
tr.track_axis, tr.up_axis = 'TRACK_NEGATIVE_Z', 'UP_Y'

# Two Bezier keys with auto-clamped handles = zero velocity at both ends (ease in/out).
prefs = bpy.context.preferences.edit
prefs.keyframe_new_interpolation_type = 'BEZIER'
prefs.keyframe_new_handle_type = 'AUTO_CLAMPED'
for frame, cpos, tpos, lens in ((1, START_CAM, START_TARGET, 42), (240, END_CAM, END_TARGET, 50)):
    cam.location, target.location, cd.lens = cpos, tpos, lens
    cam.keyframe_insert("location", frame=frame)
    target.keyframe_insert("location", frame=frame)
    cd.keyframe_insert("lens", frame=frame)
# The close end sits nearer the key light: ease exposure down so steel keeps detail.
for frame, ev in ((1, 0.0), (240, -0.55)):
    sc.view_settings.exposure = ev
    sc.view_settings.keyframe_insert("exposure", frame=frame)
sc.camera = cam
for col in (L.ASSET_COL, L.ENV_COL, L.PROPS_COL, L.LIGHTS_COL):
    bpy.data.collections[col].hide_render = False
xp = bpy.data.collections.get("Explode_Preview")
if xp:
    xp.hide_render = True

blend = L.save_stage(STAGE)

# ================================================================= B) web export (before the long renders)
before_vis = {c: bpy.data.collections[c].hide_viewport for c in (L.ENV_COL, L.PROPS_COL, L.LIGHTS_COL)}
for c in (L.ENV_COL, L.PROPS_COL, L.LIGHTS_COL):
    bpy.data.collections[c].hide_viewport = True
L.use_collection(L.ASSET_COL)
problems = []
for n in L.REQUIRED:
    o = bpy.data.objects[n]
    if any(abs(s - 1) > 1e-6 for s in o.scale) or any(abs(r) > 1e-6 for r in o.rotation_euler) or o.parent:
        problems.append(n)
assert not problems, f"unapplied transforms: {problems}"
kw = dict(filepath=str(GLB), export_format='GLB', use_active_collection=True, export_apply=True,
          export_yup=True, export_texcoords=False, export_tangents=False, export_cameras=False,
          export_lights=False, export_animations=False, export_extras=False,
          export_draco_mesh_compression_enable=False, export_materials='EXPORT')
bpy.ops.export_scene.gltf(**kw)
for c, v in before_vis.items():
    bpy.data.collections[c].hide_viewport = v
print(f"HPU_EXPORTED {GLB} {GLB.stat().st_size} bytes")

# ================================================================= A) preview stills
sc.render.engine = 'CYCLES'
sc.cycles.samples = 128
sc.cycles.use_denoising = True
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
for f in (1, 120, 240):
    sc.frame_set(f)
    sc.render.filepath = str(L.RENDERS / f"hpu_stage{STAGE}_f{f:03d}.png")
    bpy.ops.render.render(write_still=True)
sc.frame_set(1)
sc.render.filepath = str(L.RENDERS / "hpu_stage6_anim" / "frame_")   # for a full 240-frame render later
L.report(STAGE)
print(f"HPU_SAVED {blend}")
