import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as alphaTab from '@coderline/alphatab';
import type { EvaluatedBeatResult, SolfeggioCourseType, SolfeggioExercise } from '../shared/solfeggioTypes';

interface BeatLayoutBox {
  expectedIndex: number;
  startMs: number;
  endMs: number;
  onNotesX: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface AlphaTabScoreProps {
  exercise: SolfeggioExercise;
  courseType: SolfeggioCourseType;
  isCountingIn?: boolean;
  isPerforming: boolean;
  progressMs: number;
  beatResults?: EvaluatedBeatResult[] | null;
}

export const AlphaTabScore: React.FC<AlphaTabScoreProps> = ({
  exercise,
  courseType,
  isCountingIn = false,
  isPerforming,
  progressMs,
  beatResults = null,
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<alphaTab.AlphaTabApi | null>(null);
  const [beatBoxes, setBeatBoxes] = useState<BeatLayoutBox[]>([]);
  const [renderError, setRenderError] = useState<string>('');
  const [isRendered, setIsRendered] = useState<boolean>(false);

  const exerciseRef = useRef(exercise);
  exerciseRef.current = exercise;
  const busyRef = useRef(false);
  busyRef.current = isCountingIn || isPerforming;

  useEffect(() => {
    const hostEl = hostRef.current;
    if (!hostEl) return;

    setRenderError('');
    setIsRendered(false);
    setBeatBoxes([]);

    const settings = new alphaTab.Settings();
    settings.core.engine = 'svg';
    settings.core.enableLazyLoading = false;
    settings.core.useWorkers = true;
    settings.core.fontDirectory = `${import.meta.env.BASE_URL}font/`;
    settings.core.includeNoteBounds = false;

    settings.display.layoutMode = alphaTab.LayoutMode.Page;
    settings.display.barsPerRow = Math.min(4, Math.max(2, exerciseRef.current.barsCount));
    settings.display.scale = 1.02;
    settings.display.stretchForce = 0.9;
    settings.display.padding = [14, 16, 18, 16];

    settings.notation.elements.set(alphaTab.NotationElement.ScoreTitle, false);
    settings.notation.elements.set(alphaTab.NotationElement.ScoreSubTitle, false);
    settings.notation.elements.set(alphaTab.NotationElement.ScoreArtist, false);
    settings.notation.elements.set(alphaTab.NotationElement.TrackNames, false);
    settings.notation.elements.set(alphaTab.NotationElement.GuitarTuning, false);
    settings.notation.elements.set(alphaTab.NotationElement.ChordDiagrams, false);

    settings.player.enablePlayer = false;

    const api = new alphaTab.AlphaTabApi(hostEl, settings);
    apiRef.current = api;

    const extractBeatPositions = () => {
      const lookup = api.renderer?.boundsLookup;
      const score = api.score;
      const curExercise = exerciseRef.current;
      if (!lookup || !score || !score.tracks.length || !score.tracks[0].staves.length) {
        return;
      }

      const staff = score.tracks[0].staves[0];
      const renderedBeats = staff.bars.flatMap((bar) => bar.voices[0]?.beats ?? []);
      const boxes: BeatLayoutBox[] = [];

      for (let i = 0; i < Math.min(renderedBeats.length, curExercise.events.length); i++) {
        const beat = renderedBeats[i];
        const ev = curExercise.events[i];
        const found = lookup.findBeat(beat);
        if (!found) continue;

        const barVisual = found.barBounds?.masterBarBounds?.visualBounds ?? found.visualBounds;
        boxes.push({
          expectedIndex: ev.index,
          startMs: ev.expectedMs,
          endMs: ev.endMs,
          onNotesX: found.onNotesX,
          x: found.visualBounds.x,
          y: barVisual.y,
          w: found.visualBounds.w,
          h: barVisual.h,
        });
      }

      setBeatBoxes(boxes);
      setIsRendered(true);
    };

    const offPostRender = api.postRenderFinished.on(() => {
      extractBeatPositions();
    });
    const offError = api.error.on((err) => {
      const msg = err instanceof Error ? err.message : String(err ?? 'Errore rendering spartito');
      setRenderError(msg);
    });

    try {
      api.tex(exerciseRef.current.alphaTex);
    } catch (err) {
      setRenderError(err instanceof Error ? err.message : 'Errore sintassi AlphaTex');
    }

    let lastWidth = hostEl.clientWidth;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            if (busyRef.current) return;
            const nextW = entries[0]?.contentRect.width ?? hostEl.clientWidth;
            if (Math.abs(nextW - lastWidth) > 28) {
              lastWidth = nextW;
              api.render();
            }
          })
        : null;
    ro?.observe(hostEl);

    return () => {
      ro?.disconnect();
      offPostRender();
      offError();
      apiRef.current = null;
      api.destroy();
    };
  }, [exercise.alphaTex, exercise.barsCount]);

  // Compute live cursor coordinates smoothly interpolated between current beat & next beat in same bar row
  const liveCursor = useMemo(() => {
    if (beatBoxes.length === 0) return null;

    if (isCountingIn && !isPerforming) {
      const first = beatBoxes[0];
      return {
        x: first.onNotesX,
        y: first.y,
        h: Math.max(44, first.h),
        activeBeatIndex: 0,
        standby: true,
      };
    }

    if (!isPerforming) return null;

    const clampedMs = Math.max(0, Math.min(exercise.totalDurationMs, progressMs));

    let currentIdx = beatBoxes.length - 1;
    for (let i = 0; i < beatBoxes.length; i++) {
      if (clampedMs >= beatBoxes[i].startMs && clampedMs < beatBoxes[i].endMs) {
        currentIdx = i;
        break;
      }
    }

    const cur = beatBoxes[currentIdx];
    const next = beatBoxes[currentIdx + 1];
    const span = Math.max(1, cur.endMs - cur.startMs);
    const localProgress = Math.max(0, Math.min(1, (clampedMs - cur.startMs) / span));

    let cursorX = cur.onNotesX;
    if (next && Math.abs(next.y - cur.y) < 12 && next.onNotesX > cur.onNotesX) {
      cursorX = cur.onNotesX + (next.onNotesX - cur.onNotesX) * localProgress;
    } else {
      cursorX = cur.onNotesX + Math.max(12, cur.w * 0.55) * localProgress;
    }

    return {
      x: cursorX,
      y: cur.y,
      h: Math.max(44, cur.h),
      activeBeatIndex: currentIdx,
      standby: false,
    };
  }, [isCountingIn, isPerforming, beatBoxes, progressMs, exercise.totalDurationMs]);

  const resultMap = useMemo(() => {
    const map = new Map<number, EvaluatedBeatResult>();
    if (!beatResults) return map;
    for (const r of beatResults) {
      map.set(r.expectedIndex, r);
    }
    return map;
  }, [beatResults]);

  const accentColor = courseType === 'melodic' ? '#9E4F7E' : '#5562C8';

  return (
    <div className="relative w-full rounded-2xl border border-[#DCE0F2] bg-white overflow-x-auto">
      {renderError ? (
        <div className="p-6 text-sm text-[#C6384B]">
          Impossibile visualizzare lo spartito: {renderError}
        </div>
      ) : (
        <div className="relative min-w-[540px] w-full select-none">
          <div ref={hostRef} className="w-full min-h-[155px]" />

          {/* Post-performance note-by-note status indicators overlaid on rendered staff */}
          {isRendered && beatResults && beatBoxes.length > 0 && (
            <div className="pointer-events-none absolute inset-0">
              {beatBoxes.map((box) => {
                const res = resultMap.get(box.expectedIndex);
                if (!res || res.isTiedContinuation) return null;

                let dotColor = '#0F7B55';
                let bandBg = 'rgba(15, 123, 85, 0.08)';
                if (res.status === 'good') {
                  dotColor = '#0F7B55';
                  bandBg = 'rgba(15, 123, 85, 0.06)';
                } else if (res.status === 'early' || res.status === 'late') {
                  dotColor = '#B57B0A';
                  bandBg = 'rgba(181, 123, 10, 0.11)';
                } else if (
                  res.status === 'missed' ||
                  res.status === 'wrong-pitch' ||
                  res.status === 'extra-on-rest'
                ) {
                  dotColor = '#C6384B';
                  bandBg = 'rgba(198, 56, 75, 0.12)';
                } else if (res.status === 'rest-ok') {
                  dotColor = '#6A7291';
                  bandBg = 'transparent';
                }

                return (
                  <div
                    key={box.expectedIndex}
                    style={{
                      left: `${Math.max(0, box.onNotesX - 11)}px`,
                      top: `${Math.max(4, box.y + 4)}px`,
                      width: '22px',
                      height: `${Math.max(36, box.h - 8)}px`,
                      backgroundColor: bandBg,
                    }}
                    className="rounded-md flex flex-col items-center justify-end pb-0.5"
                  >
                    <span
                      style={{ backgroundColor: dotColor }}
                      className="w-2 h-2 rounded-full"
                    />
                  </div>
                );
              })}
            </div>
          )}

          {/* Synchronized Live Cursor (pulses gently on Beat 1 during pre-count) */}
          {isRendered && liveCursor && (
            <div
              style={{
                transform: `translate3d(${liveCursor.x}px, ${liveCursor.y + 4}px, 0)`,
                height: `${Math.max(40, liveCursor.h - 8)}px`,
                backgroundColor: accentColor,
                opacity: liveCursor.standby ? 0.55 : 0.95,
              }}
              className={`pointer-events-none absolute top-0 left-0 w-[2.5px] rounded-full shadow-xs will-change-transform ${
                liveCursor.standby ? 'animate-pulse' : ''
              }`}
              aria-hidden="true"
            />
          )}
        </div>
      )}
    </div>
  );
};
