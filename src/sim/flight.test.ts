import { describe, expect, it } from 'vitest';
import { aireTruck420 } from '../aircraft/aireTruck420';
import { G0, isa } from './atmosphere';
import { DEG, FT, KT } from './math';
import { Simulation } from './simulation';
import type { TrimRequest } from './trim';

const spec = aireTruck420;
const SFO_BAY: Omit<TrimRequest, 'tas' | 'flapIndex' | 'gearDown'> = {
  lat: 37.7 * DEG,
  lon: -122.3 * DEG,
  alt: 4000 * FT,
  heading: 320 * DEG,
};

function fly(sim: Simulation, seconds: number, each?: (sim: Simulation) => void) {
  const frames = Math.round(seconds * 60);
  for (let i = 0; i < frames; i++) {
    sim.advance(1 / 60);
    each?.(sim);
  }
}

describe('atmosphere', () => {
  it('matches the standard atmosphere', () => {
    expect(isa(0).density).toBeCloseTo(1.225, 3);
    expect(isa(11000).temperature).toBeCloseTo(216.65, 1);
    expect(isa(11000).density).toBeCloseTo(0.3639, 3);
  });
});

describe('AireTruck420 performance', () => {
  const stallKt = (flapIndex: number, massKg: number) => {
    const f = spec.flaps[flapIndex];
    const clMax = spec.aero.clMaxClean + f.dClMax;
    return Math.sqrt((2 * massKg * G0) / (1.225 * spec.wing.areaM2 * clMax)) / KT;
  };

  it('stalls at realistic speeds', () => {
    expect(stallKt(0, 180_000)).toBeGreaterThan(130);
    expect(stallKt(0, 180_000)).toBeLessThan(160);
    // Approach speed is about 1.23 × the FULL-flap stall speed: ~130-145 kt.
    const vref = 1.23 * stallKt(4, 180_000);
    expect(vref).toBeGreaterThan(125);
    expect(vref).toBeLessThan(145);
  });

  it('cruises at Mach 0.82, FL370 with thrust to spare', () => {
    const air = isa(37000 * FT);
    const sim = new Simulation(spec, {
      ...SFO_BAY, alt: 37000 * FT, tas: 0.82 * air.speedOfSound, flapIndex: 0, gearDown: false, massKg: 200_000,
    });
    expect(sim.cockpit.throttle).toBeLessThan(0.9);
    expect(sim.data.alpha / DEG).toBeGreaterThan(1);
    expect(sim.data.alpha / DEG).toBeLessThan(5);
  });
});

describe('fly-by-wire normal law', () => {
  const start = () => new Simulation(spec, { ...SFO_BAY, tas: 230 * KT, flapIndex: 0, gearDown: false });

  it('holds level flight hands-off', () => {
    const sim = start();
    const alt0 = sim.state.alt;
    fly(sim, 60);
    expect(Math.abs(sim.state.alt - alt0)).toBeLessThan(30);
    expect(Math.abs(sim.data.phi)).toBeLessThan(1 * DEG);
  });

  it('holds a 25° bank after a roll input, without losing height', () => {
    const sim = start();
    const alt0 = sim.state.alt;
    sim.cockpit.roll = 1;
    fly(sim, 2.2); // roll in at up to 15°/s
    sim.cockpit.roll = 0;
    fly(sim, 3);
    const bank = sim.data.phi;
    fly(sim, 20);
    expect(bank / DEG).toBeGreaterThan(20);
    expect(Math.abs(sim.data.phi - bank)).toBeLessThan(2 * DEG);
    expect(Math.abs(sim.state.alt - alt0)).toBeLessThan(60);
    expect(Math.abs(sim.data.beta)).toBeLessThan(1 * DEG);
  });

  it('limits bank to 67° and rolls back to 33° when released', () => {
    const sim = start();
    sim.cockpit.roll = 1;
    let maxBank = 0;
    fly(sim, 12, (s) => { maxBank = Math.max(maxBank, s.data.phi); });
    expect(maxBank / DEG).toBeLessThan(68.5);
    sim.cockpit.roll = 0;
    fly(sim, 15);
    expect(sim.data.phi / DEG).toBeGreaterThan(31);
    expect(sim.data.phi / DEG).toBeLessThan(35);
  });

  it('will not stall even with full back stick at idle', () => {
    const sim = start();
    sim.cockpit.throttle = 0;
    sim.cockpit.pitch = 1;
    let worst = -Infinity;
    fly(sim, 60, (s) => { worst = Math.max(worst, s.data.alpha - s.data.alphaStall); });
    expect(worst).toBeLessThan(0);
    expect(sim.fbw.alphaProtectionActive).toBe(true);
  });

  it('pitches up and climbs with back stick, then holds the new climb', () => {
    const sim = start();
    sim.cockpit.throttle = 1;
    sim.cockpit.pitch = 1;
    fly(sim, 2);
    sim.cockpit.pitch = 0;
    fly(sim, 1);
    const gamma = sim.data.gamma;
    fly(sim, 5);
    expect(gamma / DEG).toBeGreaterThan(3);
    expect(Math.abs(sim.data.gamma - gamma)).toBeLessThan(1 * DEG);
  });

  it('flies a stable approach with full flap and gear down', () => {
    const sim = new Simulation(spec, { ...SFO_BAY, tas: 140 * KT, flapIndex: 4, gearDown: true });
    const alt0 = sim.state.alt;
    fly(sim, 60);
    expect(Math.abs(sim.state.alt - alt0)).toBeLessThan(30);
    expect(sim.data.ias / KT).toBeGreaterThan(130);
    expect(sim.data.ias / KT).toBeLessThan(150);
  });
});
