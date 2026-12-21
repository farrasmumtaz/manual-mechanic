"""Create the cutaway 3D Supervisor Office model for ManualMechanic.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python scripts/build_supervisor_office.py
"""
import math
from pathlib import Path
import bpy


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def make_mat(name, color, metallic=0.0, roughness=0.55, emission=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*color, alpha)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
        if alpha < 1.0:
            bsdf.inputs['Alpha'].default_value = alpha
        if emission is not None:
            bsdf.inputs['Emission Color'].default_value = (*emission, 1.0)
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    mat.diffuse_color = (*color, alpha)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


def box(name, loc, dims, mat, rot=(0, 0, 0), bevel=0.012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel and bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = min(bevel, min(dims) * 0.18)
        mod.segments = 2
    obj.data.materials.append(mat)
    return obj


def cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=18):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.data.materials.append(mat)
    return obj


def empty_anchor(name, loc, rot_z=0.0):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = 'ARROWS'
    obj.empty_display_size = 0.25
    obj.location = loc
    obj.rotation_euler = (0, 0, rot_z)
    bpy.context.collection.objects.link(obj)
    return obj


def build_office_chair(prefix, cx, cy, rot_z, mats):
    g = bpy.data.objects.new(f'{prefix}_Root', None)
    g.location = (cx, cy, 0.06)
    g.rotation_euler = (0, 0, rot_z)
    bpy.context.collection.objects.link(g)

    parts = [
        cyl(f'{prefix}_stem', (0, 0, 0.26), 0.032, 0.36, mats['dark_steel']),
        box(f'{prefix}_seat', (0, 0, 0.47), (0.48, 0.46, 0.075), mats['chair_fabric'], bevel=0.02),
        box(f'{prefix}_back', (0, -0.21, 0.78), (0.44, 0.065, 0.56), mats['chair_fabric'], rot=(0.08, 0, 0), bevel=0.02),
        box(f'{prefix}_arm_L', (-0.25, -0.02, 0.65), (0.045, 0.28, 0.03), mats['dark_steel'], bevel=0.008),
        box(f'{prefix}_arm_R', (0.25, -0.02, 0.65), (0.045, 0.28, 0.03), mats['dark_steel'], bevel=0.008),
        box(f'{prefix}_arm_post_L', (-0.25, -0.04, 0.56), (0.035, 0.04, 0.16), mats['dark_steel'], bevel=0.005),
        box(f'{prefix}_arm_post_R', (0.25, -0.04, 0.56), (0.035, 0.04, 0.16), mats['dark_steel'], bevel=0.005),
    ]
    for i in range(5):
        a = i * (2 * math.pi / 5)
        parts.append(box(f'{prefix}_leg_{i}', (math.sin(a) * 0.16, math.cos(a) * 0.16, 0.07), (0.035, 0.30, 0.03), mats['dark_steel'], rot=(0, 0, -a), bevel=0.005))
        parts.append(cyl(f'{prefix}_wheel_{i}', (math.sin(a) * 0.28, math.cos(a) * 0.28, 0.03), 0.03, 0.035, mats['rubber'], rot=(0, math.pi / 2, -a), verts=12))
    for p in parts:
        p.parent = g


def build_plant(prefix, cx, cy, mats):
    cyl(f'{prefix}_pot', (cx, cy, 0.24), 0.18, 0.36, mats['pot'], verts=16)
    cyl(f'{prefix}_soil', (cx, cy, 0.41), 0.16, 0.03, mats['dark_wood'], verts=14)
    for ox, oy, oz, r, h in ((0, 0, 0.66, 0.16, 0.42), (-0.09, 0.06, 0.58, 0.11, 0.30), (0.09, -0.05, 0.60, 0.12, 0.32)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(cx + ox, cy + oy, oz))
        leaf = bpy.context.object
        leaf.name = f'{prefix}_foliage_{ox:.2f}'
        leaf.scale = (1, 1, h / (2 * r))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        leaf.data.materials.append(mats['plant'])


def main():
    clear_scene()

    mats = {
        'floor': make_mat('OfficeFloor', (0.76, 0.78, 0.80), 0.05, 0.58),
        'floor_trim': make_mat('FloorTrim', (0.14, 0.20, 0.28), 0.4, 0.45),
        'wall': make_mat('OfficeWall', (0.91, 0.92, 0.94), 0.02, 0.72),
        'blue_band': make_mat('CorpBlue', (0.11, 0.31, 0.82), 0.18, 0.40),
        'navy': make_mat('CorpNavy', (0.06, 0.16, 0.34), 0.22, 0.42),
        'glass': make_mat('Glass', (0.72, 0.85, 0.95), 0.1, 0.08, alpha=0.28),
        'dark_steel': make_mat('DarkSteel', (0.11, 0.14, 0.18), 0.55, 0.38),
        'wood': make_mat('OakDesk', (0.68, 0.52, 0.35), 0.02, 0.52),
        'dark_wood': make_mat('SoilWood', (0.28, 0.19, 0.13), 0.0, 0.85),
        'chair_fabric': make_mat('ChairFabric', (0.14, 0.22, 0.34), 0.0, 0.86),
        'rubber': make_mat('Rubber', (0.05, 0.06, 0.07), 0.0, 0.85),
        'white': make_mat('White', (0.96, 0.97, 0.98), 0.0, 0.55),
        'screen_blue': make_mat('ScreenBlue', (0.14, 0.36, 0.78), 0.1, 0.22, emission=(0.24, 0.56, 0.98), emission_strength=1.5),
        'ok_green': make_mat('StatusGreen', (0.12, 0.65, 0.45), 0.0, 0.45),
        'warn_amber': make_mat('StatusAmber', (0.90, 0.60, 0.12), 0.0, 0.45),
        'bad_red': make_mat('StatusRed', (0.85, 0.22, 0.20), 0.0, 0.45),
        'pot': make_mat('CeramicPot', (0.85, 0.86, 0.87), 0.05, 0.48),
        'plant': make_mat('PlantGreen', (0.18, 0.46, 0.26), 0.0, 0.72),
    }

    W, D, H = 5.2, 4.4, 2.75
    # Raised office floor platform
    box('Floor_Base', (0, 0, 0.03), (W, D, 0.06), mats['floor'], bevel=0.01)
    box('Floor_Trim_F', (0, -D / 2 + 0.02, 0.035), (W, 0.05, 0.065), mats['floor_trim'], bevel=0.005)
    box('Floor_Trim_R', (W / 2 - 0.02, 0, 0.035), (0.05, D, 0.065), mats['floor_trim'], bevel=0.005)

    # Cutaway walls: solid back wall + glazed left partition with mullions
    box('Wall_Back', (0, D / 2 - 0.09, H / 2 + 0.06), (W, 0.16, H), mats['wall'], bevel=0.01)
    box('Wall_Back_Accent', (0, D / 2 - 0.175, H - 0.28), (W - 0.16, 0.03, 0.18), mats['blue_band'], bevel=0.004)
    # Glass left partition wall looking out to the shop floor
    box('Glass_Left', (-W / 2 + 0.08, 0, H / 2 + 0.06), (0.04, D - 0.24, H - 0.18), mats['glass'], bevel=0.0)
    box('Glass_Frame_Top', (-W / 2 + 0.08, 0, H + 0.01), (0.08, D, 0.10), mats['dark_steel'], bevel=0.005)
    box('Glass_Frame_Bot', (-W / 2 + 0.08, 0, 0.14), (0.08, D, 0.16), mats['dark_steel'], bevel=0.005)
    for my in (-D / 2 + 0.08, -0.7, 0.7, D / 2 - 0.08):
        box(f'Glass_Mullion_{my:.2f}', (-W / 2 + 0.08, my, H / 2 + 0.06), (0.08, 0.07, H), mats['dark_steel'], bevel=0.005)
    box('Glass_Frost_Band', (-W / 2 + 0.105, 0, 1.05), (0.012, D - 0.30, 0.26), mats['blue_band'], bevel=0.0)

    # Wall-mounted KPI / Status Whiteboard on back wall
    box('Board_Frame', (-0.35, D / 2 - 0.20, 1.65), (2.25, 0.05, 1.15), mats['dark_steel'], bevel=0.008)
    box('Board_Face', (-0.35, D / 2 - 0.228, 1.65), (2.15, 0.02, 1.05), mats['white'], bevel=0.003)
    # Status bar chart decals on board
    bars = [(-1.05, 0.58, 'ok_green'), (-0.65, 0.42, 'ok_green'), (-0.25, 0.74, 'bad_red'), (0.15, 0.52, 'warn_amber'), (0.52, 0.35, 'blue_band')]
    for bx, bh, mk in bars:
        box(f'Board_Bar_{bx:.2f}', (bx, D / 2 - 0.242, 1.28 + bh / 2), (0.24, 0.01, bh), mats[mk], bevel=0.002)

    # L-Shaped Supervisor Desk
    box('Desk_Main', (0.10, 0.25, 0.79), (2.05, 0.82, 0.05), mats['wood'], bevel=0.01)
    box('Desk_Return', (0.85, -0.58, 0.79), (0.58, 0.90, 0.05), mats['wood'], bevel=0.01)
    for lx, ly in ((-0.86, -0.10), (-0.86, 0.58), (1.06, 0.58), (1.06, -0.98), (0.60, -0.98)):
        box(f'Desk_Leg_{lx:.2f}_{ly:.2f}', (lx, ly, 0.415), (0.055, 0.055, 0.71), mats['dark_steel'], bevel=0.005)
    box('Desk_Pedestal', (-0.64, 0.25, 0.42), (0.42, 0.66, 0.68), mats['navy'], bevel=0.01)

    # Dual monitors facing supervisor sitting at +Y side? No, supervisor sits on +Y side looking toward -Y or vice versa.
    # Place supervisor facing the room/glass (-Y) for maximum visibility from isometric front camera!
    for ox in (-0.28, 0.30):
        box(f'Mon_Stand_{ox:.2f}', (ox, 0.08, 0.88), (0.12, 0.12, 0.14), mats['dark_steel'], bevel=0.005)
        box(f'Mon_Frame_{ox:.2f}', (ox, 0.06, 1.11), (0.52, 0.032, 0.32), mats['dark_steel'], bevel=0.008)
        box(f'Mon_Screen_{ox:.2f}', (ox, 0.08, 1.11), (0.47, 0.01, 0.27), mats['screen_blue'], bevel=0.002)
    box('Keyboard', (0.02, 0.34, 0.825), (0.42, 0.14, 0.016), mats['dark_steel'], bevel=0.003)
    cyl('Coffee_Mug', (0.78, 0.32, 0.865), 0.045, 0.10, mats['white'], verts=16)
    box('Blueprint_Folder', (-0.68, 0.15, 0.825), (0.30, 0.38, 0.02), mats['blue_band'], rot=(0, 0, 0.15), bevel=0.003)

    # Supervisor mesh office chair (facing -Y toward monitors & cutaway front)
    build_office_chair('SV_Chair', 0.02, 0.88, math.pi, mats)

    # Filing cabinet on right back corner
    box('File_Cab', (1.92, 1.55, 0.72), (0.78, 0.56, 1.32), mats['navy'], bevel=0.012)
    for z in (0.35, 0.72, 1.09):
        box(f'File_Handle_{z:.2f}', (1.92, 1.26, z), (0.28, 0.025, 0.025), mats['dark_steel'], bevel=0.004)

    # Potted plant
    build_plant('SV_Plant', -1.85, 1.65, mats)

    # Anchors for Three.js character integration
    empty_anchor('supervisor_seat_slot', (0.02, 0.88, 0.06), rot_z=math.pi)
    empty_anchor('visitor_stand_slot', (-0.45, -1.10, 0.06), rot_z=0.0)

    output = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'supervisor_office.glb'
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format='GLB',
        export_apply=True,
        export_yup=True,
    )
    print(f'Exported {output}')


if __name__ == '__main__':
    main()
