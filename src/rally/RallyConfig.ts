export const RALLY_CONFIG = {
  track: {
    segments: 192,
    width: 9,
    radiusX: 28,
    radiusZ: 52,
    centerZ: 70,
    terrainStep: 4,
    terrainMinX: -60,
    terrainMaxX: 60,
    terrainMinZ: -34,
    terrainMaxZ: 186,
  },
  vehicle: {
    maxSpeed: 28,
    reverseSpeed: 7,
    height: 0.62,
    acceleration: 17.5,
    brakeAcceleration: 30,
    poweredRollingResistance: 0.55,
    coastingRollingResistance: 2.8,
    offRoadSpeedRatio: 0.62,
    offRoadDrag: 3.2,
  },
  race: {
    checkpointRadius: 8.2,
    countdownSeconds: 3.2,
    minimumLapSeconds: 5,
  },
} as const;

export type RallyConfig = typeof RALLY_CONFIG;
