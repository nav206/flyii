import type { AircraftSpec } from './aircraftSpec';
import { flightData, stepFlight, type AircraftState, type FlightData } from './flightModel';
import { FlyByWire, type PilotInput } from './flyByWire';
import { trimLevelFlight, type TrimRequest } from './trim';

export const PHYSICS_HZ = 120;
const STEP = 1 / PHYSICS_HZ;

/** Everything the pilot controls directly. */
export interface Cockpit extends PilotInput {
  throttle: number; // 0..1
  flapIndex: number;
  gearDown: boolean;
}

/** One aircraft being flown: state, control law and a fixed-rate physics clock. */
export class Simulation {
  state: AircraftState;
  data: FlightData;
  readonly fbw: FlyByWire;
  cockpit: Cockpit;
  private accumulator = 0;
  /** Simulated seconds since the start. */
  time = 0;

  constructor(readonly spec: AircraftSpec, start: TrimRequest) {
    const trim = trimLevelFlight(spec, start);
    this.state = trim.state;
    this.fbw = new FlyByWire(trim.elevator);
    this.cockpit = {
      pitch: 0,
      roll: 0,
      yaw: 0,
      throttle: trim.throttle,
      flapIndex: start.flapIndex,
      gearDown: start.gearDown,
    };
    this.data = flightData(spec, this.state);
  }

  /** Advance by a frame's worth of real time, in fixed physics steps. */
  advance(frameSeconds: number) {
    this.accumulator += Math.min(frameSeconds, 0.25);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.step();
    }
  }

  private step() {
    const surfaces = this.fbw.update(this.spec, this.state, this.data, this.cockpit, STEP);
    this.data = stepFlight(this.spec, this.state, {
      ...surfaces,
      throttle: this.cockpit.throttle,
      flapIndex: this.cockpit.flapIndex,
      gearDown: this.cockpit.gearDown,
    }, STEP);
    this.time += STEP;
  }
}
