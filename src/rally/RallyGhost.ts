import { RallyCar } from "./RallyCar";
import type { RallyPhase } from "./RallyTypes";

export interface RallyGhostSample {
  time: number;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
}

export interface RallyGhostRun {
  duration: number;
  samples: RallyGhostSample[];
}

const GHOST_STORAGE_KEY = "voxel-rally.ghost.v1";
const SAMPLE_INTERVAL = 1 / 15;
const MAX_SAMPLES = 900;

function storage(): Storage | null {
  if (typeof globalThis === "undefined" || !("localStorage" in globalThis)) return null;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadGhostRun(trackId: string): RallyGhostRun | null {
  const saved = storage()?.getItem(GHOST_STORAGE_KEY);
  if (!saved) return null;
  try {
    const parsed = JSON.parse(saved) as { tracks?: Record<string, RallyGhostRun> };
    const run = parsed.tracks?.[trackId];
    if (!run || !Array.isArray(run.samples) || run.samples.length < 2) return null;
    const samples = run.samples.filter((sample) => Number.isFinite(sample.time)
      && Number.isFinite(sample.x) && Number.isFinite(sample.y) && Number.isFinite(sample.z)
      && Number.isFinite(sample.heading) && Number.isFinite(sample.speed)).slice(0, MAX_SAMPLES);
    return samples.length >= 2 ? { duration: Math.max(0, Number(run.duration) || samples[samples.length - 1].time), samples } : null;
  } catch {
    return null;
  }
}

export function saveGhostRun(trackId: string, run: RallyGhostRun): void {
  const target = storage();
  if (!target) return;
  try {
    const saved = target.getItem(GHOST_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) as { tracks?: Record<string, RallyGhostRun> } : {};
    const tracks = parsed.tracks ?? {};
    tracks[trackId] = { duration: run.duration, samples: run.samples.slice(0, MAX_SAMPLES) };
    target.setItem(GHOST_STORAGE_KEY, JSON.stringify({ tracks }));
  } catch {
    // Storage failures should never stop the race.
  }
}

function lerp(a: number, b: number, amount: number): number {
  return a + (b - a) * amount;
}

function lerpAngle(a: number, b: number, amount: number): number {
  let difference = (b - a + Math.PI) % (Math.PI * 2) - Math.PI;
  if (difference < -Math.PI) difference += Math.PI * 2;
  return a + difference * amount;
}

export class RallyGhostPlayback {
  enabled = true;
  private run: RallyGhostRun | null;
  private cursor = 0;

  constructor(trackId: string) {
    this.run = loadGhostRun(trackId);
  }

  setRun(run: RallyGhostRun | null): void {
    this.run = run;
    this.cursor = 0;
  }

  sampleAt(time: number): RallyGhostSample | null {
    if (!this.enabled || !this.run) return null;
    const samples = this.run.samples;
    const clampedTime = Math.max(0, Math.min(this.run.duration, time));
    while (this.cursor < samples.length - 2 && samples[this.cursor + 1].time < clampedTime) this.cursor += 1;
    while (this.cursor > 0 && samples[this.cursor].time > clampedTime) this.cursor -= 1;
    const first = samples[this.cursor];
    const second = samples[Math.min(samples.length - 1, this.cursor + 1)];
    const span = second.time - first.time;
    const amount = span > 0 ? (clampedTime - first.time) / span : 0;
    return {
      time: clampedTime,
      x: lerp(first.x, second.x, amount),
      y: lerp(first.y, second.y, amount),
      z: lerp(first.z, second.z, amount),
      heading: lerpAngle(first.heading, second.heading, amount),
      speed: lerp(first.speed, second.speed, amount),
    };
  }
}

export class RallyGhostRecorder {
  private recording = false;
  private samples: RallyGhostSample[] = [];
  private nextSampleTime = 0;

  constructor(
    private readonly trackId: string,
    private readonly onSaved: (run: RallyGhostRun) => void,
  ) {}

  begin(): void {
    this.recording = true;
    this.samples = [];
    this.nextSampleTime = 0;
  }

  cancel(): void {
    this.recording = false;
    this.samples = [];
  }

  update(car: RallyCar, phase: RallyPhase, lapTime: number, bestLap: number | null): void {
    if (!this.recording) return;
    if (phase === "racing" && this.samples.length < MAX_SAMPLES && lapTime >= this.nextSampleTime) {
      this.samples.push({
        time: lapTime,
        x: car.position.x,
        y: car.position.y,
        z: car.position.z,
        heading: car.heading,
        speed: car.speed,
      });
      this.nextSampleTime += SAMPLE_INTERVAL;
    }
    if (phase !== "finished") return;
    this.recording = false;
    if (this.samples.length < 2 || bestLap === null || lapTime > bestLap + 0.001) return;
    const run = { duration: lapTime, samples: this.samples.slice(0, MAX_SAMPLES) };
    saveGhostRun(this.trackId, run);
    this.onSaved(run);
  }
}
