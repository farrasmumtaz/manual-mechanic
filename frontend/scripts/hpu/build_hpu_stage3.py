"""HPU stage 3: PBR materials (Cycles + glTF safe) and a concrete/wall studio.

Opens hpu_stage2.blend (left untouched). Every HPU_ material is rebuilt as a
bare Principled BSDF -> Material Output (base color, metallic, roughness,
alpha only), so the glTF exporter maps it 1:1 to MeshStandardMaterial.
Studio_Env gets a procedural concrete floor and painted walls; those
shaders never reach the GLB because only HPU_Asset is exported.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage3.py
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

STAGE = 3
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage2.blend"))
L.use_collection(L.ASSET_COL)


def srgb(hexcode: str):
    h = hexcode.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return tuple(out)


def pbr(name, hexcode, metallic, roughness, alpha=1.0):
    """Rebuild `name` as Principled BSDF -> Output only (glTF-safe)."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    out.location, bsdf.location = (300, 0), (0, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    col = srgb(hexcode)
    bsdf.inputs["Base Color"].default_value = (*col, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    mat.diffuse_color = (*col, alpha)
    mat.metallic, mat.roughness = metallic, roughness
    if hasattr(mat, "surface_render_method"):
        mat.surface_render_method = 'BLENDED' if alpha < 1 else 'DITHERED'
    mat.use_backface_culling = False
    return mat


PALETTE = {
    # name                  hex        metal  rough  alpha
    "HPU_PaintedBlue":    ("#1a3d5c", 0.0, 0.44),        # skid, cover, motor
    "HPU_ReservoirBody":  ("#1a3d5c", 0.0, 0.50),        # tank walls (same paint, more satin)
    "HPU_SplitShell":     ("#24507a", 0.0, 0.48),        # guard frames, one shade lighter
    "HPU_MachinedSteel":  ("#c9ced3", 0.85, 0.26),       # pump, manifold, baffle, bolts
    "HPU_DeckPlate":      ("#7d848b", 0.85, 0.36),
    "HPU_DarkIron":       ("#2b2e31", 0.55, 0.55),       # solenoids, end caps, cooler frame
    "HPU_BrassFitting":   ("#d1a54a", 1.0, 0.30),
    "HPU_CopperFin":      ("#c77650", 1.0, 0.32),
    "HPU_RubberBladder":  ("#141516", 0.0, 0.90),        # hoses, bladder, elastomer
    "HPU_SafetyYellow":   ("#f2b705", 0.0, 0.45),
    "HPU_CutawayGlass":   ("#dbe9f0", 0.0, 0.06, 0.40),
    "HPU_HydraulicOil":   ("#c27a12", 0.0, 0.10, 0.55),
    "HPU_SensorPressure": ("#2f7fe6", 0.10, 0.38),       # blue
    "HPU_SensorFlow":     ("#14b8a6", 0.10, 0.38),       # teal
    "HPU_SensorTemp":     ("#f97316", 0.10, 0.38),       # orange
    "HPU_SensorVib":      ("#9b5de5", 0.10, 0.38),       # purple
    "HPU_SensorVirtual":  ("#22d3ee", 0.10, 0.38),       # cyan
}
MAT = {n: pbr(n, *v) for n, v in PALETTE.items()}


# --------------------------------------------------------------- per-part reassignment
def islands(obj):
    """Yield (faces, world bbox min, max) per connected piece of the base mesh."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    seen = set()
    loc = Vector(obj.location)
    for f in bm.faces:
        if f.index in seen:
            continue
        stack, group = [f], []
        seen.add(f.index)
        while stack:
            g = stack.pop()
            group.append(g.index)
            for e in g.edges:
                for n in e.link_faces:
                    if n.index not in seen:
                        seen.add(n.index)
                        stack.append(n)
        vs = {v for i in group for v in bm.faces[i].verts}
        lo = Vector([min(v.co[k] for v in vs) for k in range(3)]) + loc
        hi = Vector([max(v.co[k] for v in vs) for k in range(3)]) + loc
        yield group, lo, hi
    bm.free()


def slot(obj, mat):
    mats = list(obj.data.materials)
    if mat.name not in [m.name for m in mats if m]:
        obj.data.materials.append(mat)
    return [m.name if m else None for m in obj.data.materials].index(mat.name)


def reassign(obj_name, from_mat, to_mat, test):
    """Move whole islands whose material is `from_mat` and that pass
    `test(lo, hi, n_faces)` to `to_mat`. Returns the count moved."""
    obj = bpy.data.objects[obj_name]
    names = [m.name if m else None for m in obj.data.materials]
    if from_mat not in names:
        return 0
    src = names.index(from_mat)
    dst = slot(obj, MAT[to_mat])
    moved = 0
    polys = obj.data.polygons
    for group, lo, hi in islands(obj):
        if polys[group[0]].material_index != src or not test(lo, hi, len(group)):
            continue
        for i in group:
            polys[i].material_index = dst
        moved += 1
    return moved


def inside(box_lo, box_hi):
    return lambda lo, hi, n: all(box_lo[k] <= lo[k] and hi[k] <= box_hi[k] for k in range(3))


changes = {}
# Sight glass: the window shows amber oil, the middle level mark is safety yellow.
changes["sight window -> oil"] = reassign("part_reservoir_base", "HPU_SafetyYellow", "HPU_HydraulicOil",
                                          inside((-0.92, -0.31, 0.28), (-0.89, -0.21, 0.56)))
changes["level mark -> yellow"] = reassign("part_reservoir_base", "HPU_DarkIron", "HPU_SafetyYellow",
                                           inside((-0.925, -0.32, 0.41), (-0.91, -0.20, 0.43)))
# Hex fittings on the pipework are brass (small closed islands: 6 sides + caps).
changes["pipe fittings -> brass"] = reassign("part_piping", "HPU_MachinedSteel", "HPU_BrassFitting",
                                             lambda lo, hi, n: n <= 8)
# Sensor hex bases, mounting stems and adapters below each housing are brass.
for name in L.SENSORS:
    z = bpy.data.objects[name].location.z
    changes[f"{name} base -> brass"] = reassign(name, "HPU_MachinedSteel", "HPU_BrassFitting",
                                                lambda lo, hi, n, z=z: hi.z < z - 0.018)
print("HPU_REASSIGN " + json.dumps(changes))

# --------------------------------------------------------------- studio: concrete + walls
L.use_collection(L.ENV_COL)
cyc = bpy.data.objects.get("Studio_Cyclorama")
if cyc:  # kept for the clay setup, excluded from these renders
    cyc.hide_render = True
    cyc.hide_viewport = True


def studio_mat(name, hexcode, rough, noise_scale=0.0, noise_amt=0.0, mortar=None):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    base = srgb(hexcode)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Base Color"].default_value = (*base, 1)
    if noise_scale:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = noise_scale
        nz.inputs["Detail"].default_value = 8.0
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (*[c * (1 - noise_amt) for c in base], 1)
        ramp.color_ramp.elements[1].color = (*[min(1, c * (1 + noise_amt)) for c in base], 1)
        nt.links.new(nz.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
        rr = nt.nodes.new("ShaderNodeMapRange")
        rr.inputs["To Min"].default_value = rough - 0.12
        rr.inputs["To Max"].default_value = rough + 0.08
        nt.links.new(nz.outputs["Fac"], rr.inputs["Value"])
        nt.links.new(rr.outputs["Result"], bsdf.inputs["Roughness"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = 0.08
        nt.links.new(nz.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


CONCRETE = studio_mat("Studio_Concrete", "#8d8a84", 0.82, noise_scale=3.5, noise_amt=0.16)
WALL = studio_mat("Studio_WallPaint", "#b9b6ae", 0.7, noise_scale=1.2, noise_amt=0.04)
DADO = studio_mat("Studio_WallDado", "#5d6a70", 0.6)
JOINT = studio_mat("Studio_FloorJoint", "#3c3b39", 0.9)
LINE = studio_mat("Studio_FloorLine", "#e8b10c", 0.55)


def slab(name, loc, dims, mat):
    for o in list(bpy.data.objects):
        if o.name == name:
            bpy.data.objects.remove(o, do_unlink=True)
    obj = L.add_box(loc, dims, mat)
    obj.name = name
    return obj


BACK_Y, LEFT_X = 3.6, -4.2
slab("Studio_Floor", (0.5, -0.5, -0.05), (12, 12, 0.1), CONCRETE)
slab("Studio_WallBack", (0.5, BACK_Y + 0.1, 2.5), (12, 0.2, 5), WALL)
slab("Studio_WallLeft", (LEFT_X - 0.1, -0.5, 2.5), (0.2, 12, 5), WALL)
slab("Studio_DadoBack", (0.5, BACK_Y - 0.005, 0.55), (12, 0.01, 1.1), DADO)
slab("Studio_DadoLeft", (LEFT_X + 0.005, -0.5, 0.55), (0.01, 12, 1.1), DADO)
slab("Studio_KickBack", (0.5, BACK_Y - 0.015, 0.06), (12, 0.03, 0.12), JOINT)
slab("Studio_KickLeft", (LEFT_X + 0.015, -0.5, 0.06), (0.03, 12, 0.12), JOINT)
for i, x in enumerate((-2.0, 2.0)):          # saw-cut expansion joints
    slab(f"Studio_JointX{i}", (x, -0.5, 0.0005), (0.012, 12, 0.001), JOINT)
for i, y in enumerate((-2.5, 1.5)):
    slab(f"Studio_JointY{i}", (0.5, y, 0.0005), (12, 0.012, 0.001), JOINT)
# Painted keep-clear line around the skid footprint.
hx, hy, w = 1.55, 1.15, 0.06
for i, (loc, dims) in enumerate((((0, -hy, 0.0008), (2 * hx + w, w, 0.0012)), ((0, hy, 0.0008), (2 * hx + w, w, 0.0012)),
                                 ((-hx, 0, 0.0008), (w, 2 * hy, 0.0012)), ((hx, 0, 0.0008), (w, 2 * hy, 0.0012)))):
    slab(f"Studio_FloorLine{i}", loc, dims, LINE)

# Lights sit inside the room now.
bpy.data.objects["LGT_Rim"].location = (-1.6, 2.8, 3.3)
L.aim(bpy.data.objects["LGT_Rim"], (0, 0, 0.7))

# --------------------------------------------------------------- glTF-safety audit
ALLOWED = {"BSDF_PRINCIPLED", "OUTPUT_MATERIAL"}
asset_mats = set()
for o in bpy.data.collections[L.ASSET_COL].all_objects:
    for m in o.data.materials:
        if m:
            asset_mats.add(m.name)
unsafe = {m: sorted({n.type for n in bpy.data.materials[m].node_tree.nodes} - ALLOWED)
          for m in sorted(asset_mats)}
unsafe = {k: v for k, v in unsafe.items() if v}
print("HPU_MATERIALS " + json.dumps({"asset_materials": sorted(asset_mats), "non_gltf_nodes": unsafe}))

# --------------------------------------------------------------- render (Cycles), save, report
sc = bpy.context.scene
sc.render.engine = 'CYCLES'
sc.cycles.samples = 160
sc.cycles.use_denoising = True
sc.cycles.device = 'CPU'
sc.render.resolution_x, sc.render.resolution_y = 1280, 720
sc.render.filepath = str(L.RENDERS / f"hpu_stage{STAGE}.png")
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.render.render(write_still=True)

for m in list(bpy.data.materials):
    if m.users == 0:
        bpy.data.materials.remove(m)
blend = L.save_stage(STAGE)
L.report(STAGE)
print(f"HPU_SAVED {blend}")
