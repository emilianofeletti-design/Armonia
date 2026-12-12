import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CHROMATIC_NOTES } from '../shared/musicData';
import { audioEngine } from '../engine/audioEngine';

interface MiniPianoKeyboardProps {
  startMidi?: number; // default A3 = 57
  endMidi?: number;   // default E5 = 76
  highlightedMidis?: number[];
  selectedMidis?: number[];
  correctMidis?: number[];
  wrongMidis?: number[];
  rootMidi?: number;
  interactive?: boolean;
  showLabels?: boolean;
  compact?: boolean;
  onToggleMidi?: (midi: number) => void;
}

function getMobileWindowStart(safeStart: number, safeEnd: number, anchorMidi?: number): number {
  const span = safeEnd - safeStart;
  if (span <= 12) return safeStart;

  // Prefer snapping to a C (Do) octave boundary containing the anchor note when possible
  const target = anchorMidi ?? Math.max(safeStart, 60);
  const cBelow = Math.floor(target / 12) * 12;
  const maxStart = safeEnd - 12;
  if (cBelow >= safeStart && cBelow <= maxStart && target <= cBelow + 12) {
    return cBelow;
  }
  return Math.max(safeStart, Math.min(maxStart, target - 4));
}

function formatItalianOctave(midi: number): string {
  const info = CHROMATIC_NOTES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${info.italianSharp}${octave}`;
}

export const MiniPianoKeyboard: React.FC<MiniPianoKeyboardProps> = ({
  startMidi = 57,
  endMidi = 76,
  highlightedMidis = [],
  selectedMidis = [],
  correctMidis = [],
  wrongMidis = [],
  rootMidi,
  interactive = true,
  showLabels = true,
  compact = false,
  onToggleMidi,
}) => {
  const [pressedMidi, setPressedMidi] = useState<number | null>(null);
  const [isNarrowMobile, setIsNarrowMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);

  const safeStart = Math.min(startMidi, endMidi);
  const safeEnd = Math.max(startMidi, endMidi);
  const anchorMidi = rootMidi ?? highlightedMidis[0] ?? correctMidis[0];

  const [mobileStart, setMobileStart] = useState<number>(() =>
    getMobileWindowStart(safeStart, safeEnd, anchorMidi),
  );

  // Track narrow mobile viewport cleanly for 1-octave wide-key mode
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsNarrowMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Re-center 1-octave mobile window automatically when range or highlighted root changes
  useEffect(() => {
    setMobileStart(getMobileWindowStart(safeStart, safeEnd, anchorMidi));
  }, [safeStart, safeEnd, anchorMidi]);

  const useSingleOctaveMobile = isNarrowMobile && safeEnd - safeStart > 12;
  const visibleStart = useSingleOctaveMobile ? mobileStart : safeStart;
  const visibleEnd = useSingleOctaveMobile ? Math.min(safeEnd, mobileStart + 12) : safeEnd;

  const highlightSet = useMemo(() => new Set(highlightedMidis), [highlightedMidis]);
  const selectedSet = useMemo(() => new Set(selectedMidis), [selectedMidis]);
  const correctSet = useMemo(() => new Set(correctMidis), [correctMidis]);
  const wrongSet = useMemo(() => new Set(wrongMidis), [wrongMidis]);

  const keys = useMemo(() => {
    const list: { midi: number; isBlack: boolean; label: string; italianLabel: string }[] = [];
    for (let m = visibleStart; m <= visibleEnd; m++) {
      const info = CHROMATIC_NOTES[((m % 12) + 12) % 12];
      list.push({
        midi: m,
        isBlack: info.isBlack,
        label: info.sharpName,
        italianLabel: info.italianSharp,
      });
    }
    return list;
  }, [visibleStart, visibleEnd]);

  const whiteKeys = useMemo(() => keys.filter((k) => !k.isBlack), [keys]);
  const whiteCount = Math.max(1, whiteKeys.length);
  const whiteKeyWidthPct = 100 / whiteCount;
  // In 1-octave mobile mode, keys fill 100% width comfortably without awkward horizontal scrolling
  const minTrackWidthPx = useSingleOctaveMobile ? 0 : whiteCount * 42;

  const whiteIndexByMidi = useMemo(() => {
    const map = new Map<number, number>();
    whiteKeys.forEach((k, idx) => map.set(k.midi, idx));
    return map;
  }, [whiteKeys]);

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  // Center scroll horizontally around the highlighted root note on desktop/tablet when scrollable
  useEffect(() => {
    if (useSingleOctaveMobile) return;
    const container = scrollContainerRef.current;
    if (!container) return;
    const targetMidi = rootMidi ?? highlightedMidis[0] ?? correctMidis[0];
    if (targetMidi === undefined) return;

    const wIdx = whiteIndexByMidi.get(targetMidi) ?? whiteIndexByMidi.get(targetMidi - 1);
    if (wIdx === undefined) return;
    const targetCenter = ((wIdx + 0.5) / whiteCount) * container.scrollWidth;
    container.scrollTo({
      left: Math.max(0, targetCenter - container.clientWidth / 2),
      behavior: 'smooth',
    });
  }, [useSingleOctaveMobile, rootMidi, highlightedMidis, correctMidis, whiteCount, whiteIndexByMidi]);

  const triggerNote = (midi: number) => {
    if (!interactive) return;
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
    }
    setPressedMidi(midi);
    audioEngine.playNote(midi, 0.75, 0.24, 0);
    if (onToggleMidi) {
      onToggleMidi(midi);
    }
    pressTimerRef.current = window.setTimeout(() => {
      setPressedMidi((prev) => (prev === midi ? null : prev));
      pressTimerRef.current = null;
    }, 220);
  };

  const canShiftDown = useSingleOctaveMobile && mobileStart > safeStart;
  const canShiftUp = useSingleOctaveMobile && mobileStart + 12 < safeEnd;

  const shiftOctave = (delta: number) => {
    setMobileStart((prev) => {
      const next = Math.max(safeStart, Math.min(safeEnd - 12, prev + delta));
      return next;
    });
  };

  return (
    <div className="space-y-1.5">
      {/* Mobile 1-Octave Wide-Key Switcher (Big easy buttons for young children & beginners) */}
      {useSingleOctaveMobile && (
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={!canShiftDown}
            onClick={() => shiftOctave(-5)}
            className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#171A2B] flex items-center gap-1 disabled:opacity-35 active:bg-[#EEF0FA]"
            aria-label="Sposta tastiera verso note più gravi"
          >
            <ChevronLeft className="w-4 h-4 shrink-0" />
            <span>Più grave</span>
          </button>

          <span className="text-[11px] font-semibold text-[#555C78] tabular-nums">
            {formatItalianOctave(visibleStart)} – {formatItalianOctave(visibleEnd)}
          </span>

          <button
            type="button"
            disabled={!canShiftUp}
            onClick={() => shiftOctave(5)}
            className="min-h-[40px] px-2.5 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#171A2B] flex items-center gap-1 disabled:opacity-35 active:bg-[#EEF0FA]"
            aria-label="Sposta tastiera verso note più acute"
          >
            <span>Più acuto</span>
            <ChevronRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      )}

      <div
        ref={scrollContainerRef}
        className={`w-full rounded-xl border border-[#DCE0F2] bg-white ${
          useSingleOctaveMobile ? 'overflow-hidden' : 'overflow-x-auto touch-pan-x'
        }`}
        role="group"
        aria-label="Tastiera pianoforte interattiva"
      >
        <div
          style={minTrackWidthPx > 0 ? { minWidth: `${minTrackWidthPx}px` } : undefined}
          className={`relative w-full select-none ${
            compact ? 'h-28' : useSingleOctaveMobile ? 'h-40' : 'h-36 sm:h-40'
          }`}
        >
          {/* White keys */}
          <div className="flex h-full w-full">
            {whiteKeys.map((k) => {
              const isCorrect = correctSet.has(k.midi);
              const isWrong = wrongSet.has(k.midi);
              const isSelected = selectedSet.has(k.midi);
              const isHighlighted = highlightSet.has(k.midi);
              const isRoot = rootMidi === k.midi;
              const isPressed = pressedMidi === k.midi;

              let bgClass = 'bg-white hover:bg-[#F6F7FC]';
              let dotClass = '';
              let labelClass = useSingleOctaveMobile ? 'text-[#4A506B]' : 'text-[#8C93AE]';

              if (isCorrect) {
                bgClass = 'bg-[#DCFCE7]';
                dotClass = 'bg-[#0F7B55]';
                labelClass = 'text-[#0B5B3F] font-semibold';
              } else if (isWrong) {
                bgClass = 'bg-[#FEE2E2]';
                dotClass = 'bg-[#C6384B]';
                labelClass = 'text-[#9A2535] font-semibold';
              } else if (isSelected) {
                bgClass = 'bg-[#DCE2FC]';
                dotClass = 'bg-[#5562C8]';
                labelClass = 'text-[#3945A8] font-semibold';
              } else if (isPressed) {
                bgClass = 'bg-[#E8ECFD]';
              } else if (isRoot) {
                bgClass = 'bg-[#9E4F7E]/18';
                dotClass = 'bg-[#9E4F7E]';
                labelClass = 'text-[#9E4F7E] font-semibold';
              } else if (isHighlighted) {
                bgClass = 'bg-[#5562C8]/16';
                dotClass = 'bg-[#5562C8]';
                labelClass = 'text-[#5562C8] font-semibold';
              }

              return (
                <button
                  key={k.midi}
                  type="button"
                  onClick={() => triggerNote(k.midi)}
                  disabled={!interactive}
                  aria-pressed={onToggleMidi ? isSelected : undefined}
                  style={{ width: `${whiteKeyWidthPct}%` }}
                  className={`relative h-full border-r border-[#E5E8F4] last:border-r-0 flex flex-col items-center justify-end pb-2.5 transition-colors touch-manipulation focus-visible:outline-2 focus-visible:outline-[#5562C8] ${bgClass}`}
                  aria-label={`Nota ${k.italianLabel}`}
                >
                  {dotClass && <span className={`mb-1 h-2 w-2 rounded-full ${dotClass}`} />}
                  {showLabels && (
                    <span
                      className={`${
                        useSingleOctaveMobile
                          ? 'text-xs font-semibold'
                          : 'font-mono text-[11px] font-medium'
                      } leading-none ${labelClass}`}
                    >
                      {useSingleOctaveMobile ? k.italianLabel : k.label}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Black keys */}
          {keys
            .filter((k) => k.isBlack)
            .map((k) => {
              const prevWhiteIdx = whiteIndexByMidi.get(k.midi - 1);
              if (prevWhiteIdx === undefined) return null;
              const leftPct = (prevWhiteIdx + 1) * whiteKeyWidthPct - whiteKeyWidthPct * 0.34;
              const widthPct = whiteKeyWidthPct * 0.68;
              const isCorrect = correctSet.has(k.midi);
              const isWrong = wrongSet.has(k.midi);
              const isSelected = selectedSet.has(k.midi);
              const isHighlighted = highlightSet.has(k.midi);
              const isRoot = rootMidi === k.midi;
              const isPressed = pressedMidi === k.midi;

              let bgClass = 'bg-[#20253A] hover:bg-[#313857]';
              if (isCorrect) {
                bgClass = 'bg-[#0F7B55]';
              } else if (isWrong) {
                bgClass = 'bg-[#C6384B]';
              } else if (isSelected) {
                bgClass = 'bg-[#5562C8]';
              } else if (isPressed) {
                bgClass = 'bg-[#6F7CE0]';
              } else if (isRoot) {
                bgClass = 'bg-[#9E4F7E]';
              } else if (isHighlighted) {
                bgClass = 'bg-[#5562C8]';
              }

              const showBlackLabel =
                showLabels && (isCorrect || isWrong || isSelected || isHighlighted || isRoot);

              return (
                <button
                  key={k.midi}
                  type="button"
                  onClick={() => triggerNote(k.midi)}
                  disabled={!interactive}
                  aria-pressed={onToggleMidi ? isSelected : undefined}
                  style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  className={`absolute top-0 z-10 h-[56%] rounded-b-lg flex flex-col items-center justify-end pb-2 transition-colors shadow-xs touch-manipulation focus-visible:outline-2 focus-visible:outline-[#5562C8] ${bgClass}`}
                  aria-label={`Nota ${k.italianLabel}`}
                >
                  {showBlackLabel && (
                    <span className="font-mono text-[10px] text-white font-semibold leading-none">
                      {useSingleOctaveMobile ? k.italianLabel : k.label}
                    </span>
                  )}
                </button>
              );
            })}
        </div>
      </div>
    </div>
  );
};
