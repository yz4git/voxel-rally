import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { RallyTrack } from "../src/rally/RallyTrack";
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
