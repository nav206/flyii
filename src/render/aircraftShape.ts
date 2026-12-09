import {
  BoxGeometry, Cartesian3, Color, ColorGeometryInstanceAttribute, CylinderGeometry, GeometryInstance,
  Matrix3, Matrix4, PerInstanceColorAppearance, Primitive, Transforms, type Scene,
} from 'cesium';
import type { AircraftState } from '../sim/flightModel';
import { quatToMatrix } from '../sim/math';

// A simple stand-in aircraft built from boxes and cylinders, at true A330-200
// scale (58.8 m long, 60.3 m span). It is replaced by a proper 3D model later.
// Geometry is laid out in the body frame: x forward, y right wing, z down.

const VERTEX_FORMAT = PerInstanceColorAppearance.VERTEX_FORMAT;
const WHITE = Color.fromCssColorString('#f4f6f8');
const WING_GREY = Color.fromCssColorString('#b9c0c8');
const ENGINE_GREY = Color.fromCssColorString('#8d949c');
const ACCENT = Color.fromCssColorString('#1f8a8a');
const WINDOW = Color.fromCssColorString('#1b2733');

function part(geometry: BoxGeometry | CylinderGeometry, rotation: Matrix3, center: Cartesian3, color: Color) {
  return new GeometryInstance({
    geometry,
    modelMatrix: Matrix4.fromRotationTranslation(rotation, center),
    attributes: { color: ColorGeometryInstanceAttribute.fromColor(color) },
  });
}

const box = (x: number, y: number, z: number) =>
  BoxGeometry.fromDimensions({ dimensions: new Cartesian3(x, y, z), vertexFormat: VERTEX_FORMAT });
const cylinder = (length: number, topRadius: number, bottomRadius: number) =>
  new CylinderGeometry({ length, topRadius, bottomRadius, slices: 24, vertexFormat: VERTEX_FORMAT });

const ALONG_X = Matrix3.fromRotationY(Math.PI / 2); // cylinder axis z -> body +x
const ALONG_MINUS_X = Matrix3.fromRotationY(-Math.PI / 2);
const NONE = Matrix3.IDENTITY;

function buildParts(): GeometryInstance[] {
  const R = 2.82; // fuselage radius
  const sweep = (30 * Math.PI) / 180;
  const tailSweep = (32 * Math.PI) / 180;
  const finSweep = (38 * Math.PI) / 180;
  const v = (x: number, y: number, z: number) => new Cartesian3(x, y, z);
  // Point at distance `len` along a swept wing from its root.
  const along = (root: Cartesian3, angle: number, side: 1 | -1, len: number) =>
    v(root.x - len * Math.sin(angle), root.y + side * len * Math.cos(angle), root.z);

  const parts: GeometryInstance[] = [
    // Fuselage, nose and tail cones.
    part(cylinder(45, R, R), ALONG_X, v(1.5, 0, 0), WHITE),
    part(cylinder(6.5, 0.9, R), ALONG_X, v(27.25, 0, 0.3), WHITE),
    part(cylinder(9, 0.7, R), ALONG_MINUS_X, v(-25.5, 0, -0.6), WHITE),
    // Cockpit windows and a cheat line of cabin windows.
    part(box(1.6, 3.2, 0.7), NONE, v(28.3, 0, -1.4), WINDOW),
    part(box(40, 5.66, 0.35), NONE, v(2, 0, -0.9), WINDOW),
    // Belly fairing where the wing meets the body.
    part(box(14, 4.8, 1.6), NONE, v(-1, 0, 2.2), WING_GREY),
  ];

  for (const side of [1, -1] as const) {
    const wingRoot = v(0, side * 2.8, 1.6);
    const wingLen = 32;
    parts.push(part(box(6, wingLen, 0.6), Matrix3.fromRotationZ(side * sweep),
      along(wingRoot, sweep, side, wingLen / 2), WING_GREY));
    // Winglet at the tip.
    const tip = along(wingRoot, sweep, side, wingLen);
    parts.push(part(box(2, 0.3, 4), Matrix3.fromRotationY(0.6), v(tip.x - 1, tip.y, tip.z - 2), ACCENT));
    // Engine nacelle under the wing.
    parts.push(part(cylinder(5.2, 1.45, 1.3), ALONG_X, v(2.2, side * 9.4, 3.6), ENGINE_GREY));
    parts.push(part(box(4, 0.5, 1.4), NONE, v(-0.5, side * 9.4, 2.4), ENGINE_GREY));
    // Horizontal stabiliser.
    const stabRoot = v(-24, side * 1.5, -0.8);
    parts.push(part(box(3.6, 9, 0.35), Matrix3.fromRotationZ(side * tailSweep),
      along(stabRoot, tailSweep, side, 4.5), WING_GREY));
  }

  // Vertical fin in the accent colour.
  const finRoot = v(-23, 0, -2.6);
  const finHeight = 9.5;
  parts.push(part(box(5.5, 0.5, finHeight), Matrix3.fromRotationY(finSweep),
    v(finRoot.x - (finHeight / 2) * Math.sin(finSweep), 0, finRoot.z - (finHeight / 2) * Math.cos(finSweep)), ACCENT));
  return parts;
}

// NED -> ENU axis swap (row-major).
const NED_TO_ENU = [0, 1, 0, 1, 0, 0, 0, 0, -1];

function mul3(a: number[], b: number[]) {
  const out = new Array<number>(9);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      out[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
    }
  }
  return out;
}

/** Body frame -> Earth-fixed (ECEF) transform for the current aircraft state. */
export function bodyToWorld(s: AircraftState, result = new Matrix4()): Matrix4 {
  const position = Cartesian3.fromRadians(s.lon, s.lat, s.alt);
  const enu = Transforms.eastNorthUpToFixedFrame(position);
  const rotation = Matrix3.fromRowMajorArray(mul3(NED_TO_ENU, quatToMatrix(s.att)));
  return Matrix4.multiply(enu, Matrix4.fromRotation(rotation), result);
}

export class AircraftShape {
  private readonly primitive: Primitive;

  constructor(scene: Scene) {
    this.primitive = scene.primitives.add(new Primitive({
      geometryInstances: buildParts(),
      appearance: new PerInstanceColorAppearance({ flat: false, translucent: false }),
      asynchronous: false,
    }));
  }

  update(s: AircraftState) {
    bodyToWorld(s, this.primitive.modelMatrix);
  }

  set visible(v: boolean) {
    this.primitive.show = v;
  }
}
