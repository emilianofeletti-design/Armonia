import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Music2,
  PenTool,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
  XCircle,
} from 'lucide-react';
import {
  computeFundamentalsProgress,
  evaluateStaffWritingAnswer,
  formatAccidentalNote,
  FUNDAMENTALS_DRILLS,
  generateFundamentalsSession,
  getMeasureTotalQuarterBeats,
  getStaffPositionByStep,
  getStaffPositions,
  NOTE_VALUE_CATALOG,
  NOTE_VALUE_MAP,
  type AccidentalType,
  type FundamentalsChoiceQuestion,
  type FundamentalsQuestion,
  type FundamentalsTrackId,
  type FundamentalsWriteQuestion,
  type NotationSymbolId,
  type StaffClef,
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
  RhythmConceptSvg,
} from './NotationGlyphSvg';

interface SolfeggioFundamentalsViewProps {
  mainStore: LocalStoreSnapshot;
  solfeggioStore: SolfeggioStoreState;
  onUpdateStores: (nextMain: LocalStoreSnapshot, nextSolfeggio: SolfeggioStoreState) => void;
  onNavigateCourse: (course: SolfeggioCourseType) => void;
}

type FundamentalsMode = 'guide' | 'drills';
type GuideStep = 1 | 2 | 3 | 4;
type SandboxMeterKey = '2/4' | '3/4' | '4/4' | '6/8';

interface SandboxMeterSpec {
  key: SandboxMeterKey;
  numerator: 2 | 3 | 4 | 6;
  denominator: 4 | 8;
  totalQuarterBeats: number;
  label: string;
  explanation: string;
  preset: NotationSymbolId[];
}

const SANDBOX_METERS: SandboxMeterSpec[] = [
  {
    key: '4/4',
    numerator: 4,
    denominator: 4,
    totalQuarterBeats: 4,
    label: '4/4 (Quaternario)',
    explanation: '4 tempi da 1 semiminima (1/4). Il tempo più diffuso nel repertorio classico e moderno.',
    preset: ['quarter', 'eighth', 'eighth', 'half'],
  },
  {
    key: '3/4',
    numerator: 3,
    denominator: 4,
    totalQuarterBeats: 3,
    label: '3/4 (Ternario)',
    explanation: '3 tempi da 1 semiminima (valzer, minuetto). Una minima col punto riempie tutta la battuta.',
    preset: ['half', 'quarter'],
  },
  {
    key: '2/4',
    numerator: 2,
    denominator: 4,
    totalQuarterBeats: 2,
    label: '2/4 (Binario)',
    explanation: '2 tempi da 1 semiminima (marcia). Si chiude con 1 minima o 2 semiminime.',
    preset: ['quarter', 'eighth', 'eighth'],
  },
  {
    key: '6/8',
    numerator: 6,
    denominator: 8,
    totalQuarterBeats: 3,
    label: '6/8 (Composto)',
    explanation: '6 crome divise in 2 movimenti ternari (3 + 3). Ogni movimento vale 1 semiminima col punto.',
    preset: ['eighth', 'eighth', 'eighth', 'dotted-quarter'],
  },
];

const SANDBOX_PALETTE: NotationSymbolId[] = [
  'whole',
  'dotted-half',
  'half',
  'dotted-quarter',
  'quarter',
  'eighth',
  'sixteenth',
  'rest-whole',
  'rest-half',
  'rest-quarter',
  'rest-eighth',
  'rest-sixteenth',
];

const TRACK_GROUPS: { id: FundamentalsTrackId; number: string; title: string; subtitle: string }[] = [
  {
    id: 'ritmo',
    number: '01',
    title: 'Ritmo, Valori e Metri',
    subtitle: 'Figure, pause, punto, legatura, tempi semplici e composto 6/8',
  },
  {
    id: 'lettura',
    number: '02',
    title: 'Chiavi e Alterazioni',
    subtitle: 'Lettura completa in chiave di violino, chiave di basso e segni cromatici',
  },
  {
    id: 'sintesi',
    number: '03',
    title: 'Calligrafia e Prova Ponte',
    subtitle: 'Scrittura sul pentagramma (regola 3ª riga e pause) e verifica finale verso R1/M1',
  },
];

function playNoteTone(midi: number): void {
  void playSingleMelodicGuideSample(midi, null, null, 'piano');
}

function buildRhythmNotesFromSymbols(symbols: NotationSymbolId[]): {
  notes: FundamentalsRhythmNote[];
  totalBeats: number;
} {
  let cursor = 0;
  const notes: FundamentalsRhythmNote[] = [];
  symbols.forEach((sym, idx) => {
    const spec = NOTE_VALUE_MAP[sym];
    notes.push({
      startBeat: cursor,
      durationBeats: spec.beatsIn44,
      isRest: spec.isRest,
      slotIndex: idx,
    });
    cursor += spec.beatsIn44;
  });
  return { notes, totalBeats: Math.max(1, cursor) };
}

export const SolfeggioFundamentalsView: React.FC<SolfeggioFundamentalsViewProps> = ({
  mainStore,
  solfeggioStore,
  onUpdateStores,
  onNavigateCourse,
}) => {
  const [mode, setMode] = useState<FundamentalsMode>('guide');
  const [guideStep, setGuideStep] = useState<GuideStep>(1);

  // Tappa 1: Note Values, Rests, Beaming & Dot vs Tie
  const [selectedSymbolId, setSelectedSymbolId] = useState<NotationSymbolId>('quarter');
  const [activeAudioTag, setActiveAudioTag] = useState<string | null>(null);
  const [activePlayBeat, setActivePlayBeat] = useState<number | null>(null);
  const [activePlaySlot, setActivePlaySlot] = useState<number | null>(null);

  // Tappa 2: Multi-meter Measure Sandbox
  const [sandboxMeterKey, setSandboxMeterKey] = useState<SandboxMeterKey>('4/4');
  const [sandboxItems, setSandboxItems] = useState<NotationSymbolId[]>(SANDBOX_METERS[0].preset);

  // Tappa 3: Dual-clef Explorer & Accidentals Lab
  const [explorerClef, setExplorerClef] = useState<StaffClef>('treble');
  const [explorerGroup, setExplorerGroup] = useState<'all' | 'righe' | 'spazi' | 'clef'>('all');
  const [explorerStep, setExplorerStep] = useState<number>(2); // Sol4 in Treble, Si2/Fa3 in Bass
  const [explorerAccidental, setExplorerAccidental] = useState<AccidentalType>('none');

  // Tappa 4: Calligraphy Rule Demo Clef
  const [calligraphyClef, setCalligraphyClef] = useState<StaffClef>('treble');

  // Active Drill Runner state (F1–F7)
  const [activeDrillId, setActiveDrillId] = useState<FundamentalsDrillId | null>(null);
  const [drillSeed, setDrillSeed] = useState<number>(() => Math.floor(Math.random() * 80000) + 100);
  const [questions, setQuestions] = useState<FundamentalsQuestion[]>([]);
  const [qIndex, setQIndex] = useState<number>(0);
  const [correctCount, setCorrectCount] = useState<number>(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [writeStep, setWriteStep] = useState<number | null>(null);
  const [writeFigure, setWriteFigure] = useState<WritableFigureId>('quarter');
  const [writeStem, setWriteStem] = useState<StemDirection>('up');
  const [writeResult, setWriteResult] = useState<StaffWritingCheckResult | null>(null);
  const [drillFinished, setDrillFinished] = useState<boolean>(false);
  const [lastOutcome, setLastOutcome] = useState<RecordedFundamentalsOutcome | null>(null);

  const audioStopRef = useRef<(() => void) | null>(null);

  const progress = useMemo(
    () => computeFundamentalsProgress(solfeggioStore.fundamentalsMastery),
    [solfeggioStore.fundamentalsMastery],
  );

  const currentSandboxMeter = useMemo(
    () => SANDBOX_METERS.find((m) => m.key === sandboxMeterKey) ?? SANDBOX_METERS[0],
    [sandboxMeterKey],
  );

  const stopPreviewAudio = () => {
    if (audioStopRef.current) {
      audioStopRef.current();
      audioStopRef.current = null;
    }
    setActiveAudioTag(null);
    setActivePlayBeat(null);
    setActivePlaySlot(null);
  };

  useEffect(() => {
    return () => {
      if (audioStopRef.current) {
        audioStopRef.current();
        audioStopRef.current = null;
      }
    };
  }, []);

  const handlePlayRhythm = async (
    tag: string,
    notes: FundamentalsRhythmNote[],
    totalBeats: number,
    bpm = 76,
    denominator: 4 | 8 = 4,
  ) => {
    if (activeAudioTag === tag) {
      stopPreviewAudio();
      return;
    }
    stopPreviewAudio();
    setActiveAudioTag(tag);
    setActivePlayBeat(0);
    setActivePlaySlot(null);
    try {
      const handle = await playFundamentalsRhythmPreview(notes, totalBeats, bpm, null, {
        denominator,
        onBeat: (b) => setActivePlayBeat(b >= 0 ? b : null),
        onSlot: (s) => setActivePlaySlot(s),
        onComplete: () => {
          audioStopRef.current = null;
          setActiveAudioTag(null);
          setActivePlayBeat(null);
          setActivePlaySlot(null);
        },
      });
      audioStopRef.current = handle.stop;
    } catch {
      stopPreviewAudio();
    }
  };

  const handlePlaySelectedValue = () => {
    const spec = NOTE_VALUE_MAP[selectedSymbolId];
    const beats = spec.exampleSubdivisionBeats;
    let cursor = 0;
    const notes: FundamentalsRhythmNote[] = beats.map((d, idx) => {
      const note: FundamentalsRhythmNote = {
        startBeat: cursor,
        durationBeats: d,
        isRest: spec.isRest && idx === 0,
        slotIndex: idx,
      };
      cursor += d;
      return note;
    });
    const total = Math.max(4, Math.ceil(cursor));
    void handlePlayRhythm(`value_${spec.id}`, notes, total, 78, 4);
  };

  const handlePlayConceptDemo = (
    variant: 'beamed-eighths' | 'beamed-sixteenths' | 'beamed-68' | 'tie-dotted-half' | 'tie-dotted-quarter',
  ) => {
    if (variant === 'beamed-eighths') {
      void handlePlayRhythm(
        variant,
        [
          { startBeat: 0, durationBeats: 0.5, isRest: false, slotIndex: 0 },
          { startBeat: 0.5, durationBeats: 0.5, isRest: false, slotIndex: 1 },
        ],
        2,
        74,
        4,
      );
      return;
    }
    if (variant === 'beamed-sixteenths') {
      void handlePlayRhythm(
        variant,
        [
          { startBeat: 0, durationBeats: 0.25, isRest: false, slotIndex: 0 },
          { startBeat: 0.25, durationBeats: 0.25, isRest: false, slotIndex: 1 },
          { startBeat: 0.5, durationBeats: 0.25, isRest: false, slotIndex: 2 },
          { startBeat: 0.75, durationBeats: 0.25, isRest: false, slotIndex: 3 },
        ],
        2,
        68,
        4,
      );
      return;
    }
    if (variant === 'beamed-68') {
      void handlePlayRhythm(
        variant,
        [
          { startBeat: 0, durationBeats: 0.5, isRest: false, slotIndex: 0 },
          { startBeat: 0.5, durationBeats: 0.5, isRest: false, slotIndex: 1 },
          { startBeat: 1.0, durationBeats: 0.5, isRest: false, slotIndex: 2 },
          { startBeat: 1.5, durationBeats: 1.5, isRest: false, slotIndex: 3 },
        ],
        3,
        74,
        8,
      );
      return;
    }
    if (variant === 'tie-dotted-half') {
      void handlePlayRhythm(
        variant,
        [
          { startBeat: 0, durationBeats: 3, isRest: false, slotIndex: 0 },
          { startBeat: 3, durationBeats: 1, isRest: false, slotIndex: 1 },
        ],
        4,
        78,
        4,
      );
      return;
    }
    // tie-dotted-quarter
    void handlePlayRhythm(
      variant,
      [
        { startBeat: 0, durationBeats: 1.5, isRest: false, slotIndex: 0 },
        { startBeat: 1.5, durationBeats: 0.5, isRest: false, slotIndex: 1 },
      ],
      2,
      74,
      4,
    );
  };

  const sandboxBeatsUsed = useMemo(
    () =>
      Number(
        sandboxItems.reduce((sum, id) => sum + NOTE_VALUE_MAP[id].beatsIn44, 0).toFixed(2),
      ),
    [sandboxItems],
  );
  const sandboxTargetBeats = currentSandboxMeter.totalQuarterBeats;
  const sandboxRemaining = Number((sandboxTargetBeats - sandboxBeatsUsed).toFixed(2));

  const handleSwitchSandboxMeter = (nextKey: SandboxMeterKey) => {
    stopPreviewAudio();
    setSandboxMeterKey(nextKey);
    const spec = SANDBOX_METERS.find((m) => m.key === nextKey) ?? SANDBOX_METERS[0];
    setSandboxItems(spec.preset);
  };

  const handleAddSandboxItem = (id: NotationSymbolId) => {
    const val = NOTE_VALUE_MAP[id].beatsIn44;
    if (sandboxBeatsUsed + val > sandboxTargetBeats + 0.001) return;
    stopPreviewAudio();
    setSandboxItems((prev) => [...prev, id]);
  };

  const handlePlaySandbox = () => {
    if (sandboxItems.length === 0) return;
    const { notes } = buildRhythmNotesFromSymbols(sandboxItems);
    void handlePlayRhythm(
      'sandbox',
      notes,
      sandboxTargetBeats,
      sandboxMeterKey === '6/8' ? 72 : 78,
      currentSandboxMeter.denominator,
    );
  };

  const handleSwitchExplorerClef = (nextClef: StaffClef) => {
    setExplorerClef(nextClef);
    const anchorStep = nextClef === 'bass' ? 6 : 2;
    setExplorerStep(anchorStep);
    const pos = getStaffPositionByStep(anchorStep, nextClef);
    const fmt = formatAccidentalNote(pos, explorerAccidental);
    playNoteTone(fmt.midi);
  };

  const handleSelectExplorerStep = (step: number) => {
    setExplorerStep(step);
    const pos = getStaffPositionByStep(step, explorerClef);
    const fmt = formatAccidentalNote(pos, explorerAccidental);
    playNoteTone(fmt.midi);
  };

  const handleSelectExplorerAccidental = (acc: AccidentalType) => {
    setExplorerAccidental(acc);
    const pos = getStaffPositionByStep(explorerStep, explorerClef);
    const fmt = formatAccidentalNote(pos, acc);
    playNoteTone(fmt.midi);
  };

  // Start any of the 7 drills (F1..F7)
  const startDrill = (drillId: FundamentalsDrillId, customSeed?: number) => {
    stopPreviewAudio();
    const nextSeed = customSeed ?? Math.floor(Math.random() * 90000) + 100;
    const drillDef = FUNDAMENTALS_DRILLS.find((d) => d.id === drillId)!;
    const generated = generateFundamentalsSession(drillId, nextSeed, drillDef.questionCount);
    setActiveDrillId(drillId);
    setDrillSeed(nextSeed);
    setQuestions(generated);
    setQIndex(0);
    setCorrectCount(0);
    setSelectedOption(null);
    setWriteStep(null);
    setWriteFigure('quarter');
    setWriteStem('up');
    setWriteResult(null);
    setDrillFinished(false);
    setLastOutcome(null);
    setMode('drills');
  };

  const currentQuestion: FundamentalsQuestion | null =
    activeDrillId && !drillFinished ? (questions[qIndex] ?? null) : null;

  const currentDrillDef = useMemo(
    () => FUNDAMENTALS_DRILLS.find((d) => d.id === activeDrillId) ?? null,
    [activeDrillId],
  );

  const handleChoiceSelect = (optIdx: number) => {
    if (!currentQuestion || currentQuestion.kind !== 'choice' || selectedOption !== null) return;
    setSelectedOption(optIdx);
    const isCorrect = optIdx === currentQuestion.correctIndex;
    if (isCorrect) setCorrectCount((c) => c + 1);
    if (currentQuestion.playMidi) {
      playNoteTone(currentQuestion.playMidi);
    }
  };

  const handleVerifyWriting = () => {
    if (!currentQuestion || currentQuestion.kind !== 'write' || writeResult !== null) return;
    if (writeStep === null) return;
    const res = evaluateStaffWritingAnswer(currentQuestion, {
      selectedStepFromE4: writeStep,
      selectedFigure: writeFigure,
      selectedStem: writeFigure === 'whole' ? 'none' : writeStem,
    });
    setWriteResult(res);
    if (res.isCorrect) setCorrectCount((c) => c + 1);
    playNoteTone(currentQuestion.targetMidi);
  };

  const handleNudgeWriteStep = (delta: number) => {
    if (writeResult !== null) return;
    setWriteStep((prev) => {
      const base = prev === null ? 4 : prev;
      return Math.max(-2, Math.min(10, base + delta));
    });
  };

  const handleNextQuestion = async () => {
    stopPreviewAudio();
    if (!activeDrillId || !currentDrillDef) return;
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedOption(null);
      setWriteStep(null);
      setWriteFigure('quarter');
      setWriteStem('up');
      setWriteResult(null);
      return;
    }
    setDrillFinished(true);
    const saved = await recordFundamentalsDrillResult(mainStore, solfeggioStore, {
      drillId: activeDrillId,
      correctCount,
      totalCount: questions.length,
      passMinAccuracyPct: currentDrillDef.passMinAccuracyPct,
    });
    setLastOutcome(saved);
    onUpdateStores(saved.nextMainStore, saved.nextSolfeggioStore);
  };

  const selectedValueSpec = NOTE_VALUE_MAP[selectedSymbolId];
  const selectedExplorerPos = getStaffPositionByStep(explorerStep, explorerClef);
  const selectedExplorerFormatted = formatAccidentalNote(selectedExplorerPos, explorerAccidental);

  return (
    <div className="space-y-5 min-w-0">
      {/* Header + Clean Mode Switcher + 7-Module Progress Track */}
      <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6A7291]">
              <span className="font-mono font-semibold text-[#5562C8]">Livello 00</span>
              <span aria-hidden="true">·</span>
              <span>Guida in 4 tappe</span>
              <span aria-hidden="true">·</span>
              <span>7 moduli di consolidamento</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-[#171A2B] tracking-tight">
              Fondamenti del Solfeggio: Ritmo, Chiavi, Alterazioni e Scrittura
            </h2>
            <p className="text-sm text-[#555C78] max-w-3xl">
              Impara figure, pause, punto, legatura, tempi semplici e composti (6/8), chiave di violino e chiave di basso, alterazioni (♯ ♭ ♮) e calligrafia musicale prima dei 14 livelli pratici.
            </p>
          </div>

          {/* Interactive Mode Tabs */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F4FB] border border-[#E2E6F5] self-start shrink-0">
            <button
              type="button"
              onClick={() => {
                stopPreviewAudio();
                setMode('guide');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                mode === 'guide'
                  ? 'bg-white text-[#171A2B] shadow-xs'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <BookOpen className="w-4 h-4 text-[#5562C8]" />
              <span>Guida interattiva</span>
            </button>
            <button
              type="button"
              onClick={() => {
                stopPreviewAudio();
                setMode('drills');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                mode === 'drills'
                  ? 'bg-white text-[#171A2B] shadow-xs'
                  : 'text-[#555C78] hover:text-[#171A2B]'
              }`}
            >
              <PenTool className="w-4 h-4 text-[#9E4F7E]" />
              <span>Moduli F1–F7 ({progress.passedCount}/{progress.totalCount})</span>
            </button>
          </div>
        </div>

        {/* 7-Module Progress Bar */}
        <div className="pt-3 border-t border-[#E8EBF5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="font-semibold text-[#171A2B] font-mono tabular-nums">
              {progress.passedCount}/{progress.totalCount} moduli superati ({progress.completionPct}%)
            </span>
            <span className="text-[#6A7291]">Soglia per modulo: 80%</span>
          </div>
          <div className="flex items-center gap-1.5 w-full sm:w-80">
            {FUNDAMENTALS_DRILLS.map((d) => {
              const passed = Boolean(progress.byDrill[d.id]?.passed);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => startDrill(d.id)}
                  title={`${d.code} · ${d.title}`}
                  className={`flex-1 h-2.5 rounded-full transition-colors ${
                    passed
                      ? 'bg-[#0F7B55]'
                      : activeDrillId === d.id && mode === 'drills'
                        ? 'bg-[#9E4F7E]'
                        : 'bg-[#E6E9F5] hover:bg-[#CBD2EC]'
                  }`}
                />
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          MODE A: INTERACTIVE 4-STAGE GUIDE
         ===================================================================== */}
      {mode === 'guide' && (
        <div className="space-y-5">
          {/* 4-Stage Navigation Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
            {(
              [
                { step: 1 as GuideStep, label: '01. Figure, Pause e Legatura', sub: '12 simboli · Travature · Punto' },
                { step: 2 as GuideStep, label: '02. Metri e Battute', sub: '2/4, 3/4, 4/4, 6/8 · Sandbox' },
                { step: 3 as GuideStep, label: '03. Chiavi e Alterazioni', sub: 'Violino, Basso · ♯ ♭ ♮ live' },
                { step: 4 as GuideStep, label: '04. Calligrafia sul Rigo', sub: 'Gambi (3ª riga) e Pause' },
              ]
            ).map((item) => {
              const active = guideStep === item.step;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => {
                    stopPreviewAudio();
                    setGuideStep(item.step);
                  }}
                  className={`text-left px-3.5 py-3 rounded-2xl border transition-colors ${
                    active
                      ? 'border-[#5562C8] bg-[#F4F6FE]'
                      : 'border-[#DCE0F2] bg-white hover:border-[#B6BFE6]'
                  }`}
                >
                  <p className={`text-xs sm:text-sm font-bold ${active ? 'text-[#5562C8]' : 'text-[#171A2B]'}`}>
                    {item.label}
                  </p>
                  <p className="text-[11px] text-[#6A7291] mt-0.5 truncate">{item.sub}</p>
                </button>
              );
            })}
          </div>

          {/* -------------------------------------------------------------------
              TAPPA 1: FIGURE, PAUSE, TRAVATURE E PUNTO VS LEGATURA
             ------------------------------------------------------------------- */}
          {guideStep === 1 && (
            <div className="space-y-5">
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#171A2B]">
                      Catalogo completo dei 12 valori (note e pause)
                    </h3>
                    <p className="text-xs sm:text-sm text-[#555C78]">
                      Tocca qualsiasi simbolo per vedere proporzione, suddivisione e ascoltare la durata col cursore a tempo.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startDrill('valori')}
                    className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#5562C8] text-[#5562C8] hover:bg-[#F4F6FE] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <span>Esercitati su F1</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Split 2-zone educational workbench */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: 12-symbol grid (7 notes + 5 rests) */}
                  <div className="lg:col-span-7 space-y-3">
                    <div>
                      <p className="text-xs font-semibold text-[#555C78] mb-2">
                        Figure di suono (7)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {NOTE_VALUE_CATALOG.filter((n) => !n.isRest).map((item) => {
                          const active = selectedSymbolId === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                stopPreviewAudio();
                                setSelectedSymbolId(item.id);
                              }}
                              className={`flex flex-col items-center p-2.5 rounded-2xl border transition-colors text-center ${
                                active
                                  ? 'border-[#5562C8] bg-[#F4F6FE]'
                                  : 'border-[#E2E6F5] bg-[#FAFBFD] hover:border-[#B8C1E8]'
                              }`}
                            >
                              <NotationSymbolSvg
                                symbolId={item.id}
                                size="sm"
                                color={active ? '#5562C8' : '#171A2B'}
                              />
                              <span className="text-xs font-bold text-[#171A2B] mt-1 leading-tight">
                                {item.shortName}
                              </span>
                              <span className="text-[11px] font-mono text-[#6A7291]">
                                {item.beatsLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold text-[#555C78] mb-2">
                        Pause di silenzio equivalenti (5 — inclusa pausa di semicroma)
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {NOTE_VALUE_CATALOG.filter((n) => n.isRest).map((item) => {
                          const active = selectedSymbolId === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => {
                                stopPreviewAudio();
                                setSelectedSymbolId(item.id);
                              }}
                              className={`flex flex-col items-center p-2.5 rounded-2xl border transition-colors text-center ${
                                active
                                  ? 'border-[#9E4F7E] bg-[#FDF6FA]'
                                  : 'border-[#E2E6F5] bg-[#FAFBFD] hover:border-[#D5A7C4]'
                              }`}
                            >
                              <NotationSymbolSvg
                                symbolId={item.id}
                                size="sm"
                                color={active ? '#9E4F7E' : '#171A2B'}
                              />
                              <span className="text-xs font-bold text-[#171A2B] mt-1 leading-tight">
                                {item.shortName}
                              </span>
                              <span className="text-[11px] font-mono text-[#6A7291]">
                                {item.fractionLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Right: Inspector + Live Beat-Synced Proportional Timeline */}
                  <div className="lg:col-span-5 rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 sm:p-5 space-y-4">
                    <div className="flex items-center gap-4">
                      <div className="w-24 h-24 rounded-2xl bg-white border border-[#E2E6F5] flex items-center justify-center shrink-0">
                        <NotationSymbolSvg
                          symbolId={selectedValueSpec.id}
                          size="lg"
                          color={selectedValueSpec.isRest ? '#9E4F7E' : '#5562C8'}
                        />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <p className="text-xs font-mono text-[#6A7291]">
                          {selectedValueSpec.isRest ? 'Pausa' : 'Figura'} · {selectedValueSpec.fractionLabel} · {selectedValueSpec.beatsLabel}
                        </p>
                        <h4 className="text-lg font-display font-bold text-[#171A2B]">
                          {selectedValueSpec.italianName}
                        </h4>
                        <p className="text-xs text-[#555C78] leading-relaxed">
                          {selectedValueSpec.visualParts}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-[#2A3048] bg-white rounded-xl border border-[#E6E9F5] p-3">
                      {selectedValueSpec.equivalenceHint}
                    </p>

                    {/* Synchronized 4-beat visual bar */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono text-[#6A7291]">
                        <span>Proporzione su 4 battiti (4/4)</span>
                        <span>
                          {activeAudioTag === `value_${selectedValueSpec.id}` && activePlayBeat !== null
                            ? `Battito ${activePlayBeat + 1} / 4`
                            : `${selectedValueSpec.beatsIn44} / 4 tempi`}
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[0, 1, 2, 3].map((beatIdx) => {
                          const fillRatio = Math.max(
                            0,
                            Math.min(1, selectedValueSpec.beatsIn44 - beatIdx),
                          );
                          const isBeatLive =
                            activeAudioTag === `value_${selectedValueSpec.id}` &&
                            activePlayBeat === beatIdx;
                          return (
                            <div
                              key={beatIdx}
                              className={`h-9 rounded-lg border relative overflow-hidden flex items-center justify-center transition-colors ${
                                isBeatLive
                                  ? 'border-[#5562C8] bg-[#EEF0FC]'
                                  : 'border-[#DCE0F2] bg-white'
                              }`}
                            >
                              {fillRatio > 0 && (
                                <div
                                  className={`absolute inset-y-0 left-0 transition-opacity ${
                                    selectedValueSpec.isRest
                                      ? 'bg-[#F8EDF4] border-r border-dashed border-[#9E4F7E]'
                                      : isBeatLive
                                        ? 'bg-[#5562C8]/28'
                                        : 'bg-[#5562C8]/16'
                                  }`}
                                  style={{ width: `${fillRatio * 100}%` }}
                                />
                              )}
                              <span
                                className={`relative text-xs font-mono font-bold tabular-nums ${
                                  isBeatLive ? 'text-[#5562C8]' : 'text-[#4A506B]'
                                }`}
                              >
                                {beatIdx + 1}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handlePlaySelectedValue}
                      className="w-full py-2.5 px-4 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                    >
                      {activeAudioTag === `value_${selectedValueSpec.id}` ? (
                        <>
                          <Square className="w-4 h-4 fill-current" />
                          <span>Ferma ascolto</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4" />
                          <span>Ascolta durata sul metronomo</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </section>

              {/* Beamed Groups + Dot vs Tie Interactive Comparison */}
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
                <div>
                  <h3 className="text-base sm:text-lg font-display font-bold text-[#171A2B]">
                    Travature (note unite) e confronto Punto vs Legatura di valore
                  </h3>
                  <p className="text-xs sm:text-sm text-[#555C78]">
                    Negli spartiti reali le crome e le semicrome si raggruppano con travature orizzontali; punto e legatura sono due modi per allungare un suono senza ribatterlo.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      {
                        key: 'beamed-eighths' as const,
                        title: '2 Crome travate',
                        desc: '½ + ½ = 1 tempo intero (un battito diviso in due).',
                      },
                      {
                        key: 'beamed-sixteenths' as const,
                        title: '4 Semicrome travate',
                        desc: '¼ × 4 = 1 tempo intero (doppia travatura = 4 colpi).',
                      },
                      {
                        key: 'tie-dotted-half' as const,
                        title: 'Punto vs Legatura (3 tempi)',
                        desc: 'Minima col punto = Minima legata a 1 semiminima.',
                      },
                      {
                        key: 'tie-dotted-quarter' as const,
                        title: 'Punto vs Legatura (1½ tempi)',
                        desc: 'Semiminima puntata = Semiminima legata a 1 croma.',
                      },
                    ]
                  ).map((card) => {
                    const playing = activeAudioTag === card.key;
                    return (
                      <div
                        key={card.key}
                        className="rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-3.5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="bg-white rounded-xl border border-[#E8EBF5] p-2 flex items-center justify-center">
                            <RhythmConceptSvg
                              variant={card.key}
                              activeIndex={playing ? activePlaySlot : null}
                            />
                          </div>
                          <h4 className="text-xs sm:text-sm font-bold text-[#171A2B]">
                            {card.title}
                          </h4>
                          <p className="text-[11px] sm:text-xs text-[#555C78] leading-snug">
                            {card.desc}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handlePlayConceptDemo(card.key)}
                          className={`w-full py-2 px-3 rounded-xl text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                            playing
                              ? 'bg-[#9E4F7E] text-white'
                              : 'bg-white border border-[#DCE0F2] text-[#171A2B] hover:border-[#5562C8] hover:text-[#5562C8]'
                          }`}
                        >
                          {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{playing ? 'Ferma' : 'Ascolta'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* -------------------------------------------------------------------
              TAPPA 2: METRI (2/4, 3/4, 4/4, 6/8) + COMPOSITORE MULTI-TEMPO
             ------------------------------------------------------------------- */}
          {guideStep === 2 && (
            <div className="space-y-5">
              {/* Numerator / Denominator + 6/8 Compound Meter Explainer */}
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#171A2B]">
                      Come si legge la frazione del tempo (Metri semplici vs 6/8)
                    </h3>
                    <p className="text-xs sm:text-sm text-[#555C78]">
                      La frazione all’inizio del brano dice quanti battiti stanno in ogni battuta e quale figura vale un battito.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startDrill('battuta')}
                    className="self-start sm:self-auto px-3.5 py-2 rounded-xl border border-[#5562C8] text-[#5562C8] hover:bg-[#F4F6FE] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <span>Esercitati su F2</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 space-y-2">
                    <p className="text-xs font-mono font-bold text-[#5562C8]">
                      Tempi semplici · 2/4 · 3/4 · 4/4
                    </p>
                    <p className="text-sm text-[#171A2B] font-semibold">
                      Suddivisione binaria (ogni battito = 2 crome)
                    </p>
                    <p className="text-xs text-[#555C78] leading-relaxed">
                      Il <strong>numero sopra</strong> indica quanti battiti ci sono nella misura (2, 3 o 4). Il <strong>4 sotto</strong> indica che ogni battito vale <strong>1 semiminima (1/4)</strong>.
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 flex flex-col justify-between gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono font-bold text-[#9E4F7E]">
                        Tempo composto introduttivo · 6/8
                      </p>
                      <p className="text-sm text-[#171A2B] font-semibold">
                        Suddivisione ternaria (2 movimenti da 3 crome)
                      </p>
                      <p className="text-xs text-[#555C78] leading-relaxed">
                        In 6/8 ci sono <strong>6 crome</strong> raggruppate <strong>3 + 3</strong>: si sentono 2 pulsazioni ampie, ciascuna uguale a <strong>1 semiminima col punto</strong>.
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 bg-white rounded-xl border border-[#E8EBF5] px-3 py-2">
                      <RhythmConceptSvg
                        variant="beamed-68"
                        activeIndex={activeAudioTag === 'beamed-68' ? activePlaySlot : null}
                      />
                      <button
                        type="button"
                        onClick={() => handlePlayConceptDemo('beamed-68')}
                        className="px-3 py-2 rounded-lg bg-[#9E4F7E] hover:bg-[#873E69] text-white text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5"
                      >
                        {activeAudioTag === 'beamed-68' ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>Senti il 6/8</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Unlocked Multi-Meter Sandbox with Beaming & Live Visual Beat Cursor */}
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#171A2B]">
                      Compositore di Battuta Multi-Tempo
                    </h3>
                    <p className="text-xs sm:text-sm text-[#555C78]">
                      Scegli il tempo, combina figure e pause (le crome e semicrome si travano in automatico) e ascolta con il cursore visivo a tempo.
                    </p>
                  </div>

                  {/* Meter Selector */}
                  <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#F2F4FB] border border-[#E2E6F5] self-start">
                    {SANDBOX_METERS.map((m) => (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => handleSwitchSandboxMeter(m.key)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors whitespace-nowrap shrink-0 ${
                          sandboxMeterKey === m.key
                            ? 'bg-white text-[#5562C8] shadow-xs'
                            : 'text-[#555C78] hover:text-[#171A2B]'
                        }`}
                      >
                        {m.key}
                      </button>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-[#555C78]">{currentSandboxMeter.explanation}</p>

                {/* Live Measure SVG with Synchronized Cursor */}
                <MeasureVisualizerSvg
                  numerator={currentSandboxMeter.numerator}
                  denominator={currentSandboxMeter.denominator}
                  itemsBefore={sandboxItems}
                  showMissingSlot={sandboxRemaining > 0.001}
                  activeSlotIndex={activeAudioTag === 'sandbox' ? activePlaySlot : null}
                  activeBeatIndex={activeAudioTag === 'sandbox' ? activePlayBeat : null}
                />

                {/* Status + Playback Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="text-xs sm:text-sm font-mono tabular-nums">
                    {sandboxRemaining <= 0.001 ? (
                      <span className="font-bold text-[#0F7B55]">
                        Battuta completa ({sandboxMeterKey === '6/8' ? '6/6 crome' : `${sandboxBeatsUsed}/${sandboxTargetBeats} tempi`})
                      </span>
                    ) : (
                      <span className="text-[#555C78]">
                        Inseriti:{' '}
                        <strong className="text-[#171A2B]">
                          {sandboxMeterKey === '6/8'
                            ? `${Math.round(sandboxBeatsUsed * 2)}/6 crome`
                            : `${sandboxBeatsUsed}/${sandboxTargetBeats} tempi`}
                        </strong>{' '}
                        · Spazio libero:{' '}
                        <strong className="text-[#5562C8]">
                          {sandboxMeterKey === '6/8'
                            ? `${Math.round(sandboxRemaining * 2)} crome`
                            : `${sandboxRemaining} tempi`}
                        </strong>
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePlaySandbox}
                      disabled={sandboxItems.length === 0}
                      className="px-4 py-2 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      {activeAudioTag === 'sandbox' ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>Ferma</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5" />
                          <span>Ascolta battuta</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setSandboxItems((prev) => prev.slice(0, -1));
                      }}
                      disabled={sandboxItems.length === 0}
                      className="px-3 py-2 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#4A506B] hover:bg-[#F5F7FC] disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      Annulla ultimo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        stopPreviewAudio();
                        setSandboxItems([]);
                      }}
                      disabled={sandboxItems.length === 0}
                      className="px-3 py-2 rounded-xl border border-[#DCE0F2] text-xs font-semibold text-[#4A506B] hover:bg-[#F5F7FC] disabled:opacity-40 flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Svuota</span>
                    </button>
                  </div>
                </div>

                {/* Full 12-Symbol Sandbox Palette */}
                <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2 pt-2 border-t border-[#E8EBF5]">
                  {SANDBOX_PALETTE.map((symId) => {
                    const spec = NOTE_VALUE_MAP[symId];
                    const canFit = sandboxBeatsUsed + spec.beatsIn44 <= sandboxTargetBeats + 0.001;
                    return (
                      <button
                        key={symId}
                        type="button"
                        disabled={!canFit}
                        onClick={() => handleAddSandboxItem(symId)}
                        className="flex flex-col items-center p-2 rounded-xl border border-[#E2E6F5] bg-[#FAFBFD] hover:border-[#5562C8] hover:bg-[#F4F6FE] disabled:opacity-35 disabled:hover:border-[#E2E6F5] disabled:hover:bg-[#FAFBFD] transition-colors"
                      >
                        <NotationSymbolSvg symbolId={symId} size="sm" />
                        <span className="text-[11px] font-semibold text-[#171A2B] leading-tight text-center">
                          {spec.shortName}
                        </span>
                        <span className="text-[10px] font-mono text-[#6A7291]">
                          {spec.fractionLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* -------------------------------------------------------------------
              TAPPA 3: PENTAGRAMMA (VIOLINO + BASSO) & LABORATORIO ALTERAZIONI
             ------------------------------------------------------------------- */}
          {guideStep === 3 && (
            <div className="space-y-5">
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#171A2B]">
                      Esplora il Pentagramma: Chiave di Violino e Chiave di Basso
                    </h3>
                    <p className="text-xs sm:text-sm text-[#555C78]">
                      Cambia chiave e clicca su qualsiasi nota per vederne posizione, tagli addizionali e ascoltarne l’altezza reale.
                    </p>
                  </div>

                  {/* Clef Switcher */}
                  <div className="inline-flex items-center p-1 rounded-xl bg-[#F2F4FB] border border-[#E2E6F5] self-start shrink-0">
                    <button
                      type="button"
                      onClick={() => handleSwitchExplorerClef('treble')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        explorerClef === 'treble'
                          ? 'bg-white text-[#5562C8] shadow-xs'
                          : 'text-[#555C78] hover:text-[#171A2B]'
                      }`}
                    >
                      Chiave di Violino (Sol)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchExplorerClef('bass')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        explorerClef === 'bass'
                          ? 'bg-white text-[#9E4F7E] shadow-xs'
                          : 'text-[#555C78] hover:text-[#171A2B]'
                      }`}
                    >
                      Chiave di Basso (Fa)
                    </button>
                  </div>
                </div>

                {/* Highlight Group Controls */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all' as const, label: 'Tutte (13 gradi)' },
                        {
                          id: 'righe' as const,
                          label:
                            explorerClef === 'bass'
                              ? '5 Righe (Sol-Si-Re-Fa-La)'
                              : '5 Righe (Mi-Sol-Si-Re-Fa)',
                        },
                        {
                          id: 'spazi' as const,
                          label:
                            explorerClef === 'bass'
                              ? '4 Spazi (La-Do-Mi-Sol)'
                              : '4 Spazi (Fa-La-Do-Mi)',
                        },
                        {
                          id: 'clef' as const,
                          label:
                            explorerClef === 'bass'
                              ? 'Origine chiave (Fa3 · 4ª riga)'
                              : 'Origine chiave (Sol4 · 2ª riga)',
                        },
                      ]
                    ).map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setExplorerGroup(btn.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border whitespace-nowrap shrink-0 ${
                          explorerGroup === btn.id
                            ? 'bg-[#5562C8] text-white border-[#5562C8]'
                            : 'bg-white text-[#4A506B] border-[#DCE0F2] hover:border-[#5562C8]'
                        }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startDrill(explorerClef === 'bass' ? 'chiave_basso' : 'lettura')}
                      className="px-3 py-1.5 rounded-lg border border-[#5562C8] text-[#5562C8] hover:bg-[#F4F6FE] text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      {explorerClef === 'bass' ? 'Prova F4 · Basso' : 'Prova F3 · Violino'}
                    </button>
                  </div>
                </div>

                <InteractiveStaffCanvas
                  mode="explorer"
                  clef={explorerClef}
                  highlightGroup={explorerGroup}
                  selectedStep={explorerStep}
                  accidental={explorerAccidental}
                  showNoteLabels
                  onSelectStep={handleSelectExplorerStep}
                />

                {/* Live Inspector + Accidentals Lab */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
                  <div className="lg:col-span-5 rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <p className="text-xs font-mono text-[#6A7291]">
                        {explorerClef === 'bass' ? 'Chiave di Basso' : 'Chiave di Violino'} · {selectedExplorerPos.shortSlot}
                      </p>
                      <p className="text-xl font-display font-bold text-[#171A2B]">
                        {selectedExplorerFormatted.fullLabel}{' '}
                        <span className="text-sm font-normal text-[#555C78]">
                          ({selectedExplorerFormatted.spokenName})
                        </span>
                      </p>
                      <p className="text-xs text-[#555C78]">{selectedExplorerPos.slotLabel}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playNoteTone(selectedExplorerFormatted.midi)}
                      className="px-3.5 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                      <span>Ascolta</span>
                    </button>
                  </div>

                  {/* Interactive Accidentals Switcher */}
                  <div className="lg:col-span-7 rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#171A2B]">
                        Laboratorio Alterazioni (♯, ♭, ♮) — applica alla nota selezionata
                      </p>
                      <button
                        type="button"
                        onClick={() => startDrill('alterazioni')}
                        className="text-xs font-semibold text-[#9E4F7E] hover:underline"
                      >
                        Prova F5 · Alterazioni →
                      </button>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'none' as AccidentalType, label: 'Naturale', sub: 'Altezza base' },
                          { id: 'sharp' as AccidentalType, label: '♯ Diesis', sub: '+1 semitono' },
                          { id: 'flat' as AccidentalType, label: '♭ Bemolle', sub: '-1 semitono' },
                          { id: 'natural' as AccidentalType, label: '♮ Bequadro', sub: 'Annulla ♯ / ♭' },
                        ]
                      ).map((acc) => {
                        const active = explorerAccidental === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() => handleSelectExplorerAccidental(acc.id)}
                            className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                              active
                                ? 'border-[#9E4F7E] bg-[#FDF6FA] text-[#9E4F7E]'
                                : 'border-[#DCE0F2] bg-white text-[#171A2B] hover:border-[#9E4F7E]'
                            }`}
                          >
                            <p className="text-xs font-bold">{acc.label}</p>
                            <p className="text-[11px] text-[#6A7291]">{acc.sub}</p>
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[11px] text-[#555C78]">
                      Regola d’oro: un’alterazione scritta accanto a una nota vale per quella stessa altezza <strong>fino alla stanghetta di fine battuta</strong>, poi viene annullata (o prima se incontri un bequadro ♮).
                    </p>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* -------------------------------------------------------------------
              TAPPA 4: CALLIGRAFIA MUSICALE (3ª RIGA & PAUSE SUL RIGO)
             ------------------------------------------------------------------- */}
          {guideStep === 4 && (
            <div className="space-y-5">
              <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-display font-bold text-[#171A2B]">
                      Regole di Calligrafia: Gambi (3ª riga) e Pause sul Pentagramma
                    </h3>
                    <p className="text-xs sm:text-sm text-[#555C78]">
                      Scrivere bene permette di leggere subito a colpo d’occhio. Ecco le 3 regole essenziali valide in entrambe le chiavi.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => startDrill('scrittura')}
                    className="self-start sm:self-auto px-4 py-2 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
                  >
                    <span>Allenati su F6 · Calligrafia</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rule 1: 3rd-Line Stem Direction */}
                <div className="rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#171A2B]">
                      1. La regola della 3ª riga ({calligraphyClef === 'bass' ? 'Re3 in Basso' : 'Si4 in Violino'})
                    </h4>
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-[#DCE0F2]">
                      <button
                        type="button"
                        onClick={() => setCalligraphyClef('treble')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                          calligraphyClef === 'treble' ? 'bg-[#5562C8] text-white' : 'text-[#555C78]'
                        }`}
                      >
                        Violino (Si4)
                      </button>
                      <button
                        type="button"
                        onClick={() => setCalligraphyClef('bass')}
                        className={`px-2.5 py-1 rounded-md text-xs font-semibold ${
                          calligraphyClef === 'bass' ? 'bg-[#9E4F7E] text-white' : 'text-[#555C78]'
                        }`}
                      >
                        Basso (Re3)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="rounded-xl border border-[#E6E9F5] bg-white p-3 space-y-2">
                      <p className="text-xs font-bold text-[#5562C8]">Sotto la 3ª riga → Gambo SU (a destra)</p>
                      <InteractiveStaffCanvas
                        mode="read"
                        clef={calligraphyClef}
                        selectedStep={2}
                        selectedFigure="quarter"
                        showNoteLabels
                      />
                    </div>
                    <div className="rounded-xl border border-[#9E4F7E]/40 bg-white p-3 space-y-2">
                      <p className="text-xs font-bold text-[#9E4F7E]">
                        Sulla 3ª riga ({calligraphyClef === 'bass' ? 'Re3' : 'Si4'}) → Gambo GIÙ (a sinistra)
                      </p>
                      <InteractiveStaffCanvas
                        mode="read"
                        clef={calligraphyClef}
                        selectedStep={4}
                        selectedFigure="quarter"
                        showNoteLabels
                      />
                    </div>
                    <div className="rounded-xl border border-[#E6E9F5] bg-white p-3 space-y-2">
                      <p className="text-xs font-bold text-[#171A2B]">Sopra la 3ª riga → Gambo GIÙ (a sinistra)</p>
                      <InteractiveStaffCanvas
                        mode="read"
                        clef={calligraphyClef}
                        selectedStep={6}
                        selectedFigure="half"
                        showNoteLabels
                      />
                    </div>
                  </div>
                </div>

                {/* Rule 2: Rest placement on the staff */}
                <div className="rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-4 space-y-3">
                  <h4 className="text-sm font-bold text-[#171A2B]">
                    2. Posizione esatta delle pause sul rigo (errore più frequente)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {(
                      [
                        {
                          id: 'rest-whole' as NotationSymbolId,
                          title: 'Pausa di semibreve (4 tempi)',
                          rule: 'Appesa SOTTO la 4ª riga (più «pesante», scende verso il basso).',
                        },
                        {
                          id: 'rest-half' as NotationSymbolId,
                          title: 'Pausa di minima (2 tempi)',
                          rule: 'Appoggiata SOPRA la 3ª riga centrale, come un piccolo cappello.',
                        },
                        {
                          id: 'rest-eighth' as NotationSymbolId,
                          title: 'Pausa di croma (½ tempo)',
                          rule: 'Asta obliqua con 1 bandierina curva rivolta a sinistra.',
                        },
                        {
                          id: 'rest-sixteenth' as NotationSymbolId,
                          title: 'Pausa di semicroma (¼ tempo)',
                          rule: 'Asta obliqua con 2 bandierine curve rivolte a sinistra.',
                        },
                      ]
                    ).map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl border border-[#E6E9F5] bg-white p-3 flex flex-col items-center text-center gap-2"
                      >
                        <NotationSymbolSvg symbolId={r.id} size="md" color="#9E4F7E" />
                        <p className="text-xs font-bold text-[#171A2B]">{r.title}</p>
                        <p className="text-[11px] text-[#555C78] leading-snug">{r.rule}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* Footer stage pager */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={guideStep === 1}
              onClick={() => {
                stopPreviewAudio();
                setGuideStep((s) => Math.max(1, s - 1) as GuideStep);
              }}
              className="px-4 py-2.5 rounded-xl border border-[#DCE0F2] bg-white hover:bg-[#F5F7FC] disabled:opacity-40 text-xs sm:text-sm font-semibold text-[#171A2B] flex items-center gap-1.5"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Tappa precedente</span>
            </button>

            {guideStep < 4 ? (
              <button
                type="button"
                onClick={() => {
                  stopPreviewAudio();
                  setGuideStep((s) => Math.min(4, s + 1) as GuideStep);
                }}
                className="px-4 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
              >
                <span>Prossima tappa</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  stopPreviewAudio();
                  setMode('drills');
                }}
                className="px-4 py-2.5 rounded-xl bg-[#9E4F7E] hover:bg-[#873E69] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
              >
                <span>Vai ai 7 moduli pratici (F1–F7)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          MODE B: 7-MODULE PRACTICE SUITE (F1–F7)
         ===================================================================== */}
      {mode === 'drills' && !activeDrillId && (
        <div className="space-y-6">
          {TRACK_GROUPS.map((group) => {
            const drills = FUNDAMENTALS_DRILLS.filter((d) => d.track === group.id);
            return (
              <section key={group.id} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 px-1">
                  <h3 className="text-base sm:text-lg font-display font-bold text-[#171A2B]">
                    {group.number}. {group.title}
                  </h3>
                  <p className="text-xs text-[#6A7291]">{group.subtitle}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {drills.map((drill) => {
                    const mastery = progress.byDrill[drill.id];
                    const passed = Boolean(mastery?.passed);
                    return (
                      <div
                        key={drill.id}
                        className={`rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                          passed
                            ? 'border-[#0F7B55]/40 bg-[#F5FCF9]'
                            : 'border-[#DCE0F2] bg-white hover:border-[#B6BFE6]'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-bold text-[#5562C8]">
                              {drill.code} · {drill.questionCount} domande
                            </span>
                            {passed ? (
                              <span className="font-semibold text-[#0F7B55] flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Superato ({mastery?.bestAccuracyPct}%)</span>
                              </span>
                            ) : mastery && mastery.attempts > 0 ? (
                              <span className="font-mono text-[#6A7291]">
                                Migliore: {mastery.bestAccuracyPct}%
                              </span>
                            ) : (
                              <span className="text-[#7D85A2]">Da avviare</span>
                            )}
                          </div>

                          <h4 className="text-base font-display font-bold text-[#171A2B] leading-snug">
                            {drill.title}
                          </h4>
                          <p className="text-xs text-[#555C78] leading-relaxed">{drill.subtitle}</p>
                          <p className="text-[11px] text-[#6A7291] pt-1 border-t border-[#E8EBF5]">
                            {drill.focusSummary}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => startDrill(drill.id)}
                          className={`w-full py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${
                            passed
                              ? 'bg-white border border-[#0F7B55]/40 text-[#0F7B55] hover:bg-[#EAF7F1]'
                              : 'bg-[#5562C8] hover:bg-[#4652B4] text-white'
                          }`}
                        >
                          <span>{passed ? 'Ripeti modulo' : 'Avvia esercitazione'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* Bridge CTA to Rhythmic & Melodic 14-level courses */}
          <section className="rounded-3xl border border-[#DCE0F2] bg-[#FAFBFD] p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#5562C8] font-semibold">
                Passaggio ai percorsi pratici (14 livelli)
              </p>
              <h3 className="text-base sm:text-lg font-display font-bold text-[#171A2B]">
                {progress.completed
                  ? 'Tutti i 7 moduli Fondamenti completati: sei pronto per R1 e M1!'
                  : 'Quando ti senti pronto puoi iniziare subito il Solfeggio Ritmico o Melodico'}
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateCourse('rhythmic')}
                className="px-4 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Vai a Ritmico (R1)
              </button>
              <button
                type="button"
                onClick={() => onNavigateCourse('melodic')}
                className="px-4 py-2.5 rounded-xl bg-[#9E4F7E] hover:bg-[#873E69] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
              >
                Vai a Melodico (M1)
              </button>
            </div>
          </section>
        </div>
      )}

      {/* =====================================================================
          ACTIVE DRILL RUNNER (CHOICE & INTERACTIVE WRITE)
         ===================================================================== */}
      {mode === 'drills' && activeDrillId && currentDrillDef && !drillFinished && currentQuestion && (
        <section className="rounded-3xl border border-[#DCE0F2] bg-white p-4 sm:p-6 space-y-5">
          {/* Drill Header */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E8EBF5]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  stopPreviewAudio();
                  setActiveDrillId(null);
                }}
                className="px-3 py-1.5 rounded-lg border border-[#DCE0F2] text-xs font-semibold text-[#4A506B] hover:bg-[#F5F7FC] flex items-center gap-1"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Moduli</span>
              </button>
              <div>
                <p className="text-xs font-mono text-[#5562C8] font-bold">
                  {currentDrillDef.code} · {currentDrillDef.title}
                </p>
                <p className="text-[11px] text-[#6A7291]">
                  Domanda {qIndex + 1} di {questions.length} · Corrette finora: {correctCount}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {questions.map((q, idx) => (
                <span
                  key={q.id}
                  className={`h-2 w-5 sm:w-6 rounded-full ${
                    idx < qIndex
                      ? 'bg-[#0F7B55]'
                      : idx === qIndex
                        ? 'bg-[#5562C8]'
                        : 'bg-[#E6E9F5]'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Choice Question Renderer */}
          {currentQuestion.kind === 'choice' && (
            <ChoiceQuestionCard
              question={currentQuestion}
              selectedOption={selectedOption}
              activeAudioTag={activeAudioTag}
              activePlayBeat={activePlayBeat}
              activePlaySlot={activePlaySlot}
              onSelect={handleChoiceSelect}
              onPlayMeasure={() => {
                if (!currentQuestion.measureSpec) return;
                const fullSymbols = [
                  ...currentQuestion.measureSpec.itemsBefore,
                  currentQuestion.measureSpec.missingSymbolId,
                  ...currentQuestion.measureSpec.itemsAfter,
                ];
                const { notes } = buildRhythmNotesFromSymbols(fullSymbols);
                const totalBeats = getMeasureTotalQuarterBeats(
                  currentQuestion.measureSpec.numerator,
                  currentQuestion.measureSpec.denominator,
                );
                void handlePlayRhythm(
                  `q_${currentQuestion.id}`,
                  notes,
                  totalBeats,
                  currentQuestion.measureSpec.denominator === 8 ? 72 : 78,
                  currentQuestion.measureSpec.denominator,
                );
              }}
              onNext={() => void handleNextQuestion()}
              isLast={qIndex + 1 >= questions.length}
            />
          )}

          {/* Write Question Renderer */}
          {currentQuestion.kind === 'write' && (
            <WriteQuestionCard
              question={currentQuestion}
              selectedStep={writeStep}
              selectedFigure={writeFigure}
              selectedStem={writeStem}
              result={writeResult}
              onSelectStep={setWriteStep}
              onNudgeStep={handleNudgeWriteStep}
              onSelectFigure={(fig) => {
                setWriteFigure(fig);
                if (fig === 'whole') setWriteStem('none');
                else if (writeStem === 'none') setWriteStem('up');
              }}
              onSelectStem={setWriteStem}
              onVerify={handleVerifyWriting}
              onNext={() => void handleNextQuestion()}
              isLast={qIndex + 1 >= questions.length}
            />
          )}
        </section>
      )}

      {/* =====================================================================
          DRILL COMPLETION SUMMARY
         ===================================================================== */}
      {mode === 'drills' && activeDrillId && currentDrillDef && drillFinished && (
        <section className="rounded-3xl border border-[#DCE0F2] bg-white p-5 sm:p-7 space-y-5">
          {(() => {
            const accuracyPct =
              questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
            const passed = accuracyPct >= currentDrillDef.passMinAccuracyPct;
            const nextDrill = FUNDAMENTALS_DRILLS.find((d) => d.order === currentDrillDef.order + 1);
            return (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs font-mono font-bold text-[#5562C8]">
                      {currentDrillDef.code} · {currentDrillDef.title}
                    </p>
                    <h3 className="text-2xl font-display font-bold text-[#171A2B]">
                      {passed ? 'Modulo superato!' : 'Ripassa e riprova questo modulo'}
                    </h3>
                    <p className="text-sm text-[#555C78]">
                      Hai risposto correttamente a{' '}
                      <strong className="text-[#171A2B] font-mono tabular-nums">
                        {correctCount}/{questions.length}
                      </strong>{' '}
                      domande ({accuracyPct}% · soglia {currentDrillDef.passMinAccuracyPct}%).
                      {lastOutcome ? ` +${lastOutcome.xpEarned} XP guadagnati.` : ''}
                    </p>
                  </div>

                  <div
                    className={`px-5 py-3 rounded-2xl border text-center shrink-0 ${
                      passed
                        ? 'border-[#0F7B55]/35 bg-[#F5FCF9] text-[#0F7B55]'
                        : 'border-[#C6384B]/35 bg-[#FEF5F6] text-[#C6384B]'
                    }`}
                  >
                    <p className="text-3xl font-mono font-bold tabular-nums">{accuracyPct}%</p>
                    <p className="text-[11px] font-semibold">
                      {passed ? 'Consolidato' : 'Sotto soglia'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E8EBF5]">
                  <button
                    type="button"
                    onClick={() => startDrill(activeDrillId, drillSeed + 37)}
                    className="px-4 py-2.5 rounded-xl border border-[#DCE0F2] bg-white hover:bg-[#F5F7FC] text-xs sm:text-sm font-semibold text-[#171A2B] flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Nuova serie di esercizi</span>
                  </button>

                  {nextDrill && (
                    <button
                      type="button"
                      onClick={() => startDrill(nextDrill.id)}
                      className="px-4 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                    >
                      <span>Prossimo: {nextDrill.code} · {nextDrill.title}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}

                  {!nextDrill && (
                    <>
                      <button
                        type="button"
                        onClick={() => onNavigateCourse('rhythmic')}
                        className="px-4 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Music2 className="w-4 h-4" />
                        <span>Passa a Ritmico (R1)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigateCourse('melodic')}
                        className="px-4 py-2.5 rounded-xl bg-[#9E4F7E] hover:bg-[#873E69] text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
                      >
                        <Music2 className="w-4 h-4" />
                        <span>Passa a Melodico (M1)</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      stopPreviewAudio();
                      setActiveDrillId(null);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#555C78] hover:text-[#171A2B]"
                  >
                    Torna all’elenco moduli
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

// ============================================================================
// SUB-COMPONENT: CHOICE QUESTION CARD
// ============================================================================

const ChoiceQuestionCard: React.FC<{
  question: FundamentalsChoiceQuestion;
  selectedOption: number | null;
  activeAudioTag: string | null;
  activePlayBeat: number | null;
  activePlaySlot: number | null;
  onSelect: (idx: number) => void;
  onPlayMeasure: () => void;
  onNext: () => void;
  isLast: boolean;
}> = ({
  question,
  selectedOption,
  activeAudioTag,
  activePlayBeat,
  activePlaySlot,
  onSelect,
  onPlayMeasure,
  onNext,
  isLast,
}) => {
  const answered = selectedOption !== null;
  const isCorrect = answered && selectedOption === question.correctIndex;
  const measureTag = `q_${question.id}`;
  const isMeasurePlaying = activeAudioTag === measureTag;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-display font-bold text-[#171A2B]">
          {question.prompt}
        </h3>
        {question.subPrompt && <p className="text-xs sm:text-sm text-[#555C78]">{question.subPrompt}</p>}
      </div>

      {/* Visual Stimulus: Symbol, Measure, or Treble/Bass Staff with optional Accidental */}
      {question.symbolToShow && (
        <div className="rounded-2xl border border-[#DCE0F2] bg-[#FAFBFD] py-5 flex items-center justify-center">
          <NotationSymbolSvg symbolId={question.symbolToShow} size="lg" />
        </div>
      )}

      {question.measureSpec && (
        <div className="space-y-2">
          <MeasureVisualizerSvg
            numerator={question.measureSpec.numerator}
            denominator={question.measureSpec.denominator}
            itemsBefore={question.measureSpec.itemsBefore}
            itemsAfter={question.measureSpec.itemsAfter}
            showMissingSlot
            revealedSymbol={answered ? question.measureSpec.missingSymbolId : null}
            activeSlotIndex={isMeasurePlaying ? activePlaySlot : null}
            activeBeatIndex={isMeasurePlaying ? activePlayBeat : null}
          />
          {answered && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onPlayMeasure}
                className="px-3.5 py-2 rounded-xl border border-[#5562C8] text-[#5562C8] hover:bg-[#F4F6FE] text-xs font-semibold flex items-center gap-1.5"
              >
                {isMeasurePlaying ? (
                  <>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Ferma battuta</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Ascolta battuta completa</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {question.staffStepToShow !== undefined && (
        <div className="space-y-2">
          <InteractiveStaffCanvas
            mode="read"
            clef={question.staffClef ?? 'treble'}
            selectedStep={question.staffStepToShow}
            selectedFigure={question.staffFigureToShow ?? 'quarter'}
            accidental={question.staffAccidentalToShow ?? 'none'}
            showNoteLabels={answered}
          />
          {answered && question.playMidi && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => playNoteTone(question.playMidi!)}
                className="px-3.5 py-2 rounded-xl border border-[#5562C8] text-[#5562C8] hover:bg-[#F4F6FE] text-xs font-semibold flex items-center gap-1.5"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Riascolta nota</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {question.options.map((opt, idx) => {
          const picked = selectedOption === idx;
          const correct = idx === question.correctIndex;
          let cls = 'border-[#DCE0F2] bg-white hover:border-[#5562C8] hover:bg-[#F7F8FD] text-[#171A2B]';
          if (answered) {
            if (correct) {
              cls = 'border-[#0F7B55] bg-[#EAF7F1] text-[#0F7B55]';
            } else if (picked && !correct) {
              cls = 'border-[#C6384B] bg-[#FEF2F4] text-[#C6384B]';
            } else {
              cls = 'border-[#E8EBF5] bg-[#FAFBFD] text-[#7D85A2]';
            }
          }

          return (
            <button
              key={`${question.id}_opt_${idx}`}
              type="button"
              disabled={answered}
              onClick={() => onSelect(idx)}
              className={`p-3.5 rounded-2xl border text-left transition-colors flex items-center justify-between gap-3 ${cls}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {opt.symbolId && <NotationSymbolSvg symbolId={opt.symbolId} size="sm" />}
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-snug">{opt.label}</p>
                  {opt.subLabel && <p className="text-xs opacity-75 font-mono">{opt.subLabel}</p>}
                </div>
              </div>
              {answered && correct && <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F7B55]" />}
              {answered && picked && !correct && <XCircle className="w-4 h-4 shrink-0 text-[#C6384B]" />}
            </button>
          );
        })}
      </div>

      {/* Feedback Banner & Next CTA */}
      {answered && (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            isCorrect
              ? 'border-[#0F7B55]/35 bg-[#F5FCF9]'
              : 'border-[#C6384B]/35 bg-[#FEF5F6]'
          }`}
        >
          <div className="space-y-0.5">
            <p className={`text-xs font-bold ${isCorrect ? 'text-[#0F7B55]' : 'text-[#C6384B]'}`}>
              {isCorrect ? 'Esatto!' : 'Non proprio — osserva la spiegazione:'}
            </p>
            <p className="text-xs sm:text-sm text-[#2A3048] leading-relaxed">
              {question.explanation}
            </p>
          </div>
          <button
            type="button"
            onClick={onNext}
            className="px-4 py-2.5 rounded-xl bg-[#171A2B] hover:bg-[#2A3048] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 self-start sm:self-center"
          >
            <span>{isLast ? 'Vedi risultato' : 'Prossima domanda'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// SUB-COMPONENT: INTERACTIVE STAFF WRITING QUESTION CARD (TREBLE & BASS)
// ============================================================================

const WriteQuestionCard: React.FC<{
  question: FundamentalsWriteQuestion;
  selectedStep: number | null;
  selectedFigure: WritableFigureId;
  selectedStem: StemDirection;
  result: StaffWritingCheckResult | null;
  onSelectStep: (step: number) => void;
  onNudgeStep: (delta: number) => void;
  onSelectFigure: (fig: WritableFigureId) => void;
  onSelectStem: (stem: StemDirection) => void;
  onVerify: () => void;
  onNext: () => void;
  isLast: boolean;
}> = ({
  question,
  selectedStep,
  selectedFigure,
  selectedStem,
  result,
  onSelectStep,
  onNudgeStep,
  onSelectFigure,
  onSelectStem,
  onVerify,
  onNext,
  isLast,
}) => {
  const checked = result !== null;
  const clef: StaffClef = question.clef ?? 'treble';
  const figureOptions: WritableFigureId[] = ['whole', 'half', 'quarter', 'eighth'];
  const selectedPos = selectedStep !== null ? getStaffPositionByStep(selectedStep, clef) : null;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="text-xs font-mono font-semibold text-[#9E4F7E]">
          {clef === 'bass' ? 'Scrittura in Chiave di Basso (Fa · 4ª riga)' : 'Scrittura in Chiave di Violino (Sol · 2ª riga)'}
        </p>
        <h3 className="text-base sm:text-lg font-display font-bold text-[#171A2B]">
          {question.prompt}
        </h3>
        <p className="text-xs sm:text-sm text-[#555C78]">{question.subPrompt}</p>
      </div>

      {/* Controls Row: Figure + Stem Direction */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-7 rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-3 space-y-2">
          <p className="text-xs font-semibold text-[#555C78]">1. Figura musicale</p>
          <div className="grid grid-cols-4 gap-1.5">
            {figureOptions.map((fig) => {
              const spec = NOTE_VALUE_MAP[fig];
              const active = selectedFigure === fig;
              return (
                <button
                  key={fig}
                  type="button"
                  disabled={checked}
                  onClick={() => onSelectFigure(fig)}
                  className={`flex flex-col items-center p-2 rounded-xl border transition-colors ${
                    active
                      ? 'border-[#5562C8] bg-white text-[#5562C8]'
                      : 'border-[#E2E6F5] bg-[#FAFBFD] text-[#171A2B] hover:border-[#B6BFE6]'
                  }`}
                >
                  <NotationSymbolSvg symbolId={fig} size="sm" color={active ? '#5562C8' : '#171A2B'} />
                  <span className="text-[11px] font-semibold leading-tight text-center">
                    {spec.shortName}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="md:col-span-5 rounded-2xl border border-[#E2E6F5] bg-[#FAFBFD] p-3 space-y-2 flex flex-col justify-between">
          <p className="text-xs font-semibold text-[#555C78]">2. Direzione del gambo</p>
          {selectedFigure === 'whole' ? (
            <p className="text-xs text-[#6A7291] py-3">
              La semibreve non ha gambo: posizionare solo la testa ovale vuota.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={checked}
                onClick={() => onSelectStem('up')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  selectedStem === 'up'
                    ? 'border-[#5562C8] bg-white text-[#5562C8]'
                    : 'border-[#DCE0F2] bg-[#FAFBFD] text-[#4A506B] hover:border-[#5562C8]'
                }`}
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span>Su (a destra)</span>
              </button>
              <button
                type="button"
                disabled={checked}
                onClick={() => onSelectStem('down')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  selectedStem === 'down'
                    ? 'border-[#5562C8] bg-white text-[#5562C8]'
                    : 'border-[#DCE0F2] bg-[#FAFBFD] text-[#4A506B] hover:border-[#5562C8]'
                }`}
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Giù (a sinistra)</span>
              </button>
            </div>
          )}
          <p className="text-[11px] text-[#6A7291]">
            Sotto 3ª riga: su · Dalla 3ª riga ({clef === 'bass' ? 'Re3' : 'Si4'}) in su: giù.
          </p>
        </div>
      </div>

      {/* Interactive Staff Canvas */}
      <InteractiveStaffCanvas
        mode="write"
        clef={clef}
        selectedStep={selectedStep}
        selectedFigure={selectedFigure}
        selectedStem={selectedFigure === 'whole' ? 'none' : selectedStem}
        targetStep={checked ? question.targetStepFromE4 : null}
        targetFigure={question.targetFigure}
        targetStem={question.targetStemDirection}
        disabled={checked}
        onSelectStep={onSelectStep}
      />

      {/* Accessible Fine-Nudge Bar + Verify Button */}
      {!checked ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNudgeStep(1)}
              className="px-3 py-2 rounded-xl border border-[#DCE0F2] bg-white hover:bg-[#F5F7FC] text-xs font-semibold text-[#171A2B] flex items-center gap-1"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              <span>Grado su</span>
            </button>
            <button
              type="button"
              onClick={() => onNudgeStep(-1)}
              className="px-3 py-2 rounded-xl border border-[#DCE0F2] bg-white hover:bg-[#F5F7FC] text-xs font-semibold text-[#171A2B] flex items-center gap-1"
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Grado giù</span>
            </button>
            <span className="text-xs font-mono text-[#6A7291]">
              {selectedPos ? `Posizione attuale: ${selectedPos.shortSlot}` : 'Tocca il pentagramma o usa Grado su/giù'}
            </span>
          </div>

          <button
            type="button"
            disabled={selectedStep === null}
            onClick={onVerify}
            className="px-5 py-2.5 rounded-xl bg-[#5562C8] hover:bg-[#4652B4] disabled:opacity-45 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Verifica scrittura
          </button>
        </div>
      ) : (
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            result.isCorrect
              ? 'border-[#0F7B55]/35 bg-[#F5FCF9]'
              : 'border-[#C6384B]/35 bg-[#FEF5F6]'
          }`}
        >
          <div className="space-y-0.5">
            <p className={`text-xs font-bold ${result.isCorrect ? 'text-[#0F7B55]' : 'text-[#C6384B]'}`}>
              {result.feedbackTitle}
            </p>
            <p className="text-xs sm:text-sm text-[#2A3048] leading-relaxed">
              {result.feedbackDetail}
            </p>
          </div>
          <button
            type="button"
            onClick={onNext}
            className="px-4 py-2.5 rounded-xl bg-[#171A2B] hover:bg-[#2A3048] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 self-start sm:self-center"
          >
            <span>{isLast ? 'Vedi risultato' : 'Prossima domanda'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
