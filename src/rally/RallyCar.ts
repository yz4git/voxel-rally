import * as THREE from "three";
import { RALLY_CONFIG } from "./RallyConfig";
import type { RallyInputState, RallyVehicleSnapshot } from "./RallyTypes";
import { RallyTrack } from "./RallyTrack";

const MAX_SPEED = RALLY_CONFIG.vehicle.maxSpeed;
const REVERSE_SPEED = RALLY_CONFIG.vehicle.reverseSpeed;
const CAR_HEIGHT = RALLY_CONFIG.vehicle.height;

function approach(current: number, target: number, amount: number): number {
  if (current < target) return Math.min(target, current + amount);
  return Math.max(target, current - amount);
}

export class RallyCar {
  readonly group = new THREE.Group();
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  heading = 0;
  speed = 0;
  forwardVelocity = 0;
  lateralVelocity = 0;
  verticalVelocity = 0;
  slipAngle = 0;
  drifting = false;
  grounded = true;

  private readonly wheels: THREE.Mesh[] = [];
  private readonly frontWheelPivots: THREE.Group[] = [];
  private visualPitch = 0;
  private visualRoll = 0;
  private nearestSegmentHint = 0;

  constructor(private readonly track: RallyTrack) {
    this.buildVisual();
    this.reset();
  }

  reset(): void {
    const start = this.track.sampleCheckpoint(this.track.checkpoints.length);
    this.position.set(start.x, start.y + CAR_HEIGHT, start.z);
    this.heading = start.heading;
    this.speed = 0;
    this.forwardVelocity = 0;
    this.lateralVelocity = 0;
    this.verticalVelocity = 0;
    this.slipAngle = 0;
    this.drifting = false;
    this.velocity.set(0, 0, 0);
    this.grounded = true;
    this.nearestSegmentHint = 0;
    this.syncVisual(0, 0);
  }

  update(input: RallyInputState, deltaSeconds: number, active: boolean): void {
    const delta = Math.min(0.05, Math.max(0, deltaSeconds));
    const throttle = active ? Math.max(0, Math.min(1, input.throttle)) : 0;
    const brake = active ? Math.max(0, Math.min(1, input.brake)) : 0;
    const steer = active ? Math.max(-1, Math.min(1, input.steer)) : 0;

    const currentQuery = this.track.queryAt(this.position.x, this.position.z, this.nearestSegmentHint);
    this.nearestSegmentHint = currentQuery.segmentIndex;
    if (throttle > 0.02) {
      this.forwardVelocity += throttle * RALLY_CONFIG.vehicle.acceleration * delta;
    }
    if (brake > 0) {
      if (this.forwardVelocity > 0.15) {
        this.forwardVelocity = approach(
          this.forwardVelocity,
          0,
          RALLY_CONFIG.vehicle.brakeAcceleration * brake * delta,
        );
      } else if (throttle < 0.02) {
        this.forwardVelocity -= RALLY_CONFIG.vehicle.reverseAcceleration * brake * delta;
      }
    }
    const resistance = (throttle > 0.02
      ? RALLY_CONFIG.vehicle.poweredRollingResistance
      : RALLY_CONFIG.vehicle.coastingRollingResistance) * Math.sign(this.forwardVelocity);
    const aerodynamicDrag = this.forwardVelocity * Math.abs(this.forwardVelocity) * RALLY_CONFIG.vehicle.aerodynamicDrag;
    this.forwardVelocity -= (resistance + aerodynamicDrag) * delta;
    if (Math.abs(this.forwardVelocity) < 0.04 && throttle < 0.02 && brake < 0.02) this.forwardVelocity = 0;
    this.forwardVelocity = Math.max(-REVERSE_SPEED, Math.min(MAX_SPEED, this.forwardVelocity));

    const speedFactor = Math.min(1, Math.abs(this.forwardVelocity) / 12);
    const steeringRate = RALLY_CONFIG.vehicle.steeringRateLowSpeed
      + (RALLY_CONFIG.vehicle.steeringRateHighSpeed - RALLY_CONFIG.vehicle.steeringRateLowSpeed) * speedFactor;
    this.heading += steeringRate * steer * Math.sign(this.forwardVelocity || 1) * delta;
    const targetLateralVelocity = steer
      * this.forwardVelocity
      * RALLY_CONFIG.vehicle.steeringSlipForce
      * (0.55 + speedFactor * 0.45);
    this.lateralVelocity = approach(
      this.lateralVelocity,
      targetLateralVelocity,
      (currentQuery.onRoad ? RALLY_CONFIG.vehicle.lateralGrip : RALLY_CONFIG.vehicle.offRoadLateralGrip) * delta,
    );

    const forwardX = Math.sin(this.heading);
    const forwardZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);
    this.position.x += (forwardX * this.forwardVelocity + rightX * this.lateralVelocity) * delta;
    this.position.z += (forwardZ * this.forwardVelocity + rightZ * this.lateralVelocity) * delta;

    const query = this.track.queryAt(this.position.x, this.position.z, this.nearestSegmentHint);
    this.nearestSegmentHint = query.segmentIndex;
    const targetGroundY = query.groundHeight + CAR_HEIGHT;
    const heightError = targetGroundY - this.position.y;
    this.verticalVelocity = approach(this.verticalVelocity, heightError * 12, 24 * delta);
    this.position.y += this.verticalVelocity * delta;
    if (Math.abs(heightError) < 0.08) {
      this.position.y = targetGroundY;
      this.verticalVelocity = 0;
      this.grounded = true;
    } else {
      this.grounded = Math.abs(heightError) < 0.35;
    }

    const roadPenalty = query.onRoad
      ? 1
      : RALLY_CONFIG.vehicle.offRoadSpeedRatio;
    if (roadPenalty < 1) {
      this.forwardVelocity = approach(
        this.forwardVelocity,
        this.forwardVelocity * roadPenalty,
        RALLY_CONFIG.vehicle.offRoadDrag * delta,
      );
    }

    const frontQuery = this.track.queryAt(
      this.position.x + forwardX * 1.4,
      this.position.z + forwardZ * 1.4,
      query.segmentIndex,
    );
    const rearQuery = this.track.queryAt(
      this.position.x - forwardX * 1.4,
      this.position.z - forwardZ * 1.4,
      query.segmentIndex,
    );
    const frontGround = frontQuery.groundHeight;
    const rearGround = rearQuery.groundHeight;
    const targetPitch = Math.atan2(frontGround - rearGround, 2.8);
    const targetRoll = -steer * (0.04 + speedFactor * 0.1);
    this.visualPitch = approach(this.visualPitch, targetPitch, 8 * delta);
    this.visualRoll = approach(this.visualRoll, targetRoll - this.lateralVelocity * 0.018, 8 * delta);
    this.speed = this.forwardVelocity;
    this.slipAngle = Math.atan2(this.lateralVelocity, Math.max(0.1, Math.abs(this.forwardVelocity)));
    this.velocity.set(
      forwardX * this.forwardVelocity + rightX * this.lateralVelocity,
      this.verticalVelocity,
      forwardZ * this.forwardVelocity + rightZ * this.lateralVelocity,
    );
    this.syncVisual(steer, delta);
  }

  snapshot(): RallyVehicleSnapshot {
    return {
      x: this.position.x,
      y: this.position.y,
      z: this.position.z,
      heading: this.heading,
      speed: this.speed,
      lateralSpeed: this.lateralVelocity,
      slipAngle: this.slipAngle,
      drifting: this.drifting,
      grounded: this.grounded,
    };
  }

  dispose(): void {
    this.group.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.geometry.dispose();
      if (Array.isArray(mesh.material)) mesh.material.forEach((material) => material.dispose());
      else mesh.material.dispose();
    });
  }

  private buildVisual(): void {
    const bodyMaterial = new THREE.MeshLambertMaterial({ color: 0xe85d4a, flatShading: true });
    const accentMaterial = new THREE.MeshLambertMaterial({ color: 0xffcf57, flatShading: true });
    const glassMaterial = new THREE.MeshLambertMaterial({ color: 0x79d9e6, emissive: 0x1e5360, emissiveIntensity: 0.35, flatShading: true });
    const tireMaterial = new THREE.MeshLambertMaterial({ color: 0x202933, flatShading: true });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 3.25), bodyMaterial);
    chassis.position.y = 0.62;
    this.group.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 1.12), accentMaterial);
    hood.position.set(0, 0.94, 0.76);
    this.group.add(hood);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.68, 1.35), glassMaterial);
    cabin.position.set(0, 1.05, -0.38);
    cabin.scale.z = 0.9;
    this.group.add(cabin);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.2, 0.22), accentMaterial);
    bumper.position.set(0, 0.42, 1.61);
    this.group.add(bumper);

    const wheelGeometry = new THREE.CylinderGeometry(0.37, 0.37, 0.26, 10);
    for (const side of [-1, 1]) {
      for (const z of [-1.06, 1.05]) {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.92, 0.4, z);
        const wheel = new THREE.Mesh(wheelGeometry, tireMaterial);
        wheel.rotation.z = Math.PI / 2;
        pivot.add(wheel);
        this.group.add(pivot);
        this.wheels.push(wheel);
        if (z > 0) this.frontWheelPivots.push(pivot);
      }
    }

    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.15, 0.24), accentMaterial);
    spoiler.position.set(0, 1.02, -1.55);
    this.group.add(spoiler);
  }

  private syncVisual(steer: number, delta: number): void {
    this.group.position.copy(this.position);
    this.group.rotation.y = this.heading;
    this.group.rotation.x = this.visualPitch;
    this.group.rotation.z = this.visualRoll;
    this.frontWheelPivots.forEach((pivot) => { pivot.rotation.y = steer * 0.35; });
    const wheelSpin = this.forwardVelocity * delta * 2.8;
    this.wheels.forEach((wheel) => { wheel.rotation.x += wheelSpin; });
  }
}

export const RALLY_CAR_CONSTANTS = {
  maxSpeed: MAX_SPEED,
  carHeight: CAR_HEIGHT,
};
