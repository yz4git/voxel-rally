import type { RallyStats } from "./RallyTypes";

export interface RallyDemoHandle {
  startRace(): void;
  resetRace(): void;
  setSteering(value: number | null): void;
  setThrottle(active: boolean): void;
  setBrake(active: boolean): void;
  setGhostEnabled(enabled: boolean): void;
  pause(): void;
  resume(): void;
  getStats(): RallyStats;
  dispose(): void;
}
