import type { RallyTrackQuery } from "./RallyTrack";

export type RallySteeringAssistMode = "off" | "normal" | "strong";

export interface RallySteeringAssistInput {
  playerSteer: number;
  lateralDistance: number;
  roadHalfWidth: number;
  heading: number;
  trackHeading: number;
  speed: number;
  forwardVelocity: number;
  predictedLateralDistance?: number;
  predictedTrackHeading?: number;
  shortcutIntent?: boolean;
  intentionalOffRoad?: boolean;
  drifting?: boolean;
  boostActive?: boolean;
  boostSmashIntent?: boolean;
  mode?: RallySteeringAssistMode;
}

export interface RallySteeringAssistOutput {
  assistSteer: number;
  finalSteer: number;
  assistStrength: number;
}

const CENTER_FREE_RATIO = 0.65;
const EDGE_FULL_RATIO = 0.96;
const NORMAL_MAX_STRENGTH = 0.58;
const STRONG_MAX_STRENGTH = 0.78;
const MIN_SPEED = 2.5;

function clamp(value: number, minimum = -1, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, Number.isFinite(value) ? value : 0));
}

function smoothstep(edge0: number, edge1: number, value: number): number {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const amount = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return amount * amount * (3 - 2 * amount);
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

function finite(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Additive, renderer-independent lane protection for the player car.
 *
 * The center of the road stays free so the driver can choose an inside,
 * middle, or outside line. The correction only grows near the boundary and
 * is reduced when the player is deliberately taking a shortcut or drifting.
 */
export function evaluateRallySteeringAssist(input: RallySteeringAssistInput): RallySteeringAssistOutput {
  const playerSteer = clamp(input.playerSteer);
  const mode = input.mode ?? "normal";
  if (mode === "off") return { assistSteer: 0, finalSteer: playerSteer, assistStrength: 0 };

  const roadHalfWidth = Math.max(0.1, finite(input.roadHalfWidth, 1));
  const lateralDistance = finite(input.predictedLateralDistance, finite(input.lateralDistance, 0));
  const lateralRatio = Math.abs(lateralDistance) / roadHalfWidth;
  if (Math.abs(finite(input.speed, input.forwardVelocity)) < MIN_SPEED && lateralRatio < 1) {
    return { assistSteer: 0, finalSteer: playerSteer, assistStrength: 0 };
  }

  const edgePressure = smoothstep(CENTER_FREE_RATIO, EDGE_FULL_RATIO, lateralRatio);
  if (edgePressure <= 0) return { assistSteer: 0, finalSteer: playerSteer, assistStrength: 0 };

  const side = lateralDistance === 0 ? 0 : Math.sign(lateralDistance);
  const correctionDirection = side === 0 ? 0 : -side;
  const headingError = wrapAngle(
    finite(input.predictedTrackHeading, finite(input.trackHeading, 0)) - finite(input.heading, 0),
  );
  // Positive outwardHeading means the car is pointing farther toward the
  // current road edge; negative means the player's own steering is already
  // bringing it back in.
  const outwardHeading = side === 0 ? 0 : -side * headingError;
  const headingPressure = clamp(outwardHeading / 0.42, -1, 1);
  const directionalPressure = clamp(edgePressure + headingPressure * 0.28, 0, 1);
  const maximumStrength = mode === "strong" ? STRONG_MAX_STRENGTH : NORMAL_MAX_STRENGTH;
  let assistStrength = maximumStrength * directionalPressure;

  if (input.drifting) assistStrength *= 0.68;
  if (input.shortcutIntent) assistStrength *= 0.28;
  if (input.intentionalOffRoad) assistStrength *= 0.58;
  if (input.boostSmashIntent) assistStrength *= 0.24;
  // A stopped car should not receive a surprising steering snap, but a moving
  // car may still be gently protected before it leaves the road.
  if (Math.abs(finite(input.forwardVelocity, 0)) < MIN_SPEED) assistStrength *= 0.35;

  const assistSteer = clamp(correctionDirection * assistStrength);
  return {
    assistSteer,
    finalSteer: clamp(playerSteer + assistSteer),
    assistStrength: Math.abs(assistSteer),
  };
}

/** Build the future sample used by RallyRace without putting renderer state in the rule. */
export function predictedTrackQuery(
  trackQuery: RallyTrackQuery,
  queryAt: (x: number, z: number, hintSegment?: number) => RallyTrackQuery,
  positionX: number,
  positionZ: number,
  velocityX: number,
  velocityZ: number,
  boostActive: boolean,
): RallyTrackQuery {
  const lookAheadTime = boostActive ? 0.5 : 0.35;
  return queryAt(
    positionX + finite(velocityX, 0) * lookAheadTime,
    positionZ + finite(velocityZ, 0) * lookAheadTime,
    trackQuery.segmentIndex,
  );
}

export const RALLY_STEERING_ASSIST_CONSTANTS = {
  centerFreeRatio: CENTER_FREE_RATIO,
  edgeFullRatio: EDGE_FULL_RATIO,
  normalMaxStrength: NORMAL_MAX_STRENGTH,
  strongMaxStrength: STRONG_MAX_STRENGTH,
  minSpeed: MIN_SPEED,
  normalLookAheadSeconds: 0.35,
  boostLookAheadSeconds: 0.5,
};
