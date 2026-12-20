import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Gltf = {
  images?: unknown[]; extensionsUsed?: string[]; skins?: unknown[];
  animations?: { name: string }[]; nodes: { name: string; translation?: number[] }[];
  meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[];
};
const read = (path: string) => {
  const asset = readFileSync(path);
  expect(asset.toString('ascii', 0, 4)).toBe('glTF');
  return { size: asset.length, gltf: JSON.parse(asset.subarray(20, 20 + asset.readUInt32LE(12)).toString('utf8')) as Gltf };
};
const tris = (g: Gltf) => g.meshes.flatMap((m) => m.primitives).reduce((n, p) => n + g.accessors[p.indices].count / 3, 0);

describe('crew assets', () => {
  it('technician.glb is a skinned, texture-free model with the three named clips', () => {
    const { size, gltf } = read('public/models/technician.glb');
    expect(size).toBeLessThan(300 * 1024);
    expect(gltf.images ?? []).toHaveLength(0);
    expect(gltf.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression');
    expect(gltf.skins?.length).toBe(1);
    expect(gltf.animations?.map((a) => a.name).sort()).toEqual(['idle_sit', 'walk', 'work_repair']);
    for (const bone of ['Root', 'Hips', 'Spine', 'Head', 'Arm_L', 'Arm_R', 'Forearm_L', 'Forearm_R', 'Leg_L', 'Leg_R', 'Shin_L', 'Shin_R', 'Wrench_Bone']) {
      expect(gltf.nodes.some((n) => n.name === bone)).toBe(true);
    }
    expect(tris(gltf)).toBeGreaterThanOrEqual(3000);
    expect(tris(gltf)).toBeLessThanOrEqual(8000);
  });

  it('rest_bench.glb has three seat anchors and a small mesh', () => {
    const { gltf } = read('public/models/rest_bench.glb');
    expect(gltf.images ?? []).toHaveLength(0);
    expect(['seat_slot_1', 'seat_slot_2', 'seat_slot_3'].every((name) => gltf.nodes.some((n) => n.name === name))).toBe(true);
    expect(tris(gltf)).toBeLessThanOrEqual(1500);
  });
});
