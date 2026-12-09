import type { AircraftSpec } from './aircraftSpec';
import { G0, isa } from './atmosphere';
import {
  flapAt, thrustNewtons, type AircraftState,
} from './flightModel';
import { quatFromEuler } from './math';

export interface TrimRequest {
  lat: number;
  lon: number;
  alt: number;
  /** True airspeed, m/s. */
  tas: number;
  /** Heading, rad. */
  heading: number;
  flapIndex: number;
  gearDown: boolean;
  massKg?: number;
}

export interface TrimResult {
  state: AircraftState;
  elevator: number;
  throttle: number;
  alpha: number;
}

/** Find the angle of attack, elevator and throttle for steady level flight. */
export function trimLevelFlight(spec: AircraftSpec, req: TrimRequest): TrimResult {
  const mass = req.massKg ?? spec.mass.defaultKg;
  const air = isa(req.alt);
  const qbar = 0.5 * air.density * req.tas * req.tas;
  const S = spec.wing.areaM2;
  const a = spec.aero;
  const flap = flapAt(spec, req.flapIndex);
  const weight = mass * G0;
  const mach = req.tas / air.speedOfSound;

  let alpha = 0.05;
  let thrust = 0;
  for (let i = 0; i < 30; i++) {
    const clNeeded = (weight - thrust * Math.sin(alpha)) / (qbar * S);
    alpha = (clNeeded - a.cl0 - flap.dCl) / a.clAlpha;
    const ar = (spec.wing.spanM ** 2) / S;
    const k = 1 / (Math.PI * a.oswald * ar);
    const machExcess = Math.max(0, mach - a.machDragRise);
    const cd = a.cd0 + k * clNeeded * clNeeded + flap.dCd + (req.gearDown ? a.gearCd : 0)
      + 0.06 * Math.pow(machExcess / 0.1, 3);
    thrust = (qbar * S * cd) / Math.cos(alpha);
  }
  const elevator = -(a.cm0 + flap.dCm + a.cmAlpha * alpha) / a.cmElevator;

  const maxThrust = thrustNewtons(spec, 1, req.alt, mach);
  const level = thrust / maxThrust;
  const idle = spec.engines.idleFraction;
  const throttle = Math.min(1, Math.max(0, (level - idle) / (1 - idle)));

  const ch = Math.cos(req.heading);
  const sh = Math.sin(req.heading);
  const state: AircraftState = {
    lat: req.lat,
    lon: req.lon,
    alt: req.alt,
    vel: [req.tas * ch, req.tas * sh, 0],
    att: quatFromEuler(0, alpha, req.heading),
    omega: [0, 0, 0],
    thrustLevel: level,
    massKg: mass,
    gearPosition: req.gearDown ? 1 : 0,
    flapPosition: req.flapIndex,
  };
  return { state, elevator, throttle, alpha };
}
