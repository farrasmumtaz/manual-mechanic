"""Shape helpers for stage 2+: lathe/revolve, rings, oriented boxes and
cylinders, filleted rigid pipes, smooth hoses, gears, bolt circles, and
in-place mesh replacement that keeps a contract object's name and pivot."""
from __future__ import annotations

import math

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree

from hpu_lib import M, add_box, add_cyl, join_as

HALF_PI = math.pi / 2
AX = {'X': (0, HALF_PI, 0), 'Y': (HALF_PI, 0, 0), 'Z': (0, 0, 0)}


def _link(name, verts, faces, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    bpy.context.view_layer.active_layer_collection.collection.objects.link(obj)
    return obj


def _axis_map(axis):
    if axis == 'X':
        return lambda r, a, h: (h, r * math.cos(a), r * math.sin(a))
    if axis == 'Y':
        return lambda r, a, h: (r * math.sin(a), h, r * math.cos(a))
    return lambda r, a, h: (r * math.cos(a), r * math.sin(a), h)


def lathe(center, profile, mat, axis='Z', segs=32, a0=0.0, a1=2 * math.pi, closed=True):
    """Revolve `profile` [(r, h), ...] around `axis` through `center`.
    closed=True treats the profile as a closed loop (a shell wall); r == 0
    points become poles. A partial sweep (a1-a0 < 2pi) is capped, giving a
    clean cutaway."""
    f = _axis_map(axis)
    full = abs((a1 - a0) - 2 * math.pi) < 1e-6
    n_ang = segs if full else segs + 1
    angs = [a0 + (a1 - a0) * i / segs for i in range(n_ang)]
    cx, cy, cz = center
    verts, rings = [], []
    for r, h in profile:
        if r < 1e-6:
            x, y, z = f(0, 0, h)
            rings.append([len(verts)] * n_ang)
            verts.append((cx + x, cy + y, cz + z))
        else:
            idx = []
            for a in angs:
                x, y, z = f(r, a, h)
                idx.append(len(verts))
                verts.append((cx + x, cy + y, cz + z))
            rings.append(idx)
    faces = []
    pairs = list(zip(range(len(rings) - 1), range(1, len(rings))))
    if closed:
        pairs.append((len(rings) - 1, 0))
    for i, j in pairs:
        ri, rj = rings[i], rings[j]
        for k in range(segs):
            k2 = (k + 1) % n_ang
            quad = [ri[k], ri[k2], rj[k2], rj[k]]
            uniq = list(dict.fromkeys(quad))
            if len(uniq) >= 3:
                faces.append(tuple(uniq))
    if not full:
        for end in (0, n_ang - 1):
            cap = list(dict.fromkeys(r[end] for r in rings))
            if len(cap) >= 3:
                faces.append(tuple(cap))
    return _link("Lathe", verts, faces, mat)


def ring(center, r_out, r_in, depth, mat, axis='Z', segs=32, a0=0.0, a1=2 * math.pi):
    h = depth / 2
    return lathe(center, [(r_out, -h), (r_out, h), (r_in, h), (r_in, -h)], mat, axis, segs, a0, a1)


def cyl(center, r, d, mat, axis='Z', verts=24):
    # Web budget: fewer sides on small round parts.
    if verts > 6:
        verts = min(verts, 10 if r < 0.015 else 16 if r < 0.05 else verts)
    return add_cyl(center, r, d, mat, AX[axis], verts)


def hexn(center, r, d, mat=None, axis='Z'):
    return add_cyl(center, r, d, mat or M.STEEL, AX[axis], 6)


def cone(center, r1, r2, d, mat, axis='Z', verts=32):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d,
                                    location=center, rotation=AX[axis])
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def box_rot(center, dims, mat, rot):
    bpy.ops.mesh.primitive_cube_add(size=1, location=center, rotation=rot)
    obj = bpy.context.object
    obj.scale = dims
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def cyl_between(p0, p1, r, mat, verts=16):
    p0, p1 = Vector(p0), Vector(p1)
    d = p1 - p0
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length,
                                        location=(p0 + p1) / 2,
                                        rotation=d.to_track_quat('Z', 'Y').to_euler())
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def torus(center, major, minor, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=24,
                                     minor_segments=8, location=center, rotation=rot)
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def bolt_circle(center, radius, n, axis, head_r=0.011, head_d=0.012, mat=None, phase=0.0):
    f = _axis_map(axis)
    out = []
    for i in range(n):
        a = phase + 2 * math.pi * i / n
        x, y, z = f(radius, a, 0)
        out.append(hexn((center[0] + x, center[1] + y, center[2] + z), head_r, head_d, mat, axis))
    return out


def gear(center, r_root, teeth, tooth_h, width, mat, axis='X', phase=0.0):
    parts = [cyl(center, r_root, width, mat, axis, verts=teeth * 2)]
    f = _axis_map(axis)
    for i in range(teeth):
        a = phase + 2 * math.pi * i / teeth
        x, y, z = f(r_root + tooth_h / 2 - 0.002, a, 0)
        c = (center[0] + x, center[1] + y, center[2] + z)
        tw = 2 * math.pi * r_root / teeth * 0.45
        if axis == 'X':
            parts.append(box_rot(c, (width, tw, tooth_h), mat, (a - HALF_PI, 0, 0)))
        else:
            parts.append(box_rot(c, (tw, tooth_h, width), mat, (0, 0, a - HALF_PI)))
    return parts


# ------------------------------------------------------------- pipes and hoses
def _sweep(points, radius, mat, caps=True, res=3):
    curve = bpy.data.curves.new("Sweep", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = radius
    curve.bevel_resolution = res
    curve.use_fill_caps = caps
    sp = curve.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, co in zip(sp.points, points):
        p.co = (*co, 1.0)
    obj = bpy.data.objects.new("Sweep", curve)
    bpy.context.view_layer.active_layer_collection.collection.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.convert(target="MESH")
    return bpy.context.object


def rigid_pipe(points, radius, mat, bend=0.06, steps=6):
    """Polyline with filleted bends (rigid tube look)."""
    P = [Vector(p) for p in points]
    out = [P[0]]
    for i in range(1, len(P) - 1):
        a, b, c = P[i - 1], P[i], P[i + 1]
        r = min(bend, (a - b).length * 0.45, (c - b).length * 0.45)
        p1 = b + (a - b).normalized() * r
        p2 = b + (c - b).normalized() * r
        for s in range(steps + 1):
            t = s / steps
            out.append((1 - t) ** 2 * p1 + 2 * (1 - t) * t * b + t * t * p2)
    out.append(P[-1])
    return _sweep([tuple(v) for v in out], radius, mat)


def hose(points, radius, mat, samples=10):
    """Catmull-Rom smoothed hose through control points."""
    P = [Vector(p) for p in points]
    P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(samples):
            t = s / samples
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2])
    return _sweep([tuple(v) for v in out], radius, mat, res=3)


def ferrule(p, toward, r, length, mat):
    """Crimp ferrule at a hose end, oriented along the hose."""
    p, toward = Vector(p), Vector(toward)
    d = (toward - p).normalized()
    return [cyl_between(p, p + d * length, r, mat, 12),
            cyl_between(p - d * 0.012, p + d * 0.004, r * 1.18, mat, 6)]


def helix(center, radius, length, turns, wire, mat, axis='Z'):
    pts = []
    steps = turns * 16
    f = _axis_map(axis)
    for i in range(steps + 1):
        t = i / steps
        x, y, z = f(radius, t * turns * 2 * math.pi, -length / 2 + t * length)
        pts.append((center[0] + x, center[1] + y, center[2] + z))
    return _sweep(pts, wire, mat, caps=True, res=2)


# ------------------------------------------------------------- contract helpers
def replace_mesh(name, parts, bevel=0.004):
    """Rebuild contract object `name` from `parts`, keeping the object,
    its name and its pivot (object location)."""
    target = bpy.data.objects[name]
    pivot = tuple(target.location)
    tmp = join_as("__tmp__" + name, parts, pivot, bevel=0)
    old = target.data
    target.data = tmp.data
    bpy.data.objects.remove(tmp, do_unlink=True)
    target.data.name = name
    if old.users == 0:
        bpy.data.meshes.remove(old)
    target.modifiers.clear()
    for poly in target.data.polygons:
        poly.use_smooth = True
    if bevel > 0:
        mod = target.modifiers.new("Bevel", "BEVEL")
        mod.width = bevel
        mod.segments = 1
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(35)
        mod.harden_normals = True
    return target


class Surfaces:
    """BVH of the built assemblies, used to seat sensors on real surfaces."""

    def __init__(self, names):
        dg = bpy.context.evaluated_depsgraph_get()
        self.trees = []
        for n in names:
            o = bpy.data.objects[n]
            self.trees.append((BVHTree.FromObject(o, dg), Vector(o.location)))

    def nearest_hit(self, origin, dirs, max_d):
        best = None
        o = Vector(origin)
        for d in dirs:
            d = Vector(d).normalized()
            for tree, loc in self.trees:
                hit = tree.ray_cast(o - loc, d, max_d)
                if hit[0] is not None and (best is None or hit[3] < best[1]):
                    best = (d, hit[3])
        return best


# ------------------------------------------------------------- stage 4+ helpers
def catmull(points, samples=10):
    P = [Vector(p) for p in points]
    P = [P[0] + (P[0] - P[1])] + P + [P[-1] + (P[-1] - P[-2])]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for s in range(samples):
            t = s / samples
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2])
    return out


def append_parts(name, parts):
    """Join `parts` into existing object `name`: its name, origin, transform
    and modifiers are kept (detail rides on the contract mesh)."""
    target = bpy.data.objects[name]
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.modifiers.clear()
        p.select_set(True)
    target.select_set(True)
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.join()
    for poly in target.data.polygons:
        poly.use_smooth = True
    return target


def rotated_group(parts, pivot, rot_z):
    """Join `parts`, rotate them about `pivot` by rot_z (radians) and bake
    the rotation, returning one plain mesh object."""
    obj = join_as("__group__", parts, pivot, bevel=0)
    obj.rotation_euler = (0, 0, rot_z)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return obj
