import { midiToFrequency } from '../shared/musicData';
import type { AudioPrompt } from '../shared/types';

/**
 * Pure Web Audio API polyphonic felt-piano synthesizer.
 * 100% open-source, zero external samples, works reliably offline on mobile & desktop.
 */
class MusicAudioEngine {
  private ctx: AudioContext | null = null;
  private activeTimeouts: number[] = [];
  private activeOscillators: OscillatorNode[] = [];
  private activeBusGains: GainNode[] = [];

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public stopAll(): void {
    for (const t of this.activeTimeouts) {
      window.clearTimeout(t);
    }
    this.activeTimeouts = [];

    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;
    for (const g of this.activeBusGains) {
      try {
        g.gain.cancelScheduledValues(now);
        g.gain.setTargetAtTime(0.0001, now, 0.015);
      } catch {
        // Ignore already disconnected nodes
      }
    }
    for (const osc of this.activeOscillators) {
      try {
        osc.stop(now + 0.05);
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeBusGains = [];
    this.activeOscillators = [];
  }

  public playNote(midi: number, durationSec = 0.85, gainLevel = 0.24, delaySec = 0): void {
    if (!Number.isFinite(midi) || !Number.isFinite(durationSec) || durationSec <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const clampedMidi = Math.max(21, Math.min(108, midi));
    const now = ctx.currentTime + Math.max(0, delaySec);
    const freq = midiToFrequency(clampedMidi);

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 6, 4800), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.8, 520), now + durationSec);

    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.linearRampToValueAtTime(gainLevel, now + 0.014);
    masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.45, now + Math.min(0.24, durationSec * 0.4));
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.14);

    // Warm harmonic blend: fundamental + 2nd + 3rd partial
    const partials: { mult: number; type: OscillatorType; amp: number }[] = [
      { mult: 1, type: 'triangle', amp: 0.72 },
      { mult: 2, type: 'sine', amp: 0.22 },
      { mult: 3, type: 'sine', amp: 0.06 },
    ];

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.activeBusGains.push(masterGain);

    for (const p of partials) {
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, now);
      oscGain.gain.setValueAtTime(p.amp, now);
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.18);
      this.activeOscillators.push(osc);
      osc.onended = () => {
        this.activeOscillators = this.activeOscillators.filter((o) => o !== osc);
        if (p.mult === 1) {
          this.activeBusGains = this.activeBusGains.filter((g) => g !== masterGain);
        }
      };
    }
  }

  public playAudioPrompt(prompt: AudioPrompt): number {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!ctx || !Array.isArray(prompt.midiNotes) || prompt.midiNotes.length === 0) return 0;

    const { kind, midiNotes, playbackStyle, tempoBpm = 120 } = prompt;
    const stepSec = 60 / tempoBpm;

    if (kind === 'note') {
      this.playNote(midiNotes[0], 1.1, 0.28, 0.02);
      return 1150;
    }

    if (kind === 'interval') {
      if (playbackStyle === 'harmonic') {
        midiNotes.forEach((m) => this.playNote(m, 1.35, 0.2, 0.02));
        return 1400;
      }
      const notes = playbackStyle === 'melodic-down' ? [...midiNotes] : [...midiNotes];
      notes.forEach((m, i) => {
        this.playNote(m, 0.8, 0.25, 0.03 + i * 0.52);
      });
      return Math.round((notes.length * 0.52 + 0.5) * 1000);
    }

    if (kind === 'scale') {
      midiNotes.forEach((m, i) => {
        const isLast = i === midiNotes.length - 1;
        this.playNote(m, isLast ? 0.9 : Math.max(0.32, stepSec * 0.92), 0.22, 0.03 + i * (stepSec * 0.72));
      });
      return Math.round((midiNotes.length * stepSec * 0.72 + 0.6) * 1000);
    }

    // Chord
    if (playbackStyle === 'arpeggio') {
      midiNotes.forEach((m, i) => {
        this.playNote(m, 1.1, 0.19, 0.03 + i * 0.26);
      });
      const chordStart = 0.03 + midiNotes.length * 0.26 + 0.14;
      midiNotes.forEach((m) => {
        this.playNote(m, 1.25, 0.16, chordStart);
      });
      return Math.round((chordStart + 1.2) * 1000);
    }

    midiNotes.forEach((m) => {
      this.playNote(m, 1.4, 0.18, 0.03);
    });
    return 1450;
  }

  public playFeedbackTone(isCorrect: boolean): void {
    if (isCorrect) {
      this.playNote(72, 0.2, 0.12, 0);
      this.playNote(76, 0.3, 0.12, 0.09);
    } else {
      this.playNote(55, 0.26, 0.12, 0);
      this.playNote(52, 0.32, 0.12, 0.11);
    }
  }
}

export const audioEngine = new MusicAudioEngine();
