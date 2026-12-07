import React from 'react';
import { CHROMATIC_NOTES } from '../shared/musicData';

interface MusicalStaffSvgProps {
  midiNotes: number[];
  showNoteLabels?: boolean;
  preferFlats?: boolean;
}

// Diatonic step offset relative to E4 (bottom line of treble clef = step 0)
const SHARP_STEP_BY_PC: Record<number, { step: number; accidental?: '#' | 'b' }> = {
  0: { step: 0 }, // C
  1: { step: 0, accidental: '#' },
  2: { step: 1 }, // D
  3: { step: 1, accidental: '#' },
  4: { step: 2 }, // E
  5: { step: 3 }, // F
  6: { step: 3, accidental: '#' },
  7: { step: 4 }, // G
  8: { step: 4, accidental: '#' },
  9: { step: 5 }, // A
  10: { step: 5, accidental: '#' },
  11: { step: 6 }, // B
};

const FLAT_STEP_BY_PC: Record<number, { step: number; accidental?: '#' | 'b' }> = {
  0: { step: 0 }, // C
  1: { step: 1, accidental: 'b' }, // Db
  2: { step: 1 }, // D
  3: { step: 2, accidental: 'b' }, // Eb
  4: { step: 2 }, // E
  5: { step: 3 }, // F
  6: { step: 4, accidental: 'b' }, // Gb
  7: { step: 4 }, // G
  8: { step: 5, accidental: 'b' }, // Ab
  9: { step: 5 }, // A
  10: { step: 6, accidental: 'b' }, // Bb
  11: { step: 6 }, // B
};

function midiToTrebleStep(
  midi: number,
  preferFlats = false,
): { stepFromE4: number; accidental?: '#' | 'b'; name: string } {
  const octave = Math.floor(midi / 12) - 1;
  const pc = ((midi % 12) + 12) % 12;
  const info = (preferFlats ? FLAT_STEP_BY_PC : SHARP_STEP_BY_PC)[pc];
  // C4 is step -2 from E4
  const stepFromC4 = (octave - 4) * 7 + info.step;
  const stepFromE4 = stepFromC4 - 2;
  return {
    stepFromE4,
    accidental: info.accidental,
    name: preferFlats ? CHROMATIC_NOTES[pc].flatName : CHROMATIC_NOTES[pc].sharpName,
  };
}

export const MusicalStaffSvg: React.FC<MusicalStaffSvgProps> = ({
  midiNotes,
  showNoteLabels = false,
  preferFlats = false,
}) => {
  // Treble staff 5 lines: E4 (step 0) at y=96, G4 (2) y=84, B4 (4) y=72, D5 (6) y=60, F5 (8) y=48
  const lineYs = [48, 60, 72, 84, 96];
  const stepHeight = 6; // 6px per diatonic half-space
  const baseY = 96; // E4

  return (
    <div className="w-full rounded-xl border border-[#E5E8F4] bg-white px-4 py-3 flex items-center justify-center">
      <svg
        viewBox="0 0 320 132"
        className="w-full max-w-[340px] h-auto"
        role="img"
        aria-label="Pentagramma musicale in chiave di violino"
      >
        {/* Five staff lines */}
        {lineYs.map((y) => (
          <line key={y} x1="20" y1={y} x2="300" y2={y} stroke="#B8C0DC" strokeWidth="1.2" />
        ))}

        {/* Clean editorial Treble Clef glyph */}
        <text
          x="28"
          y="93"
          fontSize="58"
          fill="#5562C8"
          fontFamily="Georgia, serif"
          aria-hidden="true"
        >
          𝄞
        </text>

        {/* Rendered notes */}
        {midiNotes.map((midi, idx) => {
          const { stepFromE4, accidental, name } = midiToTrebleStep(midi, preferFlats);
          const cy = baseY - stepFromE4 * stepHeight;
          const cx =
            midiNotes.length === 1
              ? 172
              : 112 + idx * Math.min(44, 165 / Math.max(1, midiNotes.length - 1));

          // Ledger lines below E4 (step <= -2, e.g. C4) or above F5 (step >= 10, e.g. A5)
          const ledgerSteps: number[] = [];
          if (stepFromE4 <= -2) {
            for (let s = -2; s >= stepFromE4; s -= 2) ledgerSteps.push(s);
          }
          if (stepFromE4 >= 10) {
            for (let s = 10; s <= stepFromE4; s += 2) ledgerSteps.push(s);
          }

          const stemUp = stepFromE4 < 4;

          return (
            <g key={`${midi}_${idx}`}>
              {ledgerSteps.map((ls) => {
                const ly = baseY - ls * stepHeight;
                return (
                  <line
                    key={ls}
                    x1={cx - 14}
                    y1={ly}
                    x2={cx + 14}
                    y2={ly}
                    stroke="#7D86AB"
                    strokeWidth="1.4"
                  />
                );
              })}

              {accidental && (
                <text
                  x={cx - 19}
                  y={cy + 5}
                  fontSize="16"
                  fontWeight="600"
                  fill="#9E4F7E"
                  fontFamily="var(--font-mono)"
                >
                  {accidental}
                </text>
              )}

              {/* Stem */}
              <line
                x1={stemUp ? cx + 6.8 : cx - 6.8}
                y1={cy}
                x2={stemUp ? cx + 6.8 : cx - 6.8}
                y2={stemUp ? cy - 34 : cy + 34}
                stroke="#171A2B"
                strokeWidth="1.6"
              />

              {/* Note head */}
              <ellipse
                cx={cx}
                cy={cy}
                rx="7.5"
                ry="5.4"
                transform={`rotate(-18 ${cx} ${cy})`}
                fill="#171A2B"
              />

              {showNoteLabels && (
                <text
                  x={cx}
                  y="122"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="#5562C8"
                  fontFamily="var(--font-mono)"
                >
                  {name}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
