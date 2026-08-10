import type { RallyUpcomingTurn } from "./RallyTrack";
import { evaluateRallySteeringAssist, type RallySteeringAssistMode, type RallySteeringAssistOutput } from "./RallySteeringAssist";

export interface RallyRoadAssistInput {
  playerSteer: number;
  throttle: number;
  lateralDistance: number;
  predictedLateralDistance?: number;
  roadHalfWidth: number;
  vehicleHalfWidth: number;
  heading: number;
  trackHeading: number;
  predictedTrackHeading?: number;
  speed: number;
  forwardVelocity: number;
  lateralVelocity: number;
  upcomingTurn: RallyUpcomingTurn;
  shortcutIntent?: boolean;
  intentionalOffRoad?: boolean;
  drifting?: boolean;
  grounded?: boolean;
  boostActive?: boolean;
  boostSmashIntent?: boolean;
  roadRecovery?: boolean;
  mobileArcade?: boolean;
  mode?: RallySteeringAssistMode;
  maxSpeed?: number;
}

export interface RallyRoadAssistResult extends RallySteeringAssistOutput {
  /** 0 at the free center line, 1 at the safe envelope edge. */
  edgePressure: number;
  /** Remaining lateral velocity multiplier per 1/60 simulation step. */
  lateralVelocityScale: number;
  /** Auto throttle multiplier. A straight remains at 1. */
  autoThrottleScale: number;
  /** Small virtual brake used only when entering a corner too fast. */
  virtualBrake: number;
  recoveryStrength: number;
  upcomingTurnStrength: number;
  upcomingTurnDirection: number;
  recommendedSpeed: number;
}

const CENTER_FREE_RATIO = 0.52;
const EDGE_FULL_RATIO = 1;
const ROAD_ASSIST_MARGIN = 0.25;
const NORMAL_LATERAL_DAMPING = 0.9;
const STRONG_LATERAL_DAMPING = 1.55;
const DRIFT_LATERAL_FACTOR = 0.68;
const SHORTCUT_LATERAL_FACTOR = 0.38;
const BOOST_LATERAL_FACTOR = 0.78;

function clamp(value: number, minimum = 0, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, Number.isFinite(value) ? value : 0));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  const amount = clamp((value - edge0) / Math.max(0.0001, edge1 - edge0));
  return amount * amount * (3 - 2 * amount);
}

function finite(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function safeLaneHalfWidth(roadHalfWidth: number, vehicleHalfWidth: number): number {
  return Math.max(0.5, finite(roadHalfWidth, 1) - Math.max(0, finite(vehicleHalfWidth, 0.9)) - ROAD_ASSIST_MARGIN);
}

export function roadEdgePressure(
  lateralDistance: number,
  roadHalfWidth: number,
  vehicleHalfWidth: number,
  predictedLateralDistance = lateralDistance,
): number {
  const safeHalfWidth = safeLaneHalfWidth(roadHalfWidth, vehicleHalfWidth);
  const currentRatio = Math.abs(finite(lateralDistance, 0)) / safeHalfWidth;
  const predictedRatio = Math.abs(finite(predictedLateralDistance, lateralDistance)) / safeHalfWidth;
  return smoothstep(CENTER_FREE_RATIO, EDGE_FULL_RATIO, Math.max(currentRatio, predictedRatio));
}

export function neutralRallyRoadAssist(playerSteer: number, turn: RallyUpcomingTurn): RallyRoadAssistResult {
  return {
    assistSteer: 0,
    finalSteer: playerSteer,
    assistStrength: 0,
    playerSteerScale: 1,
    edgePressure: 0,
    lateralVelocityScale: 1,
    autoThrottleScale: 1,
    virtualBrake: 0,
    recoveryStrength: 0,
    upcomingTurnStrength: turn.strength,
    upcomingTurnDirection: turn.direction,
    recommendedSpeed: turn.recommendedSpeed,
  };
}

/**
 * Shared player-only mobile driving assistance. It never moves the car or
 * writes renderer state; it produces bounded inputs for the fixed simulation.
 */
export function evaluateRallyRoadAssist(input: RallyRoadAssistInput): RallyRoadAssistResult {
  const mode = input.mode ?? "normal";
  const turn = input.upcomingTurn;
  if (mode === "off") return neutralRallyRoadAssist(finite(input.playerSteer, 0), turn);

  const predictedLateral = finite(input.predictedLateralDistance, input.lateralDistance);
  const edgePressure = roadEdgePressure(
    input.lateralDistance,
    input.roadHalfWidth,
    input.vehicleHalfWidth,
    predictedLateral,
  );
  const side = Math.sign(predictedLateral || input.lateralDistance);
  const outwardLateral = side !== 0 && side * finite(input.lateralVelocity, 0) > 0.08;
  const shortcutFactor = input.shortcutIntent ? SHORTCUT_LATERAL_FACTOR : 1;
  const driftFactor = input.drifting ? DRIFT_LATERAL_FACTOR : 1;
  const boostFactor = input.boostActive ? BOOST_LATERAL_FACTOR : 1;
  const recoveryStrength = edgePressure * (outwardLateral ? 1 : 0.48);
  const dampingRate = mode === "strong" ? STRONG_LATERAL_DAMPING : NORMAL_LATERAL_DAMPING;
  const damping = dampingRate * recoveryStrength * shortcutFactor * driftFactor * boostFactor;
  // This is intentionally a per-fixed-step scale so applying it in RallyCar
  // stays deterministic at 30/60/120Hz render cadences.
  const lateralVelocityScale = outwardLateral ? Math.exp(-damping / 60) : 1;

  const steeringInput: RallySteeringAssistOutput = evaluateRallySteeringAssist({
    playerSteer: finite(input.playerSteer, 0),
    lateralDistance: input.lateralDistance,
    predictedLateralDistance: predictedLateral,
    roadHalfWidth: safeLaneHalfWidth(input.roadHalfWidth, input.vehicleHalfWidth),
    heading: input.heading,
    trackHeading: input.trackHeading,
    predictedTrackHeading: input.predictedTrackHeading,
    speed: input.speed,
    forwardVelocity: input.forwardVelocity,
    shortcutIntent: input.shortcutIntent,
    intentionalOffRoad: input.intentionalOffRoad,
    drifting: input.drifting,
    boostActive: input.boostActive,
    boostSmashIntent: input.boostSmashIntent,
    mode,
  });

  const maxSpeed = Math.max(1, finite(input.maxSpeed, 28));
  const turnStrength = clamp(turn.strength);
  const speed = Math.abs(finite(input.speed, input.forwardVelocity));
  const recommendedSpeed = Math.max(maxSpeed * 0.56, Math.min(maxSpeed, finite(turn.recommendedSpeed, maxSpeed)));
  const speedExcess = clamp((speed - recommendedSpeed) / Math.max(4, maxSpeed - recommendedSpeed));
  const cornerPressure = smoothstep(0.14, 0.72, turnStrength);
  const boostActive = input.boostActive === true;
  const mobileThrottle = input.mobileArcade !== false && finite(input.throttle, 0) > 0.5;
  const recoveryThrottleFactor = input.roadRecovery ? 0.96 : 1;
  const autoThrottleScale = mobileThrottle
    ? Math.max(boostActive ? 0.9 : 0.62, 1 - speedExcess * cornerPressure * (boostActive ? 0.12 : 0.48)) * recoveryThrottleFactor
    : 1;
  const virtualBrake = mobileThrottle && !boostActive && !input.roadRecovery
    ? Math.min(0.2, speedExcess * cornerPressure * 0.2)
    : 0;

  return {
    ...steeringInput,
    edgePressure,
    lateralVelocityScale,
    autoThrottleScale,
    virtualBrake,
    recoveryStrength,
    upcomingTurnStrength: turnStrength,
    upcomingTurnDirection: turn.direction,
    recommendedSpeed,
  };
}

export const RALLY_ROAD_ASSIST_CONSTANTS = {
  centerFreeRatio: CENTER_FREE_RATIO,
  edgeFullRatio: EDGE_FULL_RATIO,
  roadAssistMargin: ROAD_ASSIST_MARGIN,
  normalLateralDamping: NORMAL_LATERAL_DAMPING,
  strongLateralDamping: STRONG_LATERAL_DAMPING,
  autoDriftCornerThreshold: 0.18,
  smartThrottleCornerThreshold: 0.14,
};
