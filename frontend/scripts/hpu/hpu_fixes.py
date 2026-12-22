"""Shared geometry fixes applied on top of stage files (used by stage 6 and the photoreal preview).

rebuild_guards(): the stage 2 guards put their end frame at x = -/+0.84, straight
through the motor's fan cowl (x -0.88..-0.79), sank the bottom rails into the
cover and left the side posts floating above the reservoir base. Rebuilds both
halves clear of everything; names, pivots and the XP_ explode copies kept.
"""
import math

import bpy

import hpu_lib as L
from hpu_lib import M, add_box as B
from hpu_shapes import box_rot, cyl, replace_mesh


END_X, COVER_TOP, BASE_TOP, TOP_Z = 0.92, 0.737, 0.667, 1.33


def guard(s):
    y = s * 0.58
    zb, zt = COVER_TOP + 0.02, TOP_Z - 0.02          # rail centres (rails are 0.04 thick)
    zc, hz = (COVER_TOP + TOP_Z) / 2, TOP_Z - COVER_TOP
    P = []
    for x in (-END_X, 0.0, END_X):                    # side posts stand on the reservoir base
        P.append(B((x, y, (BASE_TOP + TOP_Z) / 2), (0.04, 0.04, TOP_Z - BASE_TOP), M.SHELL))
    for z in (BASE_TOP + 0.02, zb, zt):
        P.append(B((0, y, z), (2 * END_X + 0.04, 0.04, 0.04), M.SHELL))
    P.append(B((0, y, 0.92), (2 * END_X, 0.03, 0.03), M.SHELL))
    for i in range(4):
        P.append(box_rot((0, y - s * 0.004, 0.785 + i * 0.035), (2 * END_X - 0.08, 0.006, 0.04), M.SHELL,
                         (s * math.radians(35), 0, 0)))
    ex = s * END_X                                    # left half closes -X, right half closes +X
    for yy in (s * 0.04, s * 0.32):
        P.append(B((ex, yy, zc), (0.04, 0.04, hz), M.SHELL))
    for z, t in ((zb, 0.04), (0.92, 0.03), (zt, 0.04)):
        P.append(B((ex, s * 0.31, z), (0.04, 0.56, t), M.SHELL))
    for i in range(4):
        P.append(box_rot((ex, s * 0.31, 0.785 + i * 0.035), (0.006, 0.52, 0.04), M.SHELL,
                         (0, -s * math.radians(35), 0)))
    for x in (-END_X, END_X):
        P.append(cyl((x, y - s * 0.022, 1.20), 0.014, 0.012, M.DARK, 'Y', 12))
    return P


def rebuild_guards():
    L.bind_existing_materials()
    L.use_collection(L.ASSET_COL)
    for name, side in (("casing_shell_left", -1), ("casing_shell_right", 1)):
        replace_mesh(name, guard(side))
        xp = bpy.data.objects.get("XP_" + name)       # keep the explode copy on the same mesh
        if xp:
            xp.data = bpy.data.objects[name].data
