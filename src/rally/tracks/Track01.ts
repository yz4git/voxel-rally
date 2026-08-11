import type { RallyTrackDefinition, TrackControlPoint } from "./TrackDefinition";

// Track 01 is intentionally readable at first sight: a fast opening
// straight, an S section, a left hairpin, an uphill jump crest, and a wide
// descending forest-side return. The loop closes back at the start gate.
export const TRACK_01_CONTROL_POINTS: readonly TrackControlPoint[] = [
  { x: 0, z: 18, y: 1.1, width: 14 },
  { x: 24, z: 18, y: 1.1, width: 14 },
  { x: 37, z: 26, y: 1.35, width: 15 },
  { x: 31, z: 42, y: 1.75, width: 13.5 },
  { x: 12, z: 47, y: 1.55, width: 14 },
  { x: -8, z: 36, y: 1.3, width: 14 },
  { x: -28, z: 36, y: 1.55, width: 15 },
  { x: -42, z: 52, y: 2, width: 13.5 },
  { x: -41, z: 76, y: 2.35, width: 13.5 },
  { x: -24, z: 90, y: 2.55, width: 13 },
  { x: -6, z: 86, y: 2.2, width: 14.5 },
  { x: -8, z: 108, y: 2, width: 15 },
  { x: 5, z: 126, y: 2.35, width: 14 },
  // A pronounced crest/drop keeps the tutorial jump readable after widening
  // the hover racing envelope. The machine still leaves the surface through
  // the shared suspension query; this is not a scripted launch.
  { x: 18, z: 139, y: 4.2, width: 14 },
  { x: 30, z: 132, y: 0.8, width: 13.5 },
  { x: 40, z: 112, y: 1.2, width: 15 },
  { x: 32, z: 92, y: 0.95, width: 16 },
  { x: 16, z: 80, y: 0.8, width: 17 },
  { x: 10, z: 58, y: 0.9, width: 14.5 },
  { x: 0, z: 38, y: 1, width: 14 },
];

export const TRACK_01: RallyTrackDefinition = {
  id: "track-01",
  name: "Forest Circuit",
  controlPoints: TRACK_01_CONTROL_POINTS,
  roadWidth: 14,
  checkpoints: [0.25, 0.5, 0.75],
  startDistance: 0,
  surfaceZones: [
    { id: "forest-dirt-section", start: 0.42, end: 0.57, surface: "dirt" },
    { id: "forest-gravel-jump", start: 0.58, end: 0.7, surface: "gravel" },
  ],
  gameplayBeats: [
    { id: "forest-opening-straight", progress: 0.03, kind: "straight", label: "OPENING STRAIGHT" },
    { id: "forest-s-curve", progress: 0.16, kind: "s-curve", label: "S-CURVE" },
    { id: "forest-brake-corner", progress: 0.31, kind: "brake-corner", label: "BRAKE CORNER" },
    { id: "forest-section", progress: 0.46, kind: "forest", label: "FOREST RUN" },
    { id: "forest-jump-crest", progress: 0.63, kind: "jump", label: "JUMP CREST" },
    { id: "forest-smash-shortcut", progress: 0.76, kind: "destructible-shortcut", label: "SMASH SHORTCUT" },
    { id: "forest-finish-sprint", progress: 0.91, kind: "finish-sprint", label: "FINISH SPRINT" },
  ],
  shortcutZones: [
    { id: "shortcut-01", entryX: 20, entryZ: 76, exitX: 32, exitZ: 94, obstacleId: "shortcut-wall-01" },
  ],
  obstacles: [
    { id: "rock-01", x: 38, z: 39, radius: 2.1, kind: "rock" },
    { id: "tree-01", x: -37, z: 31, radius: 1.7, kind: "tree" },
    { id: "fence-01", x: -52, z: 112, radius: 1.5, kind: "fence", destructible: true },
    { id: "rock-02", x: 36, z: 84, radius: 2.4, kind: "rock" },
    { id: "tree-02", x: 6, z: 148, radius: 1.8, kind: "tree" },
    { id: "shortcut-wall-01", x: 23, z: 80, radius: 2.2, kind: "wall", destructible: true },
    { id: "forest-voxel-gate", progress: 0.18, lateral: 0.72, radius: 2.0, kind: "wall", destructible: true },
    { id: "forest-boost-wall", progress: 0.84, lateral: -0.68, radius: 2.0, kind: "wall", destructible: true },
  ],
  safetyBlockZones: [
    { id: "forest-brake-safety", startProgress: 0.28, endProgress: 0.36, side: "right", offset: 1.5, spacing: 2.8, blockType: "voxel-safety" },
    { id: "forest-run-safety", startProgress: 0.4, endProgress: 0.48, side: "left", offset: 1.5, spacing: 2.8, blockType: "voxel-safety" },
    { id: "forest-jump-approach-safety", startProgress: 0.68, endProgress: 0.74, side: "right", offset: 1.6, spacing: 2.9, blockType: "voxel-safety" },
  ],
  pickups: [
    { id: "forest-boost-01", progress: 0.04, lateral: -0.55 },
    { id: "forest-boost-02", progress: 0.1, lateral: 0.55 },
    { id: "forest-boost-03", progress: 0.18, lateral: -0.68 },
    { id: "forest-boost-04", progress: 0.26, lateral: 0.62 },
    { id: "forest-boost-05", progress: 0.39, lateral: -0.58 },
    { id: "forest-boost-06", progress: 0.49, lateral: 0.6 },
    { id: "forest-boost-07", progress: 0.58, lateral: -0.7 },
    { id: "forest-boost-08", progress: 0.67, lateral: 0.62 },
    { id: "forest-boost-09", progress: 0.78, lateral: -0.58 },
    { id: "forest-boost-10", progress: 0.86, lateral: 0.56 },
    { id: "forest-boost-11", progress: 0.94, lateral: -0.48 },
  ],
  scenery: { count: 72, radiusX: 38, radiusZ: 82 },
  medalTimes: { gold: 30, silver: 36, bronze: 45 },
};
