import { RALLY_CONFIG } from "./RallyConfig";
import { RallyCar } from "./RallyCar";
import { RallyTrack } from "./RallyTrack";
import type { RallyInputState, RallyPhase, RallyStats } from "./RallyTypes";

const COUNTDOWN_SECONDS = RALLY_CONFIG.race.countdownSeconds;

export class RallyRace {
  phase: RallyPhase = "ready";
  countdown = 0;
  lapTime = 0;
  bestLap: number | null = null;
  nextCheckpoint = 0;
  message = "STARTを押して出走";
  progress = 0;
  wrongWay = false;
  missedCheckpoint = false;
  private previousX = 0;
  private previousZ = 0;
  private progressSegmentHint = 0;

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
    this.progress = 0;
    this.wrongWay = false;
    this.missedCheckpoint = false;
    this.previousX = this.car.position.x;
    this.previousZ = this.car.position.z;
    this.progressSegmentHint = 0;
    this.message = "READY";
  }

  reset(): void {
    this.car.reset();
    this.phase = "ready";
    this.countdown = 0;
    this.lapTime = 0;
    this.nextCheckpoint = 0;
    this.progress = 0;
    this.wrongWay = false;
    this.missedCheckpoint = false;
    this.previousX = this.car.position.x;
    this.previousZ = this.car.position.z;
    this.progressSegmentHint = 0;
    this.message = "STARTを押して出走";
  }

  update(input: RallyInputState, deltaSeconds: number): void {
    const delta = Math.min(0.05, Math.max(0, deltaSeconds));
    if (this.phase === "countdown") {
      this.countdown = Math.max(0, this.countdown - delta);
      this.car.update(input, delta, false);
      this.rememberVehiclePosition();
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
    const previousX = this.previousX;
    const previousZ = this.previousZ;
    this.car.update(input, delta, active);
    if (!active) return;

    this.lapTime += delta;
    const query = this.track.queryAt(this.car.position.x, this.car.position.z, this.progressSegmentHint);
    this.progress = query.progress;
    this.progressSegmentHint = query.segmentIndex;
    const signedVelocity = this.car.velocity.x * query.tangentX + this.car.velocity.z * query.tangentZ;
    this.wrongWay = Math.abs(this.car.speed) > RALLY_CONFIG.race.wrongWaySpeed && signedVelocity < -1;
    const next = this.track.sampleCheckpoint(this.nextCheckpoint);
    const crossing = this.crossedGate(previousX, previousZ, this.car.position.x, this.car.position.z, next);
    if (crossing.crossed) {
      if (!crossing.forward) {
        this.missedCheckpoint = true;
        this.message = "MISS CHECKPOINT";
      } else if (this.nextCheckpoint < this.track.checkpoints.length) {
        this.nextCheckpoint += 1;
        this.missedCheckpoint = false;
        this.message = `CHECKPOINT ${this.nextCheckpoint}/${this.track.checkpoints.length}`;
      } else if (this.lapTime > RALLY_CONFIG.race.minimumLapSeconds) {
        this.phase = "finished";
        this.bestLap = this.bestLap === null ? this.lapTime : Math.min(this.bestLap, this.lapTime);
        this.message = "GOAL! 1周クリア";
      }
    }
    if (this.wrongWay && this.phase === "racing") {
      this.message = "WRONG WAY";
    }
    this.rememberVehiclePosition();
  }

  private crossedGate(
    previousX: number,
    previousZ: number,
    currentX: number,
    currentZ: number,
    gate: ReturnType<RallyTrack["sampleCheckpoint"]>,
  ): { crossed: boolean; forward: boolean } {
    const previousSide = (previousX - gate.x) * gate.tangentX + (previousZ - gate.z) * gate.tangentZ;
    const currentSide = (currentX - gate.x) * gate.tangentX + (currentZ - gate.z) * gate.tangentZ;
    const crossed = (previousSide < 0 && currentSide >= 0) || (previousSide > 0 && currentSide <= 0);
    if (!crossed) return { crossed: false, forward: false };
    const sideX = -gate.tangentZ;
    const sideZ = gate.tangentX;
    const lateral = (currentX - gate.x) * sideX + (currentZ - gate.z) * sideZ;
    if (Math.abs(lateral) > gate.roadWidth * RALLY_CONFIG.race.gateLateralTolerance) {
      return { crossed: false, forward: false };
    }
    return { crossed: true, forward: previousSide < currentSide };
  }

  private rememberVehiclePosition(): void {
    this.previousX = this.car.position.x;
    this.previousZ = this.car.position.z;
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
      progress: this.progress,
      wrongWay: this.wrongWay,
      missedCheckpoint: this.missedCheckpoint,
      message: this.message,
      grounded: this.car.grounded,
      vehicle: this.car.snapshot(),
      renderer,
    };
  }
}

export const RALLY_RACE_CONSTANTS = {
  countdownSeconds: COUNTDOWN_SECONDS,
};
