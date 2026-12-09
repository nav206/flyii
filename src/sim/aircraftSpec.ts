// Everything that makes one aircraft type different from another.
// Control-surface effects are given per unit of command (+1 = full deflection),
// signed so that +1 means nose up, roll right and yaw right respectively.

export interface FlapSetting {
  label: string;
  /** Lift coefficient added at a given angle of attack. */
  dCl: number;
  /** Increase in maximum lift coefficient. */
  dClMax: number;
  /** Drag coefficient added. */
  dCd: number;
  /** Pitching moment added (flaps usually pitch the nose down). */
  dCm: number;
  /** Maximum speed with this setting extended (VFE), knots. Null when clean. */
  vfeKt: number | null;
}

export interface AircraftSpec {
  id: string;
  name: string;
  basedOn: string;
  mass: { emptyKg: number; maxTakeoffKg: number; defaultKg: number };
  /** Moments of inertia (kg·m²) at the reference mass; scaled with mass. */
  inertia: { xx: number; yy: number; zz: number; refMassKg: number };
  wing: { areaM2: number; spanM: number; macM: number };
  engines: {
    count: number;
    /** Sea-level static thrust per engine, newtons. */
    maxThrustN: number;
    /** Thrust at idle as a fraction of maximum. */
    idleFraction: number;
    /** Seconds for thrust to cover most of a change (spool-up time constant). */
    spoolSeconds: number;
  };
  aero: {
    cd0: number;
    oswald: number;
    cl0: number;
    clAlpha: number; // per radian
    clMaxClean: number;
    /** Mach number where compressibility drag starts to rise. */
    machDragRise: number;
    cm0: number;
    cmAlpha: number;
    cmq: number;
    cyBeta: number;
    clBeta: number;
    clp: number;
    clr: number;
    cnBeta: number;
    cnr: number;
    gearCd: number;
    /** Control effectiveness per unit command. */
    cmElevator: number;
    clAileron: number;
    cnRudder: number;
    clRudder: number;
  };
  flaps: FlapSetting[];
  limits: {
    vmoKt: number;
    mmo: number;
    /** Max speed to operate the landing gear (VLO), knots. */
    vloKt: number;
    /** Seconds for the gear to travel fully up or down. */
    gearTransitSeconds: number;
    /** Seconds to move one flap notch. */
    flapNotchSeconds: number;
  };
  /** How the pilot's inputs reach the control surfaces. */
  controlLaw: 'fly-by-wire' | 'conventional';
}
