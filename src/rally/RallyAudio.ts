import { RallyCar } from "./RallyCar";
import type { RallyPhase } from "./RallyTypes";

type AudioContextConstructor = new () => AudioContext;

export class RallyAudio {
  private context: AudioContext | null = null;
  private engine: OscillatorNode | null = null;
  private engineGain: AudioParam | null = null;
  private skid: OscillatorNode | null = null;
  private skidGain: AudioParam | null = null;
  private previousPhase: RallyPhase = "ready";
  private collisionCooldown = 0;
  private landingCooldown = 0;
  private soundEnabled = true;
  private musicEnabled = true;

  setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (!enabled) {
      if (this.engineGain) this.engineGain.value = 0;
      if (this.skidGain) this.skidGain.value = 0;
    }
  }

  setMusicEnabled(enabled: boolean): void { this.musicEnabled = enabled; }

  activate(): void {
    if (typeof window === "undefined") return;
    const AudioContextClass = (window.AudioContext
      || (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext) as AudioContextConstructor | undefined;
    if (!AudioContextClass) return;
    if (!this.context) {
      this.context = new AudioContextClass();
      const engine = this.createLoop(78, "sawtooth", 0.0001);
      this.engine = engine.oscillator;
      this.engineGain = engine.gain;
      this.engineGain.value = 0.0001;
      const skid = this.createLoop(150, "square", 0.0001);
      this.skid = skid.oscillator;
      this.skidGain = skid.gain;
      this.skidGain.value = 0.0001;
    }
    void this.context.resume();
    this.beep(440, 0.06, 0.04);
  }

  update(car: RallyCar, phase: RallyPhase, deltaSeconds: number): void {
    this.collisionCooldown = Math.max(0, this.collisionCooldown - deltaSeconds);
    this.landingCooldown = Math.max(0, this.landingCooldown - deltaSeconds);
    if (!this.context || !this.engine || !this.engineGain || !this.skidGain || !this.soundEnabled) return;
    const speed = Math.abs(car.speed);
    this.engine.frequency.value = 70 + speed * 7 + (car.drifting ? 8 : 0);
    this.engineGain.value = phase === "racing" && this.musicEnabled ? 0.012 + Math.min(0.045, speed / 700) : 0.0001;
    this.skid.frequency.value = 120 + Math.abs(car.slipAngle) * 500;
    this.skidGain.value = car.drifting ? Math.min(0.05, 0.012 + Math.abs(car.slipAngle) * 0.08) : 0.0001;
    if (phase !== this.previousPhase) {
      if (phase === "countdown") this.beep(330, 0.08, 0.035);
      if (phase === "racing") this.beep(660, 0.14, 0.05);
      if (phase === "finished") this.beep(880, 0.22, 0.06);
      this.previousPhase = phase;
    }
    if (car.collisionImpact > 0.45 && this.collisionCooldown === 0) {
      this.beep(95, 0.11, 0.07);
      this.collisionCooldown = 0.25;
    }
    if (car.landingImpact > 0.25 && this.landingCooldown === 0) {
      this.beep(120, 0.08, 0.045);
      this.landingCooldown = 0.25;
    }
  }

  dispose(): void {
    this.engine?.stop();
    this.skid?.stop();
    void this.context?.close();
    this.engine = null;
    this.skid = null;
    this.context = null;
  }

  private createLoop(frequency: number, type: OscillatorType, volume: number): { oscillator: OscillatorNode; gain: AudioParam } {
    const context = this.context as AudioContext;
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.value = volume;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    return { oscillator, gain: gain.gain };
  }

  private beep(frequency: number, duration: number, volume: number): void {
    if (!this.context) return;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, this.context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.context.currentTime + duration);
    oscillator.connect(gain).connect(this.context.destination);
    oscillator.start();
    oscillator.stop(this.context.currentTime + duration);
  }
}
