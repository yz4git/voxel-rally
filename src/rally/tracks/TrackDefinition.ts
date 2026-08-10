import type { RallySurface } from "../RallyTypes";
import type { RallyObstacleKind } from "../RallyTrack";
import type { RallyRouteGraphDefinition } from "../RallyRouteGraph";
import type { RallyEnvironmentVariant } from "../RallySurface";

export interface TrackControlPoint {
  x: number;
  z: number;
  y: number;
  width: number;
}

export interface TrackSurfaceZone {
  id: string;
  start: number;
  end: number;
  surface: RallySurface;
}

export interface TrackObstacleDefinition {
  id: string;
  x: number;
  z: number;
  radius: number;
  kind: RallyObstacleKind;
  destructible?: boolean;
  rotationY?: number;
}

export interface TrackShortcutDefinition {
  id: string;
  entryX: number;
  entryZ: number;
  exitX: number;
  exitZ: number;
  obstacleId: string;
}

export interface TrackSceneryRules {
  count: number;
  radiusX: number;
  radiusZ: number;
}

export interface RallyTrackDefinition {
  id: string;
  name: string;
  controlPoints: readonly TrackControlPoint[];
  roadWidth: number;
  segments?: number;
  checkpoints: readonly number[];
  startDistance?: number;
  surfaceZones?: readonly TrackSurfaceZone[];
  shortcutZones?: readonly TrackShortcutDefinition[];
  obstacles?: readonly TrackObstacleDefinition[];
  scenery?: TrackSceneryRules;
  environmentVariant?: RallyEnvironmentVariant;
  routeGraph?: RallyRouteGraphDefinition;
  medalTimes: Readonly<{ bronze: number; silver: number; gold: number }>;
}
