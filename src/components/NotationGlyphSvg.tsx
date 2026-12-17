import React, { useState } from 'react';
import {
  formatAccidentalNote,
  getStaffPositionByStep,
  getStaffPositions,
  NOTE_VALUE_MAP,
  type AccidentalType,
  type NotationSymbolId,
  type StaffClef,
  type StemDirection,
  type WritableFigureId,
} from '../shared/fundamentalsEngine';

/** Reusable self-contained vector Treble Clef centered on 2nd line (G4) */
function TrebleClefGlyph({
  x = 22,
  y = 26,
  scale = 1,
  color = '#5562C8',
}: {
  x?: number;
  y?: number;
  scale?: number;
  color?: string;
}) {
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      fill="none"
      stroke={color}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M21 63 C14 63 10 58 10 52 C10 43 18 37 26 39 C33 41 36 48 34 55 C32 62 24 66 17 65 C8 63 3 54 6 44 C10 31 27 23 27 10 C27 3 23 -1 19 2 C15 6 15 16 17 29 L23 73 C24 80 19 85 13 84 C9 83 7 79 9 76 C11 73 15 74 16 77"
        strokeWidth="2.8"
      />
      <circle cx="12.5" cy="77.5" r="2.6" fill={color} stroke="none" />
    </g>
  );
}

/**
 * Reusable self-contained vector Bass Clef (Chiave di Fa) anchored on the 4th line (F3).
 * Expects `line4Y` = y coordinate of the 4th staff line, and `lineSpacing` = distance between adjacent staff lines.
 */
function BassClefGlyph({
  x = 46,
  line4Y,
  lineSpacing = 16,
  color = '#5562C8',
}: {
  x?: number;
  line4Y: number;
  lineSpacing?: number;
  color?: string;
}) {
  const s = lineSpacing / 16;
  return (
    <g transform={`translate(${x}, ${line4Y}) scale(${s})`}>
      {/* Anchor dot sitting directly on the 4th line (Fa3) */}
      <circle cx="8" cy="0" r="4.6" fill={color} />
      {/* Iconic sweeping C-curve curling over 5th line down toward 2nd line */}
      <path
        d="M 7.5 -1 C 5 -13 17 -19 26 -14 C 35 -9 37 4 31 17 C 25 29 14 38 3 44"
        fill="none"
        stroke={color}
        strokeWidth="4.2"
        strokeLinecap="round"
      />
      {/* Two colon dots framing the 4th line (3rd space below & 4th space above) */}
      <circle cx="43" cy="-8" r="2.9" fill={color} />
      <circle cx="43" cy="8" r="2.9" fill={color} />
    </g>
  );
}

/** Engraved vector accidental glyph (sharp, flat, natural) placed centered at (x, y) */
export function AccidentalGlyph({
  type,
  x,
  y,
  scale = 1,
  color = '#171A2B',
}: {
  type: AccidentalType;
  x: number;
  y: number;
  scale?: number;
  color?: string;
}) {
  if (type === 'none') return null;

  if (type === 'sharp') {
    return (
      <g
        transform={`translate(${x}, ${y}) scale(${scale})`}
        stroke={color}
        fill="none"
        strokeLinecap="round"
      >
        <line x1="-3.2" y1="-13" x2="-3.2" y2="14" strokeWidth="1.65" />
        <line x1="3.4" y1="-14.5" x2="3.4" y2="12.5" strokeWidth="1.65" />
        <line x1="-7.2" y1="-2.2" x2="7.2" y2="-5.4" strokeWidth="2.8" />
        <line x1="-7.2" y1="5.6" x2="7.2" y2="2.4" strokeWidth="2.8" />
      </g>
    );
  }

  if (type === 'flat') {
    return (
      <g
        transform={`translate(${x}, ${y}) scale(${scale})`}
        stroke={color}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <line x1="-3.5" y1="-18" x2="-3.5" y2="7.5" strokeWidth="1.8" />
        <path
          d="M -3.5 -1.5 C 2.5 -6 7.5 -2.5 5.5 2.5 C 3.8 6.5 -0.8 7.6 -3.5 7.5"
          strokeWidth="2.1"
        />
      </g>
    );
  }

  // Natural (bequadro)
  return (
    <g
      transform={`translate(${x}, ${y}) scale(${scale})`}
      stroke={color}
      fill="none"
      strokeLinecap="round"
    >
      <line x1="-3.4" y1="-15" x2="-3.4" y2="5.5" strokeWidth="1.65" />
      <line x1="3.4" y1="-5.5" x2="3.4" y2="15" strokeWidth="1.65" />
      <line x1="-3.4" y1="-3.2" x2="3.4" y2="-5.5" strokeWidth="2.7" />
      <line x1="-3.4" y1="5.5" x2="3.4" y2="3.2" strokeWidth="2.7" />
    </g>
  );
}

/** Draws a single musical note or rest centered around (cx, cy) inside any SVG */
export function renderNotationGlyphAt(
  symbolId: NotationSymbolId,
  cx: number,
  cy: number,
  options?: {
    color?: string;
    stemDirection?: StemDirection;
    scale?: number;
    staffLineYs?: [number, number, number, number, number];
    suppressFlags?: boolean;
    accidental?: AccidentalType;
  },
): React.ReactNode {
  const color = options?.color ?? '#171A2B';
  const scale = options?.scale ?? 1;
  const stemDir: StemDirection =
    symbolId === 'whole' || symbolId.startsWith('rest-')
      ? 'none'
      : options?.stemDirection && options.stemDirection !== 'none'
        ? options.stemDirection
        : 'up';

  // Rests
  if (symbolId === 'rest-whole') {
    const line4Y = options?.staffLineYs ? options.staffLineYs[1] : cy - 8;
    return (
      <g key="rest-whole">
        <rect
          x={cx - 8 * scale}
          y={line4Y}
          width={16 * scale}
          height={6.5 * scale}
          rx={1}
          fill={color}
        />
      </g>
    );
  }

  if (symbolId === 'rest-half') {
    const line3Y = options?.staffLineYs ? options.staffLineYs[2] : cy + 4;
    return (
      <g key="rest-half">
        <rect
          x={cx - 8 * scale}
          y={line3Y - 6.5 * scale}
          width={16 * scale}
          height={6.5 * scale}
          rx={1}
          fill={color}
        />
      </g>
    );
  }

  if (symbolId === 'rest-quarter') {
    return (
      <g
        key="rest-quarter"
        transform={`translate(${cx}, ${cy}) scale(${scale})`}
        fill="none"
        stroke={color}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          d="M-3 -16 L4 -7 L-3 1 L4 10 C0 11 -3 14 -1 18 C0 20 3 20 4 19"
          strokeWidth="2.8"
        />
      </g>
    );
  }

  if (symbolId === 'rest-eighth') {
    return (
      <g key="rest-eighth" transform={`translate(${cx}, ${cy}) scale(${scale})`}>
        <circle cx="-4.5" cy="-7" r="3" fill={color} />
        <path
          d="M-4 -6.5 C0 -4.5 3 -6.5 5 -10 L-2 15"
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (symbolId === 'rest-sixteenth') {
    return (
      <g key="rest-sixteenth" transform={`translate(${cx}, ${cy}) scale(${scale})`}>
        <circle cx="-3.5" cy="-10.5" r="2.7" fill={color} />
        <path
          d="M-3 -10 C0.5 -8.2 3.5 -10 5.5 -13 L-3 17"
          fill="none"
          stroke={color}
          strokeWidth="2.15"
          strokeLinecap="round"
        />
        <circle cx="-5.8" cy="-1.5" r="2.7" fill={color} />
        <path
          d="M-5.2 -1 C-1.5 0.6 1.2 -1 3 -3.5"
          fill="none"
          stroke={color}
          strokeWidth="2.15"
          strokeLinecap="round"
        />
      </g>
    );
  }

  // Notes
  const isWhole = symbolId === 'whole';
  const isHollow = symbolId === 'whole' || symbolId === 'half' || symbolId === 'dotted-half';
  const hasDot = symbolId === 'dotted-half' || symbolId === 'dotted-quarter';
  const flagCount = options?.suppressFlags
    ? 0
    : symbolId === 'sixteenth'
      ? 2
      : symbolId === 'eighth'
        ? 1
        : 0;

  const rx = (isWhole ? 9.5 : 8.2) * scale;
  const ry = (isWhole ? 6.2 : 5.7) * scale;
  const stemLen = 36 * scale;
  const stemX = stemDir === 'up' ? cx + rx * 0.88 : cx - rx * 0.88;
  const stemY1 = stemDir === 'up' ? cy - ry * 0.25 : cy + ry * 0.25;
  const stemY2 = stemDir === 'up' ? cy - stemLen : cy + stemLen;

  return (
    <g key={`note_${symbolId}`}>
      {/* Optional accidental to the left of notehead */}
      {options?.accidental && options.accidental !== 'none' && (
        <AccidentalGlyph
          type={options.accidental}
          x={cx - rx - 11.5 * scale}
          y={cy}
          scale={scale * 0.96}
          color={color}
        />
      )}

      {/* Stem */}
      {!isWhole && stemDir !== 'none' && (
        <line
          x1={stemX}
          y1={stemY1}
          x2={stemX}
          y2={stemY2}
          stroke={color}
          strokeWidth={2 * scale}
          strokeLinecap="round"
        />
      )}

      {/* Flags (always curve to the right of the stem in standard notation) */}
      {flagCount >= 1 && stemDir === 'up' && (
        <path
          d={`M ${stemX} ${stemY2} C ${stemX + 12 * scale} ${stemY2 + 6 * scale}, ${stemX + 13 * scale} ${stemY2 + 16 * scale}, ${stemX + 6 * scale} ${stemY2 + 23 * scale}`}
          fill="none"
          stroke={color}
          strokeWidth={2.4 * scale}
          strokeLinecap="round"
        />
      )}
      {flagCount >= 2 && stemDir === 'up' && (
        <path
          d={`M ${stemX} ${stemY2 + 8 * scale} C ${stemX + 12 * scale} ${stemY2 + 14 * scale}, ${stemX + 13 * scale} ${stemY2 + 24 * scale}, ${stemX + 6 * scale} ${stemY2 + 30 * scale}`}
          fill="none"
          stroke={color}
          strokeWidth={2.4 * scale}
          strokeLinecap="round"
        />
      )}
      {flagCount >= 1 && stemDir === 'down' && (
        <path
          d={`M ${stemX} ${stemY2} C ${stemX + 12 * scale} ${stemY2 - 6 * scale}, ${stemX + 13 * scale} ${stemY2 - 16 * scale}, ${stemX + 6 * scale} ${stemY2 - 23 * scale}`}
          fill="none"
          stroke={color}
          strokeWidth={2.4 * scale}
          strokeLinecap="round"
        />
      )}
      {flagCount >= 2 && stemDir === 'down' && (
        <path
          d={`M ${stemX} ${stemY2 - 8 * scale} C ${stemX + 12 * scale} ${stemY2 - 14 * scale}, ${stemX + 13 * scale} ${stemY2 - 24 * scale}, ${stemX + 6 * scale} ${stemY2 - 30 * scale}`}
          fill="none"
          stroke={color}
          strokeWidth={2.4 * scale}
          strokeLinecap="round"
        />
      )}

      {/* Notehead */}
      {isHollow ? (
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          transform={`rotate(${isWhole ? -6 : -20} ${cx} ${cy})`}
          fill="#FFFFFF"
          stroke={color}
          strokeWidth={isWhole ? 2.6 * scale : 2.3 * scale}
        />
      ) : (
        <ellipse
          cx={cx}
          cy={cy}
          rx={rx}
          ry={ry}
          transform={`rotate(-20 ${cx} ${cy})`}
          fill={color}
        />
      )}

      {/* Augmentation dot */}
      {hasDot && (
        <circle cx={cx + rx + 5.5 * scale} cy={cy - 1.5 * scale} r={2.6 * scale} fill={color} />
      )}
    </g>
  );
}

/** Standalone crisp card glyph for any note value or rest (with mini-staff context for rests) */
export const NotationSymbolSvg: React.FC<{
  symbolId: NotationSymbolId;
  size?: 'sm' | 'md' | 'lg';
  color?: string;
}> = ({ symbolId, size = 'md', color = '#171A2B' }) => {
  const isRest = symbolId.startsWith('rest-');
  const dims =
    size === 'sm'
      ? { cls: 'w-12 h-11', scale: 0.72 }
      : size === 'lg'
        ? { cls: 'w-28 h-24', scale: 1.05 }
        : { cls: 'w-16 h-16', scale: 0.88 };

  const staffLineYs: [number, number, number, number, number] = [24, 34, 44, 54, 64];

  return (
    <svg
      viewBox="0 0 96 86"
      className={`${dims.cls} shrink-0`}
      role="img"
      aria-label={NOTE_VALUE_MAP[symbolId]?.italianName ?? 'Figura musicale'}
    >
      {isRest &&
        staffLineYs.map((y, idx) => (
          <line
            key={y}
            x1="12"
            y1={y}
            x2="84"
            y2={y}
            stroke={
              (symbolId === 'rest-whole' && idx === 1) || (symbolId === 'rest-half' && idx === 2)
                ? '#5562C8'
                : '#C9D0E8'
            }
            strokeWidth={
              (symbolId === 'rest-whole' && idx === 1) || (symbolId === 'rest-half' && idx === 2)
                ? 1.8
                : 1.1
            }
          />
        ))}
      {renderNotationGlyphAt(symbolId, 46, isRest ? 44 : 58, {
        color,
        scale: dims.scale,
        staffLineYs,
      })}
    </svg>
  );
};

/** Visual educational engraving for beamed note groups and Dot vs Tie comparisons */
export const RhythmConceptSvg: React.FC<{
  variant: 'beamed-eighths' | 'beamed-sixteenths' | 'beamed-68' | 'tie-dotted-half' | 'tie-dotted-quarter';
  activeIndex?: number | null;
}> = ({ variant, activeIndex = null }) => {
  const scale = 0.86;
  const noteY = 58;
  const rx = 8.2 * scale;
  const stemLen = 34 * scale;

  if (variant === 'beamed-eighths' || variant === 'beamed-68' || variant === 'beamed-sixteenths') {
    const count = variant === 'beamed-eighths' ? 2 : variant === 'beamed-68' ? 3 : 4;
    const isDouble = variant === 'beamed-sixteenths';
    const xs =
      count === 2
        ? [72, 128]
        : count === 3
          ? [52, 100, 148]
          : [44, 81, 118, 155];
    const firstStemX = xs[0] + rx * 0.88;
    const lastStemX = xs[xs.length - 1] + rx * 0.88;
    const beamY = noteY - stemLen;

    return (
      <svg viewBox="0 0 200 84" className="w-full max-w-[210px] h-auto" role="img" aria-label={variant}>
        {xs.map((cx, i) => {
          const active = activeIndex === i;
          return (
            <g key={cx}>
              {active && (
                <circle cx={cx} cy={noteY} r="13" fill="#EEF0FC" stroke="#5562C8" strokeWidth="1.4" />
              )}
              {renderNotationGlyphAt(isDouble ? 'sixteenth' : 'eighth', cx, noteY, {
                color: active ? '#5562C8' : '#171A2B',
                stemDirection: 'up',
                scale,
                suppressFlags: true,
              })}
            </g>
          );
        })}
        <rect
          x={firstStemX - 1}
          y={beamY - 2}
          width={lastStemX - firstStemX + 2}
          height="4.4"
          rx="1"
          fill="#171A2B"
        />
        {isDouble && (
          <rect
            x={firstStemX - 1}
            y={beamY + 5}
            width={lastStemX - firstStemX + 2}
            height="4"
            rx="1"
            fill="#171A2B"
          />
        )}
      </svg>
    );
  }

  // Tie vs Dot visual comparison
  const leftSym: NotationSymbolId = variant === 'tie-dotted-half' ? 'dotted-half' : 'dotted-quarter';
  const tieFirst: NotationSymbolId = variant === 'tie-dotted-half' ? 'half' : 'quarter';
  const tieSecond: NotationSymbolId = variant === 'tie-dotted-half' ? 'quarter' : 'eighth';
  const isPlaying = activeIndex !== null && activeIndex >= 0;

  return (
    <svg viewBox="0 0 240 86" className="w-full max-w-[240px] h-auto" role="img" aria-label={variant}>
      {/* Left: Dotted note */}
      {isPlaying && (
        <rect x="20" y="12" width="54" height="62" rx="10" fill="#F8EDF4" stroke="#9E4F7E" strokeWidth="1.2" />
      )}
      {renderNotationGlyphAt(leftSym, 46, 56, {
        color: isPlaying ? '#9E4F7E' : '#171A2B',
        stemDirection: 'up',
        scale: 0.85,
      })}

      {/* Equals sign */}
      <text
        x="96"
        y="55"
        textAnchor="middle"
        fontSize="20"
        fontWeight="700"
        fill="#5562C8"
        fontFamily="var(--font-mono)"
      >
        =
      </text>

      {/* Right: Tied pair */}
      {isPlaying && (
        <rect x="118" y="12" width="104" height="62" rx="10" fill="#EEF0FC" stroke="#5562C8" strokeWidth="1.2" />
      )}
      {renderNotationGlyphAt(tieFirst, 144, 56, {
        color: isPlaying ? '#5562C8' : '#171A2B',
        stemDirection: 'up',
        scale: 0.85,
      })}
      {renderNotationGlyphAt(tieSecond, 194, 56, {
        color: isPlaying ? '#5562C8' : '#171A2B',
        stemDirection: 'up',
        scale: 0.85,
      })}
      {/* Tie arc below noteheads */}
      <path
        d="M 147 64 Q 169 78 191 64"
        fill="none"
        stroke="#9E4F7E"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
};

interface BeamRun {
  startIdx: number;
  endIdx: number;
  level: 1 | 2;
}

/**
 * Computes clean editorial beam runs for consecutive eighth/sixteenth notes inside a measure
 * (groups of 2 for 1/8 in /4 meters, groups of 3 in 6/8, and groups of up to 4 for 1/16).
 */
function computeBeamRuns(
  slots: ({ kind: 'symbol'; id: NotationSymbolId } | { kind: 'missing' })[],
  denominator: 4 | 8,
): BeamRun[] {
  const runs: BeamRun[] = [];
  let i = 0;
  while (i < slots.length) {
    const s = slots[i];
    if (s.kind === 'symbol' && (s.id === 'eighth' || s.id === 'sixteenth')) {
      const targetId = s.id;
      const maxGroup = targetId === 'sixteenth' ? 4 : denominator === 8 ? 3 : 2;
      let end = i;
      while (
        end + 1 < slots.length &&
        end - i + 1 < maxGroup &&
        slots[end + 1].kind === 'symbol' &&
        (slots[end + 1] as { kind: 'symbol'; id: NotationSymbolId }).id === targetId
      ) {
        end += 1;
      }
      if (end > i) {
        runs.push({ startIdx: i, endIdx: end, level: targetId === 'sixteenth' ? 2 : 1 });
        i = end + 1;
        continue;
      }
    }
    i += 1;
  }
  return runs;
}

/**
 * Renders a visual measure in 2/4, 3/4, 4/4, or 6/8 with automatic beaming for
 * eighth/sixteenth groups, optional missing slot, and live synchronized playback cursor.
 */
export const MeasureVisualizerSvg: React.FC<{
  numerator: 2 | 3 | 4 | 6;
  denominator?: 4 | 8;
  itemsBefore: NotationSymbolId[];
  itemsAfter?: NotationSymbolId[];
  showMissingSlot?: boolean;
  revealedSymbol?: NotationSymbolId | null;
  activeSlotIndex?: number | null;
  activeBeatIndex?: number | null;
}> = ({
  numerator,
  denominator = 4,
  itemsBefore,
  itemsAfter = [],
  showMissingSlot = false,
  revealedSymbol = null,
  activeSlotIndex = null,
  activeBeatIndex = null,
}) => {
  const lineYs: [number, number, number, number, number] = [34, 46, 58, 70, 82];
  const slotList: (
    | { kind: 'symbol'; id: NotationSymbolId; isRevealed?: boolean }
    | { kind: 'missing' }
  )[] = [
    ...itemsBefore.map((id) => ({ kind: 'symbol' as const, id })),
    ...(showMissingSlot
      ? revealedSymbol
        ? [{ kind: 'symbol' as const, id: revealedSymbol, isRevealed: true }]
        : [{ kind: 'missing' as const }]
      : []),
    ...itemsAfter.map((id) => ({ kind: 'symbol' as const, id })),
  ];

  const startX = 96;
  const endX = 430;
  const usableW = endX - startX;
  const count = Math.max(1, slotList.length);
  const stepX = usableW / count;
  const glyphScale = count >= 6 ? 0.84 : 0.94;
  const noteY = 70;
  const stemXOffset = 8.2 * glyphScale * 0.88;
  const beamY = noteY - 36 * glyphScale;

  const beamRuns = computeBeamRuns(slotList, denominator);
  const beamedIndices = new Set<number>();
  for (const run of beamRuns) {
    for (let k = run.startIdx; k <= run.endIdx; k++) beamedIndices.add(k);
  }

  const beatDotsCount = denominator === 8 && numerator === 6 ? 6 : numerator;
  const footerText =
    denominator === 8 && numerator === 6
      ? 'Tempo composto 6/8 · 2 movimenti ternari (3 + 3 crome)'
      : `Misura da ${numerator} tempi · 1 tempo = 1 semiminima (1/4)`;

  return (
    <div className="w-full rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] px-3 py-3 overflow-hidden">
      <svg
        viewBox="0 0 460 132"
        className="w-full max-w-[560px] mx-auto h-auto"
        role="img"
        aria-label={`Battuta in ${numerator}/${denominator}`}
      >
        {/* 5 Staff lines */}
        {lineYs.map((y) => (
          <line key={y} x1="20" y1={y} x2="444" y2={y} stroke="#BDC5DF" strokeWidth="1.25" />
        ))}

        {/* Opening & closing barlines */}
        <line x1="20" y1={lineYs[0]} x2="20" y2={lineYs[4]} stroke="#4A506B" strokeWidth="2" />
        <line x1="438" y1={lineYs[0]} x2="438" y2={lineYs[4]} stroke="#4A506B" strokeWidth="1.6" />
        <line x1="444" y1={lineYs[0]} x2="444" y2={lineYs[4]} stroke="#171A2B" strokeWidth="3.2" />

        {/* Time signature */}
        <text
          x="48"
          y="55"
          textAnchor="middle"
          fontSize="24"
          fontWeight="700"
          fill="#5562C8"
          fontFamily="var(--font-mono)"
        >
          {numerator}
        </text>
        <text
          x="48"
          y="79"
          textAnchor="middle"
          fontSize="24"
          fontWeight="700"
          fill="#5562C8"
          fontFamily="var(--font-mono)"
        >
          {denominator}
        </text>

        {/* Rendered items */}
        {slotList.map((slot, idx) => {
          const cx = startX + stepX * (idx + 0.5);
          const isActive = activeSlotIndex === idx;

          if (slot.kind === 'missing') {
            return (
              <g key={`missing_${idx}`}>
                <rect
                  x={cx - 24}
                  y={26}
                  width="48"
                  height="64"
                  rx="10"
                  fill="#EEF0FC"
                  stroke="#5562C8"
                  strokeWidth="1.8"
                  strokeDasharray="4 3"
                />
                <text
                  x={cx}
                  y={66}
                  textAnchor="middle"
                  fontSize="24"
                  fontWeight="700"
                  fill="#5562C8"
                  fontFamily="var(--font-mono)"
                >
                  ?
                </text>
              </g>
            );
          }

          const isRest = slot.id.startsWith('rest-');
          const glyphColor = isActive
            ? '#9E4F7E'
            : slot.isRevealed
              ? '#0F7B55'
              : '#171A2B';
          const boxHalfW = Math.min(24, Math.max(16, stepX * 0.44));

          return (
            <g key={`slot_${idx}_${slot.id}`}>
              {isActive && (
                <rect
                  x={cx - boxHalfW}
                  y={22}
                  width={boxHalfW * 2}
                  height="70"
                  rx="10"
                  fill="#F8EDF4"
                  stroke="#9E4F7E"
                  strokeWidth="1.6"
                />
              )}
              {!isActive && slot.isRevealed && (
                <rect
                  x={cx - boxHalfW}
                  y={24}
                  width={boxHalfW * 2}
                  height="68"
                  rx="10"
                  fill="#EAF7F1"
                  stroke="#0F7B55"
                  strokeWidth="1.4"
                />
              )}
              {renderNotationGlyphAt(slot.id, cx, isRest ? 58 : noteY, {
                color: glyphColor,
                stemDirection: 'up',
                scale: glyphScale,
                staffLineYs: lineYs,
                suppressFlags: beamedIndices.has(idx),
              })}
            </g>
          );
        })}

        {/* Beaming bars connecting eighth/sixteenth groups */}
        {beamRuns.map((run) => {
          const x1 = startX + stepX * (run.startIdx + 0.5) + stemXOffset;
          const x2 = startX + stepX * (run.endIdx + 0.5) + stemXOffset;
          const runActive =
            activeSlotIndex !== null &&
            activeSlotIndex >= run.startIdx &&
            activeSlotIndex <= run.endIdx;
          const beamColor = runActive ? '#9E4F7E' : '#171A2B';
          return (
            <g key={`beam_${run.startIdx}_${run.endIdx}`}>
              <rect
                x={x1 - 1}
                y={beamY - 1.5}
                width={Math.max(4, x2 - x1 + 2)}
                height="4.4"
                rx="1"
                fill={beamColor}
              />
              {run.level === 2 && (
                <rect
                  x={x1 - 1}
                  y={beamY + 5.2}
                  width={Math.max(4, x2 - x1 + 2)}
                  height="3.8"
                  rx="1"
                  fill={beamColor}
                />
              )}
            </g>
          );
        })}

        {/* Synchronized metronome beat strip */}
        {activeBeatIndex !== null && activeBeatIndex >= 0 ? (
          <g>
            {Array.from({ length: beatDotsCount }).map((_, b) => {
              const bx = startX + ((usableW) / beatDotsCount) * (b + 0.5);
              const isCurrent = activeBeatIndex === b;
              const isAccent = b === 0 || (denominator === 8 && numerator === 6 && b === 3);
              return (
                <g key={`beat_${b}`}>
                  <rect
                    x={bx - 16}
                    y="100"
                    width="32"
                    height="22"
                    rx="7"
                    fill={isCurrent ? '#5562C8' : '#EEF0F8'}
                  />
                  <text
                    x={bx}
                    y="115"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="700"
                    fill={isCurrent ? '#FFFFFF' : isAccent ? '#5562C8' : '#6A7291'}
                    fontFamily="var(--font-mono)"
                  >
                    {b + 1}
                  </text>
                </g>
              );
            })}
          </g>
        ) : (
          <text
            x="232"
            y="116"
            textAnchor="middle"
            fontSize="11"
            fill="#6A7291"
            fontFamily="var(--font-mono)"
          >
            {footerText}
          </text>
        )}
      </svg>
    </div>
  );
};

export interface InteractiveStaffCanvasProps {
  /** 'explorer' shows all clickable steps with labels; 'read' shows 1 note to guess; 'write' lets student click any line/space to place a note */
  mode: 'explorer' | 'read' | 'write';
  clef?: StaffClef;
  highlightGroup?: 'all' | 'righe' | 'spazi' | 'clef';
  selectedStep?: number | null;
  selectedFigure?: WritableFigureId;
  selectedStem?: StemDirection;
  accidental?: AccidentalType;
  /** Shown after checking a write exercise to overlay the expected correct note if different */
  targetStep?: number | null;
  targetFigure?: WritableFigureId;
  targetStem?: StemDirection;
  targetAccidental?: AccidentalType;
  showNoteLabels?: boolean;
  disabled?: boolean;
  onSelectStep?: (stepFromFirstLine: number) => void;
}

/**
 * Interactive Treble or Bass Clef SVG Staff covering all 13 diatonic steps (-2 through 10)
 * with accurate ledger lines, accidentals, 3rd-line calligraphy guide, and generous click/touch bands.
 */
export const InteractiveStaffCanvas: React.FC<InteractiveStaffCanvasProps> = ({
  mode,
  clef = 'treble',
  highlightGroup = 'all',
  selectedStep = null,
  selectedFigure = 'quarter',
  selectedStem = 'up',
  accidental = 'none',
  targetStep = null,
  targetFigure = 'quarter',
  targetStem = 'up',
  targetAccidental = 'none',
  showNoteLabels = false,
  disabled = false,
  onSelectStep,
}) => {
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  // Staff geometry: 5 lines at steps 0 (1st line), 2 (2nd), 4 (3rd), 6 (4th), 8 (5th)
  const stepHeight = 8;
  const baseY = 128; // 1st line from bottom
  const stepToY = (step: number) => baseY - step * stepHeight;
  const lineSteps = [0, 2, 4, 6, 8];
  const spaceSteps = [1, 3, 5, 7];

  const positions = getStaffPositions(clef);
  const clefAnchorStep = clef === 'bass' ? 6 : 2; // 4th line Fa3 for Bass, 2nd line Sol4 for Treble
  const clefAnchorLabel =
    clef === 'bass' ? '4ª riga tra i due puntini = Fa3' : 'Ricciolo sulla 2ª riga = Sol4';
  const middleLineNote = clef === 'bass' ? 'Re3' : 'Si4';

  const renderLedgerLines = (cx: number, step: number, stroke = '#555C78') => {
    const ledgers: number[] = [];
    if (step <= -2) {
      for (let s = -2; s >= step; s -= 2) ledgers.push(s);
    }
    if (step >= 10) {
      for (let s = 10; s <= step; s += 2) ledgers.push(s);
    }
    return ledgers.map((ls) => (
      <line
        key={`ledger_${cx}_${ls}`}
        x1={cx - 16}
        y1={stepToY(ls)}
        x2={cx + 16}
        y2={stepToY(ls)}
        stroke={stroke}
        strokeWidth="1.7"
      />
    ));
  };

  const activeWriteReadout = (() => {
    if (mode !== 'write') return null;
    if (selectedStep !== null) {
      const pos = getStaffPositionByStep(selectedStep, clef);
      return `Nota posizionata: ${pos.shortSlot} · premi "Verifica scrittura" o clicca un altro punto`;
    }
    if (hoveredStep !== null) {
      const pos = getStaffPositionByStep(hoveredStep, clef);
      return `Posizione: ${pos.shortSlot}`;
    }
    return 'Tocca o clicca una riga o uno spazio sul pentagramma (oppure usa i tasti Su / Giù sotto)';
  })();

  return (
    <div className="w-full rounded-2xl border border-[#DCE0F2] bg-white px-2 sm:px-4 py-3 overflow-hidden select-none">
      <svg
        viewBox="0 0 560 196"
        className="w-full max-w-[640px] mx-auto h-auto"
        role="img"
        aria-label={
          clef === 'bass'
            ? 'Pentagramma interattivo in chiave di basso'
            : 'Pentagramma interattivo in chiave di violino'
        }
      >
        {/* Optional space highlights when teaching 4 spaces */}
        {highlightGroup === 'spazi' &&
          spaceSteps.map((s) => (
            <rect
              key={`space_hl_${s}`}
              x="34"
              y={stepToY(s) - stepHeight}
              width="498"
              height={stepHeight * 2}
              fill="#F8EDF4"
              opacity="0.9"
            />
          ))}

        {/* Five Staff Lines */}
        {lineSteps.map((s, idx) => {
          const y = stepToY(s);
          const isAnchorLine = s === clefAnchorStep;
          const isMiddleLine = s === 4;
          const highlightLine =
            highlightGroup === 'righe' || (highlightGroup === 'clef' && isAnchorLine);
          return (
            <g key={`staff_line_${s}`}>
              <line
                x1="34"
                y1={y}
                x2="532"
                y2={y}
                stroke={
                  highlightGroup === 'clef' && isAnchorLine
                    ? '#9E4F7E'
                    : highlightLine
                      ? '#5562C8'
                      : '#B8C0DC'
                }
                strokeWidth={highlightLine ? 2.2 : 1.35}
              />
              {mode !== 'read' && (
                <text
                  x="22"
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight={isMiddleLine || isAnchorLine ? '700' : '500'}
                  fill={isAnchorLine && highlightGroup === 'clef' ? '#9E4F7E' : '#7D85A2'}
                  fontFamily="var(--font-mono)"
                >
                  {idx + 1}ª
                </text>
              )}
            </g>
          );
        })}

        {/* Clef */}
        {clef === 'bass' ? (
          <BassClefGlyph
            x={42}
            line4Y={stepToY(6)}
            lineSpacing={stepHeight * 2}
            color={highlightGroup === 'clef' ? '#9E4F7E' : '#5562C8'}
          />
        ) : (
          <TrebleClefGlyph
            x={40}
            y={40}
            scale={1.32}
            color={highlightGroup === 'clef' ? '#9E4F7E' : '#5562C8'}
          />
        )}

        {/* Highlight ring on anchor line when explaining the clef */}
        {highlightGroup === 'clef' && (
          <g>
            <circle
              cx={clef === 'bass' ? 85 : 68}
              cy={stepToY(clefAnchorStep)}
              r="11.5"
              fill="none"
              stroke="#9E4F7E"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
            <text
              x={clef === 'bass' ? 108 : 102}
              y={stepToY(clefAnchorStep) + 4}
              fontSize="12"
              fontWeight="700"
              fill="#9E4F7E"
              fontFamily="var(--font-sans)"
            >
              {clefAnchorLabel}
            </text>
          </g>
        )}

        {/* MODE A: Explorer — Interactive ascending scale across all 13 positions */}
        {mode === 'explorer' &&
          positions.map((pos, idx) => {
            const cx = 116 + idx * 33;
            const cy = stepToY(pos.stepFromE4);
            const active = selectedStep === pos.stepFromE4;
            const dimmed =
              (highlightGroup === 'righe' && !pos.isLine) ||
              (highlightGroup === 'spazi' &&
                (pos.isLine || pos.stepFromE4 < 1 || pos.stepFromE4 > 7)) ||
              (highlightGroup === 'clef' && pos.stepFromE4 !== clefAnchorStep);
            const noteColor = active
              ? '#9E4F7E'
              : highlightGroup === 'righe' && pos.isLine
                ? '#5562C8'
                : highlightGroup === 'spazi' &&
                    !pos.isLine &&
                    pos.stepFromE4 >= 1 &&
                    pos.stepFromE4 <= 7
                  ? '#9E4F7E'
                  : '#171A2B';

            return (
              <g
                key={`${clef}_${pos.fullItalianName}`}
                onClick={() => onSelectStep?.(pos.stepFromE4)}
                className="cursor-pointer"
                opacity={dimmed ? 0.22 : 1}
              >
                <rect x={cx - 15} y="22" width="30" height="160" fill="transparent" />
                {active && (
                  <rect
                    x={cx - 14}
                    y={cy - 14}
                    width="28"
                    height="28"
                    rx="14"
                    fill="#F8EDF4"
                    stroke="#9E4F7E"
                    strokeWidth="1.5"
                  />
                )}
                {renderLedgerLines(cx, pos.stepFromE4, noteColor)}
                {renderNotationGlyphAt('whole', cx, cy, {
                  color: noteColor,
                  scale: 0.92,
                  accidental: active ? accidental : 'none',
                })}
                {showNoteLabels && (
                  <text
                    x={cx}
                    y="178"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={active ? '700' : '600'}
                    fill={active ? '#9E4F7E' : '#4A506B'}
                    fontFamily="var(--font-mono)"
                  >
                    {active && accidental !== 'none'
                      ? formatAccidentalNote(pos, accidental).shortLabel
                      : pos.noteName}
                  </text>
                )}
              </g>
            );
          })}

        {/* MODE B: Read — Single clean note centered on staff */}
        {mode === 'read' && selectedStep !== null && (
          <g>
            {renderLedgerLines(295, selectedStep, '#171A2B')}
            {renderNotationGlyphAt(selectedFigure, 295, stepToY(selectedStep), {
              color: '#171A2B',
              stemDirection: selectedStep < 4 ? 'up' : 'down',
              scale: 1.12,
              accidental,
            })}
            {showNoteLabels && (() => {
              const pos = getStaffPositionByStep(selectedStep, clef);
              const fmt = formatAccidentalNote(pos, accidental);
              return (
                <text
                  x="295"
                  y="178"
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="700"
                  fill="#5562C8"
                  fontFamily="var(--font-mono)"
                >
                  {fmt.fullLabel} · {pos.shortSlot}
                </text>
              );
            })()}
          </g>
        )}

        {/* MODE C: Write — Interactive hit bands across all 13 diatonic steps */}
        {mode === 'write' && (
          <g>
            {/* Subtle 3rd-line stem-rule guide marker */}
            <text
              x="530"
              y={stepToY(4) - 4}
              textAnchor="end"
              fontSize="10"
              fill="#7D85A2"
              fontFamily="var(--font-sans)"
            >
              3ª riga ({middleLineNote})
            </text>

            {/* Clickable horizontal bands for every diatonic step */}
            {!disabled &&
              positions.map((pos) => {
                const y = stepToY(pos.stepFromE4);
                const isHover = hoveredStep === pos.stepFromE4;
                return (
                  <g
                    key={`hit_${clef}_${pos.stepFromE4}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredStep(pos.stepFromE4)}
                    onMouseLeave={() => setHoveredStep((h) => (h === pos.stepFromE4 ? null : h))}
                    onClick={() => onSelectStep?.(pos.stepFromE4)}
                  >
                    <rect
                      x="108"
                      y={y - stepHeight / 2}
                      width="388"
                      height={stepHeight}
                      fill={isHover ? '#EEF0FC' : 'transparent'}
                      opacity={isHover ? 0.72 : 0}
                    />
                  </g>
                );
              })}

            {/* Hover ghost note preview */}
            {!disabled && hoveredStep !== null && hoveredStep !== selectedStep && (
              <g opacity="0.38" pointerEvents="none">
                {renderLedgerLines(285, hoveredStep, '#5562C8')}
                {renderNotationGlyphAt(selectedFigure, 285, stepToY(hoveredStep), {
                  color: '#5562C8',
                  stemDirection: selectedFigure === 'whole' ? 'none' : selectedStem,
                  scale: 1.1,
                  accidental,
                })}
              </g>
            )}

            {/* User-placed note */}
            {selectedStep !== null && (
              <g pointerEvents="none">
                {renderLedgerLines(
                  targetStep !== null && targetStep !== selectedStep ? 245 : 285,
                  selectedStep,
                  targetStep !== null
                    ? targetStep === selectedStep
                      ? '#0F7B55'
                      : '#C6384B'
                    : '#171A2B',
                )}
                {renderNotationGlyphAt(
                  selectedFigure,
                  targetStep !== null && targetStep !== selectedStep ? 245 : 285,
                  stepToY(selectedStep),
                  {
                    color:
                      targetStep !== null
                        ? targetStep === selectedStep
                          ? '#0F7B55'
                          : '#C6384B'
                        : '#171A2B',
                    stemDirection: selectedFigure === 'whole' ? 'none' : selectedStem,
                    scale: 1.12,
                    accidental,
                  },
                )}
              </g>
            )}

            {/* Expected correct target note shown side-by-side after checking if user missed */}
            {targetStep !== null && targetStep !== selectedStep && (
              <g pointerEvents="none">
                {renderLedgerLines(345, targetStep, '#0F7B55')}
                {renderNotationGlyphAt(targetFigure, 345, stepToY(targetStep), {
                  color: '#0F7B55',
                  stemDirection: targetFigure === 'whole' ? 'none' : targetStem,
                  scale: 1.12,
                  accidental: targetAccidental,
                })}
                <text
                  x="345"
                  y="179"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0F7B55"
                  fontFamily="var(--font-sans)"
                >
                  Corretta ({getStaffPositionByStep(targetStep, clef).fullItalianName})
                </text>
              </g>
            )}

            {/* Quiet footer guidance */}
            {targetStep === null && activeWriteReadout && (
              <text
                x="295"
                y="179"
                textAnchor="middle"
                fontSize="11.5"
                fill="#6A7291"
                fontFamily="var(--font-sans)"
              >
                {activeWriteReadout}
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
