"""Create the cutaway 3D Owner Executive Office model for ManualMechanic.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python scripts/build_owner_office.py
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


def cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=20):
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


def build_exec_chair(prefix, cx, cy, rot_z, mats):
    g = bpy.data.objects.new(f'{prefix}_Root', None)
    g.location = (cx, cy, 0.06)
    g.rotation_euler = (0, 0, rot_z)
    bpy.context.collection.objects.link(g)

    parts = [
        cyl(f'{prefix}_stem', (0, 0, 0.26), 0.036, 0.36, mats['chrome']),
        box(f'{prefix}_seat', (0, 0, 0.48), (0.56, 0.52, 0.09), mats['leather'], bevel=0.025),
        box(f'{prefix}_back', (0, -0.24, 0.90), (0.52, 0.08, 0.76), mats['leather'], rot=(0.07, 0, 0), bevel=0.025),
        box(f'{prefix}_head', (0, -0.28, 1.32), (0.36, 0.09, 0.18), mats['leather'], bevel=0.025),
        box(f'{prefix}_arm_L', (-0.29, -0.02, 0.67), (0.055, 0.34, 0.035), mats['leather'], bevel=0.01),
        box(f'{prefix}_arm_R', (0.29, -0.02, 0.67), (0.055, 0.34, 0.035), mats['leather'], bevel=0.01),
        box(f'{prefix}_arm_pL', (-0.29, -0.04, 0.57), (0.035, 0.04, 0.18), mats['chrome'], bevel=0.005),
        box(f'{prefix}_arm_pR', (0.29, -0.04, 0.57), (0.035, 0.04, 0.18), mats['chrome'], bevel=0.005),
    ]
    for i in range(5):
        a = i * (2 * math.pi / 5)
        parts.append(box(f'{prefix}_leg_{i}', (math.sin(a) * 0.18, math.cos(a) * 0.18, 0.07), (0.035, 0.34, 0.03), mats['chrome'], rot=(0, 0, -a), bevel=0.005))
        parts.append(cyl(f'{prefix}_wheel_{i}', (math.sin(a) * 0.31, math.cos(a) * 0.31, 0.03), 0.032, 0.035, mats['rubber'], rot=(0, math.pi / 2, -a), verts=12))
    for p in parts:
        p.parent = g


def build_guest_chair(prefix, cx, cy, rot_z, mats):
    g = bpy.data.objects.new(f'{prefix}_Root', None)
    g.location = (cx, cy, 0.06)
    g.rotation_euler = (0, 0, rot_z)
    bpy.context.collection.objects.link(g)
    parts = [
        box(f'{prefix}_seat', (0, 0, 0.45), (0.48, 0.46, 0.07), mats['guest_fabric'], bevel=0.02),
        box(f'{prefix}_back', (0, -0.21, 0.72), (0.46, 0.06, 0.48), mats['guest_fabric'], rot=(0.08, 0, 0), bevel=0.02),
        box(f'{prefix}_leg_FL', (-0.21, 0.19, 0.22), (0.035, 0.035, 0.42), mats['chrome'], bevel=0.005),
        box(f'{prefix}_leg_FR', (0.21, 0.19, 0.22), (0.035, 0.035, 0.42), mats['chrome'], bevel=0.005),
        box(f'{prefix}_leg_BL', (-0.21, -0.19, 0.22), (0.035, 0.035, 0.42), mats['chrome'], bevel=0.005),
        box(f'{prefix}_leg_BR', (0.21, -0.19, 0.22), (0.035, 0.035, 0.42), mats['chrome'], bevel=0.005),
    ]
    for p in parts:
        p.parent = g


def build_plant(prefix, cx, cy, mats):
    cyl(f'{prefix}_pot', (cx, cy, 0.28), 0.21, 0.44, mats['navy'], verts=18)
    for ox, oy, oz, r in ((0, 0, 0.78, 0.21), (-0.11, 0.08, 0.68, 0.14), (0.12, -0.06, 0.71, 0.15)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=r, location=(cx + ox, cy + oy, oz))
        leaf = bpy.context.object
        leaf.name = f'{prefix}_foliage_{ox:.2f}'
        leaf.scale = (1, 1, 1.35)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        leaf.data.materials.append(mats['plant'])


def main():
    clear_scene()

    mats = {
        'floor': make_mat('SlateFloor', (0.64, 0.67, 0.70), 0.08, 0.46),
        'rug': make_mat('ExecRug', (0.20, 0.27, 0.36), 0.0, 0.92),
        'wall': make_mat('ExecWall', (0.90, 0.91, 0.93), 0.02, 0.70),
        'walnut': make_mat('Walnut', (0.31, 0.20, 0.13), 0.04, 0.42),
        'slat_wood': make_mat('SlatWood', (0.45, 0.31, 0.20), 0.02, 0.50),
        'navy': make_mat('CorpNavy', (0.06, 0.15, 0.32), 0.22, 0.40),
        'corp_blue': make_mat('CorpBlue', (0.11, 0.31, 0.82), 0.20, 0.38),
        'glass': make_mat('Glass', (0.72, 0.85, 0.95), 0.1, 0.06, alpha=0.25),
        'chrome': make_mat('Chrome', (0.72, 0.75, 0.79), 0.88, 0.20),
        'dark_steel': make_mat('DarkSteel', (0.10, 0.13, 0.17), 0.55, 0.36),
        'leather': make_mat('ExecLeather', (0.09, 0.11, 0.15), 0.06, 0.42),
        'guest_fabric': make_mat('GuestFabric', (0.18, 0.30, 0.48), 0.0, 0.82),
        'rubber': make_mat('Rubber', (0.05, 0.05, 0.06), 0.0, 0.86),
        'white': make_mat('White', (0.95, 0.96, 0.97), 0.0, 0.55),
        'brass': make_mat('Brass', (0.82, 0.67, 0.32), 0.85, 0.28),
        'screen_blue': make_mat('ScreenBlue', (0.12, 0.36, 0.80), 0.1, 0.22, emission=(0.24, 0.56, 0.98), emission_strength=1.5),
        'plant': make_mat('Plant', (0.16, 0.44, 0.25), 0.0, 0.72),
    }

    W, D, H = 5.8, 4.8, 2.95
    # Executive slate floor + woven area rug
    box('Floor_Base', (0, 0, 0.03), (W, D, 0.06), mats['floor'], bevel=0.01)
    box('Area_Rug', (0, 0.05, 0.064), (3.6, 2.8, 0.012), mats['rug'], bevel=0.004)

    # Back wall with architectural slatted wood accent panel
    box('Wall_Back', (0, D / 2 - 0.09, H / 2 + 0.06), (W, 0.16, H), mats['wall'], bevel=0.01)
    for i in range(13):
        sx = -1.8 + i * 0.30
        box(f'Wall_Slat_{i}', (sx, D / 2 - 0.19, H / 2 + 0.06), (0.09, 0.05, H - 0.18), mats['slat_wood'], bevel=0.006)
    # Corporate blue horizontal emblem bar behind owner
    box('Exec_Wall_Emblem', (0, D / 2 - 0.22, 2.02), (1.35, 0.03, 0.08), mats['corp_blue'], bevel=0.005)

    # Left panoramic glass wall
    box('Glass_Left', (-W / 2 + 0.08, 0, H / 2 + 0.06), (0.04, D - 0.24, H - 0.18), mats['glass'], bevel=0.0)
    box('Glass_Top', (-W / 2 + 0.08, 0, H + 0.01), (0.08, D, 0.10), mats['dark_steel'], bevel=0.005)
    box('Glass_Bot', (-W / 2 + 0.08, 0, 0.14), (0.08, D, 0.16), mats['dark_steel'], bevel=0.005)
    for my in (-D / 2 + 0.08, -0.75, 0.75, D / 2 - 0.08):
        box(f'Glass_Mullion_{my:.2f}', (-W / 2 + 0.08, my, H / 2 + 0.06), (0.08, 0.07, H), mats['dark_steel'], bevel=0.005)

    # Wide Executive Desk (walnut + brushed chrome trim)
    box('Exec_Desk_Top', (0, 0.35, 0.80), (2.25, 0.92, 0.065), mats['walnut'], bevel=0.012)
    box('Exec_Desk_Trim', (0, -0.115, 0.80), (2.25, 0.02, 0.04), mats['chrome'], bevel=0.004)
    box('Exec_Desk_Modesty', (0, -0.05, 0.44), (2.05, 0.06, 0.66), mats['navy'], bevel=0.008)
    for lx in (-1.04, 1.04):
        box(f'Exec_Desk_Side_{lx:.2f}', (lx, 0.35, 0.42), (0.12, 0.82, 0.70), mats['walnut'], bevel=0.01)

    # Ultrawide monitor + laptop + desk lamp
    box('UW_Stand', (0, 0.16, 0.89), (0.18, 0.14, 0.14), mats['chrome'], bevel=0.005)
    box('UW_Frame', (0, 0.14, 1.13), (0.86, 0.035, 0.34), mats['dark_steel'], bevel=0.008)
    box('UW_Screen', (0, 0.162, 1.13), (0.80, 0.01, 0.29), mats['screen_blue'], bevel=0.002)
    box('Laptop_Base', (0.72, 0.32, 0.845), (0.32, 0.22, 0.015), mats['chrome'], rot=(0, 0, -0.25), bevel=0.003)
    box('Laptop_Lid', (0.77, 0.23, 0.95), (0.32, 0.014, 0.22), mats['dark_steel'], rot=(-0.22, 0, -0.25), bevel=0.003)
    cyl('Lamp_Base', (-0.82, 0.16, 0.85), 0.08, 0.03, mats['brass'])
    cyl('Lamp_Stem', (-0.82, 0.16, 1.04), 0.016, 0.38, mats['brass'])
    cyl('Lamp_Shade', (-0.75, 0.20, 1.21), 0.075, 0.08, mats['dark_steel'], rot=(0.45, 0.4, 0))

    # Owner leather chair (facing -Y toward desk & cutaway front)
    build_exec_chair('Owner_Chair', 0, 1.04, math.pi, mats)
    # 2 Guest meeting chairs in front of desk
    build_guest_chair('Guest_L', -0.58, -0.68, 0.12, mats)
    build_guest_chair('Guest_R', 0.58, -0.68, -0.12, mats)

    # Low executive credenza & bookshelf on right wall
    box('Credenza', (2.18, 1.48, 0.44), (1.05, 0.52, 0.76), mats['walnut'], bevel=0.01)
    box('Credenza_Top', (2.18, 1.48, 0.83), (1.09, 0.56, 0.03), mats['navy'], bevel=0.005)
    # Trophy / binder items on credenza
    box('Binder_1', (1.92, 1.48, 1.00), (0.07, 0.26, 0.30), mats['corp_blue'], bevel=0.004)
    box('Binder_2', (2.01, 1.48, 1.00), (0.07, 0.26, 0.30), mats['navy'], bevel=0.004)
    cyl('Trophy_Base', (2.42, 1.48, 0.88), 0.07, 0.07, mats['dark_steel'])
    cyl('Trophy_Top', (2.42, 1.48, 1.02), 0.045, 0.22, mats['brass'])

    # Large executive plant in left corner
    build_plant('Exec_Plant', -2.25, 1.85, mats)

    # Anchors for Three.js character integration
    empty_anchor('owner_seat_slot', (0, 1.04, 0.06), rot_z=math.pi)
    empty_anchor('owner_guest_slot_1', (-0.58, -0.68, 0.06), rot_z=0.12)
    empty_anchor('owner_guest_slot_2', (0.58, -0.68, 0.06), rot_z=-0.12)

    output = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'owner_office.glb'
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
