import { existsSync, readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const PATH = 'public/models/hydraulic-unit-lite.glb';

describe('lite HPU overview model', () => {
  it('is a small, CSP-safe GLB within the triangle budget', () => {
    expect(existsSync(PATH)).toBe(true);
    expect(statSync(PATH).size).toBeLessThanOrEqual(450 * 1024);
    const asset = readFileSync(PATH);
    expect(asset.toString('ascii', 0, 4)).toBe('glTF');
    const gltf = JSON.parse(asset.subarray(20, 20 + asset.readUInt32LE(12)).toString('utf8')) as {
      images?: unknown[]; extensionsUsed?: string[]; materials: unknown[];
      meshes: { primitives: { indices: number }[] }[]; accessors: { count: number }[];
    };
    expect(gltf.images ?? []).toHaveLength(0);
    expect(gltf.extensionsUsed ?? []).not.toContain('KHR_draco_mesh_compression');
    const triangles = gltf.meshes.flatMap((m) => m.primitives).reduce((sum, p) => sum + gltf.accessors[p.indices].count / 3, 0);
    expect(triangles).toBeLessThanOrEqual(16000);
    expect(gltf.materials.length).toBeGreaterThanOrEqual(6);
  });
});
