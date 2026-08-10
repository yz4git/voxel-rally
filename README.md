# Voxel Rally

Voxel Rally is a lightweight smartphone arcade rally game built around a three-dimensional voxel-style terrain. Pick a car, choose a route, brake into a drift, jump the rough sections, break a shortcut, and chase a faster lap.

## Playable content

- Arcade Rally handling: auto acceleration, virtual-brake drift, reverse (keyboard), grip, jump, suspension, collision and recoverable damage.
- Three tracks: Forest Circuit, Mountain Pass and Voxel Badlands.
- Time Attack with medals, sector splits, persistent best laps and a personal-best ghost.
- Race Mode with three CPU drivers using the same RallyCar physics as the player.
- Three-round Championship: Track 01 → Track 02 → Track 03, persistent round results, total points, final rank and unlocks.
- Three vehicle classes: Rally Compact, Rally Muscle and Rally Buggy.
- Multiple route types, off-road surfaces, destructible shortcut walls and lightweight obstacle collision.
- Skill loop: controlled drift, clean/perfect landing and voxel smash rewards charge a bounded Boost meter; BOOST turns a risky shortcut into a time-attack decision.
- Expressive low-poly vehicle silhouettes, surface-readable roads, corner/jump/shortcut guidance, checkpoint flashes and pooled destruction feedback.
- Dry, wet and sunset environment variants; wet runs have separate best-lap and Ghost records.
- Easy, Normal and Hard AI profiles change racecraft and mistakes while using the same player physics. Aggressive, Technical and Safe personalities add distinct line and shortcut choices without cheating.

## Controls

- Touch anywhere in the lower-left steering area; that touch point is neutral.
- Slide left/right from the touch point to steer. The travel distance scales to the landscape viewport and has a small dead zone.
- ROAD ASSIST is selectable as OFF, NORMAL or STRONG. STRONG follows upcoming road curvature and treats the slide as a left/center/right lane target; it also stabilizes outward cross-track slip without forcing the car onto the center line.
- Acceleration is automatic after GO. Hold a strong steering slide to engage assisted drift, then slide back across the origin for counter-steering.
- BOOST is the only right-thumb button. It spends earned energy for a short acceleration/top-speed burst.
- Drag the 3D view to adjust the chase camera.
- Keyboard fallback: `W` / `↑` gas, `S` / `↓` brake, `A` / `D` or `←` / `→` steer, `Space` / `E` boost.

Steering and BOOST use separate pointer owners, so both thumbs can be used at the same time. The touch layout, pointer capture, safe areas, landscape orientation and iPhone Safari behavior are prioritized.

## Race rules

1. Press START and wait for the 3-2-1-GO countdown.
2. Pass every yellow CHECKPOINT in order and in the correct direction.
3. Return through the green GOAL gate to finish one lap.
4. Use the HUD progress, position, live ghost delta, lap time, drift/landing grades and Boost meter to improve the next run.

On mobile, Strong Road Assist plans braking distance before a fast corner and keeps ordinary road-follow turns separate from intentional Drift. It uses the road-relative world velocity, so a car pointing sideways during a drift is stabilized only when it is actually sliding toward the edge.

The normal route is safe but longer. Grass, dirt, gravel, mud and rock trade speed for risk. Destructible shortcut walls require enough speed; the route graph validates alternate routes so a shortcut cannot skip the required checkpoint sequence.

## Modes and progression

TIME ATTACK disables vehicle damage and saves best lap, split and Ghost data per track and environment. RACE runs the player against three AI drivers. CHAMPIONSHIP runs three consecutive rounds and stores a versioned local run after every result. The final panel shows round results, total points and final rank. Track 02 unlocks after Track 01, Track 03 after Track 02, and stronger vehicle classes unlock after Gold results. If the page reloads between rounds, the active run resumes at its saved track.

The production menu presents mode, track, vehicle, difficulty and environment as selectable cards before START. Results summarize position, time, best delta, Drift, Landing, Smash and Boost activity. The intended arcade loop is Drift → Boost → Smash → Shortcut → time gain; the safe route remains valid when a destructive shortcut is too risky.

All saved data is optional. Invalid or outdated localStorage values are ignored safely. RESET SAVE DATA in Settings clears progression, best laps, ghosts and settings.

## WebGL and Canvas Preview

The normal renderer is three.js WebGL. If capability detection fails, WebGL initialization throws, or Canvas mode is forced with `?renderer=canvas3d` / `?test=2d`, the game starts a Canvas 3D Preview. Both renderers use the same RallyCar, RallyRace, track queries, AI, checkpoint rules, ghost data and input state; their visual detail is intentionally different.

Canvas Preview also shows the shared road, major scenery, solid objects, gates, AI, Ghost, Boost state, destruction feedback and environment marker so geometry and gameplay can be checked without WebGL.

## iPhone Safari / PWA

Voxel Rally is designed for a landscape iPhone Safari viewport and can be installed as a PWA. The renderer caps device pixel ratio, reuses instanced scenery and pooled effects, uses fixed-step simulation, and avoids React state updates for vehicle physics. Audio starts only after a user gesture, as required by Safari.

## Development

```bash
npm run build
npm test
npm run lint
npm run build:pages
```

`npm run test:rules` covers vehicle, race, AI, Ghost, save and fallback rules. `npm run test:track` covers closed-track geometry and WebGL winding. `npm run test:pages` builds the static Pages artifact and verifies the rendered HTML; it fails when the artifact is missing. `npm run verify` runs the complete build, test, lint and Sites artifact validation flow. The codebase keeps reusable voxel/terrain foundations where they support rally gameplay, while game rules remain outside the renderer.

The rules suite includes a fixed-step automatic play audit across all three tracks, all three vehicle classes and Easy/Normal/Hard AI. It checks finite state, bounded movement, ordered checkpoints and a completed lap through the shared RallyCar physics.

## Technical boundaries

TypeScript, React, three.js, WebGL, Canvas 2D and PWA infrastructure are used. `RallyTrack`, `RallyCar`, `RallyRace`, AI, Ghost, Championship, Settings and the renderer adapters have separate responsibilities. No external copyrighted audio or vehicle/physics assets are used.
