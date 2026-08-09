import type { RallyMedal, RallyMode } from "./RallyTypes";
import type { RallyVehicleId } from "./VehicleDefinition";

export const RALLY_CHAMPIONSHIP_SAVE_VERSION = 1;
export const RALLY_CHAMPIONSHIP_STORAGE_KEY = "voxel-rally.championship.v1";
export const RALLY_CHAMPIONSHIP_TRACK_ORDER = ["track-01", "track-02", "track-03"] as const;
const CHAMPIONSHIP_POINTS = [10, 7, 5, 3] as const;

export interface RallyChampionshipResult {
  trackId: string;
  position: number;
  medal: RallyMedal | null;
}

export interface RallyChampionshipTrackResult {
  trackId: string;
  position: number;
  points: number;
  medal: RallyMedal | null;
}

export interface RallyChampionshipSave {
  version: typeof RALLY_CHAMPIONSHIP_SAVE_VERSION;
  points: number;
  unlockedTracks: string[];
  unlockedVehicles: RallyVehicleId[];
  results: Record<string, RallyChampionshipTrackResult>;
}

function storage(): Storage | null {
  if (typeof globalThis === "undefined" || !("localStorage" in globalThis)) return null;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

function defaultSave(): RallyChampionshipSave {
  return {
    version: RALLY_CHAMPIONSHIP_SAVE_VERSION,
    points: 0,
    unlockedTracks: [RALLY_CHAMPIONSHIP_TRACK_ORDER[0]],
    unlockedVehicles: ["compact"],
    results: {},
  };
}

function isTrackId(value: unknown): value is string {
  return typeof value === "string" && RALLY_CHAMPIONSHIP_TRACK_ORDER.includes(value as typeof RALLY_CHAMPIONSHIP_TRACK_ORDER[number]);
}

function isVehicleId(value: unknown): value is RallyVehicleId {
  return value === "compact" || value === "muscle" || value === "buggy";
}

function isMedal(value: unknown): value is RallyMedal {
  return value === "BRONZE" || value === "SILVER" || value === "GOLD";
}

export function parseRallyChampionshipSave(value: unknown): RallyChampionshipSave {
  const fallback = defaultSave();
  if (!value || typeof value !== "object") return fallback;
  const candidate = value as Partial<RallyChampionshipSave>;
  if (candidate.version !== RALLY_CHAMPIONSHIP_SAVE_VERSION) return fallback;
  const unlockedTracks = Array.isArray(candidate.unlockedTracks) ? candidate.unlockedTracks.filter(isTrackId) : [];
  const unlockedVehicles = Array.isArray(candidate.unlockedVehicles) ? candidate.unlockedVehicles.filter(isVehicleId) : [];
  const results: Record<string, RallyChampionshipTrackResult> = {};
  if (candidate.results && typeof candidate.results === "object") {
    for (const [trackId, raw] of Object.entries(candidate.results)) {
      if (!isTrackId(trackId) || !raw || typeof raw !== "object") continue;
      const result = raw as Partial<RallyChampionshipTrackResult>;
      if (typeof result.position !== "number" || !Number.isFinite(result.position)) continue;
      if (typeof result.points !== "number" || !Number.isFinite(result.points)) continue;
      results[trackId] = {
        trackId,
        position: Math.max(1, Math.floor(result.position)),
        points: Math.max(0, Math.floor(result.points)),
        medal: isMedal(result.medal) ? result.medal : null,
      };
    }
  }
  const normalizedTracks = [...new Set(unlockedTracks)];
  if (!normalizedTracks.includes(RALLY_CHAMPIONSHIP_TRACK_ORDER[0])) normalizedTracks.unshift(RALLY_CHAMPIONSHIP_TRACK_ORDER[0]);
  return {
    version: RALLY_CHAMPIONSHIP_SAVE_VERSION,
    points: typeof candidate.points === "number" && Number.isFinite(candidate.points) ? Math.max(0, Math.floor(candidate.points)) : 0,
    unlockedTracks: normalizedTracks,
    unlockedVehicles: [...new Set(["compact" as const, ...unlockedVehicles])],
    results,
  };
}

export function loadRallyChampionship(): RallyChampionshipSave {
  const saved = storage()?.getItem(RALLY_CHAMPIONSHIP_STORAGE_KEY);
  if (!saved) return defaultSave();
  try {
    return parseRallyChampionshipSave(JSON.parse(saved));
  } catch {
    return defaultSave();
  }
}

export function saveRallyChampionship(save: RallyChampionshipSave): void {
  const target = storage();
  if (!target) return;
  try {
    target.setItem(RALLY_CHAMPIONSHIP_STORAGE_KEY, JSON.stringify(parseRallyChampionshipSave(save)));
  } catch {
    // Private browsing and quota restrictions must not block racing.
  }
}

export function pointsForChampionshipPosition(position: number): number {
  const index = Math.max(0, Math.min(CHAMPIONSHIP_POINTS.length - 1, Math.floor(position) - 1));
  return CHAMPIONSHIP_POINTS[index] ?? 0;
}

export function recordRallyChampionshipResult(current: RallyChampionshipSave, result: RallyChampionshipResult): RallyChampionshipSave {
  const save = parseRallyChampionshipSave(current);
  if (!isTrackId(result.trackId)) return save;
  const position = Math.max(1, Math.floor(result.position));
  const points = pointsForChampionshipPosition(position);
  const previous = save.results[result.trackId];
  if (!previous || points > previous.points || (points === previous.points && position < previous.position)) {
    save.points += previous ? points - previous.points : points;
    save.results[result.trackId] = { trackId: result.trackId, position, points, medal: result.medal };
  }
  const trackIndex = RALLY_CHAMPIONSHIP_TRACK_ORDER.indexOf(result.trackId as typeof RALLY_CHAMPIONSHIP_TRACK_ORDER[number]);
  const nextTrack = RALLY_CHAMPIONSHIP_TRACK_ORDER[trackIndex + 1];
  if (!save.unlockedTracks.includes(result.trackId)) save.unlockedTracks.push(result.trackId);
  if (nextTrack && !save.unlockedTracks.includes(nextTrack)) save.unlockedTracks.push(nextTrack);
  const goldCount = Object.values(save.results).filter((entry) => entry.medal === "GOLD").length;
  if (goldCount >= 1 && !save.unlockedVehicles.includes("muscle")) save.unlockedVehicles.push("muscle");
  if (goldCount >= 2 && !save.unlockedVehicles.includes("buggy")) save.unlockedVehicles.push("buggy");
  return save;
}

export class RallyChampionship {
  private saveState: RallyChampionshipSave;

  constructor(initial = loadRallyChampionship()) {
    this.saveState = parseRallyChampionshipSave(initial);
  }

  get save(): RallyChampionshipSave {
    return parseRallyChampionshipSave(this.saveState);
  }

  record(result: RallyChampionshipResult): RallyChampionshipSave {
    this.saveState = recordRallyChampionshipResult(this.saveState, result);
    saveRallyChampionship(this.saveState);
    return this.save;
  }

  reset(): void {
    this.saveState = defaultSave();
    saveRallyChampionship(this.saveState);
  }

  isTrackUnlocked(trackId: string): boolean {
    return this.saveState.unlockedTracks.includes(trackId);
  }

  isVehicleUnlocked(vehicleId: RallyVehicleId): boolean {
    return this.saveState.unlockedVehicles.includes(vehicleId);
  }

  mode(): RallyMode {
    return "championship";
  }
}
