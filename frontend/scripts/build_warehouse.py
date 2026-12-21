"""Create the cutaway 3D sparepart warehouse model for ManualMechanic.

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python scripts/build_warehouse.py
"""
import math
from pathlib import Path
import bpy


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.curves):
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


def box(name, loc, dims, mat, rot=(0, 0, 0), bevel=0.015):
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


def build_pallet_rack(prefix, cx, cy, bays=2, levels=3, mats=None):
    """Heavy-duty industrial selective pallet rack along X axis."""
    bay_w = 1.65
    rack_d = 0.92
    height = 3.05
    total_w = bay_w * bays
    start_x = cx - total_w / 2

    post_size = 0.075
    # Upright frames
    for b in range(bays + 1):
        px = start_x + b * bay_w
        for dy in (-rack_d / 2 + post_size / 2, rack_d / 2 - post_size / 2):
            box(f'{prefix}_post_{b}_{dy:.2f}', (px, cy + dy, height / 2 + 0.06), (post_size, post_size, height), mats['rack_blue'], bevel=0.008)
        # Cross braces
        for hz in (0.65, 1.55, 2.45):
            box(f'{prefix}_brace_{b}_{hz:.2f}', (px, cy, hz), (0.04, rack_d - 0.08, 0.04), mats['steel'], bevel=0.005)
        # Base footplates
        for dy in (-rack_d / 2 + post_size / 2, rack_d / 2 - post_size / 2):
            box(f'{prefix}_foot_{b}_{dy:.2f}', (px, cy + dy, 0.075), (0.14, 0.14, 0.03), mats['dark_steel'], bevel=0.004)

    # Beams, decks, pallets & boxes
    level_zs = [0.22, 1.18, 2.14]
    for li, lz in enumerate(level_zs):
        for dy in (-rack_d / 2 + 0.04, rack_d / 2 - 0.04):
            box(f'{prefix}_beam_{li}_{dy:.2f}', (cx, cy + dy, lz), (total_w, 0.065, 0.095), mats['beam_amber'], bevel=0.006)
        # Wire/steel deck panels
        box(f'{prefix}_deck_{li}', (cx, cy, lz + 0.05), (total_w - 0.08, rack_d - 0.10, 0.02), mats['steel_light'], bevel=0.003)

        for b in range(bays):
            bx = start_x + (b + 0.5) * bay_w
            for slot in (-0.38, 0.38):
                sx = bx + slot
                # Wooden Euro pallet
                box(f'{prefix}_pallet_{li}_{b}_{slot:.2f}', (sx, cy, lz + 0.115), (0.68, 0.78, 0.10), mats['wood'], bevel=0.008)
                # Populate with varied cartons / sparepart totes
                idx = (li * 5 + b * 3 + (0 if slot < 0 else 1)) % 4
                if idx == 0:
                    box(f'{prefix}_carton_a_{li}_{b}_{slot:.2f}', (sx, cy, lz + 0.36), (0.58, 0.62, 0.39), mats['cardboard'], bevel=0.012)
                    box(f'{prefix}_label_{li}_{b}_{slot:.2f}', (sx, cy - 0.313, lz + 0.39), (0.16, 0.01, 0.10), mats['white'], bevel=0.002)
                elif idx == 1:
                    box(f'{prefix}_tote_b_{li}_{b}_{slot:.2f}', (sx - 0.13, cy, lz + 0.30), (0.28, 0.44, 0.26), mats['bin_blue'], bevel=0.012)
                    box(f'{prefix}_tote_c_{li}_{b}_{slot:.2f}', (sx + 0.17, cy, lz + 0.30), (0.26, 0.44, 0.26), mats['bin_teal'], bevel=0.012)
                    box(f'{prefix}_tote_top_{li}_{b}_{slot:.2f}', (sx, cy, lz + 0.52), (0.48, 0.36, 0.18), mats['cardboard_dark'], bevel=0.010)
                elif idx == 2:
                    cyl(f'{prefix}_drum_l_{li}_{b}_{slot:.2f}', (sx - 0.15, cy, lz + 0.39), 0.145, 0.44, mats['drum_blue'])
                    cyl(f'{prefix}_drum_r_{li}_{b}_{slot:.2f}', (sx + 0.15, cy, lz + 0.39), 0.145, 0.44, mats['drum_slate'])
                else:
                    box(f'{prefix}_crate_{li}_{b}_{slot:.2f}', (sx, cy, lz + 0.33), (0.54, 0.54, 0.32), mats['crate_grey'], bevel=0.012)
                    box(f'{prefix}_band_{li}_{b}_{slot:.2f}', (sx, cy, lz + 0.33), (0.55, 0.04, 0.33), mats['rack_blue'], bevel=0.003)


def build_pallet_jack(cx, cy, rot_z=0.3, mats=None):
    """Simple electric hand pallet jack near the loading bay."""
    g = bpy.data.objects.new('PalletJack_Root', None)
    g.location = (cx, cy, 0.06)
    g.rotation_euler = (0, 0, rot_z)
    bpy.context.collection.objects.link(g)

    parts = [
        box('PJ_chassis', (0, -0.35, 0.36), (0.56, 0.42, 0.58), mats['beam_amber'], bevel=0.02),
        box('PJ_battery', (0, -0.35, 0.66), (0.44, 0.34, 0.08), mats['dark_steel'], bevel=0.01),
        box('PJ_fork_L', (-0.19, 0.38, 0.11), (0.14, 1.05, 0.06), mats['dark_steel'], bevel=0.008),
        box('PJ_fork_R', (0.19, 0.38, 0.11), (0.14, 1.05, 0.06), mats['dark_steel'], bevel=0.008),
        box('PJ_handle_stem', (0, -0.58, 0.62), (0.06, 0.06, 0.88), mats['dark_steel'], rot=(0.22, 0, 0), bevel=0.006),
        box('PJ_handle_grip', (0, -0.68, 1.04), (0.34, 0.07, 0.06), mats['rack_blue'], bevel=0.01),
        cyl('PJ_wheel_main', (0, -0.38, 0.09), 0.09, 0.12, mats['rubber'], rot=(0, math.pi / 2, 0)),
        cyl('PJ_wheel_fl', (-0.19, 0.82, 0.045), 0.045, 0.08, mats['rubber'], rot=(0, math.pi / 2, 0)),
        cyl('PJ_wheel_fr', (0.19, 0.82, 0.045), 0.045, 0.08, mats['rubber'], rot=(0, math.pi / 2, 0)),
    ]
    for p in parts:
        p.parent = g


def build_receiving_desk(cx, cy, mats):
    """Warehouse goods-receipt & barcode terminal desk."""
    # Tabletop & frame
    box('WR_desk_top', (cx, cy, 0.84), (1.75, 0.78, 0.055), mats['wood_light'], bevel=0.01)
    for dx in (-0.80, 0.80):
        for dy in (-0.32, 0.32):
            box(f'WR_desk_leg_{dx:.2f}_{dy:.2f}', (cx + dx, cy + dy, 0.44), (0.055, 0.055, 0.76), mats['dark_steel'], bevel=0.006)
    box('WR_desk_drawer', (cx + 0.50, cy, 0.54), (0.46, 0.64, 0.42), mats['steel_dark'], bevel=0.01)
    # Dual monitors
    for ox in (-0.32, 0.24):
        box(f'WR_mon_stand_{ox:.2f}', (cx + ox, cy + 0.20, 0.94), (0.12, 0.12, 0.16), mats['dark_steel'], bevel=0.006)
        box(f'WR_mon_frame_{ox:.2f}', (cx + ox, cy + 0.20, 1.15), (0.50, 0.035, 0.31), mats['dark_steel'], bevel=0.008)
        box(f'WR_mon_screen_{ox:.2f}', (cx + ox, cy + 0.18, 1.15), (0.45, 0.01, 0.26), mats['screen_blue'], bevel=0.002)
    # Keyboard & barcode scanner pad
    box('WR_keyboard', (cx - 0.08, cy - 0.08, 0.88), (0.42, 0.14, 0.018), mats['dark_steel'], bevel=0.004)
    box('WR_clipboard', (cx + 0.52, cy - 0.12, 0.88), (0.24, 0.32, 0.015), mats['white'], rot=(0, 0, -0.2), bevel=0.003)
    # Small sparepart bin on desk
    box('WR_desk_bin', (cx - 0.68, cy + 0.04, 0.93), (0.24, 0.32, 0.12), mats['bin_blue'], bevel=0.008)


def main():
    clear_scene()

    mats = {
        'slab': make_mat('ConcreteSlab', (0.70, 0.72, 0.71), 0.02, 0.78),
        'zone_green': make_mat('ZoneGreen', (0.28, 0.52, 0.38), 0.02, 0.65),
        'safety_yellow': make_mat('SafetyYellow', (0.91, 0.69, 0.12), 0.05, 0.55),
        'wall': make_mat('WarehouseWall', (0.82, 0.84, 0.86), 0.08, 0.68),
        'wall_base': make_mat('WallBase', (0.24, 0.29, 0.35), 0.22, 0.55),
        'dark_steel': make_mat('DarkSteel', (0.11, 0.15, 0.20), 0.55, 0.38),
        'steel': make_mat('Steel', (0.50, 0.56, 0.62), 0.72, 0.34),
        'steel_light': make_mat('SteelLight', (0.66, 0.70, 0.74), 0.58, 0.42),
        'steel_dark': make_mat('SteelDark', (0.22, 0.28, 0.34), 0.45, 0.48),
        'rack_blue': make_mat('RackBlue', (0.11, 0.31, 0.82), 0.35, 0.36),
        'beam_amber': make_mat('BeamAmber', (0.86, 0.50, 0.08), 0.28, 0.42),
        'wood': make_mat('PalletWood', (0.62, 0.47, 0.31), 0.0, 0.85),
        'wood_light': make_mat('DeskWood', (0.72, 0.58, 0.42), 0.0, 0.65),
        'cardboard': make_mat('Cardboard', (0.72, 0.58, 0.40), 0.0, 0.88),
        'cardboard_dark': make_mat('CardboardDark', (0.58, 0.45, 0.30), 0.0, 0.88),
        'bin_blue': make_mat('BinBlue', (0.14, 0.38, 0.76), 0.05, 0.45),
        'bin_teal': make_mat('BinTeal', (0.09, 0.53, 0.56), 0.05, 0.45),
        'crate_grey': make_mat('CrateGrey', (0.48, 0.53, 0.57), 0.12, 0.65),
        'drum_blue': make_mat('DrumBlue', (0.10, 0.27, 0.55), 0.42, 0.38),
        'drum_slate': make_mat('DrumSlate', (0.28, 0.34, 0.40), 0.48, 0.42),
        'white': make_mat('LabelWhite', (0.94, 0.95, 0.96), 0.0, 0.60),
        'rubber': make_mat('Rubber', (0.06, 0.07, 0.08), 0.0, 0.88),
        'screen_blue': make_mat('ScreenBlue', (0.12, 0.32, 0.68), 0.1, 0.25, emission=(0.25, 0.55, 0.95), emission_strength=1.4),
    }

    W, D, H = 9.2, 6.4, 3.6
    # Floor slab & painted warehouse bay stripe
    box('Floor_Slab', (0, 0, 0.03), (W, D, 0.06), mats['slab'], bevel=0.01)
    box('Floor_Zone_Back', (0, 1.55, 0.062), (W - 0.5, 2.75, 0.008), mats['zone_green'], bevel=0.002)
    box('Floor_Stripe_Front_L', (-2.4, -2.92, 0.063), (3.8, 0.12, 0.008), mats['safety_yellow'], bevel=0.001)
    box('Floor_Stripe_Front_R', (2.6, -2.92, 0.063), (3.4, 0.12, 0.008), mats['safety_yellow'], bevel=0.001)

    # Cutaway Back & Left Walls (open front and top for crisp isometric readability)
    box('Wall_Back', (0, D / 2 - 0.10, H / 2 + 0.06), (W, 0.18, H), mats['wall'], bevel=0.015)
    box('Wall_Back_Base', (0, D / 2 - 0.12, 0.42), (W, 0.22, 0.72), mats['wall_base'], bevel=0.01)
    box('Wall_Left', (-W / 2 + 0.10, 0, H / 2 + 0.06), (0.18, D, H), mats['wall'], bevel=0.015)
    box('Wall_Left_Base', (-W / 2 + 0.12, 0, 0.42), (0.22, D, 0.72), mats['wall_base'], bevel=0.01)
    # Back sign header stripe (blue corporate band)
    box('Wall_Header_Band', (0, D / 2 - 0.20, H - 0.32), (W - 0.2, 0.05, 0.32), mats['rack_blue'], bevel=0.008)

    # Structural steel columns (open front/right cutaway)
    for cx in (-W / 2 + 0.14, 0.0, W / 2 - 0.14):
        box(f'Col_Back_{cx:.2f}', (cx, D / 2 - 0.16, H / 2 + 0.06), (0.22, 0.22, H), mats['dark_steel'], bevel=0.01)
    box('Col_Front_L', (-W / 2 + 0.14, -D / 2 + 0.14, 1.35), (0.20, 0.20, 2.58), mats['dark_steel'], bevel=0.01)
    box('Col_Front_R', (W / 2 - 0.14, -D / 2 + 0.14, 1.35), (0.20, 0.20, 2.58), mats['dark_steel'], bevel=0.01)

    # Safety bollards flanking entrance
    for bx in (-1.3, 1.3):
        cyl(f'Bollard_{bx:.1f}', (bx, -D / 2 + 0.32, 0.44), 0.075, 0.76, mats['safety_yellow'])
        cyl(f'Bollard_Cap_{bx:.1f}', (bx, -D / 2 + 0.32, 0.83), 0.08, 0.04, mats['dark_steel'])

    # 2 Large Back Racks + 1 Side Rack
    build_pallet_rack('Rack_A', -2.0, 2.22, bays=2, levels=3, mats=mats)
    build_pallet_rack('Rack_B', 2.2, 2.22, bays=2, levels=3, mats=mats)

    # Receiving / Goods Receipt Desk on right foreground
    build_receiving_desk(2.75, -0.75, mats)

    # Parked Electric Pallet Jack & floor staging pallet on left foreground
    build_pallet_jack(-2.65, -0.85, rot_z=-0.55, mats=mats)
    box('Stage_Pallet', (-1.45, -1.35, 0.11), (1.05, 0.85, 0.10), mats['wood'], bevel=0.008)
    box('Stage_Crate', (-1.45, -1.35, 0.41), (0.78, 0.64, 0.50), mats['cardboard'], bevel=0.012)
    box('Stage_Crate_Tape', (-1.45, -1.35, 0.665), (0.79, 0.08, 0.01), mats['rack_blue'], bevel=0.002)

    # Hydraulic oil drum cluster on far left
    for dx, dy, m in ((-3.85, -0.35, 'drum_blue'), (-3.85, -1.05, 'drum_blue'), (-3.25, -0.70, 'drum_slate')):
        cyl(f'FloorDrum_{dx:.2f}_{dy:.2f}', (dx, dy, 0.50), 0.27, 0.88, mats[m])
        cyl(f'FloorDrumRim_{dx:.2f}_{dy:.2f}', (dx, dy, 0.945), 0.28, 0.03, mats['steel'])

    # Anchor slots for staff character placement in Three.js
    empty_anchor('warehouse_staff_slot', (2.68, -1.52, 0.06), rot_z=0.0)
    empty_anchor('warehouse_rack_slot', (0.15, 1.05, 0.06), rot_z=math.pi)

    # Smooth normals on curved meshes
    for obj in bpy.data.objects:
        if obj.type == 'MESH' and 'Drum' in obj.name:
            for poly in obj.data.polygons:
                poly.use_smooth = True

    output = Path(__file__).resolve().parents[1] / 'public' / 'models' / 'warehouse.glb'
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
