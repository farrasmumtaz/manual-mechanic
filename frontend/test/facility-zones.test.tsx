import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ZoneLabelContent, anchorPose, optimizeModel, tintModel } from '../src/components/FacilityZones';
import { ZONES, project, siteBounds, siteCenter, siteCorners, siteHalfExtent, zoneLayout, zonePads } from '../src/scene/facilityZones';
import type { Tab } from '../src/navigation';

afterEach(cleanup);
const load = async (name: string) => {
  const file = readFileSync(`public/models/${name}.glb`);
  const buffer = new ArrayBuffer(file.length);
  new Uint8Array(buffer).set(file);
  return (await new GLTFLoader().parseAsync(buffer, '')).scene;
};
// Slab sizes for 1, 6 and 12 machines.
const slabs: [number, number][] = [[10.4, 7.5], [14, 11.8], [17.6, 16.1]];

describe('room layout', () => {
  it.each(slabs)('keeps every room off the %s x %s machine floor, off each other and on its own floor', (w, d) => {
    const rects = Object.values(zoneLayout(w, d));
    const apart = (a: { x: number; z: number; w: number; d: number }, b: typeof a) => Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.z - b.z) >= (a.d + b.d) / 2;
    const pads = zonePads(w, d);
    rects.forEach((rect, i) => {
      expect(apart(rect, { x: 0, z: 0, w, d })).toBe(true);
      rects.slice(i + 1).forEach((other) => expect(apart(rect, other)).toBe(true));
      expect(pads.some((p) => Math.abs(rect.x - p.x) + rect.w / 2 <= p.w / 2 && Math.abs(rect.z - p.z) + rect.d / 2 <= p.d / 2)).toBe(true);
    });
    expect(apart(pads[0], pads[1])).toBe(true);
  });

  it.each(slabs)('fits the whole %s x %s site in view from every side', (w, d) => {
    const corners = siteCorners(w, d);
    const center = siteCenter(corners, 0.7, 0.6, 0.8);
    const bounds = siteBounds(w, d);
    expect(center[0]).toBeGreaterThan(bounds.minX); expect(center[0]).toBeLessThan(bounds.maxX);
    for (let heading = 0; heading < 6.3; heading += 0.5) {
      const [halfW, halfH] = siteHalfExtent(corners, center, heading, 0.6, 0.8);
      const [cx, cy] = project([center[0], 0, center[1]], heading, 0.6, 0.8);
      for (const corner of corners) {
        const [x, y] = project(corner, heading, 0.6, 0.8);
        expect(Math.abs(x - cx)).toBeLessThanOrEqual(halfW + 1e-9);
        expect(Math.abs(y - cy)).toBeLessThanOrEqual(halfH + 1e-9);
      }
    }
  });
});

describe('room models', () => {
  it.each(ZONES)('$room.glb has its anchor where the fallback says, and matches the configured size', async (zone) => {
    const room = await load(zone.room);
    const pose = anchorPose(room, zone);
    const fallback = anchorPose(new Group(), zone);
    expect(pose.position.distanceTo(fallback.position)).toBeLessThan(0.02);
    expect(pose.quaternion.angleTo(fallback.quaternion)).toBeLessThan(0.02);
    const model = optimizeModel(room);
    const min = new Vector3(Infinity, Infinity, Infinity), max = new Vector3(-Infinity, -Infinity, -Infinity);
    let sourceMeshes = 0;
    room.traverse((o) => { if ((o as Mesh).isMesh) sourceMeshes += 1; });
    model.children.forEach((child) => { const g = (child as Mesh).geometry; g.computeBoundingBox(); min.min(g.boundingBox!.min); max.max(g.boundingBox!.max); });
    const size = max.sub(min);
    expect(size.x).toBeCloseTo(zone.size[0], 1); expect(size.z).toBeCloseTo(zone.size[1], 1); expect(size.y).toBeCloseTo(zone.size[2], 1);
    expect(model.children.length).toBeLessThan(sourceMeshes / 2);
  });

  it.each(ZONES)('$person.glb and its room carry no textures, so the content policy needs no change', (zone) => {
    for (const name of [zone.person, zone.room]) {
      const asset = readFileSync(`public/models/${name}.glb`);
      expect(asset.toString('ascii', 0, 4)).toBe('glTF');
      const gltf = JSON.parse(asset.subarray(20, 20 + asset.readUInt32LE(12)).toString('utf8')) as { images?: unknown[]; extensionsRequired?: string[] };
      expect(gltf.images ?? []).toHaveLength(0);
      expect(gltf.extensionsRequired ?? []).toHaveLength(0);
    }
  });

  it('merges parts by material, keeps glass see-through and never catches a click', () => {
    const steel = new MeshStandardMaterial();
    const glass = new MeshStandardMaterial({ transparent: true, opacity: 0.28 });
    const source = new Group();
    source.add(new Mesh(new BoxGeometry(), steel), new Mesh(new BoxGeometry(), steel), new Mesh(new BoxGeometry(), glass));
    source.children[1].position.x = 3;
    const model = optimizeModel(source);
    expect(model.children).toHaveLength(2);
    const [solid, pane] = model.children as Mesh[];
    expect([solid.castShadow, solid.receiveShadow, pane.castShadow]).toEqual([true, true, false]);
    expect([glass.opacity, glass.depthWrite]).toEqual([0.28, false]);
    solid.geometry.computeBoundingBox();
    expect(solid.geometry.boundingBox!.max.x).toBeCloseTo(3.5);
    expect(new Raycaster(new Vector3(0, 5, 0), new Vector3(0, -1, 0)).intersectObject(model)).toHaveLength(0);
    expect(new Raycaster(new Vector3(0, 5, 0), new Vector3(0, -1, 0)).intersectObject(source).length).toBeGreaterThan(0);
  });
});

it('dims a room in dark mode and gives its colours back in light mode', () => {
  const paint = new MeshStandardMaterial({ color: '#c0c0c0' });
  const model = new Group().add(new Mesh(new BoxGeometry(), paint));
  tintModel(model, true); tintModel(model, true);
  expect(paint.color.getHex()).toBeLessThan(0xc0c0c0);
  tintModel(model, false);
  expect(paint.color.getHex()).toBe(0xc0c0c0);
});

it('opens only the pages the user has, and only once the room is chosen', () => {
  const select = vi.fn(), open = vi.fn();
  const pages: { id: Tab; label: string }[] = [{ id: 'inventaris', label: 'Stok suku cadang' }];
  const props = { zone: ZONES[0], pages, onSelect: select, onOpenPage: open };
  const view = render(<ZoneLabelContent {...props} active={false} />);
  expect(screen.getAllByRole('button')).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Gudang' }));
  expect(select).toHaveBeenCalledWith('warehouse');
  view.rerender(<ZoneLabelContent {...props} active />);
  expect(screen.getAllByRole('button')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Stok suku cadang' }));
  expect(open).toHaveBeenCalledWith('inventaris');
});
