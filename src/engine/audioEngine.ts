import { midiToFrequency } from '../shared/musicData';
import type { AudioPrompt, InstrumentTimbre, OctaveShift } from '../shared/types';

const AUDIO_PREFS_KEY = 'armonia_audio_prefs_v1';

interface AudioPrefs {
  timbre: InstrumentTimbre;
  octaveShift: OctaveShift;
}

function loadAudioPrefs(): AudioPrefs {
  if (typeof window === 'undefined') return { timbre: 'piano', octaveShift: 0 };
  try {
    const raw = localStorage.getItem(AUDIO_PREFS_KEY);
    if (!raw) return { timbre: 'piano', octaveShift: 0 };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    const timbre: InstrumentTimbre =
      parsed.timbre === 'guitar' || parsed.timbre === 'synth' ? parsed.timbre : 'piano';
    const octaveShift: OctaveShift =
      parsed.octaveShift === -12 || parsed.octaveShift === 12 ? parsed.octaveShift : 0;
    return { timbre, octaveShift };
  } catch {
    return { timbre: 'piano', octaveShift: 0 };
  }
}

function saveAudioPrefs(prefs: AudioPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(AUDIO_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Pure Web Audio API polyphonic multi-timbre synthesizer (Piano, Guitar, Synth).
 * 100% open-source, zero external samples, works reliably offline on mobile & desktop.
 */
class MusicAudioEngine {
  private ctx: AudioContext | null = null;
  private activeTimeouts: number[] = [];
  private activeOscillators: OscillatorNode[] = [];
  private activeBusGains: GainNode[] = [];
  private prefs: AudioPrefs = loadAudioPrefs();

  public getTimbre(): InstrumentTimbre {
    return this.prefs.timbre;
  }

  public setTimbre(timbre: InstrumentTimbre): void {
    this.prefs = { ...this.prefs, timbre };
    saveAudioPrefs(this.prefs);
  }

  public getOctaveShift(): OctaveShift {
    return this.prefs.octaveShift;
  }

  public setOctaveShift(octaveShift: OctaveShift): void {
    this.prefs = { ...this.prefs, octaveShift };
    saveAudioPrefs(this.prefs);
  }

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

  public playNote(
    midi: number,
    durationSec = 0.85,
    gainLevel = 0.24,
    delaySec = 0,
    timbreOverride?: InstrumentTimbre,
  ): void {
    if (!Number.isFinite(midi) || !Number.isFinite(durationSec) || durationSec <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const timbre = timbreOverride ?? this.prefs.timbre;
    const clampedMidi = Math.max(21, Math.min(108, midi));
    const now = ctx.currentTime + Math.max(0, delaySec);
    const freq = midiToFrequency(clampedMidi);

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';

    let partials: { mult: number; detune?: number; type: OscillatorType; amp: number }[];

    if (timbre === 'guitar') {
      // Acoustic nylon-plucked profile: crisp fast attack + quick brightness decay
      filter.frequency.setValueAtTime(Math.min(freq * 9, 6400), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 420), now + Math.min(0.45, durationSec * 0.7));
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(gainLevel * 1.05, now + 0.005);
      masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.34, now + Math.min(0.18, durationSec * 0.35));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.12);
      partials = [
        { mult: 1, type: 'sawtooth', amp: 0.42 },
        { mult: 1, type: 'triangle', amp: 0.45 },
        { mult: 2, type: 'sine', amp: 0.13 },
      ];
    } else if (timbre === 'synth') {
      // Warm soft analog pad: smooth attack, gentle detuned warmth, sustained tone
      filter.frequency.setValueAtTime(Math.min(freq * 4.2, 3400), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 2.1, 680), now + durationSec);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(gainLevel * 0.9, now + 0.028);
      masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.68, now + Math.max(0.12, durationSec * 0.72));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.22);
      partials = [
        { mult: 1, detune: -5, type: 'sawtooth', amp: 0.32 },
        { mult: 1, detune: 5, type: 'triangle', amp: 0.48 },
        { mult: 2, type: 'sine', amp: 0.2 },
      ];
    } else {
      // Warm felt-piano default
      filter.frequency.setValueAtTime(Math.min(freq * 6, 4800), now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.8, 520), now + durationSec);
      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(gainLevel, now + 0.014);
      masterGain.gain.exponentialRampToValueAtTime(gainLevel * 0.45, now + Math.min(0.24, durationSec * 0.4));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec + 0.14);
      partials = [
        { mult: 1, type: 'triangle', amp: 0.72 },
        { mult: 2, type: 'sine', amp: 0.22 },
        { mult: 3, type: 'sine', amp: 0.06 },
      ];
    }

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);
    this.activeBusGains.push(masterGain);

    for (let idx = 0; idx < partials.length; idx++) {
      const p = partials[idx];
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, now);
      if (p.detune) {
        osc.detune.setValueAtTime(p.detune, now);
      }
      oscGain.gain.setValueAtTime(p.amp, now);
      osc.connect(oscGain);
      oscGain.connect(filter);
      osc.start(now);
      osc.stop(now + durationSec + 0.24);
      this.activeOscillators.push(osc);
      osc.onended = () => {
        this.activeOscillators = this.activeOscillators.filter((o) => o !== osc);
        if (idx === 0) {
          this.activeBusGains = this.activeBusGains.filter((g) => g !== masterGain);
        }
      };
    }
  }

  public playChord(midis: number[], arpeggio = false): number {
    this.stopAll();
    if (!midis.length) return 0;
    const sorted = [...midis].sort((a, b) => a - b);
    if (arpeggio) {
      sorted.forEach((m, i) => this.playNote(m, 0.9, 0.2, 0.02 + i * 0.18));
      const chordStart = 0.02 + sorted.length * 0.18 + 0.1;
      sorted.forEach((m) => this.playNote(m, 1.0, 0.16, chordStart));
      return Math.round((chordStart + 1.0) * 1000);
    }
    sorted.forEach((m) => this.playNote(m, 1.15, 0.18, 0.02));
    return 1200;
  }

  public playAudioPrompt(prompt: AudioPrompt, applyOctaveShift = true): number {
    this.stopAll();
    const ctx = this.ensureContext();
    if (!ctx || !Array.isArray(prompt.midiNotes) || prompt.midiNotes.length === 0) return 0;

    const shift = applyOctaveShift ? this.prefs.octaveShift : 0;
    const shiftedNotes = prompt.midiNotes.map((m) => {
      const candidate = m + shift;
      // Keep notes in comfortable audible register (C2..C7)
      return candidate < 36 || candidate > 96 ? m : candidate;
    });

    const { kind, playbackStyle, tempoBpm = 120 } = prompt;
    const stepSec = 60 / tempoBpm;

    if (kind === 'note') {
      this.playNote(shiftedNotes[0], 1.1, 0.28, 0.02);
      return 1150;
    }

    if (kind === 'interval') {
      if (playbackStyle === 'harmonic') {
        shiftedNotes.forEach((m) => this.playNote(m, 1.35, 0.2, 0.02));
        return 1400;
      }
      shiftedNotes.forEach((m, i) => {
        this.playNote(m, 0.8, 0.25, 0.03 + i * 0.52);
      });
      return Math.round((shiftedNotes.length * 0.52 + 0.5) * 1000);
    }

    if (kind === 'scale') {
      shiftedNotes.forEach((m, i) => {
        const isLast = i === shiftedNotes.length - 1;
        this.playNote(m, isLast ? 0.9 : Math.max(0.32, stepSec * 0.92), 0.22, 0.03 + i * (stepSec * 0.72));
      });
      return Math.round((shiftedNotes.length * stepSec * 0.72 + 0.6) * 1000);
    }

    // Chord progression sequence (Module 12)
    if (Array.isArray(prompt.chordSequence) && prompt.chordSequence.length > 0) {
      const chordStepSec = Math.max(0.65, stepSec * 1.15);
      prompt.chordSequence.forEach((chord, chordIdx) => {
        const startSec = 0.03 + chordIdx * chordStepSec;
        const isLast = chordIdx === prompt.chordSequence!.length - 1;
        const durSec = isLast ? chordStepSec * 1.25 : chordStepSec * 0.9;
        chord.forEach((m) => {
          const cand = m + shift;
          const safeMidi = cand < 36 || cand > 96 ? m : cand;
          this.playNote(safeMidi, durSec, 0.16, startSec);
        });
      });
      return Math.round((prompt.chordSequence.length * chordStepSec + 0.5) * 1000);
    }

    // Chord
    if (playbackStyle === 'arpeggio') {
      shiftedNotes.forEach((m, i) => {
        this.playNote(m, 1.1, 0.19, 0.03 + i * 0.26);
      });
      const chordStart = 0.03 + shiftedNotes.length * 0.26 + 0.14;
      shiftedNotes.forEach((m) => {
        this.playNote(m, 1.25, 0.16, chordStart);
      });
      return Math.round((chordStart + 1.2) * 1000);
    }

    shiftedNotes.forEach((m) => {
      this.playNote(m, 1.4, 0.18, 0.03);
    });
    return 1450;
  }

  public playFeedbackTone(isCorrect: boolean): void {
    if (isCorrect) {
      this.playNote(72, 0.2, 0.12, 0, 'piano');
      this.playNote(76, 0.3, 0.12, 0.09, 'piano');
    } else {
      this.playNote(55, 0.26, 0.12, 0, 'piano');
      this.playNote(52, 0.32, 0.12, 0.11, 'piano');
    }
  }
}

export const audioEngine = new MusicAudioEngine();
