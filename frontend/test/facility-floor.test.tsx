import { describe, expect, it } from 'vitest';
import { ZONE_LABEL, zoneOf } from '../src/components/FacilityFloor';

describe('zoneOf', () => {
  it('reads the zone from a free-text location, case-insensitively', () => {
    expect(zoneOf('Area Produksi A')).toBe('produksi');
    expect(zoneOf('GUDANG')).toBe('gudang');
    expect(zoneOf('fabrikasi 2')).toBe('fabrikasi');
  });
  it('returns null for missing or unknown locations', () => {
    expect(zoneOf(undefined)).toBeNull();
    expect(zoneOf(null)).toBeNull();
    expect(zoneOf('Lab')).toBeNull();
  });
  it('labels every zone', () => {
    expect(ZONE_LABEL).toEqual({ produksi: 'Produksi', fabrikasi: 'Fabrikasi', gudang: 'Gudang' });
  });
});
