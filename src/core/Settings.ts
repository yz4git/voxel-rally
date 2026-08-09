/**
 * Shared voxel foundation settings retained for the later destructible-track
 * phase. Vehicle and race tuning lives in the rally modules instead.
 */
export const GAME_CONFIG = {
  rendering: {
    rebuildsPerFrame: 2,
  },
  world: {
    width: 48,
    height: 28,
    depth: 40,
    chunkSize: 16,
  },
  destruction: {
    blastRadius: 2.4,
    maxBlastVoxels: 40,
  },
  player: {
    spawn: { x: 24.5, y: 9.7, z: 6.5 },
  },
  goal: {
    position: { x: 24.5, y: 9.6, z: 34.5 },
  },
} as const;
