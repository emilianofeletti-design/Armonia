import React, { useState } from 'react';
import {
  getStaffPositionByStep,
  NOTE_VALUE_MAP,
  STAFF_POSITIONS,
  type NotationSymbolId,
  type StemDirection,
  type WritableFigureId,
} from '../shared/fundamentalsEngine';

/** Reusable self-contained vector Treble Clef centered on G4 line */
function TrebleClefGlyph({ x = 22, y = 26, scale = 1, color = '#5562C8' }: {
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
    // Hangs UNDER the 4th line (second line from top)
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
    // Sits ON TOP of the 3rd line (middle line)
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

  // Notes
  const isWhole = symbolId === 'whole';
  const isHollow = symbolId === 'whole' || symbolId === 'half' || symbolId === 'dotted-half';
  const hasDot = symbolId === 'dotted-half' || symbolId === 'dotted-quarter';
  const flagCount = symbolId === 'sixteenth' ? 2 : symbolId === 'eighth' ? 1 : 0;

  const rx = (isWhole ? 9.5 : 8.2) * scale;
  const ry = (isWhole ? 6.2 : 5.7) * scale;
  const stemLen = 36 * scale;
  const stemX = stemDir === 'up' ? cx + rx * 0.88 : cx - rx * 0.88;
  const stemY1 = stemDir === 'up' ? cy - ry * 0.25 : cy + ry * 0.25;
  const stemY2 = stemDir === 'up' ? cy - stemLen : cy + stemLen;

  return (
    <g key={`note_${symbolId}`}>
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
      {hasDot && <circle cx={cx + rx + 5.5 * scale} cy={cy - 1.5 * scale} r={2.6 * scale} fill={color} />}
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

/** Renders a visual measure in 2/4, 3/4, or 4/4 with optional missing slot for "Completa la Battuta" */
export const MeasureVisualizerSvg: React.FC<{
  numerator: 2 | 3 | 4;
  denominator?: 4;
  itemsBefore: NotationSymbolId[];
  itemsAfter?: NotationSymbolId[];
  showMissingSlot?: boolean;
  revealedSymbol?: NotationSymbolId | null;
}> = ({
  numerator,
  denominator = 4,
  itemsBefore,
  itemsAfter = [],
  showMissingSlot = false,
  revealedSymbol = null,
}) => {
  const lineYs: [number, number, number, number, number] = [34, 46, 58, 70, 82];
  const slotList: ({ kind: 'symbol'; id: NotationSymbolId; isRevealed?: boolean } | { kind: 'missing' })[] = [
    ...itemsBefore.map((id) => ({ kind: 'symbol' as const, id })),
    ...(showMissingSlot
      ? revealedSymbol
        ? [{ kind: 'symbol' as const, id: revealedSymbol, isRevealed: true }]
        : [{ kind: 'missing' as const }]
      : []),
    ...itemsAfter.map((id) => ({ kind: 'symbol' as const, id })),
  ];

  const startX = 96;
  const endX = 432;
  const usableW = endX - startX;

  // Compute x positions evenly with comfortable breathing room
  const count = Math.max(1, slotList.length);
  const stepX = usableW / count;

  return (
    <div className="w-full rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] px-3 py-3 overflow-hidden">
      <svg
        viewBox="0 0 460 124"
        className="w-full max-w-[540px] mx-auto h-auto"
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
          const glyphColor = slot.isRevealed ? '#0F7B55' : '#171A2B';
          return (
            <g key={`slot_${idx}_${slot.id}`}>
              {slot.isRevealed && (
                <rect
                  x={cx - 24}
                  y={24}
                  width="48"
                  height="68"
                  rx="10"
                  fill="#EAF7F1"
                  stroke="#0F7B55"
                  strokeWidth="1.4"
                />
              )}
              {renderNotationGlyphAt(slot.id, cx, isRest ? 58 : 70, {
                color: glyphColor,
                stemDirection: 'up',
                scale: 0.94,
                staffLineYs: lineYs,
              })}
            </g>
          );
        })}

        {/* Quiet beat count footer */}
        <text
          x="232"
          y="112"
          textAnchor="middle"
          fontSize="11"
          fill="#6A7291"
          fontFamily="var(--font-mono)"
        >
          {`Misura da ${numerator} tempi · 1 tempo = 1 semiminima (1/4)`}
        </text>
      </svg>
    </div>
  );
};

export interface InteractiveStaffCanvasProps {
  /** 'explorer' shows all clickable steps with labels; 'read' shows 1 note to guess; 'write' lets student click any line/space to place a note */
  mode: 'explorer' | 'read' | 'write';
  highlightGroup?: 'all' | 'righe' | 'spazi' | 'clef';
  selectedStep?: number | null;
  selectedFigure?: WritableFigureId;
  selectedStem?: StemDirection;
  /** Shown after checking a write exercise to overlay the expected correct note if different */
  targetStep?: number | null;
  targetFigure?: WritableFigureId;
  targetStem?: StemDirection;
  showNoteLabels?: boolean;
  disabled?: boolean;
  onSelectStep?: (stepFromE4: number) => void;
}

/**
 * Interactive Treble Clef SVG Staff covering Do4 (-2) through La5 (10) with
 * generous click/touch bands, accurate ledger lines, and real-time engraving feedback.
 */
export const InteractiveStaffCanvas: React.FC<InteractiveStaffCanvasProps> = ({
  mode,
  highlightGroup = 'all',
  selectedStep = null,
  selectedFigure = 'quarter',
  selectedStem = 'up',
  targetStep = null,
  targetFigure = 'quarter',
  targetStem = 'up',
  showNoteLabels = false,
  disabled = false,
  onSelectStep,
}) => {
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  // Staff geometry: 5 lines at steps 0 (E4), 2 (G4), 4 (B4), 6 (D5), 8 (F5)
  // Step height = 8px -> generous 16px line spacing, clean readable ledger lines
  const stepHeight = 8;
  const baseY = 128; // E4 (1st line from bottom)
  const stepToY = (step: number) => baseY - step * stepHeight;
  const lineSteps = [0, 2, 4, 6, 8];
  const spaceSteps = [1, 3, 5, 7];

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

  return (
    <div className="w-full rounded-2xl border border-[#DCE0F2] bg-white px-2 sm:px-4 py-3 overflow-hidden select-none">
      <svg
        viewBox="0 0 560 194"
        className="w-full max-w-[640px] mx-auto h-auto"
        role="img"
        aria-label="Pentagramma interattivo in chiave di violino"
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
          const isGLine = s === 2;
          const isMiddleLine = s === 4;
          const highlightLine =
            highlightGroup === 'righe' || (highlightGroup === 'clef' && isGLine);
          return (
            <g key={`staff_line_${s}`}>
              <line
                x1="34"
                y1={y}
                x2="532"
                y2={y}
                stroke={
                  highlightGroup === 'clef' && isGLine
                    ? '#9E4F7E'
                    : highlightLine
                      ? '#5562C8'
                      : '#B8C0DC'
                }
                strokeWidth={highlightLine ? 2.2 : 1.35}
              />
              {/* Quiet line numbers on left edge in explorer/write mode */}
              {mode !== 'read' && (
                <text
                  x="22"
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="10"
                  fontWeight={isMiddleLine || isGLine ? '700' : '500'}
                  fill={isGLine && highlightGroup === 'clef' ? '#9E4F7E' : '#7D85A2'}
                  fontFamily="var(--font-mono)"
                >
                  {idx + 1}ª
                </text>
              )}
            </g>
          );
        })}

        {/* Treble Clef centered on G4 line (y = 112) */}
        <TrebleClefGlyph
          x={40}
          y={40}
          scale={1.32}
          color={highlightGroup === 'clef' ? '#9E4F7E' : '#5562C8'}
        />

        {/* Highlight ring on 2nd line G4 when explaining the clef */}
        {highlightGroup === 'clef' && (
          <g>
            <circle
              cx="68"
              cy={stepToY(2)}
              r="11"
              fill="none"
              stroke="#9E4F7E"
              strokeWidth="2"
              strokeDasharray="3 2"
            />
            <text
              x="102"
              y={stepToY(2) + 4}
              fontSize="12"
              fontWeight="700"
              fill="#9E4F7E"
              fontFamily="var(--font-sans)"
            >
              Ricciolo sulla 2ª riga = Sol4
            </text>
          </g>
        )}

        {/* MODE A: Explorer — Interactive ascending scale across Do4..La5 */}
        {mode === 'explorer' &&
          STAFF_POSITIONS.map((pos, idx) => {
            const cx = 116 + idx * 33;
            const cy = stepToY(pos.stepFromE4);
            const active = selectedStep === pos.stepFromE4;
            const dimmed =
              (highlightGroup === 'righe' && !pos.isLine) ||
              (highlightGroup === 'spazi' && (pos.isLine || pos.stepFromE4 < 1 || pos.stepFromE4 > 7)) ||
              (highlightGroup === 'clef' && pos.stepFromE4 !== 2);
            const noteColor = active
              ? '#9E4F7E'
              : highlightGroup === 'righe' && pos.isLine
                ? '#5562C8'
                : highlightGroup === 'spazi' && !pos.isLine && pos.stepFromE4 >= 1 && pos.stepFromE4 <= 7
                  ? '#9E4F7E'
                  : '#171A2B';

            return (
              <g
                key={pos.fullItalianName}
                onClick={() => onSelectStep?.(pos.stepFromE4)}
                className="cursor-pointer"
                opacity={dimmed ? 0.22 : 1}
              >
                {/* Generous clickable hit column */}
                <rect x={cx - 15} y="24" width="30" height="156" fill="transparent" />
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
                {renderNotationGlyphAt('whole', cx, cy, { color: noteColor, scale: 0.92 })}
                {showNoteLabels && (
                  <text
                    x={cx}
                    y="176"
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight={active ? '700' : '600'}
                    fill={active ? '#9E4F7E' : '#4A506B'}
                    fontFamily="var(--font-mono)"
                  >
                    {pos.noteName}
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
            })}
            {showNoteLabels && (
              <text
                x="295"
                y="176"
                textAnchor="middle"
                fontSize="13"
                fontWeight="700"
                fill="#5562C8"
                fontFamily="var(--font-mono)"
              >
                {getStaffPositionByStep(selectedStep).fullItalianName} ·{' '}
                {getStaffPositionByStep(selectedStep).shortSlot}
              </text>
            )}
          </g>
        )}

        {/* MODE C: Write — Interactive hit bands from Do4 (-2) to La5 (10) */}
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
              3ª riga (Si4)
            </text>

            {/* Clickable horizontal bands for every diatonic step */}
            {!disabled &&
              STAFF_POSITIONS.map((pos) => {
                const y = stepToY(pos.stepFromE4);
                const isHover = hoveredStep === pos.stepFromE4;
                return (
                  <g
                    key={`hit_${pos.stepFromE4}`}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredStep(pos.stepFromE4)}
                    onMouseLeave={() => setHoveredStep((h) => (h === pos.stepFromE4 ? null : h))}
                    onClick={() => onSelectStep?.(pos.stepFromE4)}
                  >
                    <rect
                      x="110"
                      y={y - stepHeight / 2}
                      width="380"
                      height={stepHeight}
                      fill={isHover ? '#EEF0FC' : 'transparent'}
                      opacity={isHover ? 0.65 : 0}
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
                })}
                <text
                  x="345"
                  y="178"
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill="#0F7B55"
                  fontFamily="var(--font-sans)"
                >
                  Corretta ({getStaffPositionByStep(targetStep).fullItalianName})
                </text>
              </g>
            )}

            {selectedStep === null && (
              <text
                x="295"
                y="176"
                textAnchor="middle"
                fontSize="12"
                fill="#6A7291"
                fontFamily="var(--font-sans)"
              >
                Tocca o clicca una riga o uno spazio sul pentagramma per scrivere la nota
              </text>
            )}
          </g>
        )}
      </svg>
    </div>
  );
};
