import { RALLY_CONFIG } from "./RallyConfig";
import { RallyCar } from "./RallyCar";
import { RallyTrack } from "./RallyTrack";
import type { RallyInputState, RallyPhase, RallyStats } from "./RallyTypes";

const CHECKPOINT_RADIUS = RALLY_CONFIG.race.checkpointRadius;
const COUNTDOWN_SECONDS = RALLY_CONFIG.race.countdownSeconds;

export class RallyRace {
  phase: RallyPhase = "ready";
  countdown = 0;
  lapTime = 0;
  bestLap: number | null = null;
  nextCheckpoint = 0;
  message = "STARTを押して出走";

  constructor(
    readonly track: RallyTrack,
    readonly car: RallyCar,
  ) {}

  start(): void {
    if (this.phase === "countdown" || this.phase === "racing") return;
    this.car.reset();
    this.phase = "countdown";
    this.countdown = COUNTDOWN_SECONDS;
    this.lapTime = 0;
    this.nextCheckpoint = 0;
    this.message = "READY";
  }

  reset(): void {
    this.car.reset();
    this.phase = "ready";
    this.countdown = 0;
    this.lapTime = 0;
    this.nextCheckpoint = 0;
    this.message = "STARTを押して出走";
  }

  update(input: RallyInputState, deltaSeconds: number): void {
    const delta = Math.min(0.05, Math.max(0, deltaSeconds));
    if (this.phase === "countdown") {
      this.countdown = Math.max(0, this.countdown - delta);
      this.car.update(input, delta, false);
      if (this.countdown <= 0) {
        this.phase = "racing";
        this.lapTime = 0;
        this.message = "GO!";
      } else if (this.countdown < 1) {
        this.message = "GO!";
      } else {
        this.message = String(Math.ceil(this.countdown));
      }
      return;
    }

    const active = this.phase === "racing";
    this.car.update(input, delta, active);
    if (!active) return;

    this.lapTime += delta;
    const next = this.track.sampleCheckpoint(this.nextCheckpoint);
    const distanceToNext = Math.hypot(this.car.position.x - next.x, this.car.position.z - next.z);
    if (distanceToNext <= CHECKPOINT_RADIUS) {
      if (this.nextCheckpoint < this.track.checkpoints.length) {
        this.nextCheckpoint += 1;
        this.message = `CHECKPOINT ${this.nextCheckpoint}/${this.track.checkpoints.length}`;
      } else if (this.lapTime > RALLY_CONFIG.race.minimumLapSeconds) {
        this.phase = "finished";
        this.bestLap = this.bestLap === null ? this.lapTime : Math.min(this.bestLap, this.lapTime);
        this.message = "GOAL! 1周クリア";
      }
    }
  }

  stats(renderer: "webgl" | "canvas3d"): RallyStats {
    return {
      phase: this.phase,
      countdown: this.countdown,
      lapTime: this.lapTime,
      bestLap: this.bestLap,
      speedKph: Math.round(Math.abs(this.car.speed) * 3.6),
      checkpoint: this.nextCheckpoint,
      totalCheckpoints: this.track.checkpoints.length,
      message: this.message,
      grounded: this.car.grounded,
      vehicle: this.car.snapshot(),
      renderer,
    };
  }
}

export const RALLY_RACE_CONSTANTS = {
  checkpointRadius: CHECKPOINT_RADIUS,
  countdownSeconds: COUNTDOWN_SECONDS,
};
