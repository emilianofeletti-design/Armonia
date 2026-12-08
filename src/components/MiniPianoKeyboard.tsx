import React, { useEffect, useRef, useState } from 'react';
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
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pressTimerRef = useRef<number | null>(null);
  const highlightSet = new Set(highlightedMidis);
  const selectedSet = new Set(selectedMidis);
  const correctSet = new Set(correctMidis);
  const wrongSet = new Set(wrongMidis);

  const safeStart = Math.min(startMidi, endMidi);
  const safeEnd = Math.max(startMidi, endMidi);

  const keys: { midi: number; isBlack: boolean; label: string }[] = [];
  for (let m = safeStart; m <= safeEnd; m++) {
    const info = CHROMATIC_NOTES[((m % 12) + 12) % 12];
    keys.push({
      midi: m,
      isBlack: info.isBlack,
      label: info.sharpName,
    });
  }

  const whiteKeys = keys.filter((k) => !k.isBlack);
  const whiteCount = Math.max(1, whiteKeys.length);
  const whiteKeyWidthPct = 100 / whiteCount;
  // Guarantee minimum 42px white-key width on mobile so every key is comfortably tappable
  const minTrackWidthPx = whiteCount * 42;

  const whiteIndexByMidi = new Map<number, number>();
  whiteKeys.forEach((k, idx) => whiteIndexByMidi.set(k.midi, idx));

  useEffect(() => {
    return () => {
      if (pressTimerRef.current !== null) {
        window.clearTimeout(pressTimerRef.current);
      }
    };
  }, []);

  // Center scroll horizontally around the highlighted root note on small screens
  useEffect(() => {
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
  }, [rootMidi, highlightedMidis, correctMidis, whiteCount]);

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

  return (
    <div
      ref={scrollContainerRef}
      className="w-full overflow-x-auto rounded-xl border border-[#DCE0F2] bg-white touch-pan-x"
      role="group"
      aria-label="Tastiera pianoforte interattiva"
    >
      <div
        style={{ minWidth: `${minTrackWidthPx}px` }}
        className={`relative w-full select-none ${compact ? 'h-28' : 'h-36 sm:h-40'}`}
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
            let labelClass = 'text-[#8C93AE]';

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
                aria-label={`Nota ${k.label}`}
              >
                {dotClass && <span className={`mb-1 h-2 w-2 rounded-full ${dotClass}`} />}
                {showLabels && (
                  <span className={`font-mono text-[11px] font-medium leading-none ${labelClass}`}>
                    {k.label}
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
            const leftPct = (prevWhiteIdx + 1) * whiteKeyWidthPct - whiteKeyWidthPct * 0.36;
            const widthPct = whiteKeyWidthPct * 0.72;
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
                className={`absolute top-0 z-10 h-[58%] rounded-b-lg flex flex-col items-center justify-end pb-2 transition-colors shadow-xs focus-visible:outline-2 focus-visible:outline-[#5562C8] ${bgClass}`}
                aria-label={`Nota ${k.label}`}
              >
                {showBlackLabel && (
                  <span className="font-mono text-[10px] text-white font-semibold leading-none">
                    {k.label}
                  </span>
                )}
              </button>
            );
          })}
      </div>
    </div>
  );
};
