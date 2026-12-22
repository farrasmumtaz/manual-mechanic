import { describe, expect, it } from 'vitest';
import { STATUS_COLOR, beaconStyle } from '../src/components/StatusBeacon';

describe('beaconStyle', () => {
  it('pulses kritis fastest, waspada slower, and keeps every other state steady', () => {
    expect(beaconStyle('kritis').pulseHz).toBe(2);
    expect(beaconStyle('waspada').pulseHz).toBe(1);
    expect(beaconStyle('normal').pulseHz).toBe(0);
    expect(beaconStyle('sensor').pulseHz).toBe(0);
    expect(beaconStyle('ml_error').pulseHz).toBe(0);
    expect(beaconStyle('tidak ada data').pulseHz).toBe(0);
  });
  it('uses the existing status colours', () => {
    expect(beaconStyle('kritis').color).toBe(STATUS_COLOR.kritis);
    expect(beaconStyle('normal').color).toBe('#16845a');
  });
});
