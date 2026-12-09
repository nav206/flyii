import type { AircraftSpec } from './aircraftSpec';
import { G0, isa, RHO0 } from './atmosphere';
import {
  bodyToNed, clamp, cross, DEG, eulerFromQuat, nedToBody, norm, quatMul, quatNormalize,
  type Quat, type V3,
} from './math';

const EARTH_RADIUS = 6_371_000; // m, spherical Earth is enough for a game

/** Surface commands after the control law, each in [-1, 1] (throttle in [0, 1]). */
export interface SurfaceCommands {
  elevator: number; // + nose up
  aileron: number; // + roll right
  rudder: number; // + yaw right
  throttle: number;
  /** Selected flap notch (index into spec.flaps). */
  flapIndex: number;
  gearDown: boolean;
}

export interface AircraftState {
  lat: number; // radians
  lon: number; // radians
  alt: number; // metres above the ellipsoid
  /** Velocity over the ground in NED, m/s. */
  vel: V3;
  /** Attitude, body -> NED. */
  att: Quat;
  /** Body angular rates p, q, r (rad/s). */
  omega: V3;
  /** Engine thrust level, 0..1 of maximum (lags the throttle). */
  thrustLevel: number;
  massKg: number;
  /** 0 = up and locked, 1 = down and locked. */
  gearPosition: number;
  /** Continuous flap position in notches (moves toward the selected index). */
  flapPosition: number;
}

/** Quantities derived from the state, used by the control law, HUD and tests. */
export interface FlightData {
  tas: number; // m/s
  ias: number; // m/s (equivalent airspeed; close to indicated below ~250 kt)
  mach: number;
  alpha: number; // rad
  beta: number; // rad
  qbar: number; // Pa
  phi: number;
  theta: number;
  psi: number;
  /** Flight-path angle, rad (positive climbing). */
  gamma: number;
  verticalSpeed: number; // m/s, positive up
  /** Stall angle of attack for the current flap position. */
  alphaStall: number;
  cl: number;
}

/** Lift coefficient, maximum lift and stall angle for the current flap position. */
function liftCurve(spec: AircraftSpec, flapPosition: number, alpha: number) {
  const f = flapAt(spec, flapPosition);
  const a = spec.aero;
  const clMax = a.clMaxClean + f.dClMax;
  const cl0 = a.cl0 + f.dCl;
  const alphaStall = (clMax - cl0) / a.clAlpha;
  const alphaNegStall = (-0.8 * clMax - cl0) / a.clAlpha;
  let cl: number;
  if (alpha <= alphaStall && alpha >= alphaNegStall) {
    cl = cl0 + a.clAlpha * alpha;
  } else if (alpha > alphaStall) {
    // Past the stall the lift falls away, then blends toward flat-plate behaviour.
    const past = alpha - alphaStall;
    const stalled = clMax * (1 - 0.35 * Math.min(1, past / (8 * DEG)));
    const plate = Math.sin(2 * alpha);
    const blend = clamp((alpha - alphaStall - 10 * DEG) / (15 * DEG), 0, 1);
    cl = stalled * (1 - blend) + plate * blend;
  } else {
    const past = alphaNegStall - alpha;
    const stalled = -0.8 * clMax * (1 - 0.35 * Math.min(1, past / (8 * DEG)));
    const plate = Math.sin(2 * alpha);
    const blend = clamp((alphaNegStall - alpha - 10 * DEG) / (15 * DEG), 0, 1);
    cl = stalled * (1 - blend) + plate * blend;
  }
  return { cl, clMax, alphaStall };
}

/** Flap increments interpolated between notches, so flaps move smoothly. */
export function flapAt(spec: AircraftSpec, position: number) {
  const i = clamp(Math.floor(position), 0, spec.flaps.length - 1);
  const j = Math.min(i + 1, spec.flaps.length - 1);
  const t = clamp(position - i, 0, 1);
  const a = spec.flaps[i];
  const b = spec.flaps[j];
  const mix = (x: number, y: number) => x + (y - x) * t;
  return {
    dCl: mix(a.dCl, b.dCl),
    dClMax: mix(a.dClMax, b.dClMax),
    dCd: mix(a.dCd, b.dCd),
    dCm: mix(a.dCm, b.dCm),
  };
}

export function flightData(spec: AircraftSpec, s: AircraftState): FlightData {
  const air = isa(s.alt);
  const vBody = nedToBody(s.att, s.vel); // no wind yet: airspeed = ground velocity
  const tas = Math.max(norm(vBody), 0.1);
  const alpha = Math.atan2(vBody[2], vBody[0]);
  const beta = Math.asin(clamp(vBody[1] / tas, -1, 1));
  const { phi, theta, psi } = eulerFromQuat(s.att);
  const groundSpeed3d = norm(s.vel);
  const gamma = groundSpeed3d > 1 ? Math.asin(clamp(-s.vel[2] / groundSpeed3d, -1, 1)) : 0;
  const { cl, alphaStall } = liftCurve(spec, s.flapPosition, alpha);
  return {
    tas,
    ias: tas * Math.sqrt(air.density / RHO0),
    mach: tas / air.speedOfSound,
    alpha,
    beta,
    qbar: 0.5 * air.density * tas * tas,
    phi,
    theta,
    psi,
    gamma,
    verticalSpeed: -s.vel[2],
    alphaStall,
    cl,
  };
}

/** Engine thrust in newtons (all engines) for a thrust level at the current conditions. */
export function thrustNewtons(spec: AircraftSpec, level: number, alt: number, mach: number) {
  const sigma = isa(alt).density / RHO0;
  const lapse = Math.pow(sigma, 0.75) * Math.max(0.2, 1 - 0.25 * mach);
  return spec.engines.count * spec.engines.maxThrustN * level * lapse;
}

/** Map a throttle lever position (0..1) to a thrust level including idle thrust. */
export function throttleToThrustLevel(spec: AircraftSpec, throttle: number) {
  return spec.engines.idleFraction + (1 - spec.engines.idleFraction) * clamp(throttle, 0, 1);
}

/** Total aerodynamic + engine forces (body, N) and moments (body, N·m). */
function forcesAndMoments(spec: AircraftSpec, s: AircraftState, c: SurfaceCommands, fd: FlightData) {
  const a = spec.aero;
  const { areaM2: S, spanM: b, macM: cbar } = spec.wing;
  const flap = flapAt(spec, s.flapPosition);
  const { alpha, beta, tas, qbar, mach } = fd;
  const [p, q, r] = s.omega;

  const ar = (b * b) / S;
  const k = 1 / (Math.PI * a.oswald * ar);
  const cl = fd.cl;
  const machExcess = Math.max(0, mach - a.machDragRise);
  const cdMach = 0.06 * Math.pow(machExcess / 0.1, 3);
  // Deep-stall drag rises toward flat-plate values at high angles of attack.
  const cdStall = 1.5 * Math.max(0, Math.abs(alpha) - 20 * DEG) ** 2;
  const cd = a.cd0 + k * Math.min(cl * cl, 4) + flap.dCd + a.gearCd * s.gearPosition + cdMach + cdStall;
  const cy = a.cyBeta * beta;

  const lift = qbar * S * cl;
  const drag = qbar * S * cd;
  const side = qbar * S * cy;
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  const thrust = thrustNewtons(spec, s.thrustLevel, s.alt, mach);
  const force: V3 = [
    lift * sa - drag * ca + thrust,
    side,
    -lift * ca - drag * sa,
  ];

  const pHat = (p * b) / (2 * tas);
  const qHat = (q * cbar) / (2 * tas);
  const rHat = (r * b) / (2 * tas);
  const alphaForMoment = clamp(alpha, -20 * DEG, 25 * DEG);
  const cmTotal = a.cm0 + flap.dCm + a.cmAlpha * alphaForMoment + a.cmq * qHat + a.cmElevator * c.elevator;
  const clTotal = a.clBeta * beta + a.clp * pHat + a.clr * rHat + a.clAileron * c.aileron + a.clRudder * c.rudder;
  const cnTotal = a.cnBeta * beta + a.cnr * rHat + a.cnRudder * c.rudder;
  const moment: V3 = [qbar * S * b * clTotal, qbar * S * cbar * cmTotal, qbar * S * b * cnTotal];
  return { force, moment };
}

/** Advance the aircraft by dt seconds (call with small steps, ~1/120 s). */
export function stepFlight(spec: AircraftSpec, s: AircraftState, c: SurfaceCommands, dt: number) {
  // Engines spool toward the commanded thrust level.
  const target = throttleToThrustLevel(spec, c.throttle);
  s.thrustLevel += (target - s.thrustLevel) * (1 - Math.exp(-dt / spec.engines.spoolSeconds));

  // Gear and flaps move at their real-world rates.
  const gearTarget = c.gearDown ? 1 : 0;
  const gearStep = dt / spec.limits.gearTransitSeconds;
  s.gearPosition += clamp(gearTarget - s.gearPosition, -gearStep, gearStep);
  const flapStep = dt / spec.limits.flapNotchSeconds;
  s.flapPosition += clamp(c.flapIndex - s.flapPosition, -flapStep, flapStep);

  const fd = flightData(spec, s);
  const { force, moment } = forcesAndMoments(spec, s, c, fd);

  // Translational motion in the local NED frame.
  const accel = bodyToNed(s.att, force).map((f) => f / s.massKg) as V3;
  accel[2] += G0;
  s.vel = [s.vel[0] + accel[0] * dt, s.vel[1] + accel[1] * dt, s.vel[2] + accel[2] * dt];

  // Rotational motion (Euler's equations, principal axes).
  const m = s.massKg / spec.inertia.refMassKg;
  const I: V3 = [spec.inertia.xx * m, spec.inertia.yy * m, spec.inertia.zz * m];
  const w = s.omega;
  const Iw: V3 = [I[0] * w[0], I[1] * w[1], I[2] * w[2]];
  const gyro = cross(w, Iw);
  s.omega = [
    w[0] + ((moment[0] - gyro[0]) / I[0]) * dt,
    w[1] + ((moment[1] - gyro[1]) / I[1]) * dt,
    w[2] + ((moment[2] - gyro[2]) / I[2]) * dt,
  ];

  // Position over the round Earth.
  const radius = EARTH_RADIUS + s.alt;
  s.lat += (s.vel[0] / radius) * dt;
  s.lon += (s.vel[1] / (radius * Math.cos(s.lat))) * dt;
  s.alt -= s.vel[2] * dt;

  // Attitude: body rotation, minus the rotation of the local level frame as we
  // travel over the curved Earth (so a long cruise stays level by itself).
  const transport: V3 = [s.vel[1] / radius, -s.vel[0] / radius, (-s.vel[1] * Math.tan(s.lat)) / radius];
  const qb = quatMul(s.att, [0, s.omega[0], s.omega[1], s.omega[2]]);
  const qn = quatMul([0, transport[0], transport[1], transport[2]], s.att);
  s.att = quatNormalize([
    s.att[0] + 0.5 * (qb[0] - qn[0]) * dt,
    s.att[1] + 0.5 * (qb[1] - qn[1]) * dt,
    s.att[2] + 0.5 * (qb[2] - qn[2]) * dt,
    s.att[3] + 0.5 * (qb[3] - qn[3]) * dt,
  ]);

  return fd;
}
