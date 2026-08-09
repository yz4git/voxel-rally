# Voxel Rally

Voxel Rally is a lightweight smartphone arcade rally game built around a three-dimensional voxel-style terrain. Pick a car, choose a route, brake into a drift, jump the rough sections, break a shortcut, and chase a faster lap.

## Playable content

- Arcade Rally handling: acceleration, braking, reverse, grip, drift, jump, suspension, collision and recoverable damage.
- Three tracks: Forest Circuit, Mountain Pass and Voxel Badlands.
- Time Attack with medals, sector splits, persistent best laps and a personal-best ghost.
- Race Mode with three CPU drivers using the same RallyCar physics as the player.
- Championship progression with 1st/2nd/3rd/4th points, track unlocks and vehicle unlocks.
- Three vehicle classes: Rally Compact, Rally Muscle and Rally Buggy.
- Multiple route types, off-road surfaces, destructible shortcut walls and lightweight obstacle collision.
- Dry, wet and sunset environment variants without expensive real-time reflections or shadows.

## Controls

- Touch the lower-left half of the screen and slide left/right to steer.
- GAS accelerates.
- BRAKE slows the car; BRAKE + STEER starts an arcade drift.
- Drag the 3D view to adjust the chase camera.
- Keyboard fallback: `W` / `↑` gas, `S` / `↓` brake, `A` / `D` or `←` / `→` steer.

Gas and steering, or brake and steering, can be used at the same time. The touch layout, pointer capture, safe areas, landscape orientation and iPhone Safari behavior are prioritized.

## Race rules

1. Press START and wait for the 3-2-1-GO countdown.
2. Pass every yellow CHECKPOINT in order and in the correct direction.
3. Return through the green GOAL gate to finish one lap.
4. Use the HUD progress, position, live ghost delta, lap time and medal to improve the next run.

The normal route is safe but longer. Grass, dirt, gravel, mud and rock trade speed for risk. Destructible shortcut walls require enough speed; the route graph validates alternate routes so a shortcut cannot skip the required checkpoint sequence.

## Modes and progression

TIME ATTACK disables vehicle damage and saves best lap, split and ghost data per track. RACE runs the player against three AI drivers. CHAMPIONSHIP stores a versioned local save, unlocks Track 02 after Track 01, Track 03 after Track 02, and unlocks stronger vehicle classes after Gold results.

All saved data is optional. Invalid or outdated localStorage values are ignored safely. RESET SAVE DATA in Settings clears progression, best laps, ghosts and settings.

## WebGL and Canvas Preview

The normal renderer is three.js WebGL. If capability detection fails, WebGL initialization throws, or Canvas mode is forced with `?renderer=canvas3d` / `?test=2d`, the game starts a Canvas 3D Preview. Both renderers use the same RallyCar, RallyRace, track queries, AI, checkpoint rules, ghost data and input state; their visual detail is intentionally different.

## iPhone Safari / PWA

Voxel Rally is designed for a landscape iPhone Safari viewport and can be installed as a PWA. The renderer caps device pixel ratio, reuses instanced scenery and pooled effects, uses fixed-step simulation, and avoids React state updates for vehicle physics. Audio starts only after a user gesture, as required by Safari.

## Development

```bash
npm run build
npm test
npm run lint
npm run build:pages
```

`npm run test:worldgen` is a dedicated track-geometry test, not a legacy Voxel Break alias. The codebase keeps reusable voxel/terrain foundations where they support rally gameplay, while game rules remain outside the renderer.

## Technical boundaries

TypeScript, React, three.js, WebGL, Canvas 2D and PWA infrastructure are used. `RallyTrack`, `RallyCar`, `RallyRace`, AI, Ghost, Championship, Settings and the renderer adapters have separate responsibilities. No external copyrighted audio or vehicle/physics assets are used.
