import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { RallyTrack, RALLY_TRACK_CONSTANTS } from "../src/rally/RallyTrack";
import { TRACK_02 } from "../src/rally/tracks/Track02";
import { TRACK_03 } from "../src/rally/tracks/Track03";

test("track geometry is closed and its terrain front faces point upward", () => {
  const track = new RallyTrack();
  const start = track.sampleAtDistance(0);
  const end = track.sampleAtDistance(track.length);
  assert.ok(Math.hypot(start.x - end.x, start.z - end.z) < 0.01);
  const terrain = track.group.children[0] as THREE.Mesh;
  const positions = terrain.geometry.getAttribute("position");
  const index = terrain.geometry.getIndex();
  assert.ok(index);
  const a = new THREE.Vector3().fromBufferAttribute(positions, index.getX(0));
  const b = new THREE.Vector3().fromBufferAttribute(positions, index.getX(1));
  const c = new THREE.Vector3().fromBufferAttribute(positions, index.getX(2));
  assert.ok(new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).y > 0);
  track.dispose();
});

test("all rally tracks use true closed-loop arc-length sampling", () => {
  for (const definition of [undefined, TRACK_02, TRACK_03]) {
    const track = new RallyTrack(definition);
    assert.equal(track.segmentLengths.length, track.segments);
    assert.ok(track.segmentLengths.every((length) => length > 0));
    assert.ok(Math.abs(track.segmentLengths.reduce((sum, length) => sum + length, 0) - track.length) < 0.0001);

    for (let index = 0; index < 256; index += 1) {
      const sample = track.sampleAtDistance((track.length * index) / 256);
      const query = track.queryAt(sample.x, sample.z);
      assert.ok(Math.abs(query.lateralDistance) < 0.05, `${track.id} sample ${index} left the physical centerline`);
    }

    const start = track.sampleAtDistance(0);
    const wrapped = track.sampleAtDistance(track.length);
    assert.ok(Math.hypot(start.x - wrapped.x, start.z - wrapped.z) < 0.001);
    track.dispose();
  }
});

test("visual road width and terrain vertices use the physical track surface", () => {
  const track = new RallyTrack();
  const sample = track.sampleAtDistance(track.length * 0.27);
  const sideX = -sample.tangentZ;
  const sideZ = sample.tangentX;
  const edgeX = sample.x + sideX * (sample.roadWidth * 0.5);
  const edgeZ = sample.z + sideZ * (sample.roadWidth * 0.5);
  const edge = track.queryAt(edgeX, edgeZ);
  const outside = track.queryAt(edgeX + sideX * 0.06, edgeZ + sideZ * 0.06);
  assert.equal(edge.onRoad, true);
  assert.equal(outside.onRoad, false);
  assert.ok(Math.abs(edge.roadHalfWidth - sample.roadWidth * 0.5) < 0.01);

  const terrain = track.group.children[0] as THREE.Mesh;
  const positions = terrain.geometry.getAttribute("position");
  for (let index = 0; index < positions.count; index += Math.max(1, Math.floor(positions.count / 17))) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    assert.ok(Math.abs((y + RALLY_TRACK_CONSTANTS.terrainVisualEpsilon) - track.groundHeight(x, z)) < 0.001);
  }
  track.dispose();
});

test("deterministic scenery stays clear of roads and sits on physical terrain", () => {
  for (const definition of [undefined, TRACK_02, TRACK_03]) {
    const track = new RallyTrack(definition);
    assert.ok(track.scenery.length > 0);
    for (const item of track.scenery) {
      const query = track.queryAt(item.x, item.z);
      assert.ok(
        Math.abs(query.lateralDistance) > query.roadHalfWidth + item.footprint + RALLY_TRACK_CONSTANTS.scenerySafetyMargin,
        `${track.id} scenery ${item.id} is too close to the physical road`,
      );
      assert.ok(Math.abs(item.y - item.height / 2 - query.groundHeight - RALLY_TRACK_CONSTANTS.terrainVisualEpsilon) < 0.001);
    }
    track.dispose();
  }
});
