import { Cartesian3, Ion, Math as CMath, Viewer } from 'cesium';
import 'cesium/Build/Cesium/Widgets/widgets.css';

// Your free Cesium ion token goes in a local .env file (see .env.example).
// It is never committed.
const ionToken = import.meta.env.VITE_CESIUM_ION_TOKEN;
if (ionToken) Ion.defaultAccessToken = ionToken;

// Step 0 smoke test: a globe with the sun, stars and atmosphere, looking at SFO.
const viewer = new Viewer('app', {
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  sceneModePicker: false,
  navigationHelpButton: false,
  timeline: false,
  animation: false,
});
// Keep Cesium's on-screen credit display visible: the imagery, terrain and
// OpenStreetMap data licenses require their attributions to be shown in-game.
viewer.scene.globe.enableLighting = true;

viewer.camera.flyTo({
  destination: Cartesian3.fromDegrees(-122.375, 37.62, 4000),
  orientation: { heading: CMath.toRadians(280), pitch: CMath.toRadians(-25), roll: 0 },
});
