import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("Pages artifact contains the playable Voxel Rally shell", async (t) => {
  let html;
  try {
    html = await readFile(new URL("../out/index.html", import.meta.url), "utf8");
  } catch {
    t.skip("run npm run build:pages before checking the static Pages artifact");
    return;
  }
  assert.match(html, /<title>Voxel Rally — Arcade Terrain Racing<\/title>/i);
  assert.match(html, /<div id="root"><\/div>/i);
  assert.match(html, /<script type="module"[^>]+src="\.\/assets\//i);
  assert.match(html, /<link rel="stylesheet"[^>]+href="\.\/assets\//i);
});
