import type { RallyStats } from "./RallyTypes";
import type { RallyVehicleId } from "./VehicleDefinition";
import type { RallySettings } from "./RallySettings";

export interface RallyDemoHandle {
  startRace(): void;
  resetRace(): void;
  setSteering(value: number | null): void;
  setThrottle(active: boolean): void;
  setBrake(active: boolean): void;
  setGhostEnabled(enabled: boolean): void;
  pause(): void;
  resume(): void;
  setVehicleClass(id: RallyVehicleId): void;
  setSettings(settings: RallySettings): void;
  getStats(): RallyStats;
  dispose(): void;
}
