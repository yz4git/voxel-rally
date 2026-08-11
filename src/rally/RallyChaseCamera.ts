import * as THREE from "three";
import { RallyCar } from "./RallyCar";

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.max(minimum, Math.min(maximum, value));
}

function approach(current: number, target: number, amount: number): number {
  if (current < target) return Math.min(target, current + amount);
  return Math.max(target, current - amount);
}

function wrapAngle(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export class RallyChaseCamera {
  readonly position = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  fov = 58;

  private orbit = 0;
  private pitch = 0.28;
  private returnDelay = 0;
  private elapsed = 0;
  private initialized = false;
  private sensitivity = 1;
  private shakeEnabled = true;
  private previousSpeed = 0;
  private readonly forward = new THREE.Vector3();
  private readonly desiredPosition = new THREE.Vector3();
  private readonly desiredTarget = new THREE.Vector3();

  drag(deltaX: number, deltaY: number): void {
    this.orbit = clamp(this.orbit - deltaX * 0.006 * this.sensitivity, -0.72, 0.72);
    this.pitch = clamp(this.pitch - deltaY * 0.004 * this.sensitivity, -0.05, 0.72);
    this.returnDelay = 0.8;
  }

  setSensitivity(value: number): void { this.sensitivity = clamp(value, 0.5, 1.6); }
  setShakeEnabled(enabled: boolean): void { this.shakeEnabled = enabled; }

  update(car: RallyCar, deltaSeconds: number, roadHint?: { heading: number; strength: number }): void {
    const delta = Math.min(0.05, Math.max(0, deltaSeconds));
    this.elapsed += delta;
    this.returnDelay = Math.max(0, this.returnDelay - delta);
    if (this.returnDelay === 0) {
      this.orbit = approach(this.orbit, 0, delta * 0.55);
      this.pitch = approach(this.pitch, 0.28, delta * 0.28);
    }

    const speedFactor = Math.min(1, Math.abs(car.speed) / 28);
    const speedChange = delta > 0 ? (Math.abs(car.speed) - this.previousSpeed) / delta : 0;
    this.previousSpeed = Math.abs(car.speed);
    const accelerationPull = clamp(speedChange * 0.025, -0.65, 0.9);
    const hintStrength = clamp(roadHint?.strength ?? 0, 0, 1);
    const roadHeading = roadHint?.heading ?? car.heading;
    const cameraHeading = car.heading + wrapAngle(roadHeading - car.heading) * (0.12 + hintStrength * 0.22);
    const hoverMode = car.isHoverMode;
    const sinHeading = Math.sin(cameraHeading);
    const cosHeading = Math.cos(cameraHeading);
    const cosOrbit = Math.cos(this.orbit);
    const sinOrbit = Math.sin(this.orbit);
    this.forward.set(
      sinHeading * cosOrbit + cosHeading * sinOrbit,
      0,
      cosHeading * cosOrbit - sinHeading * sinOrbit,
    );
    // The hover racer needs a little more reaction distance than the old
    // wheel-steering camera: pickups, voxel walls, and traffic are lateral
    // decisions, so they must enter the frame before the player reaches them.
    const distance = 9.6 + speedFactor * 4.2 + accelerationPull + (car.drifting ? 0.8 : 0)
      + (hoverMode ? 2.1 + speedFactor * 1.8 : 0);
    const height = 4.2 + speedFactor * 1.6 + (hoverMode ? 0.35 : 0);
    this.desiredPosition.set(
      car.position.x - this.forward.x * distance,
      car.position.y + height + Math.sin(this.pitch) * 2,
      car.position.z - this.forward.z * distance,
    );
    const lookAhead = 3.1 + speedFactor * 2.8 + clamp(speedChange * 0.015, -0.35, 0.6)
      + (hoverMode ? 2.4 + speedFactor * 3.4 : 0);
    this.desiredTarget.set(
      car.position.x + sinHeading * lookAhead + car.velocity.x * (car.drifting ? 0.11 : 0.035),
      car.position.y + 1.1 + Math.sin(this.pitch) * 1.8,
      car.position.z + cosHeading * lookAhead + car.velocity.z * (car.drifting ? 0.11 : 0.035),
    );
    const shake = this.shakeEnabled ? Math.min(1, car.landingImpact + car.collisionImpact) : 0;
    this.desiredPosition.x += Math.sin(this.elapsed * 67) * shake * 0.12;
    this.desiredPosition.y += Math.cos(this.elapsed * 53) * shake * 0.07;
    const blend = 1 - Math.exp(-8 * delta);
    if (!this.initialized) {
      this.position.copy(this.desiredPosition);
      this.target.copy(this.desiredTarget);
      this.initialized = true;
    } else {
      this.position.lerp(this.desiredPosition, blend);
      this.target.lerp(this.desiredTarget, blend);
    }
    this.fov = clamp(58 + speedFactor * 13 + clamp(speedChange * 0.02, -1.2, 1.8), 55, 72);
  }
}
