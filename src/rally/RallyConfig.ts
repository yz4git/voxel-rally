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
    aerodynamicDrag: 0.012,
    offRoadSpeedRatio: 0.62,
    offRoadDrag: 3.2,
    lateralGrip: 8.5,
    offRoadLateralGrip: 4.8,
    steeringRateLowSpeed: 2.1,
    steeringRateHighSpeed: 0.92,
    steeringSlipForce: 0.14,
    reverseAcceleration: 7.5,
  },
  race: {
    checkpointRadius: 8.2,
    countdownSeconds: 3.2,
    minimumLapSeconds: 5,
  },
} as const;

export type RallyConfig = typeof RALLY_CONFIG;
