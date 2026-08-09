export interface TrackControlPoint {
  x: number;
  z: number;
  y: number;
  width: number;
}

// Track 01 is intentionally readable at first sight: a fast opening
// straight, an S section, a left hairpin, an uphill jump crest, and a wide
// descending forest-side return. The loop closes back at the start gate.
export const TRACK_01_DEFINITION: readonly TrackControlPoint[] = [
  { x: 0, z: 18, y: 1.1, width: 10 },
  { x: 24, z: 18, y: 1.1, width: 10 },
  { x: 37, z: 26, y: 1.35, width: 9.5 },
  { x: 31, z: 42, y: 1.75, width: 9 },
  { x: 12, z: 47, y: 1.55, width: 10 },
  { x: -8, z: 36, y: 1.3, width: 10 },
  { x: -28, z: 36, y: 1.55, width: 9.5 },
  { x: -42, z: 52, y: 2, width: 9 },
  { x: -41, z: 76, y: 2.35, width: 9 },
  { x: -24, z: 90, y: 2.55, width: 8.8 },
  { x: -6, z: 86, y: 2.2, width: 9.5 },
  { x: -8, z: 108, y: 2, width: 10 },
  { x: 5, z: 126, y: 2.35, width: 9 },
  { x: 18, z: 139, y: 3, width: 9 },
  { x: 30, z: 132, y: 1.45, width: 9 },
  { x: 40, z: 112, y: 1.2, width: 10 },
  { x: 32, z: 92, y: 0.95, width: 11 },
  { x: 16, z: 80, y: 0.8, width: 12 },
  { x: 10, z: 58, y: 0.9, width: 10 },
  { x: 0, z: 38, y: 1, width: 10 },
];
