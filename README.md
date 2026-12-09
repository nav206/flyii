# Flyii

**Fly a long-haul airliner from San Francisco to Kathmandu, right in your browser, with real-world aviation and a keyboard.**

Flyii is a browser flight game with a touch of reality. You push back at SFO on a winter night, taxi to the runway past the city lights, climb out over the Golden Gate, and cross the Pacific and Asia. You arrive as dawn breaks over the Himalayas, and land on Kathmandu's single runway, high in a valley ringed by mountains.

Every number behind the game is drawn from the real world: aircraft weights and thrust, flap settings, runways, taxi routes, approach paths, and the actual sun, moon and stars for the date and time you fly. What you have to manage is not: you fly with a handful of keys, and the difficulty setting decides how much the aircraft helps you.

> **Status:** early development. The project skeleton is in place, and the features below are the roadmap. Items are ticked off as they become playable.

---

## The route

**SFO → KTM**: San Francisco International to Tribhuvan International, Kathmandu.

- About **12,200 km (6,600 nm)** great-circle distance, or roughly **15–16 hours** of flying. Time warp is available in cruise.
- No airline flies this route nonstop in reality. Flyii imagines that it does, using aircraft that could plausibly make the trip.
- The departure is at sea level beside the bay. The arrival is at a 4,390 ft (1,338 m) airport surrounded by terrain, one of the more demanding approaches an airliner flies.
- Times are real. SFO is UTC−8 in winter, Kathmandu is UTC+5:45 (yes, quarter-hour), and the sky you see matches the place and time.

## The aircraft

The names are puns; the behaviour is grounded in the real aircraft they are based on.

| | **AireTruck420** | **Bong007** |
|---|---|---|
| Based on | A long-range twin-aisle twinjet (A330-200 class) | A four-engine double-deck jumbo (747-400 class) |
| Engines | 2: the overwater twin-engine rules mean you plan diversion airports across the Pacific | 4: more redundancy, a longer takeoff roll |
| Handling | Fly-by-wire with flight-envelope protection: it won't let you stall or over-bank | More direct and heavier: it will let you get into trouble |
| Flap settings | CONF 1 / 2 / 3 / FULL | Flaps 1 / 5 / 10 / 20 / 25 / 30 |
| Approach speed | About 140 kt | About 150–160 kt |
| Looks | Sleek single deck | The iconic upper-deck hump |

## Controls

Keyboard only.

| Key | Action |
|---|---|
| **W / S** | Pitch down / up |
| **A / D** | Roll left / right |
| **Q / E** | Rudder (and nosewheel steering while taxiing) |
| **+ / −** | Throttle up / down (main keys or number pad) |
| **V / C** | Flaps one notch down / up |
| **G** | Landing gear up / down |
| **Tab** | Switch camera: chase / cockpit |
| **P** | Pause |
| **Enter** | Restart |

Coming in later steps: brakes, reverse thrust, autopilot and time warp.

### How the AireTruck420 flies

Like the real Airbus, it is fly-by-wire. The keys don't move the control surfaces directly; a computer interprets them:

- **Pitch keys** ask for a gentle climb or descent. Let go, and the aircraft holds its flight path, trimming itself.
- **Roll keys** ask for a roll rate of up to 15°/s. Let go, and it holds the bank angle. Past 33° it rolls back to 33° on its own, and it will never bank past 67°.
- **Protections** stop you from stalling, pitching above 30° or below 15° nose down, or overspeeding. Hold full back stick at low speed and it settles just short of the stall instead of falling out of the sky.

## Features (roadmap)

- [x] Project skeleton: a 3D globe with sun, stars and atmosphere
- [x] **Flight model:** lift, drag, thrust and weight from the aircraft's real-world figures, with Airbus-style fly-by-wire and protections
- [x] **Free flight over San Francisco Bay:** chase and cockpit cameras, live flight instruments and warnings
- [ ] **Ground handling:** taxi, brakes, steering, takeoff from SFO
- [ ] **Two aircraft** with real differences in weight, thrust, engine count, flaps and protections
- [ ] **Landing at Kathmandu:** real terrain, the approach path, and a landing score
- [ ] **The full route:** departure, cruise on autopilot with time warp, descent and arrival
- [ ] **A real sky:** the sun, moon, stars and planets computed for the actual date, time and position, with city lights at night
- [ ] **Taxi routes:** real gates and taxiway paths at both airports
- [ ] **Recognisable landmarks:** the Golden Gate Bridge, Golden Gate Park, Salesforce Tower and the Transamerica Pyramid in San Francisco; Boudhanath and Pashupatinath in Kathmandu
- [ ] **Looks and sound:** exterior models, cockpit and cabin views, engine audio
- [ ] **Difficulty levels:** helpers such as auto-flaps on easy; you manage everything on realistic
- [ ] **Events and decisions:** weather, an engine failure, diversions

## Getting started

Requires [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
cp .env.example .env   # then paste your free Cesium ion token into .env
npm run dev            # open the printed local URL
```

A free [Cesium ion](https://ion.cesium.com/) account provides the world imagery and 3D terrain. The game runs without a token, but with a warning banner and less detail.

Other scripts: `npm run build` (production build), `npm run preview` (serve the build), `npm test` (unit tests).

## Built with

| Tool | Why it's here |
|---|---|
| [CesiumJS](https://cesium.com/platform/cesiumjs/) | The 3D engine. It renders the whole Earth at true scale, with terrain, imagery, atmosphere, sun, moon and stars. A 12,000 km route ending in the Himalayas needs a real globe more than a general-purpose game engine. |
| [Astronomy Engine](https://github.com/cosinekitty/astronomy) | Precise positions of the sun, moon and planets for any time and place, for a truthful night sky over both cities. |
| [Vite](https://vite.dev/) | Fast development server and production build. |
| [TypeScript](https://www.typescriptlang.org/) | Type safety for the flight-model maths and game logic. |
| [Vitest](https://vitest.dev/) | Unit tests, so the physics stays correct as the game grows. |
| [vite-plugin-static-copy](https://github.com/sapphi-red/vite-plugin-static-copy) | Ships Cesium's asset and worker files with the build. |

There is no off-the-shelf physics engine. Rigid-body engines are made for colliding boxes, not for wings. Flyii has its own small flight model: lift, drag, thrust and gravity, computed from each aircraft's published characteristics.

The code was written with the help of [Claude](https://claude.com/) (Anthropic) as a coding assistant.

## Credits and data sources

Third-party software and data keep their own licenses; they are **not** covered by Flyii's license.

| Source | Used for | License / terms |
|---|---|---|
| CesiumJS | 3D engine | Apache License 2.0 |
| Astronomy Engine | Sun, moon and planet positions | MIT |
| Vite, Vitest, vite-plugin-static-copy | Build and test tooling | MIT |
| TypeScript | Language and compiler | Apache License 2.0 |
| Cesium ion | Streams imagery and terrain | [Cesium ion Terms of Service](https://cesium.com/legal/terms-of-service/) |

As the map data sources below are added, they will be credited here. Where a source requires it, its attribution is also shown on screen in the game. Cesium's on-screen credit display is deliberately left visible.

- **OpenStreetMap** (taxiways, buildings): © OpenStreetMap contributors, [Open Database License (ODbL)](https://www.openstreetmap.org/copyright). Any OpenStreetMap-derived data files in this repository remain under the ODbL, not Flyii's license.
- **OurAirports** (runway data): public domain.
- **NASA Black Marble** (city lights at night): NASA Earth Observatory, public domain.

## License

Flyii's original code, models, artwork and text are licensed under the
[Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](https://creativecommons.org/licenses/by-nc-sa/4.0/) (CC BY-NC-SA 4.0). See [LICENSE](LICENSE).

In short, you may copy, share and adapt Flyii, as long as you:

- **give credit** to the original project, with a link to it,
- **don't use it commercially**, and
- **share your adaptations under the same license.**

Third-party libraries, data and imagery remain under their own licenses, listed above.

## Disclaimer

Flyii is a non-commercial fan project and is not a real flight simulator: do not use it for real-world navigation or flight training. It is not affiliated with or endorsed by Airbus, Boeing, any airline, San Francisco International Airport, Tribhuvan International Airport, or the owners of any landmark shown. "AireTruck420" and "Bong007" are fictional aircraft inspired by real types. Real names are used only to describe where and what the game depicts.
