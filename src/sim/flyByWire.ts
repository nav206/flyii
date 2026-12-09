import type { AircraftSpec } from './aircraftSpec';
import { G0 } from './atmosphere';
import type { AircraftState, FlightData } from './flightModel';
import { clamp, DEG, KT } from './math';

/** What the pilot is asking for, from the keyboard. Each axis in [-1, 1]. */
export interface PilotInput {
  pitch: number; // + nose up
  roll: number; // + right
  yaw: number; // + right
}

export interface SurfaceOutput {
  elevator: number;
  aileron: number;
  rudder: number;
}

const ROLL_RATE_MAX = 15 * DEG; // Airbus normal law: full stick = 15°/s
const BANK_NEUTRAL_MAX = 33 * DEG; // beyond this the aircraft rolls back when you let go
const BANK_LIMIT = 67 * DEG;
const PITCH_UP_LIMIT = 30 * DEG;
const PITCH_DOWN_LIMIT = -15 * DEG;
/** Extra g the keyboard can command (Airbus allows +1.5 g; we keep it gentle). */
const LOAD_FACTOR_DELTA = 0.6;
const STICK_DEADZONE = 0.05;
/** Dynamic pressure the controller gains were tuned at. */
const QBAR_REF = 5000;

/**
 * Airbus-style "normal law": the stick commands a rate, and letting go holds the
 * current flight path and bank angle, with automatic trim. Protections stop the
 * pilot stalling, over-banking, over-pitching or overspeeding.
 */
export class FlyByWire {
  private gammaTarget: number | null = null;
  private phiTarget: number | null = null;
  private pitchIntegral: number;
  private rollIntegral = 0;
  private prevAlpha: number | null = null;
  /** True while the angle-of-attack protection is limiting the pilot. */
  alphaProtectionActive = false;
  highSpeedProtectionActive = false;

  constructor(initialElevator = 0) {
    this.pitchIntegral = initialElevator;
  }

  reset(initialElevator = 0) {
    this.gammaTarget = null;
    this.phiTarget = null;
    this.pitchIntegral = initialElevator;
    this.rollIntegral = 0;
    this.prevAlpha = null;
  }

  update(spec: AircraftSpec, s: AircraftState, fd: FlightData, pilot: PilotInput, dt: number): SurfaceOutput {
    const v = Math.max(fd.tas, 30);
    const gain = clamp(QBAR_REF / Math.max(fd.qbar, 500), 0.15, 6);
    const [p, q, r] = s.omega;

    // ---- Pitch: flight-path rate command, flight-path hold when released ----
    let gammaDot: number;
    if (Math.abs(pilot.pitch) > STICK_DEADZONE) {
      gammaDot = (pilot.pitch * LOAD_FACTOR_DELTA * G0) / v;
      this.gammaTarget = fd.gamma;
    } else {
      this.gammaTarget ??= fd.gamma;
      gammaDot = clamp(0.6 * (this.gammaTarget - fd.gamma), -0.3 * G0 / v, 0.3 * G0 / v);
    }
    // Automatic pitch compensation in turns, but only up to 33° of bank.
    const phiComp = clamp(fd.phi, -BANK_NEUTRAL_MAX, BANK_NEUTRAL_MAX);
    let qCmd = gammaDot * Math.cos(fd.phi)
      + (G0 / v) * Math.tan(phiComp) * Math.sin(phiComp) * Math.cos(fd.theta);

    // Pitch attitude limits.
    qCmd = Math.min(qCmd, 0.5 * (PITCH_UP_LIMIT - fd.theta));
    qCmd = Math.max(qCmd, 0.5 * (PITCH_DOWN_LIMIT - fd.theta));

    // High-speed protection: a gentle nose-up push above VMO / MMO.
    const iasKt = fd.ias / KT;
    const overspeedKt = Math.max(iasKt - (spec.limits.vmoKt + 6), (fd.mach - (spec.limits.mmo + 0.01)) * 600);
    this.highSpeedProtectionActive = overspeedKt > 0;
    if (this.highSpeedProtectionActive) {
      qCmd = Math.max(qCmd, 0.004 * overspeedKt);
      this.gammaTarget = fd.gamma;
    }

    // Angle-of-attack protection: near the stall the stick commands angle of
    // attack instead, and full back stick stops short of the stall. The
    // controller looks ahead using how fast the angle of attack is changing.
    const alphaDot = this.prevAlpha === null ? 0 : (fd.alpha - this.prevAlpha) / dt;
    this.prevAlpha = fd.alpha;
    const alphaAhead = fd.alpha + 1.5 * alphaDot;
    const alphaProt = fd.alphaStall - 4 * DEG;
    const alphaMax = fd.alphaStall - 2 * DEG;
    if (alphaAhead > alphaProt - 1 * DEG) {
      const alphaTarget = alphaProt + Math.max(0, pilot.pitch) * (alphaMax - alphaProt);
      const qAlpha = 3 * (alphaTarget - alphaAhead);
      this.alphaProtectionActive = qAlpha < qCmd;
      if (this.alphaProtectionActive) {
        qCmd = qAlpha;
        this.gammaTarget = fd.gamma;
      }
    } else {
      this.alphaProtectionActive = false;
    }

    const pitchErr = qCmd - q;
    this.pitchIntegral = clamp(this.pitchIntegral + 8 * gain * pitchErr * dt, -1, 1);
    const elevator = clamp(this.pitchIntegral + 10 * gain * pitchErr, -1, 1);

    // ---- Roll: roll-rate command, bank hold when released ----
    let pCmd: number;
    if (Math.abs(pilot.roll) > STICK_DEADZONE) {
      pCmd = pilot.roll * ROLL_RATE_MAX;
      this.phiTarget = fd.phi;
    } else {
      this.phiTarget ??= fd.phi;
      // Past 33° the aircraft returns to 33° by itself.
      this.phiTarget = clamp(this.phiTarget, -BANK_NEUTRAL_MAX, BANK_NEUTRAL_MAX);
      pCmd = clamp(0.8 * (this.phiTarget - fd.phi), -ROLL_RATE_MAX, ROLL_RATE_MAX);
    }
    pCmd = Math.min(pCmd, 0.8 * (BANK_LIMIT - fd.phi));
    pCmd = Math.max(pCmd, 0.8 * (-BANK_LIMIT - fd.phi));
    const rollErr = pCmd - p;
    this.rollIntegral = clamp(this.rollIntegral + 6 * gain * rollErr * dt, -1, 1);
    const aileron = clamp(this.rollIntegral + 8 * gain * rollErr, -1, 1);

    // ---- Yaw: turn coordination and yaw damping, pedals add sideslip ----
    const rTurn = (G0 * Math.sin(fd.phi)) / v;
    const rudder = clamp(pilot.yaw * 0.6 + gain * (3 * fd.beta + 4 * (rTurn - r)), -1, 1);

    return { elevator, aileron, rudder };
  }
}
