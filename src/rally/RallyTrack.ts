import * as THREE from "three";
import { RALLY_CONFIG } from "./RallyConfig";

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  tangentX: number;
  tangentZ: number;
  heading: number;
  distance: number;
}

export interface TrackNearestPoint extends TrackSample {
  lateralDistance: number;
  distanceSquared: number;
}

const {
  segments: SEGMENTS,
  width: TRACK_WIDTH,
  radiusX: TRACK_RADIUS_X,
  radiusZ: TRACK_RADIUS_Z,
  centerZ: TRACK_CENTER_Z,
  terrainStep: TERRAIN_STEP,
  terrainMinX: TERRAIN_MIN_X,
  terrainMaxX: TERRAIN_MAX_X,
  terrainMinZ: TERRAIN_MIN_Z,
  terrainMaxZ: TERRAIN_MAX_Z,
} = RALLY_CONFIG.track;

function lerp(a: number, b: number, amount: number): number {
  return a + (b - a) * amount;
}

function wrapDistance(distance: number, length: number): number {
  const wrapped = distance % length;
  return wrapped < 0 ? wrapped + length : wrapped;
}

function appendVertex(
  positions: number[],
  colors: number[],
  x: number,
  y: number,
  z: number,
  color: THREE.Color,
): number {
  positions.push(x, y, z);
  colors.push(color.r, color.g, color.b);
  return positions.length / 3 - 1;
}

function appendQuad(
  indices: number[],
  a: number,
  b: number,
  c: number,
  d: number,
): void {
  // Terrain and road vertices are laid out in increasing z order. Winding
  // this way keeps their front faces pointing upward (+Y), so WebGL's
  // default back-face culling does not hide the driving surface.
  indices.push(a, d, b, b, d, c);
}

export class RallyTrack {
  readonly group = new THREE.Group();
  readonly length: number;
  readonly width = TRACK_WIDTH;
  readonly checkpoints = [0.25, 0.5, 0.75].map((fraction) => fraction);
  private readonly samples: TrackSample[];

  constructor() {
    this.samples = this.createSamples();
    this.length = this.samples[this.samples.length - 1].distance;
    this.buildVisuals();
  }

  sampleAtDistance(distance: number): TrackSample {
    const wrapped = wrapDistance(distance, this.length);
    const index = Math.floor((wrapped / this.length) * SEGMENTS);
    const nextIndex = (index + 1) % SEGMENTS;
    const current = this.samples[index];
    const next = this.samples[nextIndex];
    const segmentStart = current.distance;
    const segmentLength = nextIndex === 0
      ? this.length - segmentStart
      : next.distance - segmentStart;
    const amount = segmentLength > 0 ? (wrapped - segmentStart) / segmentLength : 0;
    return {
      x: lerp(current.x, next.x, amount),
      y: lerp(current.y, next.y, amount),
      z: lerp(current.z, next.z, amount),
      tangentX: lerp(current.tangentX, next.tangentX, amount),
      tangentZ: lerp(current.tangentZ, next.tangentZ, amount),
      heading: Math.atan2(lerp(current.tangentX, next.tangentX, amount), lerp(current.tangentZ, next.tangentZ, amount)),
      distance: wrapped,
    };
  }

  sampleCheckpoint(index: number): TrackSample {
    const fraction = index === this.checkpoints.length ? 0 : this.checkpoints[index];
    return this.sampleAtDistance(this.length * fraction);
  }

  nearest(x: number, z: number): TrackNearestPoint {
    let best = this.samples[0];
    let bestDistanceSquared = Number.POSITIVE_INFINITY;
    let bestLateral = 0;
    for (let index = 0; index < SEGMENTS; index += 1) {
      const current = this.samples[index];
      const next = this.samples[(index + 1) % SEGMENTS];
      const nextDistance = next.distance || this.length;
      const segmentLength = (index === SEGMENTS - 1 ? this.length : nextDistance) - current.distance;
      const dx = next.x - current.x;
      const dz = next.z - current.z;
      const lengthSquared = dx * dx + dz * dz;
      const amount = lengthSquared > 0
        ? Math.max(0, Math.min(1, ((x - current.x) * dx + (z - current.z) * dz) / lengthSquared))
        : 0;
      const sampleX = current.x + dx * amount;
      const sampleZ = current.z + dz * amount;
      const sampleY = lerp(current.y, next.y, amount);
      const distanceSquared = (x - sampleX) ** 2 + (z - sampleZ) ** 2;
      if (distanceSquared < bestDistanceSquared) {
        bestDistanceSquared = distanceSquared;
        const tangentLength = Math.hypot(dx, dz) || 1;
        const tangentX = dx / tangentLength;
        const tangentZ = dz / tangentLength;
        best = {
          x: sampleX,
          y: sampleY,
          z: sampleZ,
          tangentX,
          tangentZ,
          heading: Math.atan2(tangentX, tangentZ),
          distance: wrapDistance(current.distance + segmentLength * amount, this.length),
        };
        bestLateral = (x - sampleX) * tangentZ - (z - sampleZ) * tangentX;
      }
    }
    return {
      ...best,
      lateralDistance: bestLateral,
      distanceSquared: bestDistanceSquared,
    };
  }

  groundHeight(x: number, z: number): number {
    const base = 0.2
      + Math.sin(x * 0.13) * 0.38
      + Math.cos(z * 0.075 + x * 0.04) * 0.28
      + Math.sin((x + z) * 0.045) * 0.22;
    const nearest = this.nearest(x, z);
    const roadBlend = Math.max(0, 1 - Math.abs(nearest.lateralDistance) / (TRACK_WIDTH * 0.72));
    return lerp(base, nearest.y, roadBlend * roadBlend);
  }

  isOnRoad(x: number, z: number): boolean {
    return Math.abs(this.nearest(x, z).lateralDistance) <= TRACK_WIDTH * 0.62;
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

  private createSamples(): TrackSample[] {
    const samples: TrackSample[] = [];
    let distance = 0;
    for (let index = 0; index < SEGMENTS; index += 1) {
      const theta = (Math.PI * 2 * index) / SEGMENTS;
      const x = TRACK_RADIUS_X * Math.sin(theta);
      const z = TRACK_CENTER_Z - TRACK_RADIUS_Z * Math.cos(theta);
      const tangentX = Math.cos(theta) * TRACK_RADIUS_X;
      const tangentZ = Math.sin(theta) * TRACK_RADIUS_Z;
      const tangentLength = Math.hypot(tangentX, tangentZ) || 1;
      const y = 1.1 + Math.sin(theta * 3 + 0.2) * 0.55 + Math.sin(theta * 7) * 0.16;
      if (index > 0) distance += Math.hypot(x - samples[index - 1].x, z - samples[index - 1].z);
      samples.push({
        x,
        y,
        z,
        tangentX: tangentX / tangentLength,
        tangentZ: tangentZ / tangentLength,
        heading: Math.atan2(tangentX, tangentZ),
        distance,
      });
    }
    return samples;
  }

  private buildVisuals(): void {
    this.group.add(this.buildTerrainMesh());
    this.group.add(this.buildRoadMesh());
    this.group.add(this.buildVoxelScenery());
    this.samples.forEach((sample, index) => {
      if (index === 0) this.group.add(this.createGate(sample, 0x61e6c1, "START"));
    });
    this.checkpoints.forEach((fraction, index) => {
      this.group.add(this.createGate(this.sampleAtDistance(this.length * fraction), 0xf4c86a, `CHECKPOINT ${index + 1}`));
    });
    this.group.add(this.createGate(this.sampleCheckpoint(this.checkpoints.length), 0xff806d, "GOAL"));
  }

  private buildTerrainMesh(): THREE.Mesh {
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const color = new THREE.Color();
    const columns = Math.round((TERRAIN_MAX_X - TERRAIN_MIN_X) / TERRAIN_STEP);
    const rows = Math.round((TERRAIN_MAX_Z - TERRAIN_MIN_Z) / TERRAIN_STEP);
    const vertices: number[][] = [];
    for (let row = 0; row <= rows; row += 1) {
      vertices[row] = [];
      const z = TERRAIN_MIN_Z + row * TERRAIN_STEP;
      for (let column = 0; column <= columns; column += 1) {
        const x = TERRAIN_MIN_X + column * TERRAIN_STEP;
        const y = this.groundHeight(x, z) - 0.55;
        const shade = 0.19 + ((row + column) % 3) * 0.025;
        color.setRGB(0.16 + shade * 0.35, 0.27 + shade * 0.55, 0.22 + shade * 0.35);
        vertices[row][column] = appendVertex(positions, colors, x, y, z, color);
      }
    }
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        appendQuad(indices, vertices[row][column], vertices[row][column + 1], vertices[row + 1][column + 1], vertices[row + 1][column]);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    return new THREE.Mesh(geometry, material);
  }

  private buildRoadMesh(): THREE.Mesh {
    const positions: number[] = [];
    const colors: number[] = [];
    const indices: number[] = [];
    const roadColor = new THREE.Color(0x46596a);
    const edgeColor = new THREE.Color(0x8b9a9d);
    const leftIndices: number[] = [];
    const rightIndices: number[] = [];
    const centerLeftIndices: number[] = [];
    const centerRightIndices: number[] = [];
    for (let index = 0; index <= SEGMENTS; index += 1) {
      const sample = this.sampleAtDistance((this.length * index) / SEGMENTS);
      const sideX = -sample.tangentZ;
      const sideZ = sample.tangentX;
      const halfWidth = TRACK_WIDTH / 2;
      const left = appendVertex(positions, colors, sample.x + sideX * halfWidth, sample.y + 0.035, sample.z + sideZ * halfWidth, edgeColor);
      const right = appendVertex(positions, colors, sample.x - sideX * halfWidth, sample.y + 0.035, sample.z - sideZ * halfWidth, edgeColor);
      leftIndices.push(left);
      rightIndices.push(right);
      if (index > 0) {
        appendQuad(indices, leftIndices[index - 1], rightIndices[index - 1], right, left);
      }
      if (index % 2 === 0) {
        const centerLeft = appendVertex(positions, colors, sample.x + sideX * 0.18, sample.y + 0.045, sample.z + sideZ * 0.18, roadColor);
        const centerRight = appendVertex(positions, colors, sample.x - sideX * 0.18, sample.y + 0.045, sample.z - sideZ * 0.18, roadColor);
        centerLeftIndices.push(centerLeft);
        centerRightIndices.push(centerRight);
      }
    }
    for (let index = 1; index < centerLeftIndices.length; index += 1) {
      appendQuad(indices, centerLeftIndices[index - 1], centerRightIndices[index - 1], centerRightIndices[index], centerLeftIndices[index]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }

  private buildVoxelScenery(): THREE.InstancedMesh {
    const geometry = new THREE.BoxGeometry(3.6, 3.6, 3.6);
    const material = new THREE.MeshLambertMaterial({ color: 0x6c8f58, flatShading: true });
    const count = 72;
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    const transform = new THREE.Object3D();
    let placed = 0;
    for (let index = 0; index < count; index += 1) {
      const theta = (Math.PI * 2 * index) / count;
      const radiusX = 38 + (index % 4) * 4;
      const x = Math.sin(theta * 1.7) * radiusX;
      const z = TRACK_CENTER_Z + Math.cos(theta * 1.3) * 82;
      const y = this.groundHeight(x, z) + 1.25 + (index % 3) * 1.8;
      transform.position.set(x, y, z);
      transform.scale.set(1, 0.7 + (index % 3) * 0.4, 1);
      transform.rotation.y = theta;
      transform.updateMatrix();
      mesh.setMatrixAt(placed, transform.matrix);
      placed += 1;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }

  private createGate(sample: TrackSample, color: number, label: string): THREE.Group {
    const group = new THREE.Group();
    group.position.set(sample.x, sample.y, sample.z);
    group.rotation.y = sample.heading;
    group.userData.label = label;
    const material = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.18 });
    const postGeometry = new THREE.BoxGeometry(0.65, 3.8, 0.65);
    const topGeometry = new THREE.BoxGeometry(TRACK_WIDTH + 1.4, 0.65, 0.65);
    const left = new THREE.Mesh(postGeometry, material);
    const right = new THREE.Mesh(postGeometry, material);
    left.position.set(-(TRACK_WIDTH / 2 + 0.35), 1.9, 0);
    right.position.set(TRACK_WIDTH / 2 + 0.35, 1.9, 0);
    const top = new THREE.Mesh(topGeometry, material);
    top.position.y = 3.65;
    group.add(left, right, top);
    return group;
  }
}

export const RALLY_TRACK_CONSTANTS = {
  segments: SEGMENTS,
  width: TRACK_WIDTH,
  centerZ: TRACK_CENTER_Z,
};
