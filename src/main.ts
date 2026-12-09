import { Cartographic, Ion, JulianDate, Terrain, Viewer } from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';
import { aireTruck420 } from './aircraft/aireTruck420';
import { Keyboard } from './input/keyboard';
import { AircraftShape } from './render/aircraftShape';
import { FlightCamera } from './render/cameras';
import { DEG, FT, KT } from './sim/math';
import { Simulation } from './sim/simulation';
import type { TrimRequest } from './sim/trim';
import { Hud } from './ui/hud';

// Your free Cesium ion token goes in a local .env file (see .env.example).
// It is never committed.
const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN;
if (ionToken) Ion.defaultAccessToken = ionToken;

const viewer = new Viewer('app', {
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  fullscreenButton: false,
  infoBox: false,
  selectionIndicator: false,
  timeline: false,
  animation: false,
  // Real 3D terrain needs a Cesium ion token; without one the globe is smooth.
  ...(ionToken ? { terrain: Terrain.fromWorldTerrain() } : {}),
});
// Keep Cesium's on-screen credit display visible: the imagery, terrain and
// OpenStreetMap data licenses require their attributions to be shown in-game.
viewer.scene.globe.enableLighting = true;
viewer.scene.globe.depthTestAgainstTerrain = true;
// The game drives the camera; mouse camera controls would fight it.
viewer.scene.screenSpaceCameraController.enableInputs = false;

// Step 1 flies in the daytime; step 5 brings the real departure schedule and night sky.
viewer.clock.shouldAnimate = false;
viewer.clock.currentTime = JulianDate.fromIso8601('2026-12-08T22:30:00Z'); // 14:30 in San Francisco

// Free flight over San Francisco Bay, heading toward the city and the Golden Gate.
const START: TrimRequest = {
  lat: 37.66 * DEG,
  lon: -122.27 * DEG,
  alt: 4000 * FT,
  tas: 230 * KT,
  heading: 315 * DEG,
  flapIndex: 0,
  gearDown: false,
};

const spec = aireTruck420;
let sim = new Simulation(spec, START);
const keyboard = new Keyboard();
const shape = new AircraftShape(viewer.scene);
const camera = new FlightCamera(viewer.camera);
const hud = new Hud(viewer.container as HTMLElement);
let paused = false;
let crashed = false;

keyboard.onAction((action) => {
  switch (action) {
    case 'flapsDown':
      sim.cockpit.flapIndex = Math.min(sim.cockpit.flapIndex + 1, spec.flaps.length - 1);
      break;
    case 'flapsUp':
      sim.cockpit.flapIndex = Math.max(sim.cockpit.flapIndex - 1, 0);
      break;
    case 'gear':
      sim.cockpit.gearDown = !sim.cockpit.gearDown;
      break;
    case 'camera':
      camera.toggle();
      shape.visible = camera.mode === 'chase';
      break;
    case 'pause':
      if (!crashed) paused = !paused;
      hud.showBanner(paused ? 'Paused' : null, 'Press P to continue');
      break;
    case 'restart':
      sim = new Simulation(spec, START);
      paused = false;
      crashed = false;
      hud.showBanner(null);
      break;
  }
});

function groundHeight(lat: number, lon: number) {
  return viewer.scene.globe.getHeight(Cartographic.fromRadians(lon, lat)) ?? 0;
}

let last = performance.now();
viewer.scene.preUpdate.addEventListener(() => {
  const now = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;

  if (!paused && !crashed) {
    keyboard.apply(sim.cockpit, dt);
    sim.advance(dt);
    viewer.clock.currentTime = JulianDate.addSeconds(viewer.clock.currentTime, dt, new JulianDate());
  }

  const s = sim.state;
  const agl = s.alt - groundHeight(s.lat, s.lon);
  // Landing gear and ground handling arrive in step 2; until then, touching the
  // ground ends the flight.
  if (!crashed && agl < 4) {
    crashed = true;
    hud.showBanner('Crashed', 'Ground contact. Press Enter to restart');
  }

  shape.update(s);
  camera.update(s, sim.data, dt);
  hud.update(spec, s, sim.data, sim.cockpit, sim.fbw, agl);
});
