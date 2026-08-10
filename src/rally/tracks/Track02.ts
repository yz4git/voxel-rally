import type { RallyTrackDefinition, TrackControlPoint } from "./TrackDefinition";

export const TRACK_02_CONTROL_POINTS: readonly TrackControlPoint[] = [
  { x: 0, z: 12, y: 1, width: 8.5 },
  { x: 21, z: 15, y: 2.2, width: 8 },
  { x: 34, z: 29, y: 3.8, width: 7.2 },
  { x: 31, z: 47, y: 5.2, width: 6.8 },
  { x: 13, z: 58, y: 5.8, width: 7 },
  { x: -10, z: 58, y: 6.1, width: 6.7 },
  { x: -30, z: 48, y: 6.5, width: 6.4 },
  { x: -41, z: 31, y: 6.9, width: 6.5 },
  { x: -34, z: 13, y: 7.3, width: 6.8 },
  { x: -12, z: 4, y: 7.8, width: 7.2 },
  { x: 12, z: 7, y: 7.5, width: 7.4 },
  { x: 31, z: 20, y: 6.9, width: 6.8 },
  { x: 40, z: 40, y: 5.8, width: 6.5 },
  { x: 37, z: 64, y: 4.2, width: 7 },
  { x: 19, z: 82, y: 3.4, width: 7.5 },
  { x: -5, z: 89, y: 2.6, width: 7.8 },
  { x: -28, z: 81, y: 1.8, width: 7.2 },
  { x: -43, z: 64, y: 1.2, width: 7 },
  { x: -47, z: 43, y: 0.8, width: 7.5 },
  { x: -35, z: 23, y: 0.7, width: 8 },
  { x: -16, z: 13, y: 0.8, width: 8.5 },
];

export const TRACK_02: RallyTrackDefinition = {
  id: "track-02",
  name: "Mountain Pass",
  controlPoints: TRACK_02_CONTROL_POINTS,
  roadWidth: 7.2,
  checkpoints: [0.23, 0.49, 0.74],
  startDistance: 0,
  surfaceZones: [
    { id: "mountain-dirt-up", start: 0.24, end: 0.42, surface: "dirt" },
    { id: "mountain-rock-down", start: 0.67, end: 0.81, surface: "rock" },
  ],
  gameplayBeats: [
    { id: "mountain-opening-climb", progress: 0.04, kind: "straight", label: "OPENING CLIMB" },
    { id: "mountain-risk-shortcut", progress: 0.14, kind: "destructible-shortcut", label: "RISK SHORTCUT" },
    { id: "mountain-hairpin-one", progress: 0.28, kind: "hairpin", label: "HAIRPIN 1" },
    { id: "mountain-hairpin-two", progress: 0.44, kind: "hairpin", label: "HAIRPIN 2" },
    { id: "mountain-crest-jump", progress: 0.58, kind: "jump", label: "CREST JUMP" },
    { id: "mountain-rock-tunnel", progress: 0.7, kind: "rock-tunnel", label: "ROCK TUNNEL" },
    { id: "mountain-long-descent", progress: 0.82, kind: "descent", label: "LONG DESCENT" },
    { id: "mountain-finish-run", progress: 0.94, kind: "finish-sprint", label: "FINISH RUN" },
  ],
  environmentVariant: "sunset",
  shortcutZones: [
    { id: "mountain-shortcut", entryX: 25, entryZ: 50, exitX: 8, exitZ: 67, obstacleId: "mountain-wall-01" },
  ],
  obstacles: [
    { id: "mountain-rock-01", x: 28, z: 41, radius: 2.1, kind: "rock" },
    { id: "mountain-rock-02", x: -35, z: 29, radius: 1.8, kind: "rock" },
    { id: "mountain-barrier-01", x: 36, z: 68, radius: 1.4, kind: "barrier" },
    { id: "mountain-wall-01", x: 18, z: 57, radius: 2.1, kind: "wall", destructible: true },
  ],
  safetyBlockZones: [
    { id: "mountain-hairpin-safety", startProgress: 0.3, endProgress: 0.31, side: "left", offset: 2.4, spacing: 3.1, blockType: "voxel-safety" },
  ],
  scenery: { count: 64, radiusX: 34, radiusZ: 72 },
  medalTimes: { gold: 38, silver: 47, bronze: 60 },
};
