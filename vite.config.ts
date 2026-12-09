import { defineConfig } from 'vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

// Cesium ships workers, widgets and assets that must be served as static files.
const cesiumSource = 'node_modules/cesium/Build/Cesium';
const cesiumBaseUrl = 'cesiumStatic';
// Drop the leading node_modules/cesium/Build/Cesium so files land at cesiumStatic/Assets etc.
const rename = { stripBase: 4 };

export default defineConfig({
  define: { CESIUM_BASE_URL: JSON.stringify(`/${cesiumBaseUrl}`) },
  plugins: [
    viteStaticCopy({
      targets: [
        { src: `${cesiumSource}/ThirdParty`, dest: cesiumBaseUrl, rename },
        { src: `${cesiumSource}/Workers`, dest: cesiumBaseUrl, rename },
        { src: `${cesiumSource}/Assets`, dest: cesiumBaseUrl, rename },
        { src: `${cesiumSource}/Widgets`, dest: cesiumBaseUrl, rename },
      ],
    }),
  ],
});
