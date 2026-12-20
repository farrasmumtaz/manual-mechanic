"""Shared helpers for the staged HPU build (stage scripts import this).

Units: metres, Z-up. Every contract object is a single mesh in collection
HPU_Asset with scale (1,1,1), rotation 0 and its origin on its explode pivot.
Studio_Env, Props and Lights hold preview-only content and are never exported.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import bpy
from mathutils import Vector

FRONTEND = Path(__file__).resolve().parents[2]
ASSETS = FRONTEND / "assets-src"
RENDERS = ASSETS / "renders"

ASSEMBLIES = [
    "part_reservoir_base", "reservoir_cover", "casing_shell_left", "casing_shell_right",
    "part_motor", "part_coupling", "part_filter", "part_piping",
    "comp_pump", "comp_valve", "comp_cooler", "comp_accumulator",
]
SENSORS = (
    [f"sensor_PS{i}" for i in range(1, 7)] + ["sensor_EPS1", "sensor_FS1", "sensor_FS2"]
    + [f"sensor_TS{i}" for i in range(1, 5)] + ["sensor_VS1", "sensor_CE", "sensor_CP", "sensor_SE"]
)
REQUIRED = ASSEMBLIES + SENSORS
ASSET_COL, ENV_COL, PROPS_COL, LIGHTS_COL = "HPU_Asset", "Studio_Env", "Props", "Lights"


# ---------------------------------------------------------------- scene / collections
def reset_scene():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)
    for blocks in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras):
        for b in list(blocks):
            blocks.remove(b)
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'
    sc.unit_settings.scale_length = 1.0


def collection(name: str):
    col = bpy.data.collections.get(name)
    if col is None:
        col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(col)
    return col


def _find_layer(layer, name):
    if layer.collection.name == name:
        return layer
    for child in layer.children:
        hit = _find_layer(child, name)
        if hit:
            return hit
    return None


def use_collection(name: str):
    collection(name)
    vl = bpy.context.view_layer
    vl.active_layer_collection = _find_layer(vl.layer_collection, name)


# ---------------------------------------------------------------- materials
def make_mat(name, color, metallic=0.1, roughness=0.45, alpha=1.0):
    mat = bpy.data.materials.get(name)
    if mat is None:
        mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    if alpha < 1.0 and hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED'
    mat.diffuse_color = (*color, alpha)
    return mat


class M:
    """Material palette, kept identical to the shipped GLB's names."""

    @classmethod
    def init(cls):
        cls.BLUE = make_mat("HPU_PaintedBlue", (0.10, 0.24, 0.36), 0.20, 0.56)
        cls.BODY = make_mat("HPU_ReservoirBody", (0.14, 0.31, 0.42), 0.20, 0.56)
        cls.SHELL = make_mat("HPU_SplitShell", (0.20, 0.38, 0.48), 0.20, 0.56)
        cls.STEEL = make_mat("HPU_MachinedSteel", (0.72, 0.76, 0.80), 0.88, 0.22)
        cls.DECK = make_mat("HPU_DeckPlate", (0.36, 0.38, 0.40), 0.6, 0.55)
        cls.DARK = make_mat("HPU_DarkIron", (0.09, 0.11, 0.13), 0.45, 0.46)
        cls.BRASS = make_mat("HPU_BrassFitting", (0.86, 0.66, 0.20), 0.90, 0.20)
        cls.COPPER = make_mat("HPU_CopperFin", (0.76, 0.40, 0.22), 0.80, 0.28)
        cls.RUBBER = make_mat("HPU_RubberBladder", (0.035, 0.04, 0.045), 0.0, 0.90)
        cls.YELLOW = make_mat("HPU_SafetyYellow", (0.94, 0.66, 0.08), 0.10, 0.40)
        cls.GLASS = make_mat("HPU_CutawayGlass", (0.78, 0.88, 0.92), 0.05, 0.15, alpha=0.42)
        cls.OIL = make_mat("HPU_HydraulicOil", (0.76, 0.52, 0.14), 0.0, 0.15, alpha=0.55)
        cls.S_PRESS = make_mat("HPU_SensorPressure", (0.14, 0.52, 0.92), 0.35, 0.28)
        cls.S_FLOW = make_mat("HPU_SensorFlow", (0.08, 0.68, 0.52), 0.35, 0.28)
        cls.S_TEMP = make_mat("HPU_SensorTemp", (0.92, 0.40, 0.12), 0.35, 0.28)
        cls.S_VIB = make_mat("HPU_SensorVib", (0.68, 0.30, 0.88), 0.35, 0.28)
        cls.S_VIRT = make_mat("HPU_SensorVirtual", (0.14, 0.74, 0.92), 0.25, 0.30)


# ---------------------------------------------------------------- primitives
def add_box(loc, dims, mat):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return obj


def add_cyl(loc, r, d, mat, rot=(0, 0, 0), verts=24):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def add_bolt(loc, rot=(0, 0, 0)):
    return add_cyl(loc, 0.018, 0.032, M.STEEL, rot, verts=6)


def add_fin(loc):
    return add_box(loc, (0.012, 0.34, 0.28), M.COPPER)


def _curve_to_mesh(name, points, radius, mat):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = 3
    spline = curve.splines.new("POLY")
    spline.points.add(len(points) - 1)
    for pt, co in zip(spline.points, points):
        pt.co = (*co, 1.0)
    obj = bpy.data.objects.new(name, curve)
    bpy.context.view_layer.active_layer_collection.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def add_pipe(points, radius, mat):
    return _curve_to_mesh("PipeObj", points, radius, mat)


def add_helix_spring(center, radius, height, turns, mat):
    cx, cy, cz = center
    steps = turns * 16
    pts = []
    for i in range(steps + 1):
        t = i / steps
        a = t * turns * 2 * math.pi
        pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a), cz - height / 2 + t * height))
    return _curve_to_mesh("SpringObj", pts, 0.008, mat)


def join_as(name, objs, pivot, bevel=0.004):
    """Join into one mesh named `name`, origin at `pivot`, one live bevel modifier."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.modifiers.clear()
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name
    cursor = bpy.context.scene.cursor.location.copy()
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.context.scene.cursor.location = cursor
    for poly in obj.data.polygons:
        poly.use_smooth = True
    if bevel > 0:
        mod = obj.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(35)
        mod.harden_normals = True
    return obj


# ---------------------------------------------------------------- studio, lights, camera
def aim(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def build_studio():
    use_collection(ENV_COL)
    # Cyclorama: floor that sweeps up into a back wall behind the machine (+Y).
    prof = [(-12.0, 0.0), (2.6, 0.0)]
    r, cy, cz = 1.4, 2.6, 1.4
    for i in range(1, 13):
        a = -math.pi / 2 + (math.pi / 2) * i / 12
        prof.append((cy + r * math.cos(a), cz + r * math.sin(a)))
    prof.append((cy + r, 9.0))
    verts, faces = [], []
    for x in (-14.0, 14.0):
        for y, z in prof:
            verts.append((x, y, z))
    n = len(prof)
    for i in range(n - 1):
        faces.append((i, i + 1, n + i + 1, n + i))
    me = bpy.data.meshes.new("Studio_Cyclorama")
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    cyc = bpy.data.objects.new("Studio_Cyclorama", me)
    bpy.data.collections[ENV_COL].objects.link(cyc)
    me.materials.append(make_mat("Studio_Floor", (0.18, 0.19, 0.20), 0.0, 0.78))

    cam_data = bpy.data.cameras.new("CAM_Front34")
    cam_data.lens = 42
    cam = bpy.data.objects.new("CAM_Front34", cam_data)
    bpy.data.collections[ENV_COL].objects.link(cam)
    cam.location = (3.55, -4.35, 2.35)
    aim(cam, (-0.05, 0.0, 0.62))
    bpy.context.scene.camera = cam

    collection(PROPS_COL)

    use_collection(LIGHTS_COL)
    for name, loc, power, size in (
        ("LGT_Key", (3.2, -2.6, 3.8), 380, 2.2),
        ("LGT_Fill", (-3.4, -2.4, 2.2), 110, 3.0),
        ("LGT_Rim", (-1.6, 3.0, 3.4), 300, 1.6),
    ):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = power
        ld.size = size
        lo = bpy.data.objects.new(name, ld)
        bpy.data.collections[LIGHTS_COL].objects.link(lo)
        lo.location = loc
        aim(lo, (0.0, 0.0, 0.7))

    world = bpy.data.worlds.get("Studio_World") or bpy.data.worlds.new("Studio_World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.20, 0.21, 0.23, 1.0)
    bg.inputs["Strength"].default_value = 0.25
    bpy.context.scene.world = world


def render_preview(path: Path, samples=128):
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = 1280, 720
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'PNG'
    sc.render.filepath = str(path)
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError:
        pass
    for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            sc.render.engine = engine
            break
        except TypeError:
            continue
    sc.eevee.taa_render_samples = samples
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------- contract check / report
def report(stage: int) -> dict:
    asset = bpy.data.collections[ASSET_COL]
    asset_objs = list(asset.all_objects)
    asset_names = {o.name for o in asset_objs}
    dg = bpy.context.evaluated_depsgraph_get()
    per_obj, tris_total, verts_total = {}, 0, 0
    for o in asset_objs:
        if o.type != 'MESH':
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        per_obj[o.name] = len(me.loop_triangles)
        tris_total += len(me.loop_triangles)
        verts_total += len(me.vertices)
        ev.to_mesh_clear()

    problems = []
    for n in REQUIRED:
        o = bpy.data.objects.get(n)
        if o is None:
            problems.append(f"missing {n}")
            continue
        if n not in asset_names:
            problems.append(f"{n} not in {ASSET_COL}")
        if o.type != 'MESH':
            problems.append(f"{n} is {o.type}, not MESH")
        if any(abs(s - 1) > 1e-6 for s in o.scale):
            problems.append(f"{n} scale {tuple(o.scale)}")
        if any(abs(r) > 1e-6 for r in o.rotation_euler):
            problems.append(f"{n} rotation not zero")
        if o.parent is not None:
            problems.append(f"{n} has parent {o.parent.name}")
    for o in bpy.data.objects:
        base = o.name.split(".")[0]
        if base in REQUIRED and o.name != base:
            problems.append(f"duplicate name {o.name}")
    extras = sorted(asset_names - set(REQUIRED))
    for col in (ENV_COL, PROPS_COL, LIGHTS_COL):
        c = bpy.data.collections.get(col)
        if c and asset_names & {o.name for o in c.all_objects}:
            problems.append(f"{col} shares objects with {ASSET_COL}")

    data = {
        "stage": stage,
        "asset_objects": len(asset_objs),
        "scene_objects": len(bpy.data.objects),
        "asset_triangles": tris_total,
        "asset_vertices": verts_total,
        "required_present": sum(1 for n in REQUIRED if n in asset_names),
        "required_total": len(REQUIRED),
        "extras_in_asset": extras,
        "problems": problems,
        "triangles_per_object": dict(sorted(per_obj.items(), key=lambda kv: -kv[1])),
        "pivots": {n: [round(v, 4) for v in bpy.data.objects[n].location] for n in REQUIRED if n in bpy.data.objects},
    }
    RENDERS.mkdir(parents=True, exist_ok=True)
    (RENDERS / f"hpu_stage{stage}_report.json").write_text(json.dumps(data, indent=2))
    print("HPU_REPORT " + json.dumps({k: v for k, v in data.items() if k not in ("triangles_per_object", "pivots")}))
    return data


def save_stage(stage: int):
    path = ASSETS / f"hpu_stage{stage}.blend"
    ASSETS.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0  # no .blend1 backups
    bpy.ops.wm.save_as_mainfile(filepath=str(path), compress=True)
    return path


# ---------------------------------------------------------------- glTF-safe PBR (stage 3+)
def srgb(hexcode: str):
    h = hexcode.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def pbr_mat(name, hexcode, metallic, roughness, alpha=1.0):
    """Principled BSDF -> Output only, so glTF maps it 1:1."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    col = srgb(hexcode)
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    mat.diffuse_color = (*col, alpha)
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED' if alpha < 1 else 'DITHERED'
    return mat


def bind_existing_materials():
    """Point the M palette at the materials already in the file (stage 3+),
    without resetting their values the way M.init() would."""
    for attr, name in (("BLUE", "HPU_PaintedBlue"), ("BODY", "HPU_ReservoirBody"), ("SHELL", "HPU_SplitShell"),
                       ("STEEL", "HPU_MachinedSteel"), ("DECK", "HPU_DeckPlate"), ("DARK", "HPU_DarkIron"),
                       ("BRASS", "HPU_BrassFitting"), ("COPPER", "HPU_CopperFin"), ("RUBBER", "HPU_RubberBladder"),
                       ("YELLOW", "HPU_SafetyYellow"), ("GLASS", "HPU_CutawayGlass"), ("OIL", "HPU_HydraulicOil"),
                       ("S_PRESS", "HPU_SensorPressure"), ("S_FLOW", "HPU_SensorFlow"), ("S_TEMP", "HPU_SensorTemp"),
                       ("S_VIB", "HPU_SensorVib"), ("S_VIRT", "HPU_SensorVirtual")):
        setattr(M, attr, bpy.data.materials[name])
