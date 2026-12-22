"""HPU stage 5 photoreal: gritty workshop-reel look for preview/marketing renders.

Opens hpu_stage5.blend (left untouched) and saves hpu_stage5_photoreal.blend.
HPU_Asset keeps its 29 contract names, pivots and its glTF-safe HPU_* materials
on the mesh data: the Cycles-only wear lives in PRV_* copies that are attached
through OBJECT-linked material slots, so the export file (stage 6) is unaffected
and `restore_export_materials()` puts this file back to export state.

1 floor + oil stains   2 walls + background dressing   3 PBR wear
4 one-lamp lighting    5 hero camera, AgX grade, fog glow
Renders: renders/hpu_stage5_photoreal.png (hero), _front34.png (same view as the
stage 5 "before") and _before_after.png (side by side).

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --factory-startup --gpu-backend opengl --python frontend/scripts/hpu/build_hpu_stage5_photoreal.py
Set HPU_QUICK=1 for a 48-sample 640x360 composition check (nothing saved).
"""
from __future__ import annotations

import json
import math
import os
import random
import sys
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hpu_lib as L  # noqa: E402
from hpu_fixes import rebuild_guards  # noqa: E402
from hpu_lib import add_box as B  # noqa: E402
from hpu_shapes import cyl, cyl_between, hose, rotated_group, torus  # noqa: E402

QUICK = os.environ.get("HPU_QUICK") == "1"
TAG = "5_photoreal"
random.seed(11)
bpy.ops.wm.open_mainfile(filepath=str(L.ASSETS / "hpu_stage5.blend"))
sc = bpy.context.scene
rebuild_guards()                       # guard end frames no longer cut through the motor fan cowl
L.bind_existing_materials()
summary = {}


# ============================================================ node helpers
class N:
    """Tiny node-tree builder: N(mat) then .n(type, **inputs) and .ln(out, in)."""

    def __init__(self, mat, clear=True):
        mat.use_nodes = True
        self.mat, self.nt = mat, mat.node_tree
        if clear:
            self.nt.nodes.clear()
            self.out = self.n("ShaderNodeOutputMaterial")
            self.bsdf = self.n("ShaderNodeBsdfPrincipled")
            self.ln(self.bsdf.outputs["BSDF"], self.out.inputs["Surface"])
        else:
            self.bsdf = next(x for x in self.nt.nodes if x.type == 'BSDF_PRINCIPLED')

    def n(self, kind, **inputs):
        node = self.nt.nodes.new(kind)
        for k, v in inputs.items():
            if hasattr(node, k) and k not in node.inputs:
                setattr(node, k, v)
            else:
                node.inputs[k].default_value = v
        return node

    def ln(self, a, b):
        self.nt.links.new(a, b)

    def coord(self, kind="Object"):
        return self.n("ShaderNodeTexCoord").outputs[kind]

    def noise(self, vec, scale, detail=6.0, rough=0.55, distortion=0.0):
        nz = self.n("ShaderNodeTexNoise", Scale=scale, Detail=detail, Roughness=rough, Distortion=distortion)
        self.ln(vec, nz.inputs["Vector"])
        return nz.outputs["Fac"]

    def map(self, val, a, b, lo=0.0, hi=1.0, clamp=True):
        m = self.n("ShaderNodeMapRange")
        m.inputs["From Min"].default_value, m.inputs["From Max"].default_value = lo, hi
        m.inputs["To Min"].default_value, m.inputs["To Max"].default_value = a, b
        m.clamp = clamp
        self.ln(val, m.inputs["Value"])
        return m.outputs["Result"]

    def math(self, op, a, b=None, clamp=False):
        m = self.n("ShaderNodeMath", operation=op)
        m.use_clamp = clamp
        for i, v in enumerate((a, b)):
            if v is None:
                continue
            if isinstance(v, (int, float)):
                m.inputs[i].default_value = v
            else:
                self.ln(v, m.inputs[i])
        return m.outputs[0]

    def mix(self, fac, a, b, blend='MIX'):
        m = self.n("ShaderNodeMix", data_type='RGBA', blend_type=blend)
        ins = [s for s in m.inputs if s.type == 'RGBA']
        for sock, v in ((m.inputs[0], fac), (ins[0], a), (ins[1], b)):
            if isinstance(v, (int, float)):
                sock.default_value = v
            elif isinstance(v, tuple):
                sock.default_value = (*v[:3], 1.0)
            else:
                self.ln(v, sock)
        return next(s for s in m.outputs if s.type == 'RGBA')

    def ramp(self, fac, stops):
        r = self.n("ShaderNodeValToRGB")
        els = r.color_ramp.elements
        while len(els) < len(stops):
            els.new(0.5)
        for el, (pos, col) in zip(els, stops):
            el.position, el.color = pos, (*col[:3], 1.0)
        self.ln(fac, r.inputs["Fac"])
        return r.outputs["Color"]

    def bump(self, height, strength, distance=0.02, normal=None):
        b = self.n("ShaderNodeBump", Strength=strength, Distance=distance)
        self.ln(height, b.inputs["Height"])
        if normal is not None:
            self.ln(normal, b.inputs["Normal"])
        return b.outputs["Normal"]

    def pos(self):
        return self.n("ShaderNodeNewGeometry").outputs["Position"]

    def xyz(self, vec):
        s = self.n("ShaderNodeSeparateXYZ")
        self.ln(vec, s.inputs[0])
        return s.outputs

    def combine(self, x, y, z=0.0):
        c = self.n("ShaderNodeCombineXYZ")
        for i, v in enumerate((x, y, z)):
            if isinstance(v, (int, float)):
                c.inputs[i].default_value = v
            else:
                self.ln(v, c.inputs[i])
        return c.outputs[0]

    def set(self, name, v):
        if isinstance(v, (int, float)):
            self.bsdf.inputs[name].default_value = v
        elif isinstance(v, tuple):
            self.bsdf.inputs[name].default_value = (*v[:3], 1.0)
        else:
            self.ln(v, self.bsdf.inputs[name])


def lin(hexcode, k=1.0):
    return tuple(min(1.0, c * k) for c in L.srgb(hexcode))


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


# ============================================================ 1. concrete floor + oil stains
def concrete():
    g = N(material("Studio_Concrete"))
    co = g.coord("Object")
    big = g.noise(co, 0.35, 5, 0.6)                    # metre-scale mottling
    mid = g.noise(co, 2.6, 8, 0.6)
    fine = g.noise(co, 55.0, 4, 0.7)
    agg = g.n("ShaderNodeTexVoronoi", feature='F1', Scale=38.0, Randomness=1.0)
    g.ln(co, agg.inputs["Vector"])
    speck = g.map(agg.outputs["Distance"], 1.0, 0.0, 0.0, 0.18)   # small aggregate pits
    # Hairline cracks: distance-to-edge of a large, noise-warped voronoi.
    warp = g.n("ShaderNodeVectorMath", operation='ADD')
    g.ln(co, warp.inputs[0])
    wn = g.n("ShaderNodeTexNoise", Scale=1.3, Detail=4.0)
    g.ln(co, wn.inputs["Vector"])
    sc_ = g.n("ShaderNodeVectorMath", operation='SCALE')
    g.ln(wn.outputs["Color"], sc_.inputs[0])
    sc_.inputs["Scale"].default_value = 0.22
    g.ln(sc_.outputs[0], warp.inputs[1])
    vc = g.n("ShaderNodeTexVoronoi", feature='DISTANCE_TO_EDGE', Scale=0.42)
    g.ln(warp.outputs[0], vc.inputs["Vector"])
    crack = g.map(vc.outputs["Distance"], 1.0, 0.0, 0.0, 0.006)
    crack = g.math('MULTIPLY', crack, g.map(g.noise(co, 0.9, 3), 0.0, 1.0, 0.5, 0.62))  # cracks fade in and out
    base = g.ramp(big, [(0.30, lin("#5b5853")), (0.55, lin("#7b776f")), (0.75, lin("#8c877d"))])
    base = g.mix(g.map(mid, 0.0, 0.22, 0.35, 0.75), base, lin("#4a4640"), 'MULTIPLY')
    base = g.mix(g.math('MULTIPLY', speck, 0.35), base, lin("#3a3733"))
    base = g.mix(g.math('MULTIPLY', crack, 0.45), base, lin("#2a2724"))
    g.set("Base Color", base)
    # Worn sheen where traffic polished it, dusty matte elsewhere: 0.35 .. 0.85.
    rough = g.map(g.math('ADD', g.math('MULTIPLY', big, 0.7), g.math('MULTIPLY', mid, 0.3)), 0.35, 0.85, 0.35, 0.7)
    g.set("Roughness", g.math('MAXIMUM', rough, g.math('MULTIPLY', crack, 0.9)))
    nrm = g.bump(g.math('ADD', g.math('MULTIPLY', fine, 0.6), g.math('MULTIPLY', speck, 0.4)), 0.12, 0.004)
    g.set("Normal", g.bump(g.math('SUBTRACT', 1.0, crack), 0.35, 0.003, nrm))
    return g.mat


def oil_stain_mat():
    g = N(material("Prop_OilStain"))
    gen = g.coord("Generated")
    x, y, _ = g.xyz(gen)
    d = g.n("ShaderNodeVectorMath", operation='LENGTH')
    g.ln(g.combine(g.math('MULTIPLY', g.math('SUBTRACT', x, 0.5), 2.0),
                   g.math('MULTIPLY', g.math('SUBTRACT', y, 0.5), 2.0)), d.inputs[0])
    edge = g.noise(g.coord("Object"), 9.0, 6, 0.65)
    r = g.math('ADD', d.outputs["Value"], g.math('MULTIPLY', g.math('SUBTRACT', edge, 0.5), 0.45))
    g.set("Alpha", g.map(r, 0.92, 0.0, 0.35, 0.95))                    # feathered, ragged rim
    g.set("Base Color", g.ramp(r, [(0.0, lin("#070402")), (0.55, lin("#1a0f06")), (0.9, lin("#3b2412"))]))
    g.set("Roughness", g.map(r, 0.04, 0.08))
    g.set("Coat Weight", 0.6)
    g.set("Coat Roughness", 0.03)
    g.set("Specular IOR Level", 0.6)
    return g.mat


concrete()
stain_mat = oil_stain_mat()
for o in [o for o in bpy.data.collections[L.PROPS_COL].objects if o.name.startswith("Prop_OilStain")]:
    bpy.data.objects.remove(o, do_unlink=True)


def stain(x, y, r, squash=0.8, n=36):
    verts = [(x, y, 0.0008)]
    for i in range(n):
        a = 2 * math.pi * i / n
        k = 1 + 0.22 * math.sin(3 * a + random.random()) + 0.1 * math.sin(7 * a) + 0.08 * random.random()
        verts.append((x + r * 1.35 * k * math.cos(a), y + r * 1.35 * k * squash * math.sin(a), 0.0008))
    me = bpy.data.meshes.new("Prop_OilStain")
    me.from_pydata(verts, [], [(0, i + 1, (i + 1) % n + 1) for i in range(n)])
    me.materials.append(stain_mat)
    ob = bpy.data.objects.new("Prop_OilStain", me)
    bpy.data.collections[L.PROPS_COL].objects.link(ob)


STAINS = ((-1.22, 0.34, 0.16), (-1.30, 0.58, 0.06), (0.38, -0.98, 0.11), (0.78, -0.84, 0.05),
          (1.45, 2.05, 0.12), (-2.85, -0.25, 0.22), (1.55, -0.62, 0.13), (1.80, -0.48, 0.05), (-1.45, -0.95, 0.09))
for s in STAINS:
    stain(*s)
summary["oil_stains"] = len(STAINS)


# ============================================================ 2. walls + dressing
def wall_mat(name, hex_paint, hex_mortar, grime_h):
    g = N(material(name))
    p = g.pos()
    px, py, pz = g.xyz(p)
    uv = g.combine(g.math('ADD', px, py), pz)                 # one 2-D frame for both walls
    brick = g.n("ShaderNodeTexBrick", Scale=1.0, offset=0.5)
    brick.inputs["Brick Width"].default_value = 0.40        # 400 x 200 painted block
    brick.inputs["Row Height"].default_value = 0.20
    brick.inputs["Mortar Size"].default_value = 0.006
    brick.inputs["Mortar Smooth"].default_value = 0.25
    brick.inputs["Color1"].default_value = (1, 1, 1, 1)
    brick.inputs["Color2"].default_value = (0.86, 0.86, 0.86, 1)
    g.ln(uv, brick.inputs["Vector"])
    blot = g.noise(p, 1.6, 8, 0.62)
    plaster = g.noise(p, 22.0, 6, 0.7)
    base = g.mix(g.map(blot, 0.0, 0.35, 0.3, 0.75), lin(hex_paint), lin(hex_paint, 0.72))
    base = g.mix(g.math('MULTIPLY', g.math('SUBTRACT', 1.0, brick.outputs["Color"]), 2.0), base, lin(hex_paint, 0.85))
    base = g.mix(brick.outputs["Fac"], base, lin(hex_mortar))
    # Grime rising from the floor seam, broken up by noise.
    grime = g.map(g.math('ADD', pz, g.math('MULTIPLY', g.noise(p, 3.0, 6), 0.35)), 1.0, 0.0, 0.05, grime_h)
    streak = g.noise(g.combine(g.math('MULTIPLY', g.math('ADD', px, py), 9.0), g.math('MULTIPLY', pz, 0.6)), 1.0, 4)
    grime = g.math('MULTIPLY', grime, g.map(streak, 0.55, 1.0, 0.3, 0.7))
    base = g.mix(g.math('MULTIPLY', grime, 0.75), base, lin("#1d1a16"))
    g.set("Base Color", base)
    g.set("Roughness", g.map(g.math('ADD', plaster, g.math('MULTIPLY', grime, 0.4)), 0.62, 0.92, 0.3, 0.9))
    nrm = g.bump(plaster, 0.18, 0.004)
    g.set("Normal", g.bump(g.math('SUBTRACT', 1.0, brick.outputs["Fac"]), 0.4, 0.004, nrm))
    return g.mat


wall_mat("Studio_WallPaint", "#8d8a82", "#6a6760", 1.4)
wall_mat("Studio_WallDado", "#3f4b51", "#2c3438", 0.9)

L.use_collection(L.PROPS_COL)
BACK = 3.6 - 0.005                                         # back wall face


def pm(name, hexcode, metallic, rough, noise=0.0):
    m = material(name)
    g = N(m)
    g.set("Base Color", lin(hexcode))
    g.set("Metallic", metallic)
    g.set("Roughness", rough)
    if noise:
        nz = g.noise(g.coord("Object"), 30.0, 6)
        g.set("Roughness", g.map(nz, rough - noise, rough + noise))
        g.set("Normal", g.bump(nz, 0.05, 0.003))
    return m


GALV = pm("Prop_Galvanised", "#8e959a", 1.0, 0.42, 0.08)
JBOX = pm("Prop_JunctionGrey", "#5f676c", 0.2, 0.5, 0.06)
SHELF = pm("Prop_ShelfSteel", "#3c4247", 0.6, 0.45, 0.06)
FRAME = pm("Prop_PosterFrame", "#151617", 0.7, 0.35)
CAP = pm("Prop_BottleCap", "#121212", 0.0, 0.4)
BOTTLES = [pm(f"Prop_Bottle{i}", h, 0.0, 0.32) for i, h in enumerate(("#d9a21b", "#1f4e8c", "#1b1b1b", "#a4241c", "#e2e0d8"))]
CHROME = bpy.data.materials["Prop_Chrome"]


def pegboard_mat():
    g = N(material("Prop_Pegboard"))
    px, py, pz = g.xyz(g.pos())
    grid = g.n("ShaderNodeVectorMath", operation='FRACTION')
    g.ln(g.combine(g.math('MULTIPLY', g.math('ADD', px, py), 40.0), g.math('MULTIPLY', pz, 40.0)), grid.inputs[0])
    cen = g.n("ShaderNodeVectorMath", operation='SUBTRACT')
    g.ln(grid.outputs[0], cen.inputs[0])
    cen.inputs[1].default_value = (0.5, 0.5, 0.0)
    ln_ = g.n("ShaderNodeVectorMath", operation='LENGTH')
    g.ln(cen.outputs[0], ln_.inputs[0])
    hole = g.math('LESS_THAN', ln_.outputs["Value"], 0.16)
    g.set("Base Color", g.mix(hole, g.mix(g.noise(g.pos(), 6, 6), lin("#6f5a41"), lin("#5a4733")), lin("#0d0b09")))
    g.set("Roughness", 0.8)
    return g.mat


PEG = pegboard_mat()


def bottle(x, z0, mat, r=0.045, h=0.2):
    y = BACK - 0.16
    return [cyl((x, y, z0 + h / 2), r, h, mat, verts=20),
            cyl((x, y, z0 + h + 0.015), r * 0.45, 0.03, mat, verts=14),
            cyl((x, y, z0 + h + 0.04), r * 0.5, 0.025, CAP, verts=14)]


def wrench_parts(c, length, w, rot, mat):
    """A combination wrench lying in the plane given by `rot` (built along X)."""
    parts = [B(c, (length, w, 0.005), mat),
             torus((c[0] + length / 2, c[1], c[2]), w * 0.75, w * 0.25, mat),
             B((c[0] - length / 2 - 0.008, c[1], c[2]), (0.024, w * 1.7, 0.006), mat)]
    for p in parts:
        p.matrix_world = Matrix.Translation(c) @ rot @ Matrix.Translation(-Vector(c)) @ p.matrix_world
    return parts


dress = []
# Conduit run + junction box (right of centre, behind the HPU's right end).
CX = 0.55
dress.append(cyl_between((CX, BACK - 0.035, 0.18), (CX, BACK - 0.035, 4.8), 0.021, GALV))
for z in (0.6, 1.3, 2.3, 3.1):
    dress.append(B((CX, BACK - 0.012, z), (0.07, 0.024, 0.025), GALV))
dress += [B((CX, BACK - 0.055, 1.72), (0.26, 0.10, 0.26), JBOX),
          B((CX, BACK - 0.108, 1.72), (0.24, 0.008, 0.24), JBOX)]
for sx in (-1, 1):
    for sz in (-1, 1):
        dress.append(cyl((CX + sx * 0.1, BACK - 0.113, 1.72 + sz * 0.1), 0.007, 0.004, CHROME, 'Y', 10))
dress += [cyl_between((CX - 0.13, BACK - 0.05, 1.66), (-0.62, BACK - 0.05, 1.66), 0.016, GALV),
          B((-0.68, BACK - 0.045, 1.66), (0.11, 0.07, 0.16), JBOX),
          B((-0.68, BACK - 0.082, 1.66), (0.03, 0.01, 0.05), CAP)]
# Pegboard with a few hanging wrenches + steel shelf with oil bottles (left of centre).
PX = -1.75
dress.append(B((PX, BACK - 0.01, 1.95), (1.10, 0.012, 0.70), PEG))
for i, (dx, ln) in enumerate(((-0.38, 0.22), (-0.30, 0.25), (-0.22, 0.28))):
    dress += wrench_parts((PX + dx, BACK - 0.03, 2.05 - ln / 2), ln, 0.02,
                          Matrix.Rotation(math.radians(90), 4, 'Y') @ Matrix.Rotation(math.radians(90), 4, 'X'), CHROME)
dress += [torus((PX + 0.05, BACK - 0.035, 2.05), 0.06, 0.018, CAP, (math.radians(90), 0, 0)),
          B((PX + 0.3, BACK - 0.04, 2.02), (0.05, 0.05, 0.22), BOTTLES[3]),
          B((PX + 0.3, BACK - 0.04, 2.16), (0.11, 0.05, 0.05), SHELF)]
dress.append(B((PX, BACK - 0.15, 1.35), (1.0, 0.28, 0.02), SHELF))
for sx in (-0.42, 0.42):
    dress.append(B((PX + sx, BACK - 0.06, 1.26), (0.02, 0.10, 0.17), SHELF))
for i, (dx, m) in enumerate(((-0.36, 0), (-0.26, 0), (-0.15, 1), (0.05, 2), (0.16, 4))):
    dress += bottle(PX + dx, 1.36, BOTTLES[m], r=0.042 if m != 4 else 0.055, h=0.19 if m != 4 else 0.24)
dress.append(B((PX + 0.34, BACK - 0.16, 1.36 + 0.13), (0.17, 0.10, 0.26), BOTTLES[1]))   # 4 L jug


def poster_image():
    W, H = 600, 850
    a = np.ones((H, W, 4), np.float32)
    a[..., :3] = (0.86, 0.85, 0.80)
    a[H - 120:, :, :3] = (0.62, 0.08, 0.06)                     # red header band
    for i, w in enumerate((420, 300)):
        a[H - 55 - i * 40:H - 35 - i * 40, 40:40 + w, :3] = (0.95, 0.93, 0.9)
    gx0, gx1, gy0, gy1 = 60, 540, 300, 680                    # pressure / temperature chart
    a[gy0:gy1, gx0:gx1, :3] = (0.95, 0.94, 0.9)
    for k in range(9):
        a[gy0 + k * (gy1 - gy0) // 8, gx0:gx1, :3] = (0.6, 0.6, 0.6)
        a[gy0:gy1, gx0 + k * (gx1 - gx0) // 8, :3] = (0.6, 0.6, 0.6)
    xs = np.arange(gx0, gx1)
    for col, f in (((0.1, 0.25, 0.6), lambda t: 0.1 + 0.8 * t ** 1.6), ((0.75, 0.1, 0.05), lambda t: 0.2 + 0.6 * t),
                   ((0.1, 0.5, 0.2), lambda t: 0.85 - 0.5 * t ** 0.7)):
        ys = (gy0 + f((xs - gx0) / (gx1 - gx0)) * (gy1 - gy0)).astype(int)
        for d in range(-2, 3):
            a[np.clip(ys + d, 0, H - 1), xs, :3] = col
    a[gy0 + int(0.82 * (gy1 - gy0)):gy0 + int(0.82 * (gy1 - gy0)) + 5, gx0:gx1, :3] = (0.85, 0.1, 0.05)  # max line
    for r in range(7):                                         # body text lines
        a[230 - r * 26:242 - r * 26, 60:60 + random.randint(250, 470), :3] = (0.3, 0.3, 0.3)
    for i in range(0, W, 40):                                  # hazard footer
        a[20:50, i:i + 20, :3] = (0.9, 0.7, 0.05)
        a[20:50, i + 20:i + 40, :3] = (0.05, 0.05, 0.05)
    img = bpy.data.images.new("Poster_PressureChart", W, H, alpha=False)
    img.pixels.foreach_set(a.ravel())
    img.pack()
    m = material("Prop_PosterPaper")
    g = N(m)
    t = g.n("ShaderNodeTexImage")
    t.image = img
    g.ln(t.outputs["Color"], g.bsdf.inputs["Base Color"])
    g.set("Roughness", 0.55)
    return m


PAPER = poster_image()
PX2, PZ = -0.1, 2.15
dress.append(B((PX2, BACK - 0.012, PZ), (0.66, 0.018, 0.92), FRAME))
paper = B((PX2, BACK - 0.023, PZ), (0.6, 0.002, 0.85), PAPER)
uvl = paper.data.uv_layers[0] if paper.data.uv_layers else paper.data.uv_layers.new(name="UVMap")
for poly in paper.data.polygons:                               # project front face onto the image
    for li in poly.loop_indices:
        co = paper.data.vertices[paper.data.loops[li].vertex_index].co
        uvl.data[li].uv = (co.x / 0.6 + 0.5, co.z / 0.85 + 0.5)
dress.append(paper)
L.join_as("Prop_WallDressing", dress, (0.0, BACK, 0.0), bevel=0)
summary["wall_dressing"] = ["conduit + junction box + switch box", "pegboard + 3 wrenches", "shelf + 6 oil bottles", "pressure chart poster"]

# Break the symmetry of the edge props.
cart = bpy.data.objects["Prop_ToolCart"]
cart.location = (1.12, 2.42, 0)
cart.rotation_euler.z = math.radians(-11)
for n_ in ("Prop_Pallet", "Prop_OilDrums"):
    o = bpy.data.objects[n_]
    o.location.x, o.location.y = -3.42, 0.34
    o.rotation_euler.z = math.radians(7.5)

# Shop rag draped over the cart's front lip + two loose wrenches (built in the cart's frame).
RAG = material("Prop_ShopRag")
g = N(RAG)
gr = g.noise(g.coord("Object"), 14, 8, 0.65)
g.set("Base Color", g.mix(g.map(gr, 0.0, 0.8, 0.45, 0.75), lin("#8f2f24"), lin("#2a1a12")))
g.set("Roughness", 0.95)
g.set("Sheen Weight", 0.4)
g.set("Normal", g.bump(g.noise(g.coord("Object"), 120, 3), 0.25, 0.002))

TZ = 0.88 + 0.006


def rag():
    nu, nv = 22, 18
    bm = bmesh.new()
    rows = []
    for j in range(nv + 1):
        v = j / nv
        y = -0.06 - v * 0.26                                    # runs toward and over the -Y lip at -0.23
        row = []
        for i in range(nu + 1):
            u = i / nu
            x = 0.16 + u * 0.27 + 0.03 * math.sin(4 * v + 1.3) * u
            crumple = 0.012 * (math.sin(11 * u + 7 * v) * math.sin(6 * v + 2 * u + 1) + 0.6) + random.uniform(0, 0.004)
            if y > -0.20:
                z = TZ + 0.022 + crumple
            elif y > -0.245:
                z = TZ + 0.062 + crumple * 0.3
            else:
                z = TZ + 0.062 - (-0.245 - y) * 3.2 + crumple * 0.4
                y = -0.245 - (-0.245 - y) * 0.25
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for j in range(nv):
        for i in range(nu):
            bm.faces.new((rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]))
    me = bpy.data.meshes.new("Prop_ShopRag")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(RAG)
    ob = bpy.data.objects.new("Prop_ShopRag", me)
    bpy.context.collection.objects.link(ob)
    return ob


items = [rag()]
items += wrench_parts((-0.05, -0.17, TZ + 0.012), 0.19, 0.017, Matrix.Rotation(math.radians(-24), 4, 'Z'), CHROME)
items += wrench_parts((0.30, -0.10, TZ + 0.045), 0.17, 0.016,
                      Matrix.Rotation(math.radians(38), 4, 'Z') @ Matrix.Rotation(math.radians(6), 4, 'X'), CHROME)
top = rotated_group(items, (0, 0, 0), math.radians(20))         # same 20 deg the cart mesh was baked with
top.name = "Prop_CartTopItems"
top.parent = cart
top.matrix_parent_inverse = Matrix.Identity(4)

# Organic coiled test cable, brought toward the camera.
old = bpy.data.objects["Prop_TestCable"]
mats = {m.name: m for m in old.data.materials}
bpy.data.objects.remove(old, do_unlink=True)
CABLE, TBODY, TSCREEN, TBLK = (mats["Prop_CableOrange"], mats["Prop_TesterBody"], mats["Prop_TesterScreen"],
                               bpy.data.materials["Prop_HazardBlack"])
g = N(CABLE)
g.set("Base Color", g.mix(g.map(g.noise(g.coord("Object"), 25, 4), 0.0, 0.25, 0.4, 0.8), lin("#b8481a"), lin("#5a2810")))
g.set("Roughness", 0.5)
g.set("Coat Weight", 0.2)
RC = 0.0068
CC = Vector((-1.12, -1.22, 0.0))
pts = []
turns = 5.0
for k in range(int(turns * 16) + 1):
    t = k / 16 * 2 * math.pi
    loop = t / (2 * math.pi)
    rr = 0.19 * (1 + 0.10 * math.sin(2.3 * t + 1.0) + 0.05 * math.sin(5.1 * t)) + 0.012 * loop
    if 2.2 < loop < 3.0:                                       # one loop flopped out of the stack
        rr += 0.07 * math.sin((loop - 2.2) / 0.8 * math.pi)
    c = CC + Vector((0.03 * math.sin(0.37 * t), 0.025 * math.cos(0.29 * t), 0))
    pts.append((c.x + rr * math.cos(t), c.y + rr * 0.82 * math.sin(t), RC + 0.0115 * loop))
end = Vector(pts[-1])
tester = Vector((-0.55, -1.05, 0.0))
tail = [tuple(end), (end.x + 0.10, end.y + 0.06, RC + 0.012), (end.x + 0.22, end.y + 0.02, RC),
        (tester.x - 0.16, tester.y - 0.14, RC), (tester.x - 0.02, tester.y - 0.12, 0.02)]
coil = [hose(pts + tail[1:], RC, CABLE, samples=4),
        B((tester.x, tester.y, 0.03), (0.13, 0.22, 0.045), TBODY),
        B((tester.x, tester.y - 0.03, 0.054), (0.09, 0.10, 0.004), TSCREEN),
        B((tester.x, tester.y + 0.06, 0.054), (0.09, 0.05, 0.004), TBLK)]
for sx in (-1, 1):
    for sy in (-1, 1):
        coil.append(B((tester.x + sx * 0.06, tester.y + sy * 0.105, 0.03), (0.02, 0.02, 0.05), TBLK))
tg = rotated_group(coil[1:], (tester.x, tester.y, 0), math.radians(-28))
cab = L.join_as("Prop_TestCable", [coil[0], tg], (CC.x, CC.y, 0), bevel=0)
summary["cable"] = {"coil_centre": tuple(round(v, 2) for v in CC), "turns": turns}


# ============================================================ 3. PBR wear
def wear(name, hexcode, rough_lo, rough_hi, bump=0.04):
    g = N(material(name))
    co = g.coord("Object")
    nz = g.noise(co, 9.0, 8, 0.62)
    g.set("Base Color", g.mix(g.map(g.noise(co, 2.0, 6), 0.0, 0.12, 0.4, 0.8), lin(hexcode), lin(hexcode, 0.7)))
    g.set("Roughness", g.map(nz, rough_lo, rough_hi, 0.3, 0.7))
    g.set("Normal", g.bump(g.noise(co, 140, 3), bump, 0.002))
    return g


for name, hexcode, met in (("Prop_CartRed", "#a8231b", 0.2), ("Prop_DrumBlue", "#1e4f8f", 0.35), ("Prop_DrumGrey", "#6f747a", 0.4)):
    wear(name, hexcode, 0.30, 0.55).set("Metallic", met)

PAINT = {"HPU_PaintedBlue", "HPU_ReservoirBody", "HPU_SplitShell", "HPU_SafetyYellow"}
METAL = {"HPU_MachinedSteel": (1.10, 0.62), "HPU_DeckPlate": (1.05, 0.85), "HPU_BrassFitting": (1.10, 0.68),
         "HPU_CopperFin": (1.08, 0.68), "HPU_GaugeDial": (1.0, 0.6), "HPU_DarkIron": (1.0, 0.9)}


def preview_copy(src):
    """PRV_ copy of a glTF-safe HPU_ material with Cycles-only wear; None = keep the original."""
    if src.name not in PAINT and src.name not in METAL:
        return None
    m = bpy.data.materials.get("PRV_" + src.name[4:]) or src.copy()
    m.name = "PRV_" + src.name[4:]
    g = N(m, clear=False)
    bc = tuple(g.bsdf.inputs["Base Color"].default_value)[:3]
    r0 = g.bsdf.inputs["Roughness"].default_value
    co = g.coord("Object")
    if src.name in PAINT:
        ao = g.n("ShaderNodeAmbientOcclusion", Distance=0.06)
        ao.inputs["Color"].default_value = (*bc, 1)
        col = g.mix(g.map(ao.outputs["AO"], 0.25, 0.0), (*bc,), (*[c * 0.55 for c in bc],))
        col = g.mix(g.map(g.noise(co, 3.0, 6), 0.0, 0.08, 0.4, 0.8), col, (*[c * 0.8 for c in bc],))
        g.set("Base Color", col)
        g.set("Roughness", g.map(g.noise(co, 7.0, 8, 0.6), 0.30, 0.55, 0.3, 0.7))
        g.set("Normal", g.bump(g.noise(co, 160, 3), 0.035, 0.0015))
    else:
        k, rk = METAL[src.name]
        g.set("Base Color", tuple(min(1.0, c * k) for c in bc))
        g.set("Roughness", g.map(g.noise(co, 18.0, 6), r0 * rk - 0.03, r0 * rk + 0.04, 0.3, 0.7))
        g.set("Normal", g.bump(g.noise(co, 220, 2), 0.02, 0.001))
    return m


swapped = {}
for ob in bpy.data.collections[L.ASSET_COL].objects:
    for slot in ob.material_slots:
        src = slot.material
        prv = preview_copy(src) if src else None
        if prv:
            slot.link = 'OBJECT'                                # mesh data keeps the HPU_ material
            slot.material = prv
            swapped[src.name] = prv.name
for src in {s for s in swapped}:
    bpy.data.materials[src].use_fake_user = True
sc["hpu_preview_material_map"] = json.dumps(swapped)
summary["preview_materials"] = swapped


def restore_export_materials():  # noqa: D401 — kept for anyone exporting from this file
    for ob in bpy.data.collections[L.ASSET_COL].objects:
        for slot in ob.material_slots:
            slot.link = 'DATA'


# ============================================================ 4. one-lamp lighting
for ob in [o for o in bpy.data.objects if o.type == 'LIGHT']:
    bpy.data.objects.remove(ob, do_unlink=True)


def area(name, loc, target, watts, size, size_y, kelvin, spread):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = size, size_y
    ld.energy = watts
    ld.use_temperature, ld.temperature = True, kelvin
    ld.spread = math.radians(spread)
    ob = bpy.data.objects.new(name, ld)
    bpy.data.collections[L.LIGHTS_COL].objects.link(ob)
    ob.location = loc
    L.aim(ob, target)
    return ob


area("LGT_Key_Lamp3300K", (0.05, -0.42, 3.15), (0.05, -0.12, 0.8), 420, 1.4, 1.4, 3300, 80)
area("LGT_Rim_6500K", (1.55, 2.55, 2.05), (-0.45, 0.0, 1.05), 160, 0.5, 1.2, 6500, 55)
world = sc.world
bg = next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs["Color"].default_value = (0.10, 0.11, 0.13, 1)
bg.inputs["Strength"].default_value = 0.012
summary["lights"] = [o.name for o in bpy.data.collections[L.LIGHTS_COL].objects]

# ============================================================ 5. hero camera + grade
L.use_collection(L.ENV_COL)
cd = bpy.data.cameras.new("CAM_Hero")
cam = bpy.data.objects.new("CAM_Hero", cd)
bpy.data.collections[L.ENV_COL].objects.link(cam)
cam.location = (3.3, -3.95, 1.6)
L.aim(cam, (-0.15, 0.3, 0.85))
cd.lens = 40
cd.sensor_width = 36
cd.dof.use_dof = True
cd.dof.focus_object = bpy.data.objects["comp_valve"]
cd.dof.aperture_fstop = 3.2
sc.camera = cam

sc.render.engine = 'CYCLES'
sc.cycles.samples = 48 if QUICK else 256
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.render.resolution_x, sc.render.resolution_y = (640, 360) if QUICK else (1280, 720)
sc.render.resolution_percentage = 100
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.view_settings.exposure = 0.0

ng = bpy.data.node_groups.new("HPU_Grade", "CompositorNodeTree")
ng.interface.new_socket("Image", in_out='OUTPUT', socket_type='NodeSocketColor')
rl = ng.nodes.new("CompositorNodeRLayers")
gl = ng.nodes.new("CompositorNodeGlare")
gl.inputs["Type"].default_value = 'Fog Glow'
gl.inputs["Quality"].default_value = 'High'
gl.inputs["Threshold"].default_value = 1.6
gl.inputs["Strength"].default_value = 0.22
gl.inputs["Size"].default_value = 0.5
go = ng.nodes.new("NodeGroupOutput")
ng.links.new(rl.outputs["Image"], gl.inputs["Image"])
ng.links.new(gl.outputs[0], go.inputs[0])
sc.compositing_node_group = ng

# Framing check: where do the key things land in the hero frame (0..1)?
bpy.context.view_layer.update()
probe = {"hpu_left_end": (-1.11, -0.64, 0.7), "hpu_right_end": (1.11, 0.64, 1.3), "skid_front": (0.6, -0.75, 0.0),
         "coil": tuple(CC), "tester": tuple(tester), "pegboard": (PX, BACK, 2.3), "junction_box": (CX, BACK, 1.72),
         "poster": (PX2, BACK, PZ), "cart": tuple(cart.location), "drums": (-3.42, 0.34, 0.9),
         "stain_fg": (1.55, -0.62, 0.0)}
summary["frame"] = {k: tuple(round(c, 2) for c in world_to_camera_view(sc, cam, Vector(v))[:2]) for k, v in probe.items()}
print("HPU_PHOTOREAL " + json.dumps(summary))


# ============================================================ render + save
def render(path):
    sc.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


if QUICK:
    render(L.RENDERS / "hpu_stage5_photoreal_quick.png")
    raise SystemExit(0)

blend = L.save_stage(TAG)
hero = L.RENDERS / "hpu_stage5_photoreal.png"
render(hero)
cd34 = bpy.data.objects["CAM_Front34"]
sc.camera = cd34
cd34.data.dof.use_dof = True
cd34.data.dof.focus_object = bpy.data.objects["comp_valve"]
cd34.data.dof.aperture_fstop = 5.6
after34 = L.RENDERS / "hpu_stage5_photoreal_front34.png"
render(after34)
sc.camera = cam


def side_by_side(a, b, out):
    ia, ib = bpy.data.images.load(str(a)), bpy.data.images.load(str(b))
    w, h = ia.size
    pa = np.array(ia.pixels[:], np.float32).reshape(h, w, 4)
    pb = np.array(ib.pixels[:], np.float32).reshape(h, w, 4)
    bar = np.ones((h, 8, 4), np.float32)
    combo = np.concatenate([pa, bar, pb], axis=1)
    img = bpy.data.images.new("before_after", combo.shape[1], h, alpha=False)
    img.pixels.foreach_set(combo.ravel())
    img.filepath_raw, img.file_format = str(out), 'PNG'
    img.save()


side_by_side(L.RENDERS / "hpu_stage5.png", after34, L.RENDERS / "hpu_stage5_photoreal_before_after.png")
bpy.ops.wm.save_as_mainfile(filepath=str(blend), compress=True)
L.report(TAG)
print(f"HPU_SAVED {blend}")
