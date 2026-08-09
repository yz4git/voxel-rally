import * as THREE from "three";
import { RallyCar } from "./RallyCar";

const MAX_PARTICLES = 96;

export class RallyEffects {
  readonly group = new THREE.Group();
  private readonly positions = new Float32Array(MAX_PARTICLES * 3);
  private readonly colors = new Float32Array(MAX_PARTICLES * 3);
  private readonly life = new Float32Array(MAX_PARTICLES);
  private readonly velocityX = new Float32Array(MAX_PARTICLES);
  private readonly velocityY = new Float32Array(MAX_PARTICLES);
  private readonly velocityZ = new Float32Array(MAX_PARTICLES);
  private readonly smoke = new Uint8Array(MAX_PARTICLES);
  private readonly geometry = new THREE.BufferGeometry();
  private readonly points: THREE.Points;
  private cursor = 0;
  private emissionTimer = 0;
  private smokeTimer = 0;
  private previousCheckpoint = 0;
  private previousLanding = 0;
  private previousCollision = 0;

  constructor() {
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    this.points = new THREE.Points(this.geometry, new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
    }));
    this.group.add(this.points);
    for (let index = 0; index < MAX_PARTICLES; index += 1) this.life[index] = 0;
  }

  update(car: RallyCar, checkpoint: number, deltaSeconds: number): void {
    const delta = Math.min(0.05, Math.max(0, deltaSeconds));
    this.emissionTimer -= delta;
    for (let index = 0; index < MAX_PARTICLES; index += 1) {
      if (this.life[index] <= 0) continue;
      this.life[index] -= delta * 1.8;
      this.positions[index * 3] += this.velocityX[index] * delta;
      this.positions[index * 3 + 1] += this.velocityY[index] * delta;
      this.positions[index * 3 + 2] += this.velocityZ[index] * delta;
      this.velocityY[index] -= (this.smoke[index] ? 0.35 : 2.5) * delta;
      const brightness = Math.max(0, this.life[index]);
      this.colors[index * 3] = this.smoke[index] ? brightness * 0.72 : brightness;
      this.colors[index * 3 + 1] = this.smoke[index] ? brightness * 0.72 : brightness * 0.72;
      this.colors[index * 3 + 2] = this.smoke[index] ? brightness * 0.75 : brightness * 0.38;
    }
    if (this.emissionTimer <= 0 && (car.drifting || !car.grounded || Math.abs(car.speed) > 10)) {
      this.emit(car, car.drifting ? 2 : 1, car.drifting ? 0.7 : 0.45);
      this.emissionTimer = car.drifting ? 0.045 : 0.12;
    }
    if (car.landingImpact > 0.3 && this.previousLanding <= 0.3) this.emit(car, 10, 1);
    if (car.collisionImpact > 0.45 && this.previousCollision <= 0.45) this.emit(car, 8, 0.9);
    this.smokeTimer -= delta;
    if (car.smokeLevel > 0 && this.smokeTimer <= 0) {
      this.emitSmoke(car, car.smokeLevel > 0.65 ? 2 : 1);
      this.smokeTimer = 0.14;
    }
    if (checkpoint > this.previousCheckpoint) this.emit(car, 12, 0.85);
    this.previousLanding = car.landingImpact;
    this.previousCollision = car.collisionImpact;
    this.previousCheckpoint = checkpoint;
    (this.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geometry.getAttribute("color") as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.geometry.dispose();
    (this.points.material as THREE.Material).dispose();
  }

  private emit(car: RallyCar, count: number, strength: number): void {
    for (let countIndex = 0; countIndex < count; countIndex += 1) {
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      this.life[index] = 0.65 + strength * 0.35;
      this.smoke[index] = 0;
      this.positions[index * 3] = car.position.x + (Math.random() - 0.5) * 1.4;
      this.positions[index * 3 + 1] = car.position.y - 0.35 + Math.random() * 0.25;
      this.positions[index * 3 + 2] = car.position.z + (Math.random() - 0.5) * 1.4;
      this.velocityX[index] = (Math.random() - 0.5) * strength * 2;
      this.velocityY[index] = Math.random() * strength * 1.3;
      this.velocityZ[index] = (Math.random() - 0.5) * strength * 2;
    }
  }

  private emitSmoke(car: RallyCar, count: number): void {
    for (let countIndex = 0; countIndex < count; countIndex += 1) {
      const index = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      this.life[index] = 0.9;
      this.smoke[index] = 1;
      this.positions[index * 3] = car.position.x + (Math.random() - 0.5) * 0.7;
      this.positions[index * 3 + 1] = car.position.y + 0.75 + Math.random() * 0.35;
      this.positions[index * 3 + 2] = car.position.z - 1.1 + (Math.random() - 0.5) * 0.5;
      this.velocityX[index] = (Math.random() - 0.5) * 0.45;
      this.velocityY[index] = 0.5 + Math.random() * 0.35;
      this.velocityZ[index] = (Math.random() - 0.5) * 0.45;
    }
  }
}
