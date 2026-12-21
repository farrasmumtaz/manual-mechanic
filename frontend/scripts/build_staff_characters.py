"""Create clean stylized corporate 3D staff characters for ManualMechanic.

Generates:
  - public/models/warehouse_staff.glb (standing with safety vest, cap & tablet)
  - public/models/supervisor.glb      (seated corporate blue shirt + lanyard)
  - public/models/owner.glb           (seated dark navy blazer + white shirt)

Run:
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" --background --python scripts/build_staff_characters.py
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


def make_mat(name, color, metallic=0.0, roughness=0.62):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*color, 1.0)
        bsdf.inputs['Metallic'].default_value = metallic
        bsdf.inputs['Roughness'].default_value = roughness
    mat.diffuse_color = (*color, 1.0)
    mat.metallic = metallic
    mat.roughness = roughness
    return mat


def capsule_box(name, loc, dims, mat, rot=(0, 0, 0), bevel=0.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = min(bevel, min(dims) * 0.32)
        mod.segments = 3
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def sphere(name, loc, radius, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=radius, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    for p in obj.data.polygons:
        p.use_smooth = True
    return obj


def export_glb(filename):
    output = Path(__file__).resolve().parents[1] / 'public' / 'models' / filename
    output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(output),
        export_format='GLB',
        export_apply=True,
        export_yup=True,
    )
    print(f'Exported {output}')


def build_warehouse_staff():
    clear_scene()
    skin = make_mat('Skin', (0.79, 0.61, 0.48), 0.0, 0.65)
    hair = make_mat('Hair', (0.09, 0.07, 0.06), 0.0, 0.78)
    shirt = make_mat('NavyShirt', (0.09, 0.19, 0.36), 0.0, 0.78)
    vest = make_mat('SafetyVest', (0.48, 0.76, 0.16), 0.05, 0.62)
    stripe = make_mat('ReflectStripe', (0.86, 0.90, 0.92), 0.25, 0.30)
    pants = make_mat('WorkPants', (0.17, 0.20, 0.24), 0.0, 0.85)
    boots = make_mat('Boots', (0.12, 0.10, 0.09), 0.05, 0.70)
    helmet = make_mat('HelmetBlue', (0.11, 0.31, 0.82), 0.12, 0.32)
    tablet = make_mat('Tablet', (0.10, 0.13, 0.17), 0.35, 0.32)
    screen = make_mat('TabletScreen', (0.28, 0.62, 0.96), 0.1, 0.25)

    # Feet & standing legs (feet grounded at Z=0)
    for sx in (-0.11, 0.11):
        capsule_box(f'Boot_{sx:.2f}', (sx, 0.04, 0.06), (0.12, 0.22, 0.12), boots, bevel=0.03)
        capsule_box(f'Leg_{sx:.2f}', (sx, 0.0, 0.48), (0.145, 0.16, 0.76), pants, bevel=0.04)

    # Torso + high-vis safety vest + reflective bands
    capsule_box('Torso', (0, 0, 1.12), (0.40, 0.24, 0.56), shirt, bevel=0.06)
    capsule_box('Vest', (0, 0, 1.11), (0.425, 0.26, 0.50), vest, bevel=0.06)
    capsule_box('Stripe_Bot', (0, 0, 0.96), (0.432, 0.268, 0.045), stripe, bevel=0.008)
    capsule_box('Stripe_Top', (0, 0, 1.16), (0.432, 0.268, 0.045), stripe, bevel=0.008)

    # Arms holding barcode tablet in front (+Y)
    capsule_box('Arm_L_Up', (-0.26, 0.04, 1.18), (0.115, 0.12, 0.30), shirt, rot=(-0.45, 0, 0.12), bevel=0.04)
    capsule_box('Arm_L_Lo', (-0.19, 0.20, 1.04), (0.095, 0.24, 0.095), skin, rot=(0.15, 0, -0.35), bevel=0.03)
    capsule_box('Arm_R_Up', (0.26, 0.04, 1.18), (0.115, 0.12, 0.30), shirt, rot=(-0.45, 0, -0.12), bevel=0.04)
    capsule_box('Arm_R_Lo', (0.19, 0.20, 1.04), (0.095, 0.24, 0.095), skin, rot=(0.15, 0, 0.35), bevel=0.03)
    capsule_box('Tablet_Body', (0, 0.32, 1.06), (0.26, 0.025, 0.20), tablet, rot=(0.95, 0, 0), bevel=0.008)
    capsule_box('Tablet_Screen', (0, 0.312, 1.072), (0.22, 0.01, 0.16), screen, rot=(0.95, 0, 0), bevel=0.002)

    # Neck, head, hair & blue safety helmet
    capsule_box('Neck', (0, 0, 1.43), (0.11, 0.11, 0.10), skin, bevel=0.03)
    sphere('Head', (0, 0, 1.56), 0.135, skin, scale=(0.94, 0.98, 1.08))
    sphere('Hair', (0, -0.025, 1.58), 0.132, hair, scale=(0.96, 0.95, 0.92))
    sphere('Helmet_Dome', (0, 0, 1.62), 0.152, helmet, scale=(1.0, 1.06, 0.78))
    capsule_box('Helmet_Brim', (0, 0.085, 1.605), (0.24, 0.18, 0.025), helmet, rot=(-0.12, 0, 0), bevel=0.01)

    export_glb('warehouse_staff.glb')


def build_seated_person(filename, top_color, inner_color, pants_color, tie_color=None, has_lanyard=False):
    """Build a clean seated corporate figure aligned to office chair seat height (Z~0.49m)."""
    clear_scene()
    skin = make_mat('Skin', (0.78, 0.60, 0.47), 0.0, 0.65)
    hair = make_mat('Hair', (0.10, 0.08, 0.07), 0.0, 0.75)
    top = make_mat('Top', top_color, 0.02, 0.68)
    inner = make_mat('Inner', inner_color, 0.0, 0.72)
    pants = make_mat('Pants', pants_color, 0.0, 0.80)
    shoes = make_mat('Shoes', (0.09, 0.08, 0.08), 0.08, 0.45)

    # Seated pelvis & thighs resting on chair seat (~Z=0.50), shins down to floor Z=0
    capsule_box('Pelvis', (0, -0.02, 0.56), (0.36, 0.28, 0.16), pants, bevel=0.05)
    for sx in (-0.11, 0.11):
        capsule_box(f'Thigh_{sx:.2f}', (sx, 0.19, 0.55), (0.14, 0.40, 0.14), pants, bevel=0.045)
        capsule_box(f'Shin_{sx:.2f}', (sx, 0.35, 0.28), (0.125, 0.13, 0.48), pants, bevel=0.04)
        capsule_box(f'Shoe_{sx:.2f}', (sx, 0.40, 0.05), (0.11, 0.22, 0.10), shoes, bevel=0.03)

    # Torso (slight natural executive posture)
    capsule_box('Torso', (0, -0.02, 0.88), (0.40, 0.24, 0.54), top, bevel=0.065)
    # Crisp shirt front / collar V
    capsule_box('Shirt_Front', (0, 0.095, 0.96), (0.14, 0.04, 0.34), inner, bevel=0.015)

    if tie_color is not None:
        tie = make_mat('Tie', tie_color, 0.05, 0.52)
        capsule_box('Tie', (0, 0.118, 0.93), (0.055, 0.02, 0.29), tie, bevel=0.008)

    if has_lanyard:
        lanyard = make_mat('Lanyard', (0.08, 0.22, 0.58), 0.0, 0.60)
        badge = make_mat('IDBadge', (0.94, 0.95, 0.97), 0.0, 0.40)
        capsule_box('Lan_L', (-0.06, 0.108, 1.00), (0.022, 0.015, 0.24), lanyard, rot=(0, -0.22, 0), bevel=0.004)
        capsule_box('Lan_R', (0.06, 0.108, 1.00), (0.022, 0.015, 0.24), lanyard, rot=(0, 0.22, 0), bevel=0.004)
        capsule_box('ID_Card', (0, 0.122, 0.84), (0.075, 0.012, 0.10), badge, bevel=0.003)

    # Arms resting naturally forward toward desk surface
    for sx in (-1, 1):
        capsule_box(f'Arm_Up_{sx}', (sx * 0.25, 0.02, 0.95), (0.115, 0.12, 0.30), top, rot=(-0.38, 0, sx * -0.08), bevel=0.04)
        capsule_box(f'Arm_Lo_{sx}', (sx * 0.21, 0.24, 0.84), (0.095, 0.28, 0.095), skin, rot=(0.06, 0, sx * 0.22), bevel=0.03)

    # Neck, head & neat corporate hair
    capsule_box('Neck', (0, -0.01, 1.19), (0.11, 0.11, 0.10), skin, bevel=0.03)
    sphere('Head', (0, 0.0, 1.32), 0.132, skin, scale=(0.94, 0.98, 1.08))
    sphere('Hair_Top', (0, -0.02, 1.36), 0.135, hair, scale=(0.98, 1.02, 0.78))
    capsule_box('Hair_Back', (0, -0.085, 1.31), (0.21, 0.10, 0.15), hair, bevel=0.04)

    export_glb(filename)


def main():
    build_warehouse_staff()
    # Supervisor: crisp corporate royal-blue shirt + lanyard + charcoal slacks
    build_seated_person(
        'supervisor.glb',
        top_color=(0.11, 0.31, 0.82),
        inner_color=(0.94, 0.96, 0.98),
        pants_color=(0.17, 0.20, 0.25),
        tie_color=None,
        has_lanyard=True,
    )
    # Owner: tailored deep navy blazer + crisp white shirt + slate-blue tie
    build_seated_person(
        'owner.glb',
        top_color=(0.06, 0.14, 0.28),
        inner_color=(0.97, 0.97, 0.98),
        pants_color=(0.10, 0.12, 0.16),
        tie_color=(0.16, 0.38, 0.78),
        has_lanyard=False,
    )


if __name__ == '__main__':
    main()
