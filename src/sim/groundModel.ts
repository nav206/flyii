import type { AircraftSpec } from './aircraftSpec';
import type { AircraftState } from './flightModel';
import { add, bodyToNed, clamp, cross, DEG, dot, KT, nedToBody, type V3 } from './math';

export interface WheelInputs {
  /** Steering demand in [-1, 1], + right. */
  steer: number;
  /** Wheel brakes in [0, 1]. */
  brakes: number;
  parkingBrake: boolean;
}

export interface GroundResult {
  /** Force (body frame, N) and moment (body frame, N·m) from the tyres. */
  force: V3;
  moment: V3;
  /** Weight on the main wheels. */
  mainGearOnGround: boolean;
  noseGearOnGround: boolean;
  /** Fastest sink rate (m/s) of any wheel that is touching the ground. */
  sinkRate: number;
  /** Airframe parts touching the ground this step. */
  strikes: { name: string; fatal: boolean }[];
  /** A strut ran out of travel (gear collapse). */
  gearCollapsed: boolean;
}

/** Nosewheel angle: the tiller's large angles at taxi speed, the pedals' few degrees at speed. */
export function steeringAngle(spec: AircraftSpec, steer: number, groundSpeed: number) {
  const g = spec.ground;
  const t = clamp((groundSpeed / KT - 10) / 40, 0, 1); // 10 kt -> 50 kt
  const maxDeg = g.tillerMaxDeg + (g.pedalSteerMaxDeg - g.tillerMaxDeg) * t;
  return clamp(steer, -1, 1) * maxDeg * DEG;
}

/**
 * Tyre forces from the gear legs touching the ground at `groundHeight`
 * (metres above the ellipsoid; the ground is treated as locally flat).
 */
export function groundForces(
  spec: AircraftSpec, s: AircraftState, groundHeight: number, wheels: WheelInputs,
): GroundResult {
  const g = spec.ground;
  let force: V3 = [0, 0, 0];
  let moment: V3 = [0, 0, 0];
  let main = false;
  let nose = false;
  let sinkRate = 0;
  let gearCollapsed = false;
  const groundSpeed = Math.hypot(s.vel[0], s.vel[1]);

  // Gear only carries load when it is down and locked.
  const gearLocked = s.gearPosition >= 0.999;
  if (gearLocked) {
    for (const leg of g.gear) {
      const r: V3 = [leg.x, leg.y, leg.z];
      const rNed = bodyToNed(s.att, r);
      const compression = groundHeight - (s.alt - rNed[2]);
      if (compression <= 0) continue;
      if (compression > leg.maxTravel) gearCollapsed = true;

      const vPoint = add(s.vel, bodyToNed(s.att, cross(s.omega, r)));
      sinkRate = Math.max(sinkRate, vPoint[2]);
      const normal = Math.max(0, leg.spring * compression + leg.damping * vPoint[2]);
      if (leg.name === 'nose') nose = true;
      else main = true;

      // Wheel rolling direction in the horizontal plane (steered for the nosewheel).
      const steerAngle = leg.steerable ? steeringAngle(spec, wheels.steer, groundSpeed) : 0;
      const wheelFwdBody: V3 = [Math.cos(steerAngle), Math.sin(steerAngle), 0];
      const fwdNed = bodyToNed(s.att, wheelFwdBody);
      const h = Math.hypot(fwdNed[0], fwdNed[1]) || 1;
      const fwd: V3 = [fwdNed[0] / h, fwdNed[1] / h, 0];
      const side: V3 = [-fwd[1], fwd[0], 0];

      let mu = g.rollingFriction;
      if (leg.braked) {
        mu += wheels.parkingBrake ? g.parkingBrakeFriction : g.brakeFriction * clamp(wheels.brakes, 0, 1);
      }
      // Friction saturates smoothly near zero speed so the aircraft can come to rest.
      const vLong = dot(vPoint, fwd);
      const vSide = dot(vPoint, side);
      const fLong = -clamp(vLong / 0.3, -1, 1) * mu * normal;
      const fSide = -clamp(vSide / 0.15, -1, 1) * g.sideFriction * normal;
      const fNed: V3 = [
        fwd[0] * fLong + side[0] * fSide,
        fwd[1] * fLong + side[1] * fSide,
        -normal,
      ];
      const fBody = nedToBody(s.att, fNed);
      force = add(force, fBody);
      moment = add(moment, cross(r, fBody));
    }
  }

  const strikes: GroundResult['strikes'] = [];
  for (const p of g.strikePoints) {
    const rNed = bodyToNed(s.att, [p.x, p.y, p.z]);
    if (s.alt - rNed[2] < groundHeight) strikes.push({ name: p.name, fatal: p.fatal });
  }

  return { force, moment, mainGearOnGround: main, noseGearOnGround: nose, sinkRate, strikes, gearCollapsed };
}
