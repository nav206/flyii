import { Cartesian3, Matrix4, type Camera } from 'cesium';
import type { AircraftState, FlightData } from '../sim/flightModel';
import { bodyToWorld } from './aircraftShape';

export type CameraMode = 'chase' | 'cockpit';

const CHASE_DISTANCE = 115; // m behind
const CHASE_HEIGHT = 22; // m above
const PILOT_EYE = new Cartesian3(26.5, -0.55, -1.9); // body frame: captain's seat

/** Positions the Cesium camera relative to the aircraft each frame. */
export class FlightCamera {
  mode: CameraMode = 'chase';
  private smoothHeading: number | null = null;
  private smoothPitch = 0;
  private readonly world = new Matrix4();

  constructor(private readonly camera: Camera) {}

  toggle() {
    this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
  }

  update(s: AircraftState, fd: FlightData, dt: number) {
    const world = bodyToWorld(s, this.world);
    if (this.mode === 'cockpit') {
      const eye = Matrix4.multiplyByPoint(world, PILOT_EYE, new Cartesian3());
      const forward = Matrix4.multiplyByPointAsVector(world, new Cartesian3(1, 0, 0.12), new Cartesian3());
      const up = Matrix4.multiplyByPointAsVector(world, new Cartesian3(0, 0, -1), new Cartesian3());
      this.camera.setView({
        destination: eye,
        orientation: { direction: Cartesian3.normalize(forward, forward), up: Cartesian3.normalize(up, up) },
      });
      return;
    }

    // Chase: follow the heading and flight path smoothly, but not the roll.
    const k = 1 - Math.exp(-dt * 2.5);
    if (this.smoothHeading === null) this.smoothHeading = fd.psi;
    let dh = fd.psi - this.smoothHeading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    this.smoothHeading += dh * k;
    this.smoothPitch += (fd.gamma * 0.6 - this.smoothPitch) * k;

    // Work in the aircraft's local NED frame, then convert to world.
    const ch = Math.cos(this.smoothHeading);
    const sh = Math.sin(this.smoothHeading);
    const cp = Math.cos(this.smoothPitch);
    const sp = Math.sin(this.smoothPitch);
    const lookNed = new Cartesian3(ch * cp, sh * cp, -sp);
    const offsetNed = new Cartesian3(
      -lookNed.x * CHASE_DISTANCE,
      -lookNed.y * CHASE_DISTANCE,
      -lookNed.z * CHASE_DISTANCE - CHASE_HEIGHT,
    );
    const level = bodyToWorld({ ...s, att: [1, 0, 0, 0] }, new Matrix4());
    const eye = Matrix4.multiplyByPoint(level, offsetNed, new Cartesian3());
    const target = Matrix4.multiplyByPoint(level, new Cartesian3(lookNed.x * 40, lookNed.y * 40, lookNed.z * 40), new Cartesian3());
    const direction = Cartesian3.normalize(Cartesian3.subtract(target, eye, new Cartesian3()), new Cartesian3());
    const upWorld = Matrix4.multiplyByPointAsVector(level, new Cartesian3(0, 0, -1), new Cartesian3());
    const right = Cartesian3.normalize(Cartesian3.cross(direction, upWorld, new Cartesian3()), new Cartesian3());
    const up = Cartesian3.cross(right, direction, new Cartesian3());
    this.camera.setView({ destination: eye, orientation: { direction, up } });
  }
}
