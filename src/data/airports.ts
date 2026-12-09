// Airport and runway data from OurAirports (https://ourairports.com/data/),
// released into the public domain. Elevations are feet above mean sea level.

import { DEG } from '../sim/math';

export interface RunwayEnd {
  ident: string;
  lat: number; // degrees
  lon: number; // degrees
  elevationFt: number;
  /** Displaced threshold: landing starts this far down the runway. */
  displacedThresholdFt: number;
}

export interface Runway {
  lengthFt: number;
  widthFt: number;
  ends: [RunwayEnd, RunwayEnd];
}

export interface Airport {
  icao: string;
  iata: string;
  name: string;
  city: string;
  elevationFt: number;
  /** IANA time zone, for local times on the clock. */
  timeZone: string;
  runways: Runway[];
}

export const SFO: Airport = {
  icao: 'KSFO',
  iata: 'SFO',
  name: 'San Francisco International Airport',
  city: 'San Francisco',
  elevationFt: 13,
  timeZone: 'America/Los_Angeles',
  runways: [
    {
      lengthFt: 11870, widthFt: 200, ends: [
        { ident: '10L', lat: 37.628742, lon: -122.39341, elevationFt: 5, displacedThresholdFt: 0 },
        { ident: '28R', lat: 37.613538, lon: -122.35716, elevationFt: 13, displacedThresholdFt: 300 },
      ],
    },
    {
      lengthFt: 11381, widthFt: 200, ends: [
        { ident: '10R', lat: 37.626298, lon: -122.393124, elevationFt: 6, displacedThresholdFt: 0 },
        { ident: '28L', lat: 37.61172, lon: -122.358367, elevationFt: 13, displacedThresholdFt: 300 },
      ],
    },
    {
      lengthFt: 7650, widthFt: 200, ends: [
        { ident: '01L', lat: 37.607898, lon: -122.38295, elevationFt: 10, displacedThresholdFt: 645 },
        { ident: '19R', lat: 37.626476, lon: -122.37063, elevationFt: 9, displacedThresholdFt: 0 },
      ],
    },
    {
      lengthFt: 8660, widthFt: 200, ends: [
        { ident: '01R', lat: 37.606333, lon: -122.381061, elevationFt: 12, displacedThresholdFt: 560 },
        { ident: '19L', lat: 37.627346, lon: -122.367124, elevationFt: 10, displacedThresholdFt: 0 },
      ],
    },
  ],
};

export const KTM: Airport = {
  icao: 'VNKT',
  iata: 'KTM',
  name: 'Tribhuvan International Airport',
  city: 'Kathmandu',
  elevationFt: 4390,
  timeZone: 'Asia/Kathmandu',
  runways: [
    {
      lengthFt: 10991, widthFt: 148, ends: [
        { ident: '02', lat: 27.6838, lon: 85.353401, elevationFt: 4313, displacedThresholdFt: 890 },
        { ident: '20', lat: 27.7094, lon: 85.364799, elevationFt: 4387, displacedThresholdFt: 985 },
      ],
    },
  ],
};

/** Initial great-circle bearing from one point to another, radians in [0, 2π). */
export function bearing(lat1: number, lon1: number, lat2: number, lon2: number) {
  const [p1, p2, dl] = [lat1 * DEG, lat2 * DEG, (lon2 - lon1) * DEG];
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return (Math.atan2(y, x) + 2 * Math.PI) % (2 * Math.PI);
}

/** Point a distance (metres) along a bearing (radians) from a start point (degrees). */
export function offsetPoint(lat: number, lon: number, bearingRad: number, metres: number) {
  const R = 6_371_000;
  const d = metres / R;
  const p1 = lat * DEG;
  const l1 = lon * DEG;
  const p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(bearingRad));
  const l2 = l1 + Math.atan2(Math.sin(bearingRad) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
  return { lat: p2 / DEG, lon: l2 / DEG };
}

/** Find a runway end by its identifier, with the true heading for departing from it. */
export function runwayEnd(airport: Airport, ident: string) {
  for (const rwy of airport.runways) {
    const i = rwy.ends.findIndex((e) => e.ident === ident);
    if (i >= 0) {
      const end = rwy.ends[i];
      const other = rwy.ends[1 - i];
      return { runway: rwy, end, heading: bearing(end.lat, end.lon, other.lat, other.lon) };
    }
  }
  throw new Error(`Runway ${ident} not found at ${airport.icao}`);
}
