import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { RallyTrack } from "../src/rally/RallyTrack";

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
