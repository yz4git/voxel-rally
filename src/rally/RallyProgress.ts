export interface RallyTrackProgress {
  trackId: string;
  bestLap: number | null;
  bestSplits: number[];
}

const STORAGE_KEY = "voxel-rally.time-attack.v1";

function storage(): Storage | null {
  if (typeof globalThis === "undefined" || !("localStorage" in globalThis)) return null;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function loadTrackProgress(trackId: string, sectorCount = 4): RallyTrackProgress {
  const fallback = { trackId, bestLap: null, bestSplits: [] };
  const saved = storage()?.getItem(STORAGE_KEY);
  if (!saved) return fallback;
  try {
    const parsed = JSON.parse(saved) as { tracks?: Record<string, RallyTrackProgress> };
    const track = parsed.tracks?.[trackId];
    if (!track || track.trackId !== trackId) return fallback;
    return {
      trackId,
      bestLap: typeof track.bestLap === "number" && Number.isFinite(track.bestLap) ? track.bestLap : null,
      bestSplits: Array.isArray(track.bestSplits)
        ? track.bestSplits.filter((value): value is number => typeof value === "number" && Number.isFinite(value)).slice(0, sectorCount)
        : [],
    };
  } catch {
    return fallback;
  }
}

export function saveTrackProgress(progress: RallyTrackProgress): void {
  const target = storage();
  if (!target) return;
  try {
    const saved = target.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) as { tracks?: Record<string, RallyTrackProgress> } : {};
    const tracks = parsed.tracks ?? {};
    tracks[progress.trackId] = {
      trackId: progress.trackId,
      bestLap: progress.bestLap,
      bestSplits: progress.bestSplits.slice(0, 4),
    };
    target.setItem(STORAGE_KEY, JSON.stringify({ tracks }));
  } catch {
    // Private browsing and quota restrictions must not block racing.
  }
}

export type RallyMedal = "BRONZE" | "SILVER" | "GOLD";

export function medalForLapTime(seconds: number, thresholds = { bronze: 45, silver: 36, gold: 30 }): RallyMedal | null {
  if (!Number.isFinite(seconds)) return null;
  if (seconds <= thresholds.gold) return "GOLD";
  if (seconds <= thresholds.silver) return "SILVER";
  if (seconds <= thresholds.bronze) return "BRONZE";
  return null;
}
