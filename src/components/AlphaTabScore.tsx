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
  focusedStandMode?: boolean;
}

function applyResponsiveDisplaySettings(
  settings: alphaTab.Settings,
  containerWidth: number,
  exercise: SolfeggioExercise,
  focusedStandMode: boolean,
): void {
  const w = containerWidth > 0 ? containerWidth : 340;
  const avgEventsPerBar = exercise.events.length / Math.max(1, exercise.barsCount);
  const isDense = avgEventsPerBar > 5.5 || exercise.timeSignature.numerator === 6;

  settings.display.layoutMode = alphaTab.LayoutMode.Page;

  if (w < 400) {
    // Portrait phone: 1 bar per row for dense/6-8 rhythms, 2 compact bars for standard 4/4
    settings.display.barsPerRow = isDense || w < 335 ? 1 : 2;
    settings.display.scale = isDense || w < 335 ? 0.86 : 0.78;
    settings.display.stretchForce = 0.78;
    settings.display.padding = [8, 6, 12, 6];
  } else if (w < 560) {
    settings.display.barsPerRow = 2;
    settings.display.scale = 0.88;
    settings.display.stretchForce = 0.84;
    settings.display.padding = [10, 8, 12, 8];
  } else if (w < 820) {
    // Mobile landscape & small tablet: fit up to 4 bars per row cleanly
    settings.display.barsPerRow = Math.min(4, Math.max(2, exercise.barsCount));
    settings.display.scale = focusedStandMode ? 0.86 : 0.9;
    settings.display.stretchForce = 0.86;
    settings.display.padding = focusedStandMode ? [8, 10, 10, 10] : [12, 10, 14, 10];
  } else {
    settings.display.barsPerRow = Math.min(4, Math.max(2, exercise.barsCount));
    settings.display.scale = 1.0;
    settings.display.stretchForce = 0.9;
    settings.display.padding = [14, 14, 18, 14];
  }
}

export const AlphaTabScore: React.FC<AlphaTabScoreProps> = ({
  exercise,
  courseType,
  isCountingIn = false,
  isPerforming,
  progressMs,
  beatResults = null,
  focusedStandMode = false,
}) => {
  const scrollWrapRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<alphaTab.AlphaTabApi | null>(null);
  const [beatBoxes, setBeatBoxes] = useState<BeatLayoutBox[]>([]);
  const [renderError, setRenderError] = useState<string>('');
  const [isRendered, setIsRendered] = useState<boolean>(false);
  const [needsHorizontalScroll, setNeedsHorizontalScroll] = useState<boolean>(false);

  const exerciseRef = useRef(exercise);
  exerciseRef.current = exercise;
  const busyRef = useRef(false);
  busyRef.current = isCountingIn || isPerforming;
  const focusedRef = useRef(focusedStandMode);
  focusedRef.current = focusedStandMode;
  const lastScrolledRowYRef = useRef<number | null>(null);

  useEffect(() => {
    const hostEl = hostRef.current;
    if (!hostEl) return;

    setRenderError('');
    setIsRendered(false);
    setBeatBoxes([]);
    setNeedsHorizontalScroll(false);
    lastScrolledRowYRef.current = null;

    const settings = new alphaTab.Settings();
    settings.core.engine = 'svg';
    settings.core.enableLazyLoading = false;
    settings.core.useWorkers = true;
    settings.core.fontDirectory = `${import.meta.env.BASE_URL}font/`;
    settings.core.includeNoteBounds = false;

    applyResponsiveDisplaySettings(settings, hostEl.clientWidth, exerciseRef.current, focusedRef.current);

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

      // Only allow horizontal scroll if alphaTab truly exceeded container width beyond subpixel rounding
      const surface = hostEl.querySelector('.at-surface') as HTMLElement | null;
      const surfaceWidth = surface ? surface.offsetWidth : hostEl.scrollWidth;
      setNeedsHorizontalScroll(surfaceWidth > hostEl.clientWidth + 8);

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
    let resizeTimer: number | null = null;
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            if (busyRef.current) return;
            const nextW = Math.round(entries[0]?.contentRect.width ?? hostEl.clientWidth);
            // Ignore vertical-only viewport shifts (e.g. mobile Safari URL bar collapse while scrolling)
            if (nextW > 0 && Math.abs(nextW - lastWidth) > 18) {
              lastWidth = nextW;
              if (resizeTimer !== null) window.clearTimeout(resizeTimer);
              resizeTimer = window.setTimeout(() => {
                resizeTimer = null;
                if (busyRef.current || apiRef.current !== api) return;
                applyResponsiveDisplaySettings(
                  api.settings,
                  nextW,
                  exerciseRef.current,
                  focusedRef.current,
                );
                api.updateSettings();
                api.render();
              }, 90);
            }
          })
        : null;
    ro?.observe(hostEl);

    return () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      ro?.disconnect();
      offPostRender();
      offError();
      apiRef.current = null;
      api.destroy();
    };
  }, [exercise.alphaTex, exercise.barsCount, focusedStandMode]);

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

  // In focused Leggio mode, smoothly keep the active staff row centered inside the score scrollport
  useEffect(() => {
    if (!focusedStandMode || !isPerforming || !liveCursor) return;
    const wrap = scrollWrapRef.current;
    if (!wrap) return;
    const rowY = Math.round(liveCursor.y);
    if (lastScrolledRowYRef.current !== null && Math.abs(lastScrolledRowYRef.current - rowY) < 18) {
      return;
    }
    lastScrolledRowYRef.current = rowY;
    wrap.scrollTo({
      top: Math.max(0, rowY - 12),
      behavior: 'smooth',
    });
  }, [focusedStandMode, isPerforming, liveCursor]);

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
    <div
      ref={scrollWrapRef}
      className={`relative w-full rounded-2xl border border-[#DCE0F2] bg-white ${
        needsHorizontalScroll ? 'overflow-x-auto touch-pan-x touch-pan-y' : 'overflow-x-hidden touch-pan-y'
      } ${focusedStandMode ? 'max-h-[44vh] sm:max-h-[54vh] overflow-y-auto' : ''}`}
    >
      {renderError ? (
        <div className="p-6 text-sm text-[#C6384B]">
          Impossibile visualizzare lo spartito: {renderError}
        </div>
      ) : (
        <div className="relative w-max min-w-full select-none">
          <div ref={hostRef} className="w-full min-h-[164px]" />

          {/* Post-performance note-by-note status indicators overlaid cleanly at exact note coordinates */}
          {isRendered && beatResults && beatBoxes.length > 0 && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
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
                    className="absolute rounded-md flex flex-col items-center justify-end pb-0.5"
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
