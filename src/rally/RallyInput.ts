import type { RallyInputState } from "./RallyTypes";

export type RallySteeringDirection = "normal" | "inverted";

export interface RallyInputCallbacks {
  onCameraMove: (deltaX: number, deltaY: number) => void;
}

const CONTROL_CODES = new Set([
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyE",
  "Space",
]);

const STEERING_DEAD_ZONE = 0.08;
const STEERING_RESPONSE = 12;
const DEFAULT_INPUT_DELTA = 1 / 60;

function clamp(value: number, minimum = -1, maximum = 1): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function applyDeadZone(value: number): number {
  const magnitude = Math.abs(value);
  if (magnitude <= STEERING_DEAD_ZONE) return 0;
  const remapped = (magnitude - STEERING_DEAD_ZONE) / (1 - STEERING_DEAD_ZONE);
  return Math.sign(value) * clamp(remapped);
}

function approach(current: number, target: number, amount: number): number {
  if (current < target) return Math.min(target, current + amount);
  return Math.max(target, current - amount);
}

export function invertSteering(value: number): number {
  if (value === 0) return 0;
  return Math.max(-1, Math.min(1, -value));
}

export class RallyInput {
  private readonly keys = new Set<string>();
  private windowTarget: Window | null = null;
  private surface: HTMLElement | null = null;
  private cameraPointerId: number | null = null;
  private cameraPointerX = 0;
  private cameraPointerY = 0;
  private manualSteer: number | null = null;
  private smoothedSteer = 0;
  private manualThrottle = false;
  private manualBrake = false;
  private manualBoost = false;
  private steeringDirection: RallySteeringDirection = "inverted";
  private steeringSensitivity = 1;

  constructor(private readonly callbacks: RallyInputCallbacks) {}

  attach(windowTarget: Window, surface: HTMLElement): void {
    this.windowTarget = windowTarget;
    this.surface = surface;
    windowTarget.addEventListener("keydown", this.handleKeyDown);
    windowTarget.addEventListener("keyup", this.handleKeyUp);
    windowTarget.addEventListener("blur", this.clear);
    surface.addEventListener("pointerdown", this.handlePointerDown, { passive: false });
    surface.addEventListener("pointermove", this.handlePointerMove, { passive: false });
    surface.addEventListener("pointerup", this.handlePointerUp, { passive: false });
    surface.addEventListener("pointercancel", this.handlePointerUp, { passive: false });
  }

  detach(): void {
    this.windowTarget?.removeEventListener("keydown", this.handleKeyDown);
    this.windowTarget?.removeEventListener("keyup", this.handleKeyUp);
    this.windowTarget?.removeEventListener("blur", this.clear);
    this.surface?.removeEventListener("pointerdown", this.handlePointerDown);
    this.surface?.removeEventListener("pointermove", this.handlePointerMove);
    this.surface?.removeEventListener("pointerup", this.handlePointerUp);
    this.surface?.removeEventListener("pointercancel", this.handlePointerUp);
    this.clear();
    this.windowTarget = null;
    this.surface = null;
  }

  snapshot(deltaSeconds = DEFAULT_INPUT_DELTA): RallyInputState {
    const keyboardSteer = (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0)
      - (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0);
    const keyboardThrottle = this.keys.has("KeyW") || this.keys.has("ArrowUp");
    const keyboardBrake = this.keys.has("KeyS") || this.keys.has("ArrowDown");
    const keyboardBoost = this.keys.has("Space") || this.keys.has("KeyE");
    const rawSteer = this.manualSteer ?? keyboardSteer;
    // Screen-left remains a left turn after the single, explicit inversion.
    // Dead-zone and smoothing happen after inversion so every input source
    // shares the same steering semantics.
    const directedSteer = this.steeringDirection === "inverted" ? invertSteering(rawSteer) : rawSteer;
    const targetSteer = applyDeadZone(clamp(directedSteer * this.steeringSensitivity));
    // The input is sampled by the renderer, so a fixed per-call increment
    // would make steering feel different at 30, 60 and 120 Hz. Use the
    // elapsed sample time instead; the exponential form is frame-rate
    // independent and still gives a gentle center return when released.
    const delta = Math.max(0, Math.min(0.25, Number.isFinite(deltaSeconds) ? deltaSeconds : DEFAULT_INPUT_DELTA));
    const response = 1 - Math.exp(-STEERING_RESPONSE * delta);
    this.smoothedSteer = approach(this.smoothedSteer, targetSteer, response);
    return {
      steer: this.smoothedSteer,
      throttle: this.manualThrottle || keyboardThrottle ? 1 : 0,
      brake: this.manualBrake || keyboardBrake ? 1 : 0,
      boost: this.manualBoost || keyboardBoost,
    };
  }

  setSteering(value: number | null): void {
    this.manualSteer = value === null ? null : clamp(value);
  }

  setThrottle(active: boolean): void {
    this.manualThrottle = active;
  }

  setBrake(active: boolean): void {
    this.manualBrake = active;
  }

  setBoost(active: boolean): void {
    this.manualBoost = active;
  }

  setSteeringDirection(direction: RallySteeringDirection): void {
    this.steeringDirection = direction;
  }

  setSteeringSensitivity(sensitivity: number): void {
    this.steeringSensitivity = Math.max(0.6, Math.min(1.5, sensitivity));
  }

  clear = (): void => {
    this.keys.clear();
    this.manualSteer = null;
    this.smoothedSteer = 0;
    this.manualThrottle = false;
    this.manualBrake = false;
    this.manualBoost = false;
    this.endCameraPointer();
  };

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (CONTROL_CODES.has(event.code)) event.preventDefault();
    this.keys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.keys.delete(event.code);
  };

  private readonly handlePointerDown = (event: PointerEvent): void => {
    event.preventDefault();
    const surface = this.surface;
    if (!surface) return;
    // The first pointer on the render surface owns the camera. Additional
    // fingers are left alone so they cannot steal the active camera drag.
    if (this.cameraPointerId !== null) return;
    this.cameraPointerId = event.pointerId;
    this.cameraPointerX = event.clientX;
    this.cameraPointerY = event.clientY;
    surface.setPointerCapture(event.pointerId);
  };

  private readonly handlePointerMove = (event: PointerEvent): void => {
    if (this.cameraPointerId !== event.pointerId) return;
    event.preventDefault();
    const deltaX = event.clientX - this.cameraPointerX;
    const deltaY = event.clientY - this.cameraPointerY;
    this.cameraPointerX = event.clientX;
    this.cameraPointerY = event.clientY;
    this.callbacks.onCameraMove(deltaX, deltaY);
  };

  private readonly handlePointerUp = (event: PointerEvent): void => {
    if (this.cameraPointerId !== event.pointerId) return;
    if (this.surface?.hasPointerCapture(event.pointerId)) this.surface.releasePointerCapture(event.pointerId);
    this.endCameraPointer();
  };

  private endCameraPointer(): void {
    this.cameraPointerId = null;
  }
}

export const RALLY_INPUT_CONSTANTS = {
  steeringDeadZone: STEERING_DEAD_ZONE,
  steeringResponse: STEERING_RESPONSE,
  defaultDelta: DEFAULT_INPUT_DELTA,
};
