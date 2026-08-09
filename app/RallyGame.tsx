"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { RallyDemoHandle } from "../src/rally/RallyDemo";
import { RallyCanvasPreview } from "../src/rally/RallyCanvasPreview";
import { RallyWebGLDemo } from "../src/rally/RallyWebGLDemo";
import { createRallyRenderer } from "../src/rally/RallyRenderer";
import type { RallyMode, RallyStats } from "../src/rally/RallyTypes";
import type { RallyVehicleId } from "../src/rally/VehicleDefinition";

const INITIAL_STATS: RallyStats = {
  phase: "ready",
  countdown: 0,
  lapTime: 0,
  bestLap: null,
  speedKph: 0,
  checkpoint: 0,
  totalCheckpoints: 3,
  progress: 0,
  wrongWay: false,
  missedCheckpoint: false,
  sector: 0,
  medal: null,
  bestDelta: null,
  ghostDelta: null,
  ghostState: "near",
  environmentVariant: "dry",
  mode: "time-attack",
  position: 1,
  racers: 1,
  bestSplits: [],
  message: "STARTを押して出走",
  grounded: true,
  vehicle: { vehicleId: "compact", x: 0, y: 0, z: 0, heading: 0, speed: 0, lateralSpeed: 0, slipAngle: 0, drifting: false, groundedRatio: 1, airborne: false, collisionImpact: 0, bodyDamage: 0, smokeLevel: 0, grounded: true },
  vehicleId: "compact",
  renderer: "webgl",
};

function formatTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds - minutes * 60;
  return `${minutes}:${remainder.toFixed(2).padStart(5, "0")}`;
}

function formatGhostDelta(delta: number | null): string {
  if (delta === null) return "—";
  return `${delta >= 0 ? "+" : ""}${delta.toFixed(2)}`;
}

export default function Home() {
  const viewportRef = useRef<HTMLDivElement>(null);
  const steerZoneRef = useRef<HTMLDivElement>(null);
  const steerPointerRef = useRef<number | null>(null);
  const gasPointersRef = useRef(new Set<number>());
  const brakePointersRef = useRef(new Set<number>());
  const demoRef = useRef<RallyDemoHandle | null>(null);
  const [stats, setStats] = useState(INITIAL_STATS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [ghostEnabled, setGhostEnabled] = useState(true);
  const [raceMode, setRaceMode] = useState<RallyMode>("time-attack");
  const [vehicleClass, setVehicleClass] = useState<RallyVehicleId>("compact");
  const [previewError, setPreviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const swUrl = new URL("./sw.js", window.location.href);
    void navigator.serviceWorker.register(swUrl.pathname).catch(() => undefined);
  }, []);

  useEffect(() => {
    const mount = viewportRef.current;
    if (!mount) return undefined;
    let demo: RallyDemoHandle;
    try {
      const search = new URLSearchParams(window.location.search);
      const forceCanvas = search.get("test") === "2d"
        || search.get("renderer") === "canvas3d"
        || search.get("preview3d") === "1";
      const webglAvailable = Boolean(document.createElement("canvas").getContext("webgl"));
      demo = createRallyRenderer(
        forceCanvas,
        webglAvailable,
        () => new RallyWebGLDemo(mount, setStats),
        () => new RallyCanvasPreview(mount, setStats),
        (error) => {
          console.error("[Voxel Rally] WebGL renderer initialization failed; falling back to Canvas 3D", error);
          mount.replaceChildren();
        },
      );
      demoRef.current = demo;
      setStats(demo.getStats());
    } catch (error) {
      console.error("[Voxel Rally] renderer initialization failed", error);
      mount.replaceChildren();
      setPreviewError("3D表示を開始できませんでした。SafariのCanvas対応を確認してください。");
    }
    return () => {
      demoRef.current?.dispose();
      demoRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (settingsOpen) demoRef.current?.pause();
    else demoRef.current?.resume();
  }, [settingsOpen]);

  useEffect(() => {
    demoRef.current?.setGhostEnabled(ghostEnabled);
  }, [ghostEnabled]);

  useEffect(() => {
    demoRef.current?.setRaceMode(raceMode);
  }, [raceMode]);

  useEffect(() => {
    demoRef.current?.setVehicleClass(vehicleClass);
  }, [vehicleClass]);

  const updateSteer = (event: ReactPointerEvent<HTMLDivElement>) => {
    const zone = steerZoneRef.current;
    if (!zone || steerPointerRef.current !== event.pointerId) return;
    const rect = zone.getBoundingClientRect();
    const normalized = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    demoRef.current?.setSteering(Math.max(-1, Math.min(1, normalized)));
  };

  const releaseSteer = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (steerPointerRef.current !== event.pointerId) return;
    steerPointerRef.current = null;
    demoRef.current?.setSteering(null);
    if (steerZoneRef.current?.hasPointerCapture(event.pointerId)) {
      steerZoneRef.current.releasePointerCapture(event.pointerId);
    }
  };

  const startSteer = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (steerPointerRef.current !== null) return;
    steerPointerRef.current = event.pointerId;
    steerZoneRef.current?.setPointerCapture(event.pointerId);
    updateSteer(event);
  };

  const pressPedal = (kind: "gas" | "brake", event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const pointers = kind === "gas" ? gasPointersRef.current : brakePointersRef.current;
    if (pointers.size === 0) {
      if (kind === "gas") demoRef.current?.setThrottle(true);
      else demoRef.current?.setBrake(true);
    }
    pointers.add(event.pointerId);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const releasePedal = (kind: "gas" | "brake", event: ReactPointerEvent<HTMLButtonElement>) => {
    const pointers = kind === "gas" ? gasPointersRef.current : brakePointersRef.current;
    pointers.delete(event.pointerId);
    if (pointers.size === 0) {
      if (kind === "gas") demoRef.current?.setThrottle(false);
      else demoRef.current?.setBrake(false);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const startRace = () => demoRef.current?.startRace();
  const resetRace = () => demoRef.current?.resetRace();

  return (
    <main className="rally-shell">
      <section className="rally-stage" aria-label="Voxel Rally game">
        <div ref={viewportRef} className="rally-viewport" />
        <p className="rally-brand">VOXEL RALLY <span>ARCADE TERRAIN RACING</span></p>

        <div className="rally-hud" aria-live="polite">
          <div className="hud-card hud-speed">
            <span>SPEED</span>
            <strong>{stats.speedKph}<small> KM/H</small></strong>
          </div>
          <div className="hud-card hud-lap">
            <span>LAP TIME</span>
            <strong>{formatTime(stats.lapTime)}</strong>
          </div>
          <div className="hud-card hud-checkpoint">
            <span>CHECKPOINT</span>
            <strong>{stats.checkpoint}<small> / {stats.totalCheckpoints}</small></strong>
          </div>
          <div className="hud-card hud-progress">
            <span>PROGRESS</span>
            <strong>{Math.round(stats.progress * 100)}<small>%</small></strong>
          </div>
          <div className={`hud-card hud-ghost ghost-${stats.ghostState}`}>
            <span>BEST DELTA</span>
            <strong>{formatGhostDelta(stats.ghostDelta)}<small> SEC</small></strong>
          </div>
          {stats.mode !== "time-attack" && <div className="hud-card hud-position"><span>POSITION</span><strong>{stats.position}<small> / {stats.racers}</small></strong></div>}
        </div>

        <div className={`rally-message phase-${stats.phase}`}>
          <span>{stats.message}</span>
          {stats.phase === "countdown" && <strong>{stats.message}</strong>}
        </div>
        {stats.wrongWay && <div className="wrong-way-warning">WRONG WAY</div>}

        {previewError && <div className="rally-error">{previewError}</div>}

        <div
          ref={steerZoneRef}
          className="steer-zone"
          onPointerDown={startSteer}
          onPointerMove={updateSteer}
          onPointerUp={releaseSteer}
          onPointerCancel={releaseSteer}
          aria-label="Steering control"
          role="slider"
          aria-valuemin={-1}
          aria-valuemax={1}
          aria-valuenow={0}
        >
          <div className="steer-control" aria-hidden="true">
            <span className="steer-arrow">‹</span>
            <span className="steer-center">STEER</span>
            <span className="steer-arrow">›</span>
          </div>
        </div>

        <div className="pedal-controls">
          <button
            className="pedal-button brake-button"
            onPointerDown={(event) => pressPedal("brake", event)}
            onPointerUp={(event) => releasePedal("brake", event)}
            onPointerCancel={(event) => releasePedal("brake", event)}
          >
            BRAKE
          </button>
          <button
            className="pedal-button gas-button"
            onPointerDown={(event) => pressPedal("gas", event)}
            onPointerUp={(event) => releasePedal("gas", event)}
            onPointerCancel={(event) => releasePedal("gas", event)}
          >
            GAS
          </button>
        </div>

        {(stats.phase === "ready" || stats.phase === "finished") && (
          <div className="race-panel">
            <span className="race-kicker">VOXEL RALLY · TRACK 01</span>
            <strong>{stats.phase === "finished" ? "GOAL!" : "READY?"}</strong>
            <p>{stats.phase === "finished" ? `LAP ${formatTime(stats.lapTime)}` : "起伏のある1周コースを走り抜けろ"}</p>
            {stats.phase === "ready" && <>
              <div className="mode-select"><button className={raceMode === "time-attack" ? "selected" : ""} onClick={() => setRaceMode("time-attack")}>TIME ATTACK</button><button className={raceMode === "race" ? "selected" : ""} onClick={() => setRaceMode("race")}>RACE</button><button className={raceMode === "championship" ? "selected" : ""} onClick={() => setRaceMode("championship")}>CHAMPIONSHIP</button></div>
              <div className="vehicle-select" aria-label="Select rally vehicle">
                <span>CAR</span>
                {(["compact", "muscle", "buggy"] as RallyVehicleId[]).map((id) => (
                  <button key={id} className={vehicleClass === id ? "selected" : ""} onClick={() => setVehicleClass(id)}>{id.toUpperCase()}</button>
                ))}
              </div>
            </>}
            {stats.phase === "finished" && stats.medal && <strong className="race-medal">{stats.medal}</strong>}
            <button className="start-button" onClick={stats.phase === "finished" ? resetRace : startRace}>
              {stats.phase === "finished" ? "RESTART" : "START"}
            </button>
            {stats.bestLap !== null && <small>BEST {formatTime(stats.bestLap)}</small>}
          </div>
        )}

        <button className="settings-button" onClick={() => setSettingsOpen(true)} aria-label="Open controls and settings">☰</button>
        <span className="renderer-badge">{stats.renderer === "webgl" ? "WEBGL" : "CANVAS 3D"}</span>
      </section>

      {settingsOpen && (
        <div className="settings-overlay" role="dialog" aria-modal="true" aria-label="Voxel Rally controls">
          <div className="settings-panel">
            <div className="settings-head">
              <div><span>HOW TO PLAY</span><h1>Voxel Rally</h1></div>
              <button onClick={() => setSettingsOpen(false)} aria-label="Close settings">×</button>
            </div>
            <div className="settings-content">
              <p><b>GAS</b>で加速、画面左下のエリアを左右へスライドして曲がります。<b>BRAKE</b>は減速と急旋回に使えます。</p>
              <p>コース上の黄色いゲートを3つ通過してから、緑のSTART/GOALゲートへ戻ると1周クリアです。</p>
              <p className="settings-note">キーボードでは W / ↑ がアクセル、S / ↓ がブレーキ、A・D / ←・→ がステアリング。3D画面のドラッグでカメラを回せます。</p>
              <label className="settings-toggle"><input type="checkbox" checked={ghostEnabled} onChange={(event) => setGhostEnabled(event.target.checked)} /> SELF-BEST GHOST</label>
            </div>
            <button className="settings-done" onClick={() => setSettingsOpen(false)}>BACK TO RACE</button>
          </div>
        </div>
      )}
    </main>
  );
}
