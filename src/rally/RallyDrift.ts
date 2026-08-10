import type { RallySurface } from "./RallyTypes";

export type RallyDriftGrade = "NONE" | "DRIFT" | "GOOD DRIFT" | "GREAT DRIFT";

export interface RallyDriftInput {
  speed: number;
  slipAngle: number;
  steer: number;
  duration: number;
  surface: RallySurface;
  grounded: boolean;
}

export interface RallyDriftEvaluation {
  eligible: boolean;
  grade: RallyDriftGrade;
  quality: number;
  scorePerSecond: number;
  energyPerSecond: number;
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

export function evaluateRallyDrift(input: RallyDriftInput): RallyDriftEvaluation {
  const speed = Math.abs(input.speed);
  const slip = Math.abs(input.slipAngle);
  const eligible = input.grounded && speed >= 7.5 && Math.abs(input.steer) >= 0.1 && slip >= 0.06;
  if (!eligible) return { eligible: false, grade: "NONE", quality: 0, scorePerSecond: 0, energyPerSecond: 0 };
  const speedQuality = clamp((speed - 7.5) / 14, 0, 1);
  const slipQuality = clamp((slip - 0.06) / 0.45, 0, 1);
  const controlQuality = clamp(Math.abs(input.steer), 0, 1);
  const surfacePenalty = input.surface === "grass" || input.surface === "mud" ? 0.72 : input.surface === "gravel" ? 0.88 : 1;
  const quality = clamp((speedQuality * 0.34 + slipQuality * 0.44 + controlQuality * 0.22) * surfacePenalty, 0, 1);
  const grade: RallyDriftGrade = input.duration >= 0.55 && quality >= 0.72
    ? "GREAT DRIFT"
    : input.duration >= 0.28 && quality >= 0.42
      ? "GOOD DRIFT"
      : "DRIFT";
  return {
    eligible: true,
    grade,
    quality,
    scorePerSecond: (0.6 + quality * 1.8) * surfacePenalty,
    energyPerSecond: (0.012 + quality * 0.028) * surfacePenalty,
  };
}
