import type { AircraftSpec } from '../sim/aircraftSpec';

// AireTruck420: a long-range twinjet based on the A330-200.
// Dimensions, weights, thrust and speed limits follow published A330-200
// figures. Aerodynamic coefficients are estimates typical of a large swept-wing
// jet, tuned so stall, approach and cruise speeds match the real aircraft.
export const aireTruck420: AircraftSpec = {
  id: 'airetruck420',
  name: 'AireTruck420',
  basedOn: 'A330-200',
  mass: { emptyKg: 120_600, maxTakeoffKg: 242_000, defaultKg: 180_000 },
  inertia: { xx: 1.35e7, yy: 2.4e7, zz: 3.7e7, refMassKg: 180_000 },
  wing: { areaM2: 361.6, spanM: 60.3, macM: 7.26 },
  engines: { count: 2, maxThrustN: 310_000, idleFraction: 0.05, spoolSeconds: 3.5 },
  aero: {
    cd0: 0.02,
    oswald: 0.8,
    cl0: 0.25,
    clAlpha: 5.5,
    clMaxClean: 1.45,
    machDragRise: 0.78,
    cm0: 0.04,
    cmAlpha: -1.4,
    cmq: -22,
    cyBeta: -0.9,
    clBeta: -0.15,
    clp: -0.45,
    clr: 0.1,
    cnBeta: 0.12,
    cnr: -0.25,
    gearCd: 0.015,
    cmElevator: 0.5,
    clAileron: 0.05,
    cnRudder: 0.045,
    clRudder: 0.003,
  },
  // Airbus flap lever positions. "1" here stands for CONF 1+F as used for takeoff.
  flaps: [
    { label: '0', dCl: 0, dClMax: 0, dCd: 0, dCm: 0, vfeKt: null },
    { label: '1', dCl: 0.25, dClMax: 0.45, dCd: 0.01, dCm: -0.02, vfeKt: 215 },
    { label: '2', dCl: 0.45, dClMax: 0.75, dCd: 0.025, dCm: -0.04, vfeKt: 196 },
    { label: '3', dCl: 0.6, dClMax: 0.95, dCd: 0.04, dCm: -0.06, vfeKt: 186 },
    { label: 'FULL', dCl: 0.8, dClMax: 1.15, dCd: 0.065, dCm: -0.08, vfeKt: 180 },
  ],
  limits: { vmoKt: 330, mmo: 0.86, vloKt: 250, gearTransitSeconds: 10, flapNotchSeconds: 6 },
  controlLaw: 'fly-by-wire',
  // A330-200: wheelbase 22.2 m, main-gear track 10.7 m, four-wheel main bogies.
  // The tiller steers the nosewheel up to 72°, the pedals up to 6°.
  ground: {
    gear: [
      { name: 'nose', x: 19.7, y: 0, z: 5.3, spring: 7e5, damping: 1.4e5, maxTravel: 0.6, steerable: true, braked: false },
      { name: 'left main', x: -2.5, y: -5.35, z: 5.3, spring: 2.7e6, damping: 6e5, maxTravel: 0.9, steerable: false, braked: true },
      { name: 'right main', x: -2.5, y: 5.35, z: 5.3, spring: 2.7e6, damping: 6e5, maxTravel: 0.9, steerable: false, braked: true },
    ],
    strikePoints: [
      { name: 'tail', x: -29.5, y: 0, z: 0.25, fatal: false },
      { name: 'left engine', x: 2.2, y: -9.4, z: 4.75, fatal: true },
      { name: 'right engine', x: 2.2, y: 9.4, z: 4.75, fatal: true },
      { name: 'left wingtip', x: -17.5, y: -30.4, z: 1.0, fatal: true },
      { name: 'right wingtip', x: -17.5, y: 30.4, z: 1.0, fatal: true },
      { name: 'nose', x: 30.5, y: 0, z: 1.6, fatal: true },
      { name: 'belly', x: -2, y: 0, z: 3.0, fatal: true },
    ],
    tillerMaxDeg: 72,
    pedalSteerMaxDeg: 6,
    rollingFriction: 0.015,
    brakeFriction: 0.4,
    parkingBrakeFriction: 0.6,
    sideFriction: 0.7,
    reverseThrustFraction: 0.3,
    spoilerDCl: 0.6,
    spoilerDCd: 0.08,
    maxSinkRate: 5,
  },
};
