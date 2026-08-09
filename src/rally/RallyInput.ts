import type { RallyInputState } from "./RallyTypes";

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
  "Space",
]);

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
  private manualThrottle = false;
  private manualBrake = false;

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

  snapshot(): RallyInputState {
    const keyboardSteer = (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? 1 : 0)
      - (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0);
    const keyboardThrottle = this.keys.has("KeyW") || this.keys.has("ArrowUp");
    const keyboardBrake = this.keys.has("KeyS") || this.keys.has("ArrowDown");
    const rawSteer = this.manualSteer ?? keyboardSteer;
    return {
      steer: invertSteering(rawSteer),
      throttle: this.manualThrottle || keyboardThrottle ? 1 : 0,
      brake: this.manualBrake || keyboardBrake ? 1 : 0,
    };
  }

  setSteering(value: number | null): void {
    this.manualSteer = value === null ? null : Math.max(-1, Math.min(1, value));
  }

  setThrottle(active: boolean): void {
    this.manualThrottle = active;
  }

  setBrake(active: boolean): void {
    this.manualBrake = active;
  }

  clear = (): void => {
    this.keys.clear();
    this.manualSteer = null;
    this.manualThrottle = false;
    this.manualBrake = false;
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
