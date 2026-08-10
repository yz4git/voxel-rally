import * as THREE from "three";
import { RALLY_CONFIG } from "./RallyConfig";
import { TRACK_01 } from "./tracks/Track01";
import type { RallyTrackDefinition, TrackControlPoint } from "./tracks/TrackDefinition";
import type { RallySurface } from "./RallyTypes";
import { RallyRouteGraph } from "./RallyRouteGraph";
import type { RallyEnvironmentVariant } from "./RallySurface";
import type { RallyGraphicsQuality } from "./RallySettings";

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  tangentX: number;
  tangentZ: number;
  heading: number;
  distance: number;
  roadWidth: number;
}

export interface TrackNearestPoint extends TrackSample {
  lateralDistance: number;
  distanceSquared: number;
  segmentIndex: number;
}

export type RallyObstacleKind = "tree" | "rock" | "barrier";

export interface RallyObstacle {
  id: string;
  x: number;
  z: number;
  radius: number;
  kind: RallyObstacleKind;
  destructible: boolean;
  active: boolean;
}

export interface RallyObstacleCollision extends RallyObstacle {
  normalX: number;
  normalZ: number;
  penetration: number;
}

export type RallySceneryKind = "building" | "tree" | "rock";

export interface RallySceneryInstance {
  id: string;
  kind: RallySceneryKind;
  x: number;
  y: number;
  z: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
  rotationY: number;
  solid: boolean;
  collisionRadius: number;
  footprint: number;
  height: number;
}

export interface RallyShortcutZone {
  id: string;
  entryX: number;
  entryZ: number;
  exitX: number;
  exitZ: number;
  obstacleId: string;
}

export interface RallyTrackQuery extends TrackNearestPoint {
  groundHeight: number;
  onRoad: boolean;
  roadHalfWidth: number;
  shoulderHalfWidth: number;
  gravelHalfWidth: number;
  surface: RallySurface;
  progress: number;
}

const {
  terrainStep: TERRAIN_STEP,
  terrainMinX: TERRAIN_MIN_X,
  terrainMaxX: TERRAIN_MAX_X,
  terrainMinZ: TERRAIN_MIN_Z,
  terrainMaxZ: TERRAIN_MAX_Z,
} = RALLY_CONFIG.track;
const DEFAULT_SEGMENTS = RALLY_CONFIG.track.segments;

function lerp(a: number, b: number, amount: number): number {
  return a + (b - a) * amount;
}

function wrapDistance(distance: number, length: number): number {
  const wrapped = distance % length;
  return wrapped < 0 ? wrapped + length : wrapped;
}

function distanceSquaredToSegment(
  x: number,
  z: number,
  startX: number,
  startZ: number,
  endX: number,
  endZ: number,
): number {
  const dx = endX - startX;
  const dz = endZ - startZ;
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared > 0
    ? Math.max(0, Math.min(1, ((x - startX) * dx + (z - startZ) * dz) / lengthSquared))
    : 0;
  const nearestX = startX + dx * amount;
  const nearestZ = startZ + dz * amount;
  return (x - nearestX) ** 2 + (z - nearestZ) ** 2;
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
  readonly definition: RallyTrackDefinition;
  readonly id: string;
  readonly name: string;
  readonly segments: number;
  readonly length: number;
  readonly width: number;
  readonly checkpoints: readonly number[];
  readonly obstacles: RallyObstacle[];
  readonly scenery: RallySceneryInstance[];
  readonly shortcutZones: readonly RallyShortcutZone[];
  readonly routeGraph: RallyRouteGraph | null;
  readonly environmentVariant: RallyEnvironmentVariant;
  private readonly samples: TrackSample[];
  /** Cumulative XZ arc length of each closed-loop sample segment. */
  readonly segmentLengths: readonly number[];
  private readonly obstacleMeshes = new Map<string, THREE.Object3D>();
  private sceneryMesh: THREE.InstancedMesh | null = null;
  private sceneryCount = 0;

  constructor(definition: RallyTrackDefinition = TRACK_01) {
    this.definition = definition;
    this.id = definition.id;
    this.name = definition.name;
    this.segments = definition.segments ?? DEFAULT_SEGMENTS;
    this.width = definition.roadWidth;
    this.checkpoints = [...definition.checkpoints];
    this.obstacles = (definition.obstacles ?? []).map((obstacle) => ({
      ...obstacle,
      destructible: obstacle.destructible ?? false,
      active: true,
    }));
    this.shortcutZones = [...(definition.shortcutZones ?? [])];
    this.routeGraph = definition.routeGraph ? new RallyRouteGraph(definition.routeGraph) : null;
    this.environmentVariant = definition.environmentVariant ?? "dry";
    const sampleData = this.createSamples();
    this.samples = sampleData.samples;
    this.segmentLengths = sampleData.segmentLengths;
    this.length = sampleData.totalLength;
    this.scenery = this.createSceneryPlacements();
    this.buildVisuals();
  }

  sampleAtDistance(distance: number): TrackSample {
    const wrapped = wrapDistance(distance, this.length);
    const index = this.segmentIndexAtDistance(wrapped);
    const nextIndex = (index + 1) % this.segments;
    const current = this.samples[index];
    const next = this.samples[nextIndex];
    const segmentStart = current.distance;
    const segmentLength = this.segmentLengths[index] ?? 0;
    const amount = segmentLength > 0
      ? Math.max(0, Math.min(1, (wrapped - segmentStart) / segmentLength))
      : 0;
    return {
      x: lerp(current.x, next.x, amount),
      y: lerp(current.y, next.y, amount),
      z: lerp(current.z, next.z, amount),
      tangentX: lerp(current.tangentX, next.tangentX, amount),
      tangentZ: lerp(current.tangentZ, next.tangentZ, amount),
      heading: Math.atan2(lerp(current.tangentX, next.tangentX, amount), lerp(current.tangentZ, next.tangentZ, amount)),
      distance: wrapped,
      roadWidth: lerp(current.roadWidth, next.roadWidth, amount),
    };
  }

  sampleCheckpoint(index: number): TrackSample {
    const fraction = index === this.checkpoints.length ? 0 : this.checkpoints[index];
    return this.sampleAtDistance(this.length * fraction);
  }

  nearest(x: number, z: number, hintSegment?: number): TrackNearestPoint {
    return this.queryAt(x, z, hintSegment);
  }

  queryAt(x: number, z: number, hintSegment?: number): RallyTrackQuery {
    // A hint belongs to the caller (player, AI, suspension, etc.). Queries
    // without one must be independent: a shared mutable track hint lets a
    // terrain, scenery, or another car query change somebody else's result.
    const local = hintSegment === undefined
      ? this.searchNearest(x, z)
      : this.searchNearest(x, z, hintSegment, 6);
    // A teleport, reset, or off-road shortcut can move the car farther than
    // the local window. Only then pay for a complete fallback search.
    const nearest = hintSegment !== undefined && local.distanceSquared > RALLY_CONFIG.track.queryFallbackDistance ** 2
      ? this.searchNearest(x, z, undefined)
      : local;
    const roadHalfWidth = nearest.roadWidth * 0.5;
    const shoulderHalfWidth = roadHalfWidth + nearest.roadWidth * RALLY_CONFIG.track.shoulderWidthRatio;
    const gravelHalfWidth = nearest.roadWidth * RALLY_CONFIG.track.gravelHalfWidthRatio;
    const terrainBlendWidth = Math.max(0.01, shoulderHalfWidth - roadHalfWidth);
    const distanceOutsideRoad = Math.max(0, Math.abs(nearest.lateralDistance) - roadHalfWidth);
    const roadBlend = Math.max(0, 1 - distanceOutsideRoad / terrainBlendWidth);
    const groundHeight = lerp(this.baseGroundHeight(x, z), nearest.y, roadBlend * roadBlend);
    const onRoad = Math.abs(nearest.lateralDistance) <= roadHalfWidth;
    const defaultSurface: RallySurface = onRoad
      ? "road"
      : Math.abs(nearest.lateralDistance) <= gravelHalfWidth ? "gravel" : "grass";
    const surface = this.surfaceAtProgress(nearest.distance / this.length, defaultSurface);
    return {
      ...nearest,
      groundHeight,
      onRoad,
      roadHalfWidth,
      shoulderHalfWidth,
      gravelHalfWidth,
      surface,
      progress: this.length > 0 ? nearest.distance / this.length : 0,
    };
  }

  private surfaceAtProgress(progress: number, fallback: RallySurface): RallySurface {
    for (const zone of this.definition.surfaceZones ?? []) {
      const wraps = zone.start > zone.end;
      const inside = wraps
        ? progress >= zone.start || progress < zone.end
        : progress >= zone.start && progress < zone.end;
      if (inside) return zone.surface;
    }
    return fallback;
  }

  groundHeight(x: number, z: number): number {
    return this.queryAt(x, z).groundHeight;
  }

  isOnRoad(x: number, z: number): boolean {
    return this.queryAt(x, z).onRoad;
  }

  obstacleCollision(x: number, z: number, vehicleRadius: number): RallyObstacleCollision | null {
    for (const obstacle of this.obstacles) {
      if (!obstacle.active) continue;
      const dx = x - obstacle.x;
      const dz = z - obstacle.z;
      const distance = Math.hypot(dx, dz);
      const minimumDistance = obstacle.radius + vehicleRadius;
      if (distance >= minimumDistance) continue;
      const normalLength = distance || 1;
      return {
        ...obstacle,
        normalX: dx / normalLength,
        normalZ: dz / normalLength,
        penetration: minimumDistance - distance,
      };
    }
    return null;
  }

  destroyObstacle(id: string): boolean {
    const obstacle = this.obstacles.find((candidate) => candidate.id === id);
    if (!obstacle || !obstacle.active || !obstacle.destructible) return false;
    obstacle.active = false;
    this.obstacleMeshes.get(id)?.removeFromParent();
    return true;
  }

  resetObstacles(): void {
    for (const obstacle of this.obstacles) {
      obstacle.active = true;
      const mesh = this.obstacleMeshes.get(obstacle.id);
      if (mesh && mesh.parent !== this.group) this.group.add(mesh);
    }
  }

  setGraphicsQuality(quality: RallyGraphicsQuality): void {
    if (!this.sceneryMesh) return;
    const multiplier = quality === "low" ? 0.45 : quality === "high" ? 1 : 0.75;
    this.sceneryMesh.count = Math.min(
      this.sceneryCount,
      Math.max(12, Math.floor(this.sceneryCount * multiplier)),
    );
  }

  private searchNearest(x: number, z: number, hintSegment?: number, radius?: number): TrackNearestPoint {
    let best = this.samples[0];
    let bestDistanceSquared = Number.POSITIVE_INFINITY;
    let bestLateral = 0;
    let bestSegmentIndex = 0;
    const searchRadius = radius ?? 0;
    const candidateCount = hintSegment === undefined ? this.segments : searchRadius * 2 + 1;
    for (let offset = 0; offset < candidateCount; offset += 1) {
      const raw = hintSegment === undefined ? offset : hintSegment + offset - searchRadius;
      const index = (raw % this.segments + this.segments) % this.segments;
      const current = this.samples[index];
      const next = this.samples[(index + 1) % this.segments];
      const segmentLength = this.segmentLengths[index] ?? 0;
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
          roadWidth: lerp(current.roadWidth, next.roadWidth, amount),
          segmentIndex: index,
        };
        bestLateral = (x - sampleX) * tangentZ - (z - sampleZ) * tangentX;
        bestSegmentIndex = index;
      }
    }
    return {
      ...best,
      lateralDistance: bestLateral,
      distanceSquared: bestDistanceSquared,
      segmentIndex: bestSegmentIndex,
    };
  }

  private baseGroundHeight(x: number, z: number): number {
    return 0.2
      + Math.sin(x * 0.13) * 0.38
      + Math.cos(z * 0.075 + x * 0.04) * 0.28
      + Math.sin((x + z) * 0.045) * 0.22;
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

  private segmentIndexAtDistance(distance: number): number {
    let low = 0;
    let high = this.samples.length - 1;
    while (low <= high) {
      const middle = Math.floor((low + high) / 2);
      if (this.samples[middle].distance <= distance) low = middle + 1;
      else high = middle - 1;
    }
    return Math.max(0, Math.min(this.segments - 1, high));
  }

  private createSamples(): {
    samples: TrackSample[];
    segmentLengths: number[];
    totalLength: number;
  } {
    const samples: TrackSample[] = [];
    const raw: Array<{ x: number; y: number; z: number; roadWidth: number }> = [];
    const pointCount = this.definition.controlPoints.length;
    const catmull = (a: number, b: number, c: number, d: number, amount: number): number => {
      const amountSquared = amount * amount;
      const amountCubed = amountSquared * amount;
      return 0.5 * ((2 * b) + (-a + c) * amount + (2 * a - 5 * b + 4 * c - d) * amountSquared
        + (-a + 3 * b - 3 * c + d) * amountCubed);
    };
    for (let index = 0; index < this.segments; index += 1) {
      const routePosition = (index / this.segments) * pointCount;
      const pointIndex = Math.floor(routePosition);
      const amount = routePosition - pointIndex;
      const point = (offset: number): TrackControlPoint => this.definition.controlPoints[
        (pointIndex + offset + pointCount) % pointCount
      ];
      const previous = point(-1);
      const current = point(0);
      const next = point(1);
      const following = point(2);
      raw.push({
        x: catmull(previous.x, current.x, next.x, following.x, amount),
        y: catmull(previous.y, current.y, next.y, following.y, amount),
        z: catmull(previous.z, current.z, next.z, following.z, amount),
        roadWidth: lerp(current.width ?? this.definition.roadWidth, next.width ?? this.definition.roadWidth, amount),
      });
    }
    let distance = 0;
    const segmentLengths: number[] = [];
    for (let index = 0; index < this.segments; index += 1) {
      const current = raw[index];
      const next = raw[(index + 1) % this.segments];
      const previous = raw[(index + this.segments - 1) % this.segments];
      const tangentX = next.x - previous.x;
      const tangentZ = next.z - previous.z;
      const tangentLength = Math.hypot(tangentX, tangentZ) || 1;
      const segmentLength = Math.hypot(next.x - current.x, next.z - current.z);
      segmentLengths.push(segmentLength);
      samples.push({
        x: current.x,
        y: current.y,
        z: current.z,
        tangentX: tangentX / tangentLength,
        tangentZ: tangentZ / tangentLength,
        heading: Math.atan2(tangentX, tangentZ),
        distance,
        roadWidth: current.roadWidth,
      });
      distance += segmentLength;
    }
    return { samples, segmentLengths, totalLength: distance };
  }

  private buildVisuals(): void {
    this.group.add(this.buildTerrainMesh());
    this.group.add(this.buildRoadMesh());
    this.sceneryMesh = this.buildVoxelScenery();
    this.sceneryCount = this.sceneryMesh.count;
    this.group.add(this.sceneryMesh);
    this.buildObstacleVisuals();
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
        const y = this.groundHeight(x, z) - RALLY_CONFIG.track.terrainVisualEpsilon;
        const shade = 0.19 + ((row + column) % 3) * 0.025;
        const tint = this.environmentVariant === "sunset" ? [1.12, 0.88, 0.72] : this.environmentVariant === "wet" ? [0.78, 0.88, 1.02] : [1, 1, 1];
        color.setRGB((0.16 + shade * 0.35) * tint[0], (0.27 + shade * 0.55) * tint[1], (0.22 + shade * 0.35) * tint[2]);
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
    const roadColor = new THREE.Color(this.environmentVariant === "wet" ? 0x293d4d : this.environmentVariant === "sunset" ? 0x5b4c4d : 0x46596a);
    const edgeColor = new THREE.Color(this.environmentVariant === "wet" ? 0x617985 : this.environmentVariant === "sunset" ? 0xa1796d : 0x8b9a9d);
    const leftIndices: number[] = [];
    const rightIndices: number[] = [];
    const centerLeftIndices: number[] = [];
    const centerRightIndices: number[] = [];
    for (let index = 0; index <= this.segments; index += 1) {
      const sample = this.sampleAtDistance((this.length * index) / this.segments);
      const sideX = -sample.tangentZ;
      const sideZ = sample.tangentX;
      const halfWidth = sample.roadWidth / 2;
      const left = appendVertex(positions, colors, sample.x + sideX * halfWidth, sample.y + RALLY_CONFIG.track.roadVisualEpsilon, sample.z + sideZ * halfWidth, edgeColor);
      const right = appendVertex(positions, colors, sample.x - sideX * halfWidth, sample.y + RALLY_CONFIG.track.roadVisualEpsilon, sample.z - sideZ * halfWidth, edgeColor);
      leftIndices.push(left);
      rightIndices.push(right);
      if (index > 0) {
        appendQuad(indices, leftIndices[index - 1], rightIndices[index - 1], right, left);
      }
      if (index % 2 === 0) {
        const centerLeft = appendVertex(positions, colors, sample.x + sideX * 0.18, sample.y + RALLY_CONFIG.track.roadVisualEpsilon + 0.01, sample.z + sideZ * 0.18, roadColor);
        const centerRight = appendVertex(positions, colors, sample.x - sideX * 0.18, sample.y + RALLY_CONFIG.track.roadVisualEpsilon + 0.01, sample.z - sideZ * 0.18, roadColor);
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
    const material = new THREE.MeshLambertMaterial({ color: this.environmentVariant === "sunset" ? 0x9a7654 : this.environmentVariant === "wet" ? 0x4f6d68 : 0x6c8f58, flatShading: true });
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, this.scenery.length));
    const transform = new THREE.Object3D();
    let placed = 0;
    for (const item of this.scenery) {
      transform.position.set(item.x, item.y, item.z);
      transform.scale.set(item.scaleX, item.scaleY, item.scaleZ);
      transform.rotation.y = item.rotationY;
      transform.updateMatrix();
      mesh.setMatrixAt(placed, transform.matrix);
      placed += 1;
    }
    mesh.count = placed;
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }

  private createSceneryPlacements(): RallySceneryInstance[] {
    const rules = this.definition.scenery ?? { count: 72, radiusX: 38, radiusZ: 82 };
    const controlPointCount = Math.max(1, this.definition.controlPoints.length);
    const centerX = this.definition.controlPoints.reduce((sum, point) => sum + point.x, 0) / controlPointCount;
    const centerZ = this.definition.controlPoints.reduce((sum, point) => sum + point.z, 0) / controlPointCount;
    const placements: RallySceneryInstance[] = [];
    const maxAttempts = Math.max(rules.count * 32, 64);
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    for (let attempt = 0; attempt < maxAttempts && placements.length < rules.count; attempt += 1) {
      const theta = attempt * goldenAngle + (this.id.length * 0.17);
      const radialX = rules.radiusX * (0.54 + ((attempt * 37) % 100) / 100 * 0.72);
      const radialZ = rules.radiusZ * (0.54 + ((attempt * 53) % 100) / 100 * 0.72);
      const x = centerX + Math.cos(theta) * radialX;
      const z = centerZ + Math.sin(theta) * radialZ;
      if (x < TERRAIN_MIN_X + 2 || x > TERRAIN_MAX_X - 2 || z < TERRAIN_MIN_Z + 2 || z > TERRAIN_MAX_Z - 2) continue;

      const kind: RallySceneryKind = attempt % 9 === 0 ? "building" : attempt % 3 === 0 ? "rock" : "tree";
      const scaleX = kind === "building" ? 0.9 + (attempt % 3) * 0.18 : 0.62 + (attempt % 3) * 0.13;
      const scaleZ = kind === "building" ? 0.82 + (attempt % 2) * 0.2 : 0.62 + ((attempt + 1) % 3) * 0.12;
      const scaleY = kind === "building" ? 1.35 + (attempt % 3) * 0.24 : 0.7 + (attempt % 3) * 0.22;
      const footprint = Math.max(scaleX, scaleZ) * 1.8;
      const query = this.queryAt(x, z);
      if (!this.isSceneryPositionClear(x, z, footprint, query.roadHalfWidth + footprint + RALLY_CONFIG.track.scenerySafetyMargin)) continue;
      const height = 3.6 * scaleY;
      placements.push({
        id: `${this.id}-scenery-${placements.length + 1}`,
        kind,
        x,
        y: query.groundHeight + height / 2 + RALLY_CONFIG.track.terrainVisualEpsilon,
        z,
        scaleX,
        scaleY,
        scaleZ,
        rotationY: theta,
        solid: true,
        collisionRadius: footprint,
        footprint,
        height,
      });
    }
    return placements;
  }

  private isSceneryPositionClear(x: number, z: number, footprint: number, roadClearance: number): boolean {
    const query = this.queryAt(x, z);
    if (Math.abs(query.lateralDistance) <= roadClearance) return false;
    const gateDistances = [0, ...this.checkpoints, 1].map((progress) => this.sampleAtDistance(this.length * progress));
    for (const gate of gateDistances) {
      const gateClearance = gate.roadWidth * 0.5 + footprint + RALLY_CONFIG.track.scenerySafetyMargin;
      if ((x - gate.x) ** 2 + (z - gate.z) ** 2 < gateClearance ** 2) return false;
    }
    for (const shortcut of this.shortcutZones) {
      const shortcutClearance = footprint + RALLY_CONFIG.track.scenerySafetyMargin + 5;
      if ((x - shortcut.entryX) ** 2 + (z - shortcut.entryZ) ** 2 < shortcutClearance ** 2) return false;
      if ((x - shortcut.exitX) ** 2 + (z - shortcut.exitZ) ** 2 < shortcutClearance ** 2) return false;
    }
    for (const obstacle of this.obstacles) {
      if ((x - obstacle.x) ** 2 + (z - obstacle.z) ** 2 < (obstacle.radius + footprint + RALLY_CONFIG.track.scenerySafetyMargin) ** 2) return false;
    }
    for (const edge of this.routeGraph?.edges ?? []) {
      const corridor = edge.corridorRadius + footprint + RALLY_CONFIG.track.scenerySafetyMargin;
      if (distanceSquaredToSegment(x, z, edge.entryX, edge.entryZ, edge.exitX, edge.exitZ) < corridor ** 2) return false;
    }
    return true;
  }

  private buildObstacleVisuals(): void {
    const geometryByKind: Record<RallyObstacleKind, THREE.BufferGeometry> = {
      tree: new THREE.ConeGeometry(1.5, 4.8, 6),
      rock: new THREE.DodecahedronGeometry(1.7, 0),
      barrier: new THREE.BoxGeometry(2.8, 1.2, 0.65),
    };
    const materialByKind: Record<RallyObstacleKind, THREE.Material> = {
      tree: new THREE.MeshLambertMaterial({ color: 0x2e6f4e, flatShading: true }),
      rock: new THREE.MeshLambertMaterial({ color: 0x68737a, flatShading: true }),
      barrier: new THREE.MeshLambertMaterial({ color: 0xe07c4d, flatShading: true }),
    };
    for (const obstacle of this.obstacles) {
      const mesh = new THREE.Mesh(geometryByKind[obstacle.kind], materialByKind[obstacle.kind]);
      mesh.position.set(
        obstacle.x,
        this.groundHeight(obstacle.x, obstacle.z) + (obstacle.kind === "barrier" ? 0.6 : 2.1),
        obstacle.z,
      );
      mesh.scale.setScalar(obstacle.radius / 1.7);
      mesh.userData.obstacleId = obstacle.id;
      this.obstacleMeshes.set(obstacle.id, mesh);
      this.group.add(mesh);
    }
  }

  private createGate(sample: TrackSample, color: number, label: string): THREE.Group {
    const group = new THREE.Group();
    group.position.set(sample.x, sample.y, sample.z);
    group.rotation.y = sample.heading;
    group.userData.label = label;
    const material = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.18 });
    const postGeometry = new THREE.BoxGeometry(0.65, 3.8, 0.65);
    const topGeometry = new THREE.BoxGeometry(sample.roadWidth + 1.4, 0.65, 0.65);
    const left = new THREE.Mesh(postGeometry, material);
    const right = new THREE.Mesh(postGeometry, material);
    left.position.set(-(sample.roadWidth / 2 + 0.35), 1.9, 0);
    right.position.set(sample.roadWidth / 2 + 0.35, 1.9, 0);
    const top = new THREE.Mesh(topGeometry, material);
    top.position.y = 3.65;
    group.add(left, right, top);
    return group;
  }
}

export const RALLY_TRACK_CONSTANTS = {
  segments: DEFAULT_SEGMENTS,
  width: RALLY_CONFIG.track.width,
  centerZ: RALLY_CONFIG.track.centerZ,
  roadVisualEpsilon: RALLY_CONFIG.track.roadVisualEpsilon,
  terrainVisualEpsilon: RALLY_CONFIG.track.terrainVisualEpsilon,
  scenerySafetyMargin: RALLY_CONFIG.track.scenerySafetyMargin,
};
