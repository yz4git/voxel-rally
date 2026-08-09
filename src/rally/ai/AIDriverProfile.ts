export interface AIDriverProfile {
  id: "easy" | "normal" | "hard";
  lookAhead: number;
  targetSpeed: number;
  steerGain: number;
  lateralGain: number;
  brakingMargin: number;
  obstacleLookAhead: number;
}

export const RALLY_AI_PROFILES: Readonly<Record<AIDriverProfile["id"], AIDriverProfile>> = {
  easy: {
    id: "easy",
    lookAhead: 8,
    targetSpeed: 19,
    steerGain: 1.7,
    lateralGain: 0.07,
    brakingMargin: 3.5,
    obstacleLookAhead: 10,
  },
  normal: {
    id: "normal",
    lookAhead: 11,
    targetSpeed: 23,
    steerGain: 2.05,
    lateralGain: 0.09,
    brakingMargin: 2.5,
    obstacleLookAhead: 13,
  },
  hard: {
    id: "hard",
    lookAhead: 14,
    targetSpeed: 26,
    steerGain: 2.35,
    lateralGain: 0.11,
    brakingMargin: 1.8,
    obstacleLookAhead: 16,
  },
};
