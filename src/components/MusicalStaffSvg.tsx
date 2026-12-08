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
  // Treble staff 5 lines: E4 (step 0) at y=104, G4 (2) y=92, B4 (4) y=80, D5 (6) y=68, F5 (8) y=56
  const lineYs = [56, 68, 80, 92, 104];
  const stepHeight = 6; // 6px per diatonic half-space
  const baseY = 104; // E4

  return (
    <div className="w-full rounded-xl border border-[#E5E8F4] bg-white px-3 sm:px-4 py-3 flex items-center justify-center overflow-hidden">
      <svg
        viewBox="0 0 320 148"
        className="w-full max-w-[340px] h-auto"
        role="img"
        aria-label="Pentagramma musicale in chiave di violino"
      >
        {/* Five staff lines */}
        {lineYs.map((y) => (
          <line key={y} x1="18" y1={y} x2="302" y2={y} stroke="#B8C0DC" strokeWidth="1.2" />
        ))}

        {/* Self-contained vector Treble Clef centered on G4 line (y=92) — consistent on iOS, Android, Desktop */}
        <g transform="translate(26, 36)" fill="none" stroke="#5562C8" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M21 63 C14 63 10 58 10 52 C10 43 18 37 26 39 C33 41 36 48 34 55 C32 62 24 66 17 65 C8 63 3 54 6 44 C10 31 27 23 27 10 C27 3 23 -1 19 2 C15 6 15 16 17 29 L23 73 C24 80 19 85 13 84 C9 83 7 79 9 76 C11 73 15 74 16 77"
            strokeWidth="2.8"
          />
          <circle cx="12.5" cy="77.5" r="2.6" fill="#5562C8" stroke="none" />
        </g>

        {/* Rendered notes */}
        {midiNotes.map((midi, idx) => {
          const { stepFromE4, accidental, name } = midiToTrebleStep(midi, preferFlats);
          const cy = baseY - stepFromE4 * stepHeight;
          const cx =
            midiNotes.length === 1
              ? 176
              : 108 + idx * Math.min(40, 174 / Math.max(1, midiNotes.length - 1));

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
                    x1={cx - 13}
                    y1={ly}
                    x2={cx + 13}
                    y2={ly}
                    stroke="#7D86AB"
                    strokeWidth="1.4"
                  />
                );
              })}

              {accidental && (
                <text
                  x={cx - 18}
                  y={cy + 5}
                  fontSize="15"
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
                y2={stemUp ? cy - 32 : cy + 32}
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
                  y="138"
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
