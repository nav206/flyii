// International Standard Atmosphere (ISA), troposphere and lower stratosphere.

export const G0 = 9.80665; // m/s²
const R_AIR = 287.053; // J/(kg·K)
const GAMMA = 1.4;
const T0 = 288.15; // K at sea level
const P0 = 101325; // Pa at sea level
const LAPSE = 0.0065; // K/m
const H_TROPOPAUSE = 11000; // m
export const RHO0 = P0 / (R_AIR * T0); // ≈ 1.225 kg/m³

export interface Air {
  temperature: number; // K
  pressure: number; // Pa
  density: number; // kg/m³
  speedOfSound: number; // m/s
}

export function isa(altitudeM: number): Air {
  const h = Math.max(-500, Math.min(altitudeM, 20000));
  let temperature: number;
  let pressure: number;
  if (h <= H_TROPOPAUSE) {
    temperature = T0 - LAPSE * h;
    pressure = P0 * Math.pow(temperature / T0, G0 / (R_AIR * LAPSE));
  } else {
    temperature = T0 - LAPSE * H_TROPOPAUSE;
    const pTrop = P0 * Math.pow(temperature / T0, G0 / (R_AIR * LAPSE));
    pressure = pTrop * Math.exp((-G0 * (h - H_TROPOPAUSE)) / (R_AIR * temperature));
  }
  return {
    temperature,
    pressure,
    density: pressure / (R_AIR * temperature),
    speedOfSound: Math.sqrt(GAMMA * R_AIR * temperature),
  };
}
