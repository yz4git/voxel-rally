export type RallyVehicleId = "compact" | "muscle" | "buggy";

export interface RallyVehicleDefinition {
  id: RallyVehicleId;
  name: string;
  accelerationRatio: number;
  maxSpeed: number;
  handling: number;
  offRoadSpeedRatio: number;
  jumpControl: number;
  weight: number;
  collisionBreakPower: number;
  bodyColor: number;
  accentColor: number;
  glassColor: number;
}

export const RALLY_VEHICLES: Readonly<Record<RallyVehicleId, RallyVehicleDefinition>> = {
  compact: {
    id: "compact",
    name: "Rally Compact",
    accelerationRatio: 1.08,
    maxSpeed: 26,
    handling: 1.05,
    offRoadSpeedRatio: 0.65,
    jumpControl: 1,
    weight: 0.9,
    collisionBreakPower: 0.86,
    bodyColor: 0xe85d4a,
    accentColor: 0xffcf57,
    glassColor: 0x79d9e6,
  },
  muscle: {
    id: "muscle",
    name: "Rally Muscle",
    accelerationRatio: 0.95,
    maxSpeed: 31,
    handling: 0.82,
    offRoadSpeedRatio: 0.56,
    jumpControl: 0.86,
    weight: 1.35,
    collisionBreakPower: 1.38,
    bodyColor: 0x7866e8,
    accentColor: 0xff9c62,
    glassColor: 0xb5a9ff,
  },
  buggy: {
    id: "buggy",
    name: "Rally Buggy",
    accelerationRatio: 1,
    maxSpeed: 27,
    handling: 0.94,
    offRoadSpeedRatio: 0.88,
    jumpControl: 1.24,
    weight: 0.75,
    collisionBreakPower: 0.76,
    bodyColor: 0x36b98b,
    accentColor: 0xffe070,
    glassColor: 0x9bf5db,
  },
};

export function getRallyVehicleDefinition(id: string): RallyVehicleDefinition {
  return RALLY_VEHICLES[id as RallyVehicleId] ?? RALLY_VEHICLES.compact;
}
