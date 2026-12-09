import type { Cockpit } from '../sim/simulation';
import { clamp } from '../sim/math';

/**
 * Keys the game uses. Codes are physical key positions, so they work on any
 * layout. Throttle accepts both the main-row +/- keys (no Shift needed) and the
 * number pad.
 */
export const KEYS = {
  pitchDown: ['KeyW'],
  pitchUp: ['KeyS'],
  rollLeft: ['KeyA'],
  rollRight: ['KeyD'],
  yawLeft: ['KeyQ'],
  yawRight: ['KeyE'],
  throttleUp: ['Equal', 'NumpadAdd'],
  throttleDown: ['Minus', 'NumpadSubtract'],
  flapsDown: ['KeyV'],
  flapsUp: ['KeyC'],
  gear: ['KeyG'],
  camera: ['Tab'],
  pause: ['KeyP'],
  restart: ['Enter'],
} as const satisfies Record<string, readonly string[]>;

const GAME_KEYS = new Set<string>(Object.values(KEYS).flat());
/** Seconds for a held key to move the stick fully; keeps keyboard flying smooth. */
const STICK_RAMP = 0.35;
/** Throttle travel per second while the key is held. */
const THROTTLE_RATE = 0.35;

export type KeyAction = 'flapsDown' | 'flapsUp' | 'gear' | 'camera' | 'pause' | 'restart';

/** Turns held keys into smooth stick, rudder and throttle movement. */
export class Keyboard {
  private held = new Set<string>();
  private listeners: ((action: KeyAction) => void)[] = [];

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      // Leave browser shortcuts such as Ctrl+/- (zoom) alone.
      if (!GAME_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (!e.repeat) {
        const action = (Object.keys(KEYS) as (keyof typeof KEYS)[]).find((k) => (KEYS[k] as readonly string[]).includes(e.code));
        if (action && ['flapsDown', 'flapsUp', 'gear', 'camera', 'pause', 'restart'].includes(action)) {
          this.listeners.forEach((l) => l(action as KeyAction));
        }
      }
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.held.delete(e.code));
    // Releasing everything when the window loses focus avoids "stuck" keys.
    target.addEventListener('blur', () => this.held.clear());
  }

  onAction(listener: (action: KeyAction) => void) {
    this.listeners.push(listener);
  }

  private isHeld(codes: readonly string[]) {
    return codes.some((c) => this.held.has(c));
  }

  private axis(negative: readonly string[], positive: readonly string[]) {
    return (this.isHeld(positive) ? 1 : 0) - (this.isHeld(negative) ? 1 : 0);
  }

  /** Move the stick, pedals and throttle toward what the held keys ask for. */
  apply(cockpit: Cockpit, dt: number) {
    const ramp = (current: number, target: number) => {
      const step = dt / STICK_RAMP;
      return current + clamp(target - current, -step, step);
    };
    cockpit.pitch = ramp(cockpit.pitch, this.axis(KEYS.pitchDown, KEYS.pitchUp));
    cockpit.roll = ramp(cockpit.roll, this.axis(KEYS.rollLeft, KEYS.rollRight));
    cockpit.yaw = ramp(cockpit.yaw, this.axis(KEYS.yawLeft, KEYS.yawRight));
    const throttleDir = this.axis(KEYS.throttleDown, KEYS.throttleUp);
    cockpit.throttle = clamp(cockpit.throttle + throttleDir * THROTTLE_RATE * dt, 0, 1);
  }
}
