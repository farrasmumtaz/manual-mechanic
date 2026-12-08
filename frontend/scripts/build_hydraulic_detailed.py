"""Build the detailed, explodable hydraulic power unit (.blend + Draco .glb).

Contains 12 mechanical assemblies (split casing, 4 ML-predicted components,
and neutral auxiliaries with flanges, bolts, fins, spool/spring, bladder,
coupling, impeller/gear, piping) + all 17 UCI hydraulic sensors mounted at
meaningful circuit points.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python frontend/scripts/build_hydraulic_detailed.py
"""
from __future__ import annotations

import math
from pathlib import Path
import bpy
import bmesh
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)


def make_mat(name: str, color: tuple[float, float, float], metallic=0.1, roughness=0.45, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 1.0:
        mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'OPAQUE'
    mat.diffuse_color = (*color, alpha)
    return mat


MAT_BLUE = make_mat("HPU_PaintedBlue", (0.10, 0.24, 0.36), metallic=0.20, roughness=0.56)
MAT_BODY = make_mat("HPU_ReservoirBody", (0.14, 0.31, 0.42), metallic=0.20, roughness=0.56)
MAT_SHELL = make_mat("HPU_SplitShell", (0.20, 0.38, 0.48), metallic=0.20, roughness=0.56)
MAT_STEEL = make_mat("HPU_MachinedSteel", (0.72, 0.76, 0.80), metallic=0.88, roughness=0.22)
MAT_DARK = make_mat("HPU_DarkIron", (0.09, 0.11, 0.13), metallic=0.45, roughness=0.46)
MAT_BRASS = make_mat("HPU_BrassFitting", (0.86, 0.66, 0.20), metallic=0.90, roughness=0.20)
MAT_COPPER = make_mat("HPU_CopperFin", (0.76, 0.40, 0.22), metallic=0.80, roughness=0.28)
MAT_RUBBER = make_mat("HPU_RubberBladder", (0.035, 0.04, 0.045), metallic=0.0, roughness=0.90)
MAT_YELLOW = make_mat("HPU_SafetyYellow", (0.94, 0.66, 0.08), metallic=0.10, roughness=0.40)
MAT_GLASS = make_mat("HPU_CutawayGlass", (0.78, 0.88, 0.92), metallic=0.05, roughness=0.15, alpha=0.42)
MAT_OIL = make_mat("HPU_HydraulicOil", (0.76, 0.52, 0.14), metallic=0.0, roughness=0.15, alpha=0.55)
MAT_SENSOR_PRESS = make_mat("HPU_SensorPressure", (0.14, 0.52, 0.92), metallic=0.35, roughness=0.28)
MAT_SENSOR_FLOW = make_mat("HPU_SensorFlow", (0.08, 0.68, 0.52), metallic=0.35, roughness=0.28)
MAT_SENSOR_TEMP = make_mat("HPU_SensorTemp", (0.92, 0.40, 0.12), metallic=0.35, roughness=0.28)
MAT_SENSOR_VIB = make_mat("HPU_SensorVib", (0.68, 0.30, 0.88), metallic=0.35, roughness=0.28)
MAT_SENSOR_VIRT = make_mat("HPU_SensorVirtual", (0.14, 0.74, 0.92), metallic=0.25, roughness=0.30)


def create_shared_bolt_mesh():
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.018, depth=0.032)
    obj = bpy.context.object
    obj.name = "_SharedHexBolt"
    obj.data.materials.append(MAT_STEEL)
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    return mesh


def create_shared_fin_mesh():
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.object
    obj.dimensions = (0.012, 0.34, 0.28)
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(MAT_COPPER)
    mesh = obj.data
    bpy.data.objects.remove(obj, do_unlink=True)
    return mesh


SHARED_BOLT_MESH = create_shared_bolt_mesh()
SHARED_FIN_MESH = create_shared_fin_mesh()


def add_box(loc, dims, mat, bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.dimensions = dims
    bpy.ops.object.transform_apply(scale=True)
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
    obj.data.materials.append(mat)
    return obj


def add_cyl(loc, r, d, mat, rot=(0, 0, 0), verts=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.data.materials.append(mat)
    return obj


def add_bolt_instance(loc, rot=(0, 0, 0)):
    obj = bpy.data.objects.new("BoltInst", SHARED_BOLT_MESH)
    obj.location = loc
    obj.rotation_euler = rot
    bpy.context.collection.objects.link(obj)
    return obj


def add_fin_instance(loc):
    obj = bpy.data.objects.new("FinInst", SHARED_FIN_MESH)
    obj.location = loc
    bpy.context.collection.objects.link(obj)
    return obj


def add_pipe(points, radius, mat):
    curve = bpy.data.curves.new("PipeCurve", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 2
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for pt, coords in zip(spline.points, points):
        pt.co = (*coords, 1.0)
    obj = bpy.data.objects.new("PipeObj", curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def add_helix_spring(center, radius, height, turns, mat):
    curve = bpy.data.curves.new("SpringCurve", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = 0.008
    curve.bevel_resolution = 2
    spline = curve.splines.new("POLY")
    steps = turns * 12
    spline.points.add(steps)
    cx, cy, cz = center
    for i in range(steps + 1):
        t = i / steps
        ang = t * turns * 2 * math.pi
        x = cx + radius * math.cos(ang)
        y = cy + radius * math.sin(ang)
        z = cz - height / 2 + t * height
        spline.points[i].co = (x, y, z, 1.0)
    obj = bpy.data.objects.new("SpringObj", curve)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def join_as(name: str, objs: list, pivot: tuple[float, float, float]):
    """Join parts into a single named mesh object with origin at `pivot`."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.object
    joined.name = name
    # Set pivot cleanly to `pivot` without moving world geometry
    saved_cursor = bpy.context.scene.cursor.location.copy()
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = saved_cursor
    return joined


# ============================================================
# 1. Splitting Casing / Reservoir Cover / Hollow Base Tank
# ============================================================
base_parts = [
    add_box((0, 0, 0.09), (2.0, 1.25, 0.16), MAT_BLUE, 0.015),
    # Hollow tank bottom & 4 side walls so tank interior is visible when cover opens
    add_box((-0.22, 0, 0.20), (1.36, 0.96, 0.06), MAT_BODY, 0.01),
    add_box((-0.22, -0.45, 0.42), (1.36, 0.06, 0.46), MAT_BODY, 0.01),
    add_box((-0.22, 0.45, 0.42), (1.36, 0.06, 0.46), MAT_BODY, 0.01),
    add_box((-0.87, 0, 0.42), (0.06, 0.96, 0.46), MAT_BODY, 0.01),
    add_box((0.43, 0, 0.42), (0.06, 0.96, 0.46), MAT_BODY, 0.01),
    # Internal baffle plate, suction strainer screen, return diffuser, and amber oil level
    add_box((-0.22, 0, 0.36), (0.04, 0.82, 0.30), MAT_STEEL, 0.005),
    add_cyl((-0.56, -0.22, 0.32), 0.085, 0.22, MAT_BRASS, (0, math.pi / 2, 0), verts=16),
    add_cyl((0.18, 0.22, 0.34), 0.065, 0.20, MAT_STEEL, (0, 0, 0), verts=16),
    add_box((-0.22, 0, 0.33), (1.22, 0.82, 0.22), MAT_OIL, 0.005),
    # Sight glass gauge on front wall
    add_box((-0.905, -0.26, 0.42), (0.03, 0.12, 0.30), MAT_STEEL, 0.004),
    add_box((-0.92, -0.26, 0.40), (0.015, 0.06, 0.20), MAT_YELLOW, 0.003),
]
join_as("part_reservoir_base", base_parts, (-0.2, 0, 0.35))

cover_parts = [
    add_box((-0.22, 0, 0.70), (1.42, 1.02, 0.07), MAT_BLUE, 0.015),
    add_cyl((-0.75, 0.32, 0.78), 0.08, 0.10, MAT_YELLOW),
]
for bx in (-0.86, -0.22, 0.42):
    for by in (-0.44, 0.44):
        cover_parts.append(add_bolt_instance((bx, by, 0.745)))
join_as("reservoir_cover", cover_parts, (-0.22, 0, 0.72))

shell_l_parts = [
    add_box((0.0, -0.58, 1.02), (1.76, 0.08, 0.62), MAT_SHELL, 0.015),
    add_box((-0.84, -0.32, 1.02), (0.08, 0.56, 0.62), MAT_SHELL, 0.015),
]
join_as("casing_shell_left", shell_l_parts, (0.0, -0.52, 1.02))

shell_r_parts = [
    add_box((0.0, 0.58, 1.02), (1.76, 0.08, 0.62), MAT_SHELL, 0.015),
    add_box((0.84, 0.32, 1.02), (0.08, 0.56, 0.62), MAT_SHELL, 0.015),
]
join_as("casing_shell_right", shell_r_parts, (0.0, 0.52, 1.02))

# ============================================================
# 2. Motor & Coupling (Neutral)
# ============================================================
motor_parts = [
    add_cyl((-0.50, 0.0, 1.00), 0.21, 0.58, MAT_BLUE, (0, math.pi / 2, 0)),
    add_cyl((-0.82, 0.0, 1.00), 0.18, 0.07, MAT_DARK, (0, math.pi / 2, 0)),
    add_box((-0.52, 0.0, 1.24), (0.24, 0.22, 0.14), MAT_BLUE, 0.01),
]
for fx in (-0.70, -0.60, -0.50, -0.40, -0.30):
    motor_parts.append(add_cyl((fx, 0.0, 1.00), 0.225, 0.02, MAT_STEEL, (0, math.pi / 2, 0)))
join_as("part_motor", motor_parts, (-0.52, 0.0, 1.00))

coupling_parts = [
    add_cyl((-0.14, 0.0, 1.00), 0.11, 0.14, MAT_STEEL, (0, math.pi / 2, 0)),
    add_cyl((-0.14, 0.0, 1.00), 0.125, 0.04, MAT_DARK, (0, math.pi / 2, 0)),
]
for ang in (0, math.pi / 2, math.pi, 3 * math.pi / 2):
    coupling_parts.append(add_bolt_instance((-0.14, 0.125 * math.cos(ang), 1.00 + 0.125 * math.sin(ang)), (0, math.pi / 2, 0)))
join_as("part_coupling", coupling_parts, (-0.14, 0.0, 1.00))

# ============================================================
# 3. Main ML-Predicted Components (Pump, Valve, Cooler, Accumulator)
# ============================================================
# 3a. Pump (housing + bolted flange + internal impeller/gear detail)
pump_parts = [
    add_cyl((0.06, 0.0, 1.00), 0.16, 0.26, MAT_STEEL, (0, math.pi / 2, 0)),
    add_cyl((-0.07, 0.0, 1.00), 0.20, 0.035, MAT_DARK, (0, math.pi / 2, 0)),
    add_cyl((0.19, 0.0, 1.00), 0.20, 0.035, MAT_DARK, (0, math.pi / 2, 0)),
    # Visible internal gear rotor / impeller
    add_cyl((0.06, 0.0, 1.00), 0.09, 0.16, MAT_BRASS, (0, math.pi / 2, 0), verts=12),
    add_cyl((0.06, 0.0, 1.19), 0.05, 0.10, MAT_BRASS),
]
for ang in range(0, 6):
    a = ang * math.pi / 3
    pump_parts.append(add_bolt_instance((-0.07, 0.17 * math.cos(a), 1.00 + 0.17 * math.sin(a)), (0, math.pi / 2, 0)))
    pump_parts.append(add_bolt_instance((0.19, 0.17 * math.cos(a), 1.00 + 0.17 * math.sin(a)), (0, math.pi / 2, 0)))
join_as("comp_pump", pump_parts, (0.06, 0.0, 1.00))

# 3b. Proportional Valve (manifold + solenoids + visible spool & helical spring)
valve_parts = [
    add_box((0.48, -0.05, 0.96), (0.44, 0.56, 0.24), MAT_STEEL, 0.012),
    add_cyl((0.48, -0.20, 1.18), 0.065, 0.22, MAT_DARK),
    add_cyl((0.48, 0.05, 1.18), 0.065, 0.22, MAT_DARK),
    add_cyl((0.48, -0.20, 1.30), 0.072, 0.03, MAT_BLUE),
    add_cyl((0.48, 0.05, 1.30), 0.072, 0.03, MAT_BLUE),
    # Spool shaft + helical return spring
    add_cyl((0.48, -0.05, 1.08), 0.028, 0.36, MAT_BRASS, (math.pi / 2, 0, 0)),
    add_helix_spring((0.48, -0.26, 1.08), 0.042, 0.12, 4, MAT_STEEL),
]
for bx in (0.30, 0.66):
    for by in (-0.28, 0.18):
        valve_parts.append(add_bolt_instance((bx, by, 1.09)))
join_as("comp_valve", valve_parts, (0.48, -0.05, 1.02))

# 3c. Oil Cooler (core body + instanced copper fins + ports)
cooler_parts = [
    add_box((-0.18, 0.36, 0.94), (0.50, 0.26, 0.30), MAT_DARK, 0.01),
    add_cyl((-0.44, 0.36, 1.02), 0.045, 0.08, MAT_BRASS, (0, math.pi / 2, 0)),
    add_cyl((0.08, 0.36, 0.86), 0.045, 0.08, MAT_BRASS, (0, math.pi / 2, 0)),
]
for i in range(11):
    cooler_parts.append(add_fin_instance((-0.38 + i * 0.04, 0.36, 0.94)))
join_as("comp_cooler", cooler_parts, (-0.18, 0.36, 0.94))

# 3d. Hydraulic Accumulator (cutaway shell + internal rubber bladder + N2 valve)
acc_parts = [
    add_cyl((0.46, 0.36, 1.00), 0.15, 0.42, MAT_GLASS),
    add_cyl((0.46, 0.36, 1.00), 0.095, 0.30, MAT_RUBBER),
    add_cyl((0.46, 0.36, 1.24), 0.04, 0.07, MAT_BRASS),
    add_cyl((0.46, 0.36, 0.77), 0.16, 0.05, MAT_DARK),
]
join_as("comp_accumulator", acc_parts, (0.46, 0.36, 1.00))

# ============================================================
# 4. Filter & Piping (Neutral)
# ============================================================
filter_parts = [
    add_cyl((-0.58, -0.34, 0.92), 0.09, 0.24, MAT_YELLOW),
    add_box((-0.58, -0.34, 1.06), (0.20, 0.20, 0.07), MAT_STEEL, 0.008),
]
join_as("part_filter", filter_parts, (-0.58, -0.34, 0.95))

piping_parts = [
    add_pipe([(0.19, 0.0, 1.00), (0.30, 0.0, 1.00), (0.30, -0.05, 0.96)], 0.028, MAT_STEEL),
    add_pipe([(0.48, 0.18, 0.96), (0.46, 0.36, 0.79)], 0.025, MAT_RUBBER),
    add_pipe([(0.26, -0.05, 0.92), (0.08, 0.36, 0.86)], 0.025, MAT_RUBBER),
    add_pipe([(-0.44, 0.36, 1.02), (-0.58, -0.34, 1.06)], 0.024, MAT_RUBBER),
    add_pipe([(-0.58, -0.34, 0.80), (-0.07, 0.0, 0.92)], 0.026, MAT_STEEL),
]
join_as("part_piping", piping_parts, (0.0, 0.0, 0.95))


# ============================================================
# 5. All 17 UCI Hydraulic Sensors Mounted on the Circuit (~1.5x scale)
# ============================================================
def make_sensor_transducer(name: str, pos: tuple[float, float, float], mat, kind: str = "cylinder"):
    parts = []
    x, y, z = pos
    if kind == "pressure":
        parts.append(add_cyl((x, y, z), 0.038, 0.085, MAT_BRASS, verts=6))
        parts.append(add_cyl((x, y, z + 0.068), 0.054, 0.072, mat))
        parts.append(add_cyl((x, y, z + 0.108), 0.028, 0.022, MAT_DARK))
    elif kind == "flow":
        parts.append(add_box((x, y, z), (0.105, 0.105, 0.090), mat, 0.012))
        parts.append(add_cyl((x, y, z + 0.062), 0.034, 0.045, MAT_STEEL))
        parts.append(add_cyl((x, y, z), 0.038, 0.135, MAT_BRASS, (0, math.pi / 2, 0), verts=12))
    elif kind == "temp":
        parts.append(add_cyl((x, y, z), 0.024, 0.105, MAT_STEEL))
        parts.append(add_box((x, y, z + 0.068), (0.070, 0.070, 0.054), mat, 0.008))
        parts.append(add_cyl((x, y, z + 0.030), 0.032, 0.022, MAT_BRASS, verts=6))
    elif kind == "vib":
        parts.append(add_box((x, y, z), (0.084, 0.084, 0.084), mat, 0.010))
        parts.append(add_cyl((x, y, z + 0.062), 0.024, 0.045, MAT_BRASS))
    else:  # virtual / power CT
        parts.append(add_box((x, y, z), (0.112, 0.084, 0.090), mat, 0.012))
        parts.append(add_cyl((x, y, z + 0.062), 0.020, 0.038, MAT_YELLOW))
    join_as(name, parts, pos)


# 6 Pressure sensors (PS1-PS6)
make_sensor_transducer("sensor_PS1", (0.24, -0.02, 1.06), MAT_SENSOR_PRESS, "pressure")
make_sensor_transducer("sensor_PS2", (0.58, -0.18, 1.12), MAT_SENSOR_PRESS, "pressure")
make_sensor_transducer("sensor_PS3", (0.22, 0.18, 0.96), MAT_SENSOR_PRESS, "pressure")
make_sensor_transducer("sensor_PS4", (0.46, 0.24, 0.86), MAT_SENSOR_PRESS, "pressure")
make_sensor_transducer("sensor_PS5", (0.02, 0.36, 1.08), MAT_SENSOR_PRESS, "pressure")
make_sensor_transducer("sensor_PS6", (-0.42, -0.34, 1.10), MAT_SENSOR_PRESS, "pressure")

# 1 Motor power sensor (EPS1)
make_sensor_transducer("sensor_EPS1", (-0.52, 0.0, 1.35), MAT_SENSOR_VIB, "virtual")

# 2 Volume flow sensors (FS1-FS2)
make_sensor_transducer("sensor_FS1", (0.24, -0.14, 0.96), MAT_SENSOR_FLOW, "flow")
make_sensor_transducer("sensor_FS2", (-0.34, 0.36, 1.12), MAT_SENSOR_FLOW, "flow")

# 4 Temperature sensors (TS1-TS4)
make_sensor_transducer("sensor_TS1", (-0.42, 0.30, 1.08), MAT_SENSOR_TEMP, "temp")
make_sensor_transducer("sensor_TS2", (0.08, 0.30, 0.94), MAT_SENSOR_TEMP, "temp")
make_sensor_transducer("sensor_TS3", (0.06, -0.16, 1.08), MAT_SENSOR_TEMP, "temp")
make_sensor_transducer("sensor_TS4", (-0.64, 0.12, 0.76), MAT_SENSOR_TEMP, "temp")

# 1 Vibration sensor (VS1)
make_sensor_transducer("sensor_VS1", (0.06, 0.16, 1.08), MAT_SENSOR_VIB, "vib")

# 3 Virtual / computed efficiency & power telemetry modules (CE, CP, SE)
make_sensor_transducer("sensor_CE", (-0.18, 0.48, 1.12), MAT_SENSOR_VIRT, "virtual")
make_sensor_transducer("sensor_CP", (-0.06, 0.48, 1.12), MAT_SENSOR_VIRT, "virtual")
make_sensor_transducer("sensor_SE", (-0.52, -0.16, 1.24), MAT_SENSOR_VIRT, "virtual")

# Save source .blend and export Draco-compressed GLB
root_dir = Path(__file__).resolve().parents[1]
blend_out = root_dir / "assets-src" / "hydraulic-unit-detailed.blend"
glb_out = root_dir / "public" / "models" / "hydraulic-unit-detailed.glb"
blend_out.parent.mkdir(parents=True, exist_ok=True)
glb_out.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))
bpy.ops.export_scene.gltf(
    filepath=str(glb_out),
    export_format='GLB',
    export_apply=True,
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print(f"Saved {blend_out} and exported {glb_out}")
