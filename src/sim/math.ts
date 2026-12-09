// Small vector/quaternion helpers. Frames used throughout the simulation:
//   body: x forward, y right wing, z down
//   NED:  x north,   y east,       z down (local level frame at the aircraft)

export type V3 = [number, number, number];
/** Quaternion [w, x, y, z] rotating body vectors into NED. */
export type Quat = [number, number, number, number];

export const DEG = Math.PI / 180;
export const KT = 0.514444; // m/s per knot
export const FT = 0.3048; // m per foot

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const norm = (a: V3) => Math.hypot(a[0], a[1], a[2]);

export function quatMul(a: Quat, b: Quat): Quat {
  return [
    a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
    a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
    a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
    a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
  ];
}

export function quatNormalize(q: Quat): Quat {
  const n = Math.hypot(q[0], q[1], q[2], q[3]);
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

/** Rotate a body vector into NED. */
export function bodyToNed(q: Quat, v: V3): V3 {
  const u: V3 = [q[1], q[2], q[3]];
  const t = scale(cross(u, v), 2);
  return add(add(v, scale(t, q[0])), cross(u, t));
}

/** Rotate a NED vector into the body frame. */
export function nedToBody(q: Quat, v: V3): V3 {
  return bodyToNed([q[0], -q[1], -q[2], -q[3]], v);
}

/** Quaternion from roll (phi), pitch (theta), heading (psi), ZYX order. */
export function quatFromEuler(phi: number, theta: number, psi: number): Quat {
  const [cr, sr] = [Math.cos(phi / 2), Math.sin(phi / 2)];
  const [cp, sp] = [Math.cos(theta / 2), Math.sin(theta / 2)];
  const [cy, sy] = [Math.cos(psi / 2), Math.sin(psi / 2)];
  return [
    cr * cp * cy + sr * sp * sy,
    sr * cp * cy - cr * sp * sy,
    cr * sp * cy + sr * cp * sy,
    cr * cp * sy - sr * sp * cy,
  ];
}

/** Roll, pitch, heading (radians) from a body-to-NED quaternion. Heading in [0, 2π). */
export function eulerFromQuat(q: Quat): { phi: number; theta: number; psi: number } {
  const [w, x, y, z] = q;
  const phi = Math.atan2(2 * (w * x + y * z), 1 - 2 * (x * x + y * y));
  const theta = Math.asin(clamp(2 * (w * y - z * x), -1, 1));
  let psi = Math.atan2(2 * (w * z + x * y), 1 - 2 * (y * y + z * z));
  if (psi < 0) psi += 2 * Math.PI;
  return { phi, theta, psi };
}

/** 3x3 rotation matrix (row-major) for body -> NED. */
export function quatToMatrix(q: Quat): number[] {
  const [w, x, y, z] = q;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y),
    2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x),
    2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y),
  ];
}
