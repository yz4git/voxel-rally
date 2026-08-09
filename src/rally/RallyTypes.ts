export type RallyPhase = "ready" | "countdown" | "racing" | "finished";

export interface RallyInputState {
  throttle: number;
  brake: number;
  steer: number;
}

export interface RallyVehicleSnapshot {
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  lateralSpeed: number;
  slipAngle: number;
  drifting: boolean;
  groundedRatio: number;
  airborne: boolean;
  collisionImpact: number;
  grounded: boolean;
}

export interface RallyStats {
  phase: RallyPhase;
  countdown: number;
  lapTime: number;
  bestLap: number | null;
  speedKph: number;
  checkpoint: number;
  totalCheckpoints: number;
  progress: number;
  wrongWay: boolean;
  missedCheckpoint: boolean;
  message: string;
  grounded: boolean;
  vehicle: RallyVehicleSnapshot;
  renderer: "webgl" | "canvas3d";
}
