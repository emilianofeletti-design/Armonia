import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  PenTool,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  computeFundamentalsProgress,
  evaluateStaffWritingAnswer,
  FUNDAMENTALS_DRILLS,
  generateFundamentalsSession,
  getExpectedStemDirection,
  getStaffPositionByStep,
  NOTE_VALUE_CATALOG,
  NOTE_VALUE_MAP,
  type FundamentalsChoiceQuestion,
  type FundamentalsQuestion,
  type FundamentalsWriteQuestion,
  type NotationSymbolId,
  type StaffWritingCheckResult,
  type StemDirection,
  type WritableFigureId,
} from '../shared/fundamentalsEngine';
import type { FundamentalsDrillId, SolfeggioCourseType } from '../shared/solfeggioTypes';
import {
  playFundamentalsRhythmPreview,
  playSingleMelodicGuideSample,
  type FundamentalsRhythmNote,
} from '../engine/solfeggioAudioEngine';
import {
  recordFundamentalsDrillResult,
  type RecordedFundamentalsOutcome,
  type SolfeggioStoreState,
} from '../lib/solfeggioStorage';
import type { LocalStoreSnapshot } from '../lib/storage';
import {
  InteractiveStaffCanvas,
  MeasureVisualizerSvg,
  NotationSymbolSvg,
} from './NotationGlyphSvg';

interface SolfeggioFundamentalsViewProps {
  mainStore: LocalStoreSnapshot;
  solfeggioStore: SolfeggioStoreState;
  onUpdateStores: (nextMain: LocalStoreSnapshot, nextSolfeggio: SolfeggioStoreState) => void;
  onNavigateCourse: (course: SolfeggioCourseType) => void;
}

type FundamentalsMode = 'guide' | 'drills';
type GuideLessonStep = 'valori' | 'pentagramma' | 'scrittura';

const SANDBOX_PALETTE: NotationSymbolId[] = [
  'whole',
  'dotted-half',
  'half',
  'quarter',
  'eighth',
  'rest-half',
  'rest-quarter',
  'rest-eighth',
];

const WRITABLE_FIGURES: { id: WritableFigureId; label: string; beats: string }[] = [
  { id: 'whole', label: 'Semibreve', beats: '4 tempi' },
  { id: 'half', label: 'Minima', beats: '2 tempi' },
  { id: 'quarter', label: 'Semiminima', beats: '1 tempo' },
  { id: 'eighth', label: 'Croma', beats: '½ tempo' },
];

function buildRhythmNotesFromSymbols(symbols: NotationSymbolId[]): {
  notes: FundamentalsRhythmNote[];
  totalBeats: number;
} {
  let cursor = 0;
  const notes: FundamentalsRhythmNote[] = [];
  for (const sym of symbols) {
    const spec = NOTE_VALUE_MAP[sym];
    notes.push({
      startBeat: cursor,
      durationBeats: spec.beatsIn44,
      isRest: spec.isRest,
    });
    cursor += spec.beatsIn44;
  }
  return { notes, totalBeats: Math.max(1, cursor) };
}

export const SolfeggioFundamentalsView: React.FC<SolfeggioFundamentalsViewProps> = ({
  mainStore,
  solfeggioStore,
  onUpdateStores,
  onNavigateCourse,
}) => {
  const [mode, setMode] = useState<FundamentalsMode>('guide');
  const [guideStep, setGuideStep] = useState<GuideLessonStep>('valori');

  // Guide 1: Note values & 4/4 Measure Builder sandbox
  const [selectedSymbolId, setSelectedSymbolId] = useState<NotationSymbolId>('quarter');
  const [sandboxBar, setSandboxBar] = useState<NotationSymbolId[]>(['half', 'quarter', 'quarter']);
  const [isPlayingAudio, setIsPlayingAudio] = useState<boolean>(false);
  const stopAudioRef = useRef<(() => void) | null>(null);
  const audioTimerRef = useRef<number | null>(null);

  // Guide 2: Interactive Staff Explorer
  const [staffHighlight, setStaffHighlight] = useState<'all' | 'clef' | 'righe' | 'spazi'>('all');
  const [explorerStep, setExplorerStep] = useState<number>(2); // Sol4 (2nd line)

  // Guide 3: Interactive Writing Sandbox
  const [writeSandboxFigure, setWriteSandboxFigure] = useState<WritableFigureId>('quarter');
  const [writeSandboxStep, setWriteSandboxStep] = useState<number>(2); // Sol4

  // Drills runner state
  const [activeDrillId, setActiveDrillId] = useState<FundamentalsDrillId | null>(null);
  const [drillSeed, setDrillSeed] = useState<number>(() => Math.floor(Math.random() * 9000) + 100);
  const [questions, setQuestions] = useState<FundamentalsQuestion[]>([]);
  const [qIndex, setQIndex] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);

  // Interactive staff writing answer state (F4)
  const [writeFigure, setWriteFigure] = useState<WritableFigureId>('quarter');
  const [writeStem, setWriteStem] = useState<StemDirection>('up');
  const [writeStep, setWriteStep] = useState<number | null>(null);
  const [writeCheckResult, setWriteCheckResult] = useState<StaffWritingCheckResult | null>(null);

  const [drillFinished, setDrillFinished] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<RecordedFundamentalsOutcome | null>(null);

  const progress = useMemo(
    () => computeFundamentalsProgress(solfeggioStore.fundamentalsMastery),
    [solfeggioStore.fundamentalsMastery],
  );

  const stopPreviewAudio = () => {
    if (audioTimerRef.current !== null) {
      window.clearTimeout(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    if (stopAudioRef.current) {
      stopAudioRef.current();
      stopAudioRef.current = null;
    }
    setIsPlayingAudio(false);
  };

  useEffect(() => {
    return () => stopPreviewAudio();
  }, []);

  const handlePlayRhythm = async (notes: FundamentalsRhythmNote[], totalBeats: number, bpm = 76) => {
    stopPreviewAudio();
    setIsPlayingAudio(true);
    try {
      const handle = await playFundamentalsRhythmPreview(notes, totalBeats, bpm);
      stopAudioRef.current = handle.stop;
      audioTimerRef.current = window.setTimeout(() => {
        stopAudioRef.current = null;
        audioTimerRef.current = null;
        setIsPlayingAudio(false);
      }, handle.durationMs);
    } catch {
      setIsPlayingAudio(false);
    }
  };

  const handlePlaySingleSymbolDemo = (sym: NotationSymbolId) => {
    setSelectedSymbolId(sym);
    const spec = NOTE_VALUE_MAP[sym];
    const beats = spec.exampleSubdivisionBeats;
    let cursor = 0;
    const notes: FundamentalsRhythmNote[] = beats.map((d, idx) => {
      const note: FundamentalsRhythmNote = {
        startBeat: cursor,
        durationBeats: d,
        isRest: spec.isRest ? idx === 0 : false,
      };
      cursor += d;
      return note;
    });
    void handlePlayRhythm(notes, Math.max(4, Math.ceil(cursor)), 76);
  };

  const handlePlayNoteMidi = (midi: number, label: string) => {
    void playSingleMelodicGuideSample(midi, label, null, solfeggioStore.melodicGuideTimbre);
  };

  const sandboxBeatsUsed = useMemo(
    () => Number(sandboxBar.reduce((sum, id) => sum + NOTE_VALUE_MAP[id].beatsIn44, 0).toFixed(2)),
    [sandboxBar],
  );

  const handleAddToSandboxBar = (sym: NotationSymbolId) => {
    const dur = NOTE_VALUE_MAP[sym].beatsIn44;
    if (sandboxBeatsUsed + dur > 4.001) return;
    setSandboxBar((prev) => [...prev, sym]);
  };

  const startDrill = (drillId: FundamentalsDrillId, customSeed?: number) => {
    stopPreviewAudio();
    const nextSeed = customSeed ?? drillSeed + 17;
    const drillDef = FUNDAMENTALS_DRILLS.find((d) => d.id === drillId)!;
    const generated = generateFundamentalsSession(drillId, nextSeed, drillDef.questionCount);
    setDrillSeed(nextSeed);
    setActiveDrillId(drillId);
    setQuestions(generated);
    setQIndex(0);
    setCorrectCount(0);
    setSelectedChoiceIdx(null);
    setWriteFigure('quarter');
    setWriteStem('up');
    setWriteStep(null);
    setWriteCheckResult(null);
    setDrillFinished(false);
    setLastOutcome(null);
    setMode('drills');
  };

  const currentQuestion: FundamentalsQuestion | null =
    activeDrillId && questions.length > 0 && qIndex < questions.length ? questions[qIndex] : null;
  const activeDrillDef = activeDrillId
    ? FUNDAMENTALS_DRILLS.find((d) => d.id === activeDrillId) ?? null
    : null;

  const handleAnswerChoice = (choiceIndex: number) => {
    if (!currentQuestion || currentQuestion.kind !== 'choice' || selectedChoiceIdx !== null) return;
    setSelectedChoiceIdx(choiceIndex);
    if (choiceIndex === currentQuestion.correctIndex) {
      setCorrectCount((c) => c + 1);
    }
    if (typeof currentQuestion.playMidi === 'number') {
      const pos = getStaffPositionByStep(currentQuestion.staffStepToShow ?? 2);
      handlePlayNoteMidi(currentQuestion.playMidi, pos.noteName);
    }
  };

  const handleVerifyWriting = () => {
    if (!currentQuestion || currentQuestion.kind !== 'write' || writeCheckResult !== null) return;
    const check = evaluateStaffWritingAnswer(currentQuestion, {
      selectedStepFromE4: writeStep,
      selectedFigure: writeFigure,
      selectedStem: writeFigure === 'whole' ? 'none' : writeStem,
    });
    setWriteCheckResult(check);
    if (check.isCorrect) {
      setCorrectCount((c) => c + 1);
    }
    const targetPos = getStaffPositionByStep(currentQuestion.targetStepFromE4);
    handlePlayNoteMidi(currentQuestion.targetMidi, targetPos.noteName);
  };

  const handleNextQuestion = async () => {
    stopPreviewAudio();
    if (!activeDrillId || !activeDrillDef) return;
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedChoiceIdx(null);
      setWriteFigure('quarter');
      setWriteStem('up');
      setWriteStep(null);
      setWriteCheckResult(null);
      return;
    }

    setDrillFinished(true);
    const saved = await recordFundamentalsDrillResult(mainStore, solfeggioStore, {
      drillId: activeDrillId,
      correctCount,
      totalCount: questions.length,
      passMinAccuracyPct: activeDrillDef.passMinAccuracyPct,
    });
    onUpdateStores(saved.nextMainStore, saved.nextSolfeggioStore);
    setLastOutcome(saved);
  };

  const selectedSymbolSpec = NOTE_VALUE_MAP[selectedSymbolId];
  const explorerPos = getStaffPositionByStep(explorerStep);
  const writeSandboxPos = getStaffPositionByStep(writeSandboxStep);
  const writeSandboxExpectedStem = getExpectedStemDirection(writeSandboxStep, writeSandboxFigure);

  const isChoiceAnswered =
    currentQuestion?.kind === 'choice' && selectedChoiceIdx !== null;
  const isWriteAnswered =
    currentQuestion?.kind === 'write' && writeCheckResult !== null;

  return (
    <div className="space-y-4 sm:space-y-6 min-w-0">
      {/* Sub-navigation bar: Guida Interattiva vs Esercitazioni Pratiche + Progress Summary */}
      <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#555C78]">
              <span className="font-semibold text-[#171A2B]">Livello Introduttivo</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums font-semibold text-[#5562C8]">
                {progress.completed
                  ? `Fondamenti completati (${progress.passedCount}/${progress.totalDrills})`
                  : `Prove superate ${progress.passedCount}/${progress.totalDrills}`}
              </span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#171A2B]">
              Valori delle Note &amp; Scrittura sul Pentagramma
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Modalità Fondamenti"
            className="grid grid-cols-2 sm:inline-grid p-1 rounded-2xl bg-[#F3F5FC] border border-[#DCE0F2] shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'guide'}
              onClick={() => {
                stopPreviewAudio();
                setMode('guide');
              }}
              className={`min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                mode === 'guide'
                  ? 'bg-white text-[#5562C8] shadow-xs border border-[#DCE0F2]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <BookOpen className="w-4 h-4 shrink-0" />
              Guida Interattiva
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'drills'}
              onClick={() => {
                stopPreviewAudio();
                setMode('drills');
              }}
              className={`min-h-[42px] px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all ${
                mode === 'drills'
                  ? 'bg-white text-[#9E4F7E] shadow-xs border border-[#EADCE5]'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <PenTool className="w-4 h-4 shrink-0" />
              Esercitazioni ({progress.passedCount}/{progress.totalDrills})
            </button>
          </div>
        </div>

        {/* 4-segment quiet completion bar */}
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {FUNDAMENTALS_DRILLS.map((d) => {
            const passed = Boolean(progress.byDrill[d.id]?.passed);
            return (
              <span
                key={d.id}
                className={`h-1.5 flex-1 rounded-full transition-colors ${
                  passed ? 'bg-[#0F7B55]' : 'bg-[#E6E9F5]'
                }`}
              />
            );
          })}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODE 1: INTERACTIVE GUIDE (3 Progressive Visual Stages)                 */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {mode === 'guide' && (
        <div className="space-y-4 sm:space-y-6">
          {/* 3-Stage Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {(
              [
                {
                  id: 'valori' as const,
                  num: '01',
                  title: 'Valori delle Note e Pause',
                  sub: 'Durate, albero ritmico e battuta 4/4',
                },
                {
                  id: 'pentagramma' as const,
                  num: '02',
                  title: 'Il Pentagramma & Chiave',
                  sub: '5 righe, 4 spazi e tagli addizionali',
                },
                {
                  id: 'scrittura' as const,
                  num: '03',
                  title: 'Come si Scrivono le Note',
                  sub: 'Testa, direzione del gambo e lavagna',
                },
              ] as const
            ).map((step) => {
              const active = guideStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    setGuideStep(step.id);
                  }}
                  className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all ${
                    active
                      ? 'border-[#5562C8] bg-[#F7F8FE]'
                      : 'border-[#DCE0F2] bg-white hover:border-[#B8C0E6]'
                  }`}
                >
                  <div className="text-xs font-mono tabular-nums font-semibold text-[#5562C8]">
                    Tappa {step.num}
                  </div>
                  <div className="mt-0.5 text-sm font-semibold text-[#171A2B]">{step.title}</div>
                  <div className="mt-0.5 text-xs text-[#555C78]">{step.sub}</div>
                </button>
              );
            })}
          </div>

          {/* ── TAPPA 01: VALORI DELLE NOTE, PAUSE & SANDBOX BATTUTA 4/4 ── */}
          {guideStep === 'valori' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
              {/* Left 7 cols: Visual Duration Tree + Rests */}
              <section className="lg:col-span-7 rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#171A2B]">
                      Albero dei Valori e Pause
                    </h3>
                    <p className="text-xs text-[#555C78]">
                      Tocca una figura o pausa per ascoltarne la durata sul metronomo.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#5562C8] font-semibold">
                    Tempo 4/4 · 1 tempo = 1/4
                  </span>
                </div>

                {/* Sounded figures proportional table */}
                <div className="space-y-2">
                  {NOTE_VALUE_CATALOG.filter((item) => !item.isRest).map((item) => {
                    const selected = selectedSymbolId === item.id;
                    const widthPct = Math.min(100, Math.max(10, (item.beatsIn44 / 4) * 100));
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handlePlaySingleSymbolDemo(item.id)}
                        className={`w-full text-left rounded-2xl border p-2.5 sm:p-3 transition-all flex items-center gap-3 ${
                          selected
                            ? 'border-[#5562C8] bg-[#F7F8FE]'
                            : 'border-[#E6E9F5] bg-[#FAFBFD] hover:border-[#B8C0E6]'
                        }`}
                      >
                        <NotationSymbolSvg
                          symbolId={item.id}
                          size="sm"
                          color={selected ? '#5562C8' : '#171A2B'}
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#171A2B] truncate">
                              {item.italianName}
                            </span>
                            <span className="text-xs font-mono tabular-nums text-[#4A506B] shrink-0">
                              {item.fractionLabel} · {item.beatsLabel}
                            </span>
                          </div>
                          {/* Proportional duration bar inside a 4-beat bar */}
                          <div className="grid grid-cols-4 gap-1 h-2 bg-white rounded-full p-0.5 border border-[#E6E9F5]">
                            <div
                              className="col-span-4 h-full rounded-full transition-all"
                              style={{
                                width: `${widthPct}%`,
                                backgroundColor: selected ? '#5562C8' : '#8C97DA',
                              }}
                            />
                          </div>
                        </div>
                        <Volume2
                          className={`w-4 h-4 shrink-0 ${
                            selected ? 'text-[#5562C8]' : 'text-[#8C93AE]'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                {/* Rests row */}
                <div className="pt-2 border-t border-[#E8EBF5] space-y-2.5">
                  <div className="text-xs font-semibold text-[#171A2B]">
                    Le Pause (Silenzio misurato sul pentagramma)
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {NOTE_VALUE_CATALOG.filter((item) => item.isRest).map((item) => {
                      const selected = selectedSymbolId === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handlePlaySingleSymbolDemo(item.id)}
                          className={`rounded-2xl border p-2.5 text-center flex flex-col items-center gap-1 transition-all ${
                            selected
                              ? 'border-[#9E4F7E] bg-[#FDF8FB]'
                              : 'border-[#E6E9F5] bg-[#FAFBFD] hover:border-[#C9B3C2]'
                          }`}
                        >
                          <NotationSymbolSvg
                            symbolId={item.id}
                            size="sm"
                            color={selected ? '#9E4F7E' : '#171A2B'}
                          />
                          <span className="text-xs font-semibold text-[#171A2B] leading-tight">
                            {item.shortName}
                          </span>
                          <span className="text-[11px] font-mono tabular-nums text-[#555C78]">
                            {item.beatsIn44 === 0.5 ? '½ tempo' : `${item.beatsIn44} ${item.beatsIn44 === 1 ? 'tempo' : 'tempi'}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Right 5 cols: Selected Figure Detail + Interactive 4/4 Bar Builder */}
              <div className="lg:col-span-5 space-y-4 sm:space-y-5">
                <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs font-mono tabular-nums text-[#5562C8] font-semibold">
                        Scheda figura · {selectedSymbolSpec.fractionLabel}
                      </div>
                      <h4 className="font-display text-xl font-semibold text-[#171A2B]">
                        {selectedSymbolSpec.italianName}
                      </h4>
                    </div>
                    <NotationSymbolSvg symbolId={selectedSymbolSpec.id} size="md" color="#5562C8" />
                  </div>
                  <div className="space-y-2 text-xs sm:text-sm text-[#4A506B]">
                    <p>
                      <span className="font-semibold text-[#171A2B]">Durata:</span>{' '}
                      {selectedSymbolSpec.beatsLabel}
                    </p>
                    <p>
                      <span className="font-semibold text-[#171A2B]">Come riconoscerla:</span>{' '}
                      {selectedSymbolSpec.visualParts}
                    </p>
                    <p>
                      <span className="font-semibold text-[#171A2B]">Equivalenza:</span>{' '}
                      {selectedSymbolSpec.equivalenceHint}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePlaySingleSymbolDemo(selectedSymbolSpec.id)}
                    className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#4653B8] transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                    {isPlayingAudio ? 'Riproduzione in corso…' : 'Ascolta sul metronomo'}
                  </button>
                </section>

                {/* Interactive 4/4 Measure Builder */}
                <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-semibold text-[#171A2B]">
                        Componi una battuta in 4/4
                      </h4>
                      <p className="text-xs text-[#555C78]">
                        Aggiungi figure o pause fino a raggiungere esattamente 4 tempi.
                      </p>
                    </div>
                    <span
                      className={`text-xs font-mono tabular-nums font-bold ${
                        Math.abs(sandboxBeatsUsed - 4) < 0.01 ? 'text-[#0F7B55]' : 'text-[#5562C8]'
                      }`}
                    >
                      {sandboxBeatsUsed} / 4
                    </span>
                  </div>

                  <MeasureVisualizerSvg
                    numerator={4}
                    itemsBefore={sandboxBar}
                    showMissingSlot={sandboxBeatsUsed < 3.99}
                  />

                  <div className="grid grid-cols-4 gap-1.5">
                    {SANDBOX_PALETTE.map((sym) => {
                      const spec = NOTE_VALUE_MAP[sym];
                      const fits = sandboxBeatsUsed + spec.beatsIn44 <= 4.001;
                      return (
                        <button
                          key={sym}
                          type="button"
                          disabled={!fits}
                          onClick={() => handleAddToSandboxBar(sym)}
                          className="rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] hover:border-[#5562C8] disabled:opacity-35 p-1.5 flex flex-col items-center gap-0.5 transition-colors"
                          title={`Aggiungi ${spec.italianName} (${spec.beatsLabel})`}
                        >
                          <NotationSymbolSvg symbolId={sym} size="sm" />
                          <span className="text-[10px] font-mono tabular-nums text-[#4A506B]">
                            +{spec.beatsIn44 === 0.5 ? '½' : spec.beatsIn44}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={sandboxBar.length === 0}
                      onClick={() => {
                        const { notes } = buildRhythmNotesFromSymbols(sandboxBar);
                        void handlePlayRhythm(notes, 4, 76);
                      }}
                      className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#171A2B] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2A2F4A] disabled:opacity-40"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Ascolta battuta
                    </button>
                    <button
                      type="button"
                      disabled={sandboxBar.length === 0}
                      onClick={() => setSandboxBar([])}
                      className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs font-semibold text-[#4A506B] flex items-center gap-1.5 hover:bg-[#F7F8FC] disabled:opacity-40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Svuota
                    </button>
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ── TAPPA 02: IL PENTAGRAMMA, RIGHE, SPAZI & CHIAVE DI VIOLINO ── */}
          {guideStep === 'pentagramma' && (
            <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="font-display text-xl font-semibold text-[#171A2B]">
                    Esplora il Pentagramma in Chiave di Violino
                  </h3>
                  <p className="text-xs sm:text-sm text-[#4A506B]">
                    Il pentagramma ha 5 righe e 4 spazi che si contano dal basso verso l’alto. Tocca qualsiasi nota per ascoltarla.
                  </p>
                </div>

                {/* Interactive Filter Controls */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all' as const, label: 'Tutte (Do4–La5)' },
                      { id: 'clef' as const, label: 'Chiave di Sol' },
                      { id: 'righe' as const, label: '5 Righe' },
                      { id: 'spazi' as const, label: '4 Spazi' },
                    ] as const
                  ).map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => {
                        setStaffHighlight(btn.id);
                        if (btn.id === 'clef') {
                          setExplorerStep(2);
                          handlePlayNoteMidi(67, 'Sol');
                        }
                      }}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                        staffHighlight === btn.id
                          ? 'border-[#5562C8] bg-[#5562C8] text-white'
                          : 'border-[#DCE0F2] bg-[#FAFBFD] text-[#4A506B] hover:border-[#9CA4CB]'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>

              <InteractiveStaffCanvas
                mode="explorer"
                highlightGroup={staffHighlight}
                selectedStep={explorerStep}
                showNoteLabels
                onSelectStep={(step) => {
                  setExplorerStep(step);
                  const pos = getStaffPositionByStep(step);
                  handlePlayNoteMidi(pos.midi, pos.noteName);
                }}
              />

              {/* Live selected note annotation + 3 concise mnemonic pillars */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <div className="lg:col-span-5 rounded-2xl border border-[#EADCE5] bg-[#FDF8FB] p-4 flex flex-col justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-mono text-[#9E4F7E] font-semibold">
                      Nota selezionata
                    </div>
                    <div className="font-display text-2xl font-semibold text-[#171A2B]">
                      {explorerPos.fullItalianName}
                    </div>
                    <p className="text-xs sm:text-sm text-[#4A506B]">{explorerPos.slotLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePlayNoteMidi(explorerPos.midi, explorerPos.noteName)}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#9E4F7E] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#86416A] transition-colors"
                  >
                    <Volume2 className="w-4 h-4" />
                    Ascolta {explorerPos.fullItalianName}
                  </button>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 space-y-1">
                    <div className="text-xs font-semibold text-[#5562C8]">5 Righe (dal basso)</div>
                    <div className="font-mono text-sm font-bold text-[#171A2B]">
                      Mi · Sol · Si · Re · Fa
                    </div>
                    <p className="text-xs text-[#555C78]">
                      La testa della nota è esattamente attraversata dalla riga.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#EADCE5] bg-[#FDF8FB] p-4 space-y-1">
                    <div className="text-xs font-semibold text-[#9E4F7E]">4 Spazi (dal basso)</div>
                    <div className="font-mono text-sm font-bold text-[#171A2B]">
                      Fa · La · Do · Mi
                    </div>
                    <p className="text-xs text-[#555C78]">
                      La testa tocca appena la riga sopra e sotto senza tagliarle.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 space-y-1">
                    <div className="text-xs font-semibold text-[#171A2B]">Tagli Addizionali</div>
                    <div className="font-mono text-sm font-bold text-[#171A2B]">
                      Do4 (sotto) · La5 (sopra)
                    </div>
                    <p className="text-xs text-[#555C78]">
                      Piccole linee brevi usate quando una nota esce dalle 5 righe.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* ── TAPPA 03: COME SI SCRIVONO LE NOTE (CALLIGRAFIA & LAVAGNA) ── */}
          {guideStep === 'scrittura' && (
            <div className="space-y-4 sm:space-y-6">
              {/* 3 Concise Engraving Rules */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-2xl border border-[#DCE0F2] bg-white p-4 space-y-1.5">
                  <div className="text-xs font-mono font-semibold text-[#5562C8]">Regola 01</div>
                  <h4 className="text-sm font-semibold text-[#171A2B]">Testa della nota</h4>
                  <p className="text-xs text-[#4A506B] leading-relaxed">
                    È un ovale leggermente inclinato verso destra: <strong>vuoto</strong> per semibreve e minima, <strong>pieno</strong> per semiminima, croma e semicroma.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE0F2] bg-white p-4 space-y-1.5">
                  <div className="text-xs font-mono font-semibold text-[#5562C8]">Regola 02</div>
                  <h4 className="text-sm font-semibold text-[#171A2B]">Gambo e 3ª riga (Si4)</h4>
                  <p className="text-xs text-[#4A506B] leading-relaxed">
                    Sotto la 3ª riga il gambo sale a <strong>destra verso l’alto</strong>. Sulla 3ª riga o sopra scende a <strong>sinistra verso il basso</strong>, così resta dentro il pentagramma.
                  </p>
                </div>
                <div className="rounded-2xl border border-[#DCE0F2] bg-white p-4 space-y-1.5">
                  <div className="text-xs font-mono font-semibold text-[#5562C8]">Regola 03</div>
                  <h4 className="text-sm font-semibold text-[#171A2B]">Codette e Pause</h4>
                  <p className="text-xs text-[#4A506B] leading-relaxed">
                    La codetta della croma guarda sempre a <strong>destra</strong>. La pausa di semibreve è <em>appesa</em> sotto la 4ª riga, quella di minima <em>appoggiata</em> sulla 3ª.
                  </p>
                </div>
              </div>

              {/* Interactive Calligraphy Sandbox */}
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg sm:text-xl font-semibold text-[#171A2B]">
                      Lavagna di Calligrafia Musicale
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A506B]">
                      Scegli una figura e tocca qualsiasi riga o spazio per vedere come si scrive correttamente.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {WRITABLE_FIGURES.map((fig) => (
                      <button
                        key={fig.id}
                        type="button"
                        onClick={() => setWriteSandboxFigure(fig.id)}
                        className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap transition-colors ${
                          writeSandboxFigure === fig.id
                            ? 'border-[#5562C8] bg-[#5562C8] text-white'
                            : 'border-[#DCE0F2] bg-[#FAFBFD] text-[#4A506B] hover:border-[#9CA4CB]'
                        }`}
                      >
                        {fig.label}
                      </button>
                    ))}
                  </div>
                </div>

                <InteractiveStaffCanvas
                  mode="write"
                  selectedStep={writeSandboxStep}
                  selectedFigure={writeSandboxFigure}
                  selectedStem={writeSandboxExpectedStem}
                  onSelectStep={(step) => {
                    setWriteSandboxStep(step);
                    const pos = getStaffPositionByStep(step);
                    handlePlayNoteMidi(pos.midi, pos.noteName);
                  }}
                />

                <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 text-xs sm:text-sm text-[#4A506B]">
                    <div className="font-semibold text-[#171A2B]">
                      Hai scritto: {NOTE_VALUE_MAP[writeSandboxFigure].italianName} su{' '}
                      {writeSandboxPos.fullItalianName} ({writeSandboxPos.shortSlot})
                    </div>
                    <p>
                      {writeSandboxFigure === 'whole'
                        ? 'La semibreve non ha gambo: solo testa ovale vuota centrata sulla posizione scelta.'
                        : writeSandboxExpectedStem === 'up'
                          ? 'Essendo sotto la 3ª riga (Si4), il gambo è disegnato a destra verso l’alto.'
                          : 'Essendo sulla 3ª riga (Si4) o sopra, il gambo è disegnato a sinistra verso il basso.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startDrill('scrittura')}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9E4F7E] text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-[#86416A] whitespace-nowrap shrink-0"
                  >
                    Prova l’esercizio di scrittura
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* Bottom quick bridge from Guide to Practice Drills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-[#555C78]">
              Pronto a mettere alla prova ciò che hai visto? Completa le 4 esercitazioni del Livello 0.
            </p>
            <button
              type="button"
              onClick={() => setMode('drills')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold flex items-center gap-2 hover:bg-[#4653B8] transition-colors"
            >
              Vai alle Esercitazioni Pratiche
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {/* MODE 2: PRACTICAL DRILLS (F1..F4)                                       */}
      {/* ═══════════════════════════════════════════════════════════════════════ */}
      {mode === 'drills' && !activeDrillId && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {FUNDAMENTALS_DRILLS.map((drill) => {
              const mastery = progress.byDrill[drill.id];
              const passed = Boolean(mastery?.passed);
              return (
                <button
                  key={drill.id}
                  type="button"
                  onClick={() => startDrill(drill.id)}
                  className={`text-left rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
                    passed
                      ? 'border-[#C4E4D5] bg-[#F5FBF8] hover:border-[#0F7B55]'
                      : 'border-[#DCE0F2] bg-white hover:border-[#5562C8]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                      <span className="font-semibold text-[#5562C8]">{drill.code}</span>
                      <span
                        className={`font-sans font-semibold ${
                          passed ? 'text-[#0F7B55]' : 'text-[#6A7291]'
                        }`}
                      >
                        {passed ? 'Superato' : `${drill.questionCount} domande`}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-[#171A2B] leading-snug">
                      {drill.title}
                    </h3>
                    <p className="text-xs text-[#555C78] leading-relaxed">{drill.subtitle}</p>
                  </div>

                  <div className="pt-2 border-t border-[#E8EBF5] flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-[#4A506B]">
                      {mastery ? `Migliore: ${mastery.bestAccuracyPct}%` : `Soglia ≥${drill.passMinAccuracyPct}%`}
                    </span>
                    <span className="font-semibold text-[#5562C8] inline-flex items-center gap-1">
                      {passed ? 'Ripassa' : 'Inizia'}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {progress.completed && (
            <section className="rounded-3xl border border-[#C4E4D5] bg-[#F2FBF7] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F7B55]">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Livello Introduttivo Completato</span>
                </div>
                <p className="text-sm text-[#171A2B]">
                  Hai padroneggiato valori delle note, battute e scrittura sul pentagramma. Puoi iniziare subito il solfeggio pratico!
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigateCourse('rhythmic')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4653B8] whitespace-nowrap"
                >
                  Vai a 01. Ritmico (R1)
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateCourse('melodic')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9E4F7E] text-white text-xs font-semibold hover:bg-[#86416A] whitespace-nowrap"
                >
                  Vai a 02. Melodico (M1)
                </button>
              </div>
            </section>
          )}
        </div>
      )}

      {/* ── ACTIVE DRILL RUNNER ── */}
      {mode === 'drills' && activeDrillId && activeDrillDef && !drillFinished && currentQuestion && (
        <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-7 space-y-5">
          {/* Top Drill Progress Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E8EBF5]">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#4A506B]">
              <span className="font-semibold text-[#171A2B]">{activeDrillDef.code}</span>
              <span aria-hidden="true">·</span>
              <span className="font-sans font-semibold text-[#171A2B]">{activeDrillDef.title}</span>
              <span aria-hidden="true">·</span>
              <span>
                Domanda {qIndex + 1}/{questions.length}
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F7B55] font-semibold">Corrette {correctCount}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                stopPreviewAudio();
                setActiveDrillId(null);
              }}
              className="text-xs font-semibold text-[#555C78] hover:text-[#171A2B]"
            >
              Torna alle prove
            </button>
          </div>

          {/* Question Prompt */}
          <div className="space-y-1">
            <h3 className="font-display text-lg sm:text-2xl font-semibold text-[#171A2B]">
              {currentQuestion.prompt}
            </h3>
            {currentQuestion.subPrompt && (
              <p className="text-xs sm:text-sm text-[#555C78]">{currentQuestion.subPrompt}</p>
            )}
          </div>

          {/* ── CHOICE DRILLS (F1, F2, F3) ── */}
          {currentQuestion.kind === 'choice' && (
            <ChoiceDrillBody
              question={currentQuestion}
              selectedChoiceIdx={selectedChoiceIdx}
              isPlayingAudio={isPlayingAudio}
              onSelectChoice={handleAnswerChoice}
              onPlayMeasure={() => {
                if (!currentQuestion.measureSpec) return;
                const full = [
                  ...currentQuestion.measureSpec.itemsBefore,
                  currentQuestion.measureSpec.missingSymbolId,
                  ...currentQuestion.measureSpec.itemsAfter,
                ];
                const { notes } = buildRhythmNotesFromSymbols(full);
                void handlePlayRhythm(notes, currentQuestion.measureSpec.numerator, 76);
              }}
            />
          )}

          {/* ── INTERACTIVE STAFF WRITING DRILL (F4) ── */}
          {currentQuestion.kind === 'write' && (
            <WriteDrillBody
              question={currentQuestion}
              selectedFigure={writeFigure}
              selectedStem={writeStem}
              selectedStep={writeStep}
              checkResult={writeCheckResult}
              onChangeFigure={(fig) => {
                setWriteFigure(fig);
                if (fig === 'whole') setWriteStem('none');
                else if (writeStem === 'none') setWriteStem('up');
              }}
              onChangeStem={setWriteStem}
              onSelectStep={(step) => {
                setWriteStep(step);
                const pos = getStaffPositionByStep(step);
                handlePlayNoteMidi(pos.midi, pos.noteName);
              }}
              onVerify={handleVerifyWriting}
            />
          )}

          {/* Instant Feedback & Next Button */}
          {(isChoiceAnswered || isWriteAnswered) && (
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                (currentQuestion.kind === 'choice' &&
                  selectedChoiceIdx === currentQuestion.correctIndex) ||
                (currentQuestion.kind === 'write' && writeCheckResult?.isCorrect)
                  ? 'border-[#C4E4D5] bg-[#F2FBF7]'
                  : 'border-[#F0D6DA] bg-[#FDF7F8]'
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  {(currentQuestion.kind === 'choice' &&
                    selectedChoiceIdx === currentQuestion.correctIndex) ||
                  (currentQuestion.kind === 'write' && writeCheckResult?.isCorrect) ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-[#0F7B55] shrink-0" />
                      <span className="text-[#0F7B55]">
                        {currentQuestion.kind === 'write'
                          ? writeCheckResult?.feedbackTitle
                          : 'Risposta corretta!'}
                      </span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-[#C6384B] shrink-0" />
                      <span className="text-[#C6384B]">
                        {currentQuestion.kind === 'write'
                          ? writeCheckResult?.feedbackTitle
                          : 'Non esattamente — guarda la spiegazione'}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[#4A506B]">
                  {currentQuestion.kind === 'write'
                    ? writeCheckResult?.feedbackDetail
                    : currentQuestion.explanation}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleNextQuestion()}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#171A2B] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2A2F4A] shrink-0 whitespace-nowrap"
              >
                {qIndex + 1 < questions.length ? 'Prossima domanda' : 'Vedi risultato'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      )}

      {/* ── DRILL SUMMARY SCREEN ── */}
      {mode === 'drills' && activeDrillId && activeDrillDef && drillFinished && (
        <section className="rounded-3xl border border-[#DCE0F2] bg-white p-5 sm:p-7 space-y-5">
          {(() => {
            const pct =
              questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
            const passed = pct >= activeDrillDef.passMinAccuracyPct;
            const nextDrill = FUNDAMENTALS_DRILLS.find((d) => d.order === activeDrillDef.order + 1);
            return (
              <>
                <div
                  className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    passed
                      ? 'border-[#C4E4D5] bg-[#F2FBF7]'
                      : 'border-[#EFE2C6] bg-[#FDFBF4]'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[#555C78]">
                      <span className="font-semibold text-[#171A2B]">
                        {activeDrillDef.code} · {activeDrillDef.title}
                      </span>
                      {lastOutcome && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#5562C8]">
                            +{lastOutcome.xpEarned} XP
                          </span>
                        </>
                      )}
                    </div>
                    <h3
                      className={`font-display text-xl sm:text-2xl font-semibold ${
                        passed ? 'text-[#0F7B55]' : 'text-[#8C5A08]'
                      }`}
                    >
                      {passed
                        ? 'Esercitazione superata!'
                        : `Quasi! Serve almeno l’${activeDrillDef.passMinAccuracyPct}% per convalidarla`}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#4A506B]">
                      Hai risposto correttamente a {correctCount} domande su {questions.length}.
                    </p>
                  </div>
                  <div className="text-left sm:text-right shrink-0">
                    <div className="font-mono tabular-nums text-4xl font-bold text-[#171A2B]">
                      {pct}%
                    </div>
                    <div className="text-xs text-[#555C78]">accuratezza</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => startDrill(activeDrillId)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE0F2] bg-white text-xs sm:text-sm font-semibold text-[#171A2B] flex items-center gap-1.5 hover:bg-[#F7F8FC]"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Nuova serie di domande
                  </button>

                  {nextDrill && (
                    <button
                      type="button"
                      onClick={() => startDrill(nextDrill.id)}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 hover:bg-[#4653B8]"
                    >
                      Prossima: {nextDrill.code} ({nextDrill.title})
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {!nextDrill && (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigateCourse('rhythmic')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold hover:bg-[#4653B8]"
                      >
                        Passa a 01. Ritmico (R1)
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateCourse('melodic')}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9E4F7E] text-white text-xs sm:text-sm font-semibold hover:bg-[#86416A]"
                      >
                        Passa a 02. Melodico (M1)
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setActiveDrillId(null)}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs sm:text-sm font-medium text-[#4A506B] hover:text-[#171A2B]"
                  >
                    Tutte le prove
                  </button>
                </div>
              </>
            );
          })()}
        </section>
      )}
    </div>
  );
};

// ── Helper subcomponent for F1 / F2 / F3 Choice Drills ────────────────────────
const ChoiceDrillBody: React.FC<{
  question: FundamentalsChoiceQuestion;
  selectedChoiceIdx: number | null;
  isPlayingAudio: boolean;
  onSelectChoice: (idx: number) => void;
  onPlayMeasure: () => void;
}> = ({ question, selectedChoiceIdx, isPlayingAudio, onSelectChoice, onPlayMeasure }) => {
  const answered = selectedChoiceIdx !== null;

  return (
    <div className="space-y-4">
      {/* Visual Stimulus */}
      {question.symbolToShow && (
        <div className="rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] py-5 flex flex-col items-center justify-center">
          <NotationSymbolSvg symbolId={question.symbolToShow} size="lg" />
        </div>
      )}

      {question.measureSpec && (
        <div className="space-y-2">
          <MeasureVisualizerSvg
            numerator={question.measureSpec.numerator}
            itemsBefore={question.measureSpec.itemsBefore}
            itemsAfter={question.measureSpec.itemsAfter}
            showMissingSlot
            revealedSymbol={answered ? question.measureSpec.missingSymbolId : null}
          />
          {answered && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onPlayMeasure}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#DCE0F2] bg-white text-xs font-semibold text-[#5562C8] flex items-center gap-1.5 hover:bg-[#F7F8FE]"
              >
                <Volume2 className="w-4 h-4" />
                {isPlayingAudio ? 'Riproduzione…' : 'Ascolta la battuta completa'}
              </button>
            </div>
          )}
        </div>
      )}

      {typeof question.staffStepToShow === 'number' && (
        <InteractiveStaffCanvas
          mode="read"
          selectedStep={question.staffStepToShow}
          selectedFigure={question.staffFigureToShow ?? 'quarter'}
          showNoteLabels={answered}
        />
      )}

      {/* 4 Clean Answer Options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {question.options.map((opt, idx) => {
          const isSelected = selectedChoiceIdx === idx;
          const isCorrect = idx === question.correctIndex;
          let style = 'border-[#DCE0F2] bg-white hover:border-[#5562C8] text-[#171A2B]';
          if (answered) {
            if (isCorrect) {
              style = 'border-[#0F7B55] bg-[#F2FBF7] text-[#0F7B55]';
            } else if (isSelected) {
              style = 'border-[#C6384B] bg-[#FDF7F8] text-[#C6384B]';
            } else {
              style = 'border-[#E8EBF5] bg-[#FAFBFD] text-[#8C93AE] opacity-70';
            }
          }

          return (
            <button
              key={`${question.id}_opt_${idx}`}
              type="button"
              disabled={answered}
              onClick={() => onSelectChoice(idx)}
              className={`min-h-[56px] rounded-2xl border px-4 py-3 text-left flex items-center gap-3 transition-all ${style}`}
            >
              {opt.symbolId && (
                <NotationSymbolSvg
                  symbolId={opt.symbolId}
                  size="sm"
                  color={answered && isCorrect ? '#0F7B55' : '#171A2B'}
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold leading-snug">{opt.label}</div>
                {opt.subLabel && (
                  <div className="text-xs font-mono tabular-nums opacity-75">{opt.subLabel}</div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ── Helper subcomponent for F4 Interactive Staff Writing Drill ────────────────
const WriteDrillBody: React.FC<{
  question: FundamentalsWriteQuestion;
  selectedFigure: WritableFigureId;
  selectedStem: StemDirection;
  selectedStep: number | null;
  checkResult: StaffWritingCheckResult | null;
  onChangeFigure: (fig: WritableFigureId) => void;
  onChangeStem: (stem: StemDirection) => void;
  onSelectStep: (step: number) => void;
  onVerify: () => void;
}> = ({
  question,
  selectedFigure,
  selectedStem,
  selectedStep,
  checkResult,
  onChangeFigure,
  onChangeStem,
  onSelectStep,
  onVerify,
}) => {
  const locked = checkResult !== null;

  return (
    <div className="space-y-4">
      {/* Step 1 & Step 2 Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
        <div className="lg:col-span-7 rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3.5 space-y-2">
          <div className="text-xs font-semibold text-[#171A2B]">1. Scegli la figura ritmica</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {WRITABLE_FIGURES.map((fig) => {
              const active = selectedFigure === fig.id;
              return (
                <button
                  key={fig.id}
                  type="button"
                  disabled={locked}
                  onClick={() => onChangeFigure(fig.id)}
                  className={`rounded-xl border p-2 flex flex-col items-center gap-0.5 transition-colors disabled:opacity-70 ${
                    active
                      ? 'border-[#5562C8] bg-white text-[#5562C8]'
                      : 'border-[#DCE0F2] bg-white/60 text-[#4A506B] hover:border-[#9CA4CB]'
                  }`}
                >
                  <NotationSymbolSvg
                    symbolId={fig.id}
                    size="sm"
                    color={active ? '#5562C8' : '#171A2B'}
                  />
                  <span className="text-[11px] font-semibold">{fig.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-[#E6E9F5] bg-[#FAFBFD] p-3.5 space-y-2">
          <div className="text-xs font-semibold text-[#171A2B]">
            2. Direzione del gambo (regola 3ª riga)
          </div>
          {selectedFigure === 'whole' ? (
            <div className="h-[68px] flex items-center text-xs text-[#555C78]">
              La semibreve non ha gambo: procedi direttamente posizionando la testa sul pentagramma.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={locked}
                onClick={() => onChangeStem('up')}
                className={`min-h-[64px] rounded-xl border px-3 py-2 text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-70 ${
                  selectedStem === 'up'
                    ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                    : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
                }`}
              >
                <ArrowUp className="w-4 h-4" />
                <span>Gambo su (a destra)</span>
              </button>
              <button
                type="button"
                disabled={locked}
                onClick={() => onChangeStem('down')}
                className={`min-h-[64px] rounded-xl border px-3 py-2 text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors disabled:opacity-70 ${
                  selectedStem === 'down'
                    ? 'border-[#9E4F7E] bg-[#FDF8FB] text-[#9E4F7E]'
                    : 'border-[#DCE0F2] bg-white text-[#4A506B] hover:border-[#9CA4CB]'
                }`}
              >
                <ArrowDown className="w-4 h-4" />
                <span>Gambo giù (a sinistra)</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Step 3: Interactive Staff Placement */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#171A2B]">
            3. Tocca la riga o lo spazio giusto sul pentagramma
          </span>
          {!locked && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onSelectStep(selectedStep === null ? 2 : Math.max(-2, selectedStep - 1))
                }
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE0F2] bg-white text-xs font-semibold text-[#4A506B] hover:border-[#5562C8]"
                title="Abbassa di un grado"
              >
                −1 grado
              </button>
              <button
                type="button"
                onClick={() =>
                  onSelectStep(selectedStep === null ? 2 : Math.min(10, selectedStep + 1))
                }
                className="min-h-[36px] px-2.5 rounded-lg border border-[#DCE0F2] bg-white text-xs font-semibold text-[#4A506B] hover:border-[#5562C8]"
                title="Alza di un grado"
              >
                +1 grado
              </button>
              {selectedStep !== null && (
                <button
                  type="button"
                  onClick={() => onSelectStep(2)}
                  className="min-h-[36px] px-2 rounded-lg border border-[#DCE0F2] bg-[#FAFBFD] text-xs text-[#6A7291]"
                  title="Centra su 2ª riga (Sol4)"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        <InteractiveStaffCanvas
          mode="write"
          selectedStep={selectedStep}
          selectedFigure={selectedFigure}
          selectedStem={selectedFigure === 'whole' ? 'none' : selectedStem}
          targetStep={locked ? question.targetStepFromE4 : null}
          targetFigure={question.targetFigure}
          targetStem={question.targetStemDirection}
          disabled={locked}
          onSelectStep={onSelectStep}
        />
      </div>

      {!locked && (
        <div className="flex justify-end">
          <button
            type="button"
            disabled={selectedStep === null}
            onClick={onVerify}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4653B8] disabled:opacity-40 transition-colors"
          >
            Verifica scrittura
          </button>
        </div>
      )}
    </div>
  );
};
