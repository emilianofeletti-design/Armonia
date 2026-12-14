import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eraser,
  Headphones,
  ListChecks,
  Lock,
  Piano,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { CURRICULUM_LESSONS, getLessonById, midiToNoteName } from '../shared/musicData';
import {
  SEAL_LABELS,
  calculateQuestionScore,
  computeSessionAnalytics,
  evaluateKeyboardAnswer,
  extractActiveWeakConcepts,
  generateDeterministicSequence,
  generatePlacementExamSequence,
  generateTargetedReviewSequence,
} from '../shared/learningEngine';
import type {
  AnswerInputMode,
  AnswerRecord,
  CurriculumProgressionSnapshot,
  InstrumentTimbre,
  MusicQuestion,
  OctaveShift,
  PracticeMode,
  PracticeSessionRecord,
  SessionAnalytics,
  SkillLevel,
  TopicId,
  TopicMastery,
  UserProfile,
} from '../shared/types';
import { audioEngine } from '../engine/audioEngine';
import { acquireExerciseBusyLock } from '../lib/pwaUpdater';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';
import { MusicalStaffSvg } from './MusicalStaffSvg';

interface PracticeViewProps {
  profile: UserProfile;
  initialTopicId: TopicId;
  initialMode: PracticeMode;
  initialLevel: SkillLevel;
  autoStartSignal: number;
  targetedReviewSignal?: number;
  placementTargetTopic?: TopicId;
  placementExamSignal?: number;
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  progression: CurriculumProgressionSnapshot;
  onSessionComplete: (analytics: SessionAnalytics) => Promise<SessionAnalytics | void>;
  onReturnDashboard: () => void;
  onExerciseFocusChange?: (focused: boolean) => void;
}

const LEVEL_OPTIONS: { id: SkillLevel; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Principiante', hint: 'Basi e tonalità naturali' },
  { id: 'intermediate', label: 'Intermedio', hint: 'Alterazioni, rivolti e triadi complete' },
  { id: 'advanced', label: 'Avanzato', hint: 'Tritono, settime, enarmonia e modi' },
];

const TIMBRE_OPTIONS: { id: InstrumentTimbre; label: string }[] = [
  { id: 'piano', label: 'Pianoforte' },
  { id: 'guitar', label: 'Chitarra' },
  { id: 'synth', label: 'Synth' },
];

const OCTAVE_OPTIONS: { value: OctaveShift; label: string }[] = [
  { value: -12, label: '-8va' },
  { value: 0, label: 'Std' },
  { value: 12, label: '+8va' },
];

export const PracticeView: React.FC<PracticeViewProps> = ({
  profile,
  initialTopicId,
  initialMode,
  initialLevel,
  autoStartSignal,
  targetedReviewSignal = 0,
  placementTargetTopic = 'scale-maggiori',
  placementExamSignal = 0,
  masteryMap,
  sessions,
  progression,
  onSessionComplete,
  onReturnDashboard,
  onExerciseFocusChange,
}) => {
  const [topicId, setTopicId] = useState<TopicId>(initialTopicId);
  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(initialLevel);
  const [questionCount, setQuestionCount] = useState<number>(8);
  const [answerInputMode, setAnswerInputMode] = useState<AnswerInputMode>('choice');
  const [timbre, setTimbre] = useState<InstrumentTimbre>(() => audioEngine.getTimbre());
  const [octaveShift, setOctaveShift] = useState<OctaveShift>(() => audioEngine.getOctaveShift());

  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');
  const [isTargetedReview, setIsTargetedReview] = useState<boolean>(false);
  const [isPlacementExam, setIsPlacementExam] = useState<boolean>(false);
  const [placementTarget, setPlacementTarget] = useState<TopicId>(placementTargetTopic);
  const [reviewHeadline, setReviewHeadline] = useState<string>('');
  const [reviewCardReasons, setReviewCardReasons] = useState<Record<string, string>>({});
  const [questions, setQuestions] = useState<MusicQuestion[]>([]);
  const [sessionSeed, setSessionSeed] = useState<number>(0);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [selectedKeyboardMidis, setSelectedKeyboardMidis] = useState<number[]>([]);
  const [keyboardEval, setKeyboardEval] = useState<{
    isCorrect: boolean;
    matchedMidis: number[];
    wrongMidis: number[];
  } | null>(null);
  const [lastScoreEarned, setLastScoreEarned] = useState<AnswerRecord | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [analytics, setAnalytics] = useState<SessionAnalytics | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [mobileSummaryDetailsOpen, setMobileSummaryDetailsOpen] = useState(false);

  const questionStartRef = useRef<number>(0);
  const lastAutoSignalRef = useRef<number>(0);
  const lastReviewSignalRef = useRef<number>(0);
  const lastPlacementSignalRef = useRef<number>(0);
  const audioTimerRef = useRef<number | null>(null);
  const autoPlayTimerRef = useRef<number | null>(null);
  const isSubmittingRef = useRef<boolean>(false);

  const clearAudioTimers = useCallback(() => {
    if (audioTimerRef.current !== null) {
      window.clearTimeout(audioTimerRef.current);
      audioTimerRef.current = null;
    }
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearAudioTimers();
      audioEngine.stopAll();
    };
  }, [clearAudioTimers]);

  useEffect(() => {
    const active = phase === 'active';
    onExerciseFocusChange?.(active);
    if (!active) return;
    const releaseBusy = acquireExerciseBusyLock();
    return () => {
      releaseBusy();
      onExerciseFocusChange?.(false);
    };
  }, [phase, onExerciseFocusChange]);

  const handleSelectTimbre = useCallback((next: InstrumentTimbre, previewNote = true) => {
    audioEngine.setTimbre(next);
    setTimbre(next);
    if (previewNote) {
      audioEngine.playNote(60, 0.7, 0.22, 0);
    }
  }, []);

  const handleSelectOctave = useCallback((next: OctaveShift, previewNote = true) => {
    audioEngine.setOctaveShift(next);
    setOctaveShift(next);
    if (previewNote) {
      audioEngine.playNote(60 + next, 0.7, 0.22, 0);
    }
  }, []);

  const triggerPromptAudio = useCallback((q: MusicQuestion) => {
    if (!q.audioPrompt) return;
    if (audioTimerRef.current !== null) {
      window.clearTimeout(audioTimerRef.current);
    }
    setIsPlayingAudio(true);
    const ms = audioEngine.playAudioPrompt(q.audioPrompt, true);
    audioTimerRef.current = window.setTimeout(() => {
      setIsPlayingAudio(false);
      audioTimerRef.current = null;
    }, Math.max(350, ms));
  }, []);

  const resetQuestionUiState = useCallback(() => {
    setSelectedOption(null);
    setSelectedKeyboardMidis([]);
    setKeyboardEval(null);
    setLastScoreEarned(null);
    setElapsedMs(0);
    questionStartRef.current = performance.now();
  }, []);

  const startNewSession = useCallback(
    (targetTopic: TopicId, targetMode: PracticeMode, targetLevel: SkillLevel, count = questionCount) => {
      clearAudioTimers();
      audioEngine.stopAll();
      setIsPlayingAudio(false);
      isSubmittingRef.current = false;
      setIsSaving(false);

      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const existingMastery = masteryMap[targetTopic];
      const activeWeak = extractActiveWeakConcepts(sessions, masteryMap, targetTopic);
      const weakConcepts = (activeWeak.byTopic[targetTopic] ?? []).slice(0, 20);

      const seq = generateDeterministicSequence({
        topicId: targetTopic,
        mode: targetMode,
        skillLevel: targetLevel,
        count,
        seed,
        recentHashes: existingMastery?.recentHashes ?? [],
        weakConcepts,
      });

      setIsTargetedReview(false);
      setIsPlacementExam(false);
      setReviewHeadline('');
      setReviewCardReasons({});
      setTopicId(targetTopic);
      setMode(targetMode);
      setSkillLevel(targetLevel);
      setSessionSeed(seed);
      setQuestions(seq);
      setCurrentIndex(0);
      setAnswers([]);
      setStreak(0);
      setAnalytics(null);
      resetQuestionUiState();
      setPhase('active');

      if (seq[0] && seq[0].mode === 'ear') {
        autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(seq[0]), 220);
      }
    },
    [clearAudioTimers, masteryMap, questionCount, resetQuestionUiState, sessions, triggerPromptAudio],
  );

  const startTargetedReview = useCallback(() => {
    clearAudioTimers();
    audioEngine.stopAll();
    setIsPlayingAudio(false);
    isSubmittingRef.current = false;
    setIsSaving(false);

    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    const plan = generateTargetedReviewSequence({
      profile,
      masteryMap,
      sessions,
      seed,
      count: 5,
    });

    setIsTargetedReview(true);
    setIsPlacementExam(false);
    setReviewHeadline(plan.headline);
    setReviewCardReasons(plan.cardReasons);
    setTopicId(plan.primaryTopicId);
    setMode(plan.questions[0]?.mode ?? 'quiz');
    setSkillLevel(profile.skillLevel);
    setSessionSeed(seed);
    setQuestions(plan.questions);
    setCurrentIndex(0);
    setAnswers([]);
    setStreak(0);
    setAnalytics(null);
    resetQuestionUiState();
    setPhase('active');

    if (plan.questions[0] && plan.questions[0].mode === 'ear') {
      autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(plan.questions[0]), 220);
    }
  }, [clearAudioTimers, masteryMap, profile, resetQuestionUiState, sessions, triggerPromptAudio]);

  const startPlacementExam = useCallback(
    (targetTopicId: TopicId) => {
      clearAudioTimers();
      audioEngine.stopAll();
      setIsPlayingAudio(false);
      isSubmittingRef.current = false;
      setIsSaving(false);

      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const plan = generatePlacementExamSequence(
        targetTopicId,
        seed,
        masteryMap[targetTopicId]?.recentHashes ?? [],
      );

      setIsPlacementExam(true);
      setIsTargetedReview(false);
      setPlacementTarget(targetTopicId);
      setReviewHeadline('');
      setReviewCardReasons({});
      setTopicId(plan.prerequisiteTopicId);
      setMode('quiz');
      setSkillLevel('intermediate');
      setSessionSeed(seed);
      setQuestions(plan.questions);
      setCurrentIndex(0);
      setAnswers([]);
      setStreak(0);
      setAnalytics(null);
      resetQuestionUiState();
      setPhase('active');

      if (plan.questions[0] && plan.questions[0].mode === 'ear') {
        autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(plan.questions[0]), 220);
      }
    },
    [clearAudioTimers, masteryMap, resetQuestionUiState, triggerPromptAudio],
  );

  // Clamp selected difficulty level in setup mode when topic unlocks change
  useEffect(() => {
    if (phase !== 'setup') return;
    const prog = progression.byTopic[topicId];
    if (prog.unlocked && !prog.unlockedLevels.includes(skillLevel)) {
      setSkillLevel(prog.unlockedLevels[prog.unlockedLevels.length - 1] ?? 'beginner');
    }
  }, [phase, progression, skillLevel, topicId]);

  // Sync external navigation triggers (e.g. clicking Quiz/Ear from Dashboard or Lessons)
  useEffect(() => {
    if (autoStartSignal > 0 && autoStartSignal !== lastAutoSignalRef.current) {
      lastAutoSignalRef.current = autoStartSignal;
      startNewSession(initialTopicId, initialMode, initialLevel, questionCount);
    }
  }, [autoStartSignal, initialLevel, initialMode, initialTopicId, questionCount, startNewSession]);

  // Sync external Targeted Review launch trigger from Dashboard
  useEffect(() => {
    if (targetedReviewSignal > 0 && targetedReviewSignal !== lastReviewSignalRef.current) {
      lastReviewSignalRef.current = targetedReviewSignal;
      startTargetedReview();
    }
  }, [targetedReviewSignal, startTargetedReview]);

  // Sync external Placement Exam launch trigger
  useEffect(() => {
    if (placementExamSignal > 0 && placementExamSignal !== lastPlacementSignalRef.current) {
      lastPlacementSignalRef.current = placementExamSignal;
      startPlacementExam(placementTargetTopic);
    }
  }, [placementExamSignal, placementTargetTopic, startPlacementExam]);

  const isAnswered = lastScoreEarned !== null;

  // Live precision response timer while question is unanswered
  useEffect(() => {
    if (phase !== 'active' || isAnswered) return;
    const id = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - questionStartRef.current));
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, isAnswered, currentIndex]);

  const currentQuestion = questions[currentIndex];
  const runningScore = answers.reduce((acc, a) => acc + a.totalPoints, 0);
  const canUseKeyboardAnswer = Boolean(currentQuestion?.keyboardAnswer && currentQuestion.mode === 'quiz');
  const usingKeyboardAnswer = canUseKeyboardAnswer && answerInputMode === 'keyboard';

  const setupReviewPreview = useMemo(() => {
    const activeWeakCount = extractActiveWeakConcepts(sessions, masteryMap).allTags.length;
    const nowMs = Date.now();
    const dueCount = Object.values(masteryMap).filter((m) => {
      const passed = Boolean(m && m.quizMastery >= 85 && m.earMastery >= 80);
      return Boolean(!passed && m && m.questionsAnswered > 0 && new Date(m.nextReviewAt).getTime() <= nowMs);
    }).length;
    if (activeWeakCount > 0) {
      return `${activeWeakCount} ${activeWeakCount === 1 ? 'concetto debole attivo' : 'concetti deboli attivi'} da consolidare · 5 flashcard mirate`;
    }
    if (dueCount > 0) {
      return `${dueCount} ${dueCount === 1 ? 'modulo in scadenza' : 'moduli in scadenza'} · ripasso lampo da 5 domande`;
    }
    return 'Riscaldamento lampo · 5 domande dai tuoi argomenti attuali';
  }, [masteryMap, sessions]);

  const commitAnswerRecord = useCallback(
    (isCorrect: boolean, chosenOptionIndex: number) => {
      if (!currentQuestion || isAnswered) return;
      const responseMs = Math.max(250, Math.round(performance.now() - questionStartRef.current));
      setElapsedMs(responseMs);
      const nextStreak = isCorrect ? streak + 1 : 0;

      const scoreOut = calculateQuestionScore({
        isCorrect,
        responseMs,
        parMs: currentQuestion.parMs,
        currentStreak: nextStreak,
      });

      const record: AnswerRecord = {
        questionId: currentQuestion.id,
        signatureHash: currentQuestion.signatureHash,
        conceptTag: currentQuestion.conceptTag,
        selectedIndex: chosenOptionIndex,
        correctIndex: currentQuestion.correctIndex,
        isCorrect,
        responseMs,
        basePoints: scoreOut.basePoints,
        speedBonus: scoreOut.speedBonus,
        streakMultiplier: scoreOut.streakMultiplier,
        totalPoints: scoreOut.totalPoints,
      };

      setSelectedOption(chosenOptionIndex);
      setStreak(nextStreak);
      setLastScoreEarned(record);
      setAnswers((prev) => [...prev, record]);
      audioEngine.playFeedbackTone(isCorrect);
    },
    [currentQuestion, isAnswered, streak],
  );

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (isAnswered || !currentQuestion || optionIdx < 0 || optionIdx >= currentQuestion.options.length) {
        return;
      }
      commitAnswerRecord(optionIdx === currentQuestion.correctIndex, optionIdx);
    },
    [commitAnswerRecord, currentQuestion, isAnswered],
  );

  const handleToggleKeyboardMidi = useCallback(
    (midi: number) => {
      if (isAnswered) return;
      setSelectedKeyboardMidis((prev) =>
        prev.includes(midi) ? prev.filter((m) => m !== midi) : [...prev, midi].sort((a, b) => a - b),
      );
    },
    [isAnswered],
  );

  const handleSubmitKeyboardAnswer = useCallback(() => {
    if (isAnswered || !currentQuestion?.keyboardAnswer || selectedKeyboardMidis.length === 0) {
      return;
    }
    const result = evaluateKeyboardAnswer(selectedKeyboardMidis, currentQuestion.keyboardAnswer);
    setKeyboardEval(result);
    commitAnswerRecord(result.isCorrect, result.isCorrect ? currentQuestion.correctIndex : -1);
  }, [commitAnswerRecord, currentQuestion, isAnswered, selectedKeyboardMidis]);

  const handleNext = useCallback(async () => {
    if (isSubmittingRef.current) return;
    clearAudioTimers();
    audioEngine.stopAll();
    setIsPlayingAudio(false);

    if (currentIndex + 1 < questions.length) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      resetQuestionUiState();
      if (questions[nextIdx]?.mode === 'ear') {
        autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(questions[nextIdx]), 180);
      }
      return;
    }

    // Complete session & compute full analytics with double-tap guard
    isSubmittingRef.current = true;
    setIsSaving(true);
    try {
      const baseResult = computeSessionAnalytics(topicId, mode, skillLevel, sessionSeed, answers);
      const result: SessionAnalytics = isPlacementExam
        ? { ...baseResult, isPlacementExam: true, placementTargetTopicId: placementTarget }
        : baseResult;
      const savedAnalytics = await onSessionComplete(result);
      setAnalytics(savedAnalytics ?? result);
      setPhase('summary');
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }, [
    answers,
    clearAudioTimers,
    currentIndex,
    isPlacementExam,
    mode,
    onSessionComplete,
    placementTarget,
    questions,
    resetQuestionUiState,
    sessionSeed,
    skillLevel,
    topicId,
    triggerPromptAudio,
  ]);

  // Desktop keyboard shortcuts (1-4 options, R/Space audio replay, Enter submit/next, Backspace clear keys)
  useEffect(() => {
    if (phase !== 'active' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (!isAnswered && !usingKeyboardAnswer && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if (!isAnswered && usingKeyboardAnswer && e.key === 'Backspace' && selectedKeyboardMidis.length > 0) {
        e.preventDefault();
        setSelectedKeyboardMidis([]);
      } else if (!isAnswered && usingKeyboardAnswer && e.key === 'Enter' && selectedKeyboardMidis.length > 0) {
        e.preventDefault();
        handleSubmitKeyboardAnswer();
      } else if ((e.key === ' ' || e.key.toLowerCase() === 'r') && currentQuestion.audioPrompt) {
        e.preventDefault();
        triggerPromptAudio(currentQuestion);
      } else if (e.key === 'Enter' && isAnswered) {
        e.preventDefault();
        void handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQuestion,
    handleNext,
    handleSelectOption,
    handleSubmitKeyboardAnswer,
    isAnswered,
    phase,
    selectedKeyboardMidis.length,
    triggerPromptAudio,
    usingKeyboardAnswer,
  ]);

  if (phase === 'setup') {
    const selectedLesson = getLessonById(topicId);
    const selectedTopicProg = progression.byTopic[topicId];
    const recentCount = masteryMap[topicId]?.recentHashes.length ?? 0;

    return (
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
        <div>
          <h1 className="font-display text-xl sm:text-3xl font-semibold text-[#171A2B]">
            Sessione di Esercizio
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#555C78] leading-snug sm:leading-relaxed">
            Scegli argomento, modalità, timbro audio e metodo di risposta: il motore deterministico evita la ripetizione sistematica delle domande già viste.
          </p>
        </div>

        {/* 1-Tap Targeted Error Review Flashcard Banner */}
        <div className="rounded-2xl bg-white border border-[#DCE0F2] p-3.5 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#9E4F7E]">
              <Zap className="w-3.5 h-3.5 shrink-0" />
              <span>Ripasso Mirato dagli Errori</span>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#171A2B]">{setupReviewPreview}</p>
          </div>
          <button
            type="button"
            onClick={startTargetedReview}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] sm:min-h-[46px] px-4 sm:px-5 rounded-xl bg-[#9E4F7E] text-white text-xs sm:text-sm font-semibold hover:bg-[#88416B] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
          >
            <Zap className="w-4 h-4 shrink-0" />
            <span>Ripasso rapido · 5 domande</span>
          </button>
        </div>

        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-8 space-y-4 sm:space-y-6">
          {/* Segmented Mode Control */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#555C78]">Modalità di allenamento</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F3FB]">
                <button
                  type="button"
                  onClick={() => setMode('quiz')}
                  className={`min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    mode === 'quiz'
                      ? 'bg-white text-[#5562C8] shadow-xs'
                      : 'text-[#555C78] hover:text-[#171A2B]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Quiz Teoria</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMode('ear')}
                  className={`min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    mode === 'ear'
                      ? 'bg-white text-[#9E4F7E] shadow-xs'
                      : 'text-[#555C78] hover:text-[#171A2B]'
                  }`}
                >
                  <Headphones className="w-4 h-4 shrink-0" />
                  <span>Ear Training</span>
                </button>
              </div>
            </div>

            {/* Answer Method (Choice vs Interactive Piano Construction) */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[#555C78]">
                Metodo di risposta (Quiz costruibili)
              </label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F1F3FB]">
                <button
                  type="button"
                  onClick={() => setAnswerInputMode('choice')}
                  className={`min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    answerInputMode === 'choice'
                      ? 'bg-white text-[#171A2B] shadow-xs'
                      : 'text-[#555C78] hover:text-[#171A2B]'
                  }`}
                >
                  <ListChecks className="w-4 h-4 shrink-0" />
                  <span>Scelta multipla</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnswerInputMode('keyboard')}
                  className={`min-h-[46px] rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                    answerInputMode === 'keyboard'
                      ? 'bg-white text-[#5562C8] shadow-xs'
                      : 'text-[#555C78] hover:text-[#171A2B]'
                  }`}
                >
                  <Piano className="w-4 h-4 shrink-0" />
                  <span>Tastiera attiva</span>
                </button>
              </div>
            </div>
          </div>

          {/* Topic Selection (12 Modules — 2-col compact on mobile) */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#555C78]">Argomento</label>
            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              {CURRICULUM_LESSONS.map((item) => {
                const active = item.id === topicId;
                const itemProg = progression.byTopic[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTopicId(item.id)}
                    className={`text-left min-h-[50px] sm:min-h-[54px] px-2.5 sm:px-4 py-2 sm:py-3 rounded-2xl border transition-colors min-w-0 ${
                      active
                        ? 'border-[#5562C8] bg-[#F4F6FD] text-[#171A2B]'
                        : itemProg.unlocked
                          ? 'border-[#E5E8F4] bg-white text-[#3E445D] hover:border-[#C7CEE9]'
                          : 'border-[#E5E8F4] bg-[#FAFBFD] text-[#6C7390] hover:border-[#C7CEE9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs">
                      <span className="font-mono text-[#5562C8] font-medium">
                        {String(item.order).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-[#7D85A2] truncate">
                        {!itemProg.unlocked ? (
                          <>
                            <Lock className="w-3 h-3 shrink-0" />
                            <span className="font-sans">Bloccato</span>
                          </>
                        ) : (
                          <>
                            {itemProg.seal !== 'none' && (
                              <Award className="w-3.5 h-3.5 text-[#B57B0A] shrink-0" />
                            )}
                            <span className="truncate">
                              {itemProg.seal !== 'none' ? `${SEAL_LABELS[itemProg.seal]} · ` : ''}
                              {mode === 'ear'
                                ? `${masteryMap[item.id]?.earMastery ?? 0}%`
                                : `${masteryMap[item.id]?.quizMastery ?? 0}%`}
                            </span>
                          </>
                        )}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs sm:text-sm font-semibold text-[#171A2B] truncate">
                      {item.shortTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skill Level (gradual competence + speed gating inside unlocked modules) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
            {LEVEL_OPTIONS.map((lv) => {
              const active = skillLevel === lv.id;
              const levelUnlocked = selectedTopicProg.unlocked && selectedTopicProg.unlockedLevels.includes(lv.id);
              const lockHint = selectedTopicProg.levelLockReasons[lv.id];
              return (
                <button
                  key={lv.id}
                  type="button"
                  disabled={!levelUnlocked}
                  onClick={() => setSkillLevel(lv.id)}
                  className={`text-left min-h-[56px] sm:min-h-[64px] px-2.5 sm:px-4 py-2 sm:py-3 rounded-2xl border transition-colors min-w-0 ${
                    !levelUnlocked
                      ? 'border-[#ECEEF7] bg-[#FAFBFD] text-[#8C93AE] cursor-not-allowed'
                      : active
                        ? 'border-[#5562C8] bg-[#F4F6FD]'
                        : 'border-[#E5E8F4] bg-white hover:border-[#C7CEE9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#171A2B] truncate">{lv.label}</p>
                    {!levelUnlocked && <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#7D85A2] shrink-0" />}
                  </div>
                  <p className="text-[10px] sm:text-xs text-[#555C78] mt-0.5 leading-snug line-clamp-2 sm:line-clamp-none">
                    {levelUnlocked ? lv.hint : lockHint}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Audio Timbre & Register Selector */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 pt-2 border-t border-[#EEF0FA]">
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#555C78]">Timbro sintetizzatore</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F3FB]">
                {TIMBRE_OPTIONS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectTimbre(t.id, true)}
                    className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors ${
                      timbre === t.id
                        ? 'bg-white text-[#171A2B] shadow-xs'
                        : 'text-[#555C78] hover:text-[#171A2B]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-[#555C78]">Registro / Ottava Ear Training</span>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F3FB]">
                {OCTAVE_OPTIONS.map((oct) => (
                  <button
                    key={oct.value}
                    type="button"
                    onClick={() => handleSelectOctave(oct.value, true)}
                    className={`min-h-[38px] rounded-lg font-mono text-xs font-semibold transition-colors ${
                      octaveShift === oct.value
                        ? 'bg-white text-[#171A2B] shadow-xs'
                        : 'text-[#555C78] hover:text-[#171A2B]'
                    }`}
                  >
                    {oct.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#EEF0FA]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#555C78]">Numero domande:</span>
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F1F3FB]">
                {[6, 8, 12].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setQuestionCount(n)}
                    className={`min-h-[36px] min-w-[40px] rounded-lg font-mono tabular-nums text-xs font-semibold transition-colors ${
                      questionCount === n
                        ? 'bg-white text-[#171A2B] shadow-xs'
                        : 'text-[#555C78] hover:text-[#171A2B]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            {selectedTopicProg.unlocked ? (
              <button
                type="button"
                onClick={() => startNewSession(topicId, mode, skillLevel, questionCount)}
                className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl text-white text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap ${
                  mode === 'ear'
                    ? 'bg-[#9E4F7E] hover:bg-[#88416B]'
                    : 'bg-[#5562C8] hover:bg-[#4652B4]'
                }`}
              >
                <Play className="w-4 h-4 shrink-0" />
                <span>Inizia {selectedLesson.shortTitle}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => startPlacementExam(topicId)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-6 rounded-xl bg-[#171A2B] text-white text-sm font-semibold hover:bg-[#272C45] active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Esame di Sbarramento (8 dom.)</span>
              </button>
            )}
          </div>

          <p className="text-xs text-[#7D85A2]">
            {selectedTopicProg.unlocked
              ? `Motore anti-ripetizione attivo: ${recentCount} firme recenti escluse automaticamente dalla prossima sequenza.`
              : selectedTopicProg.lockReason}
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'active' && currentQuestion) {
    const activeQuestionMode = currentQuestion.mode;
    const activeLesson = getLessonById(currentQuestion.topicId);
    const progressPct = Math.round(((currentIndex + (isAnswered ? 1 : 0)) / questions.length) * 100);

    const kbSpec = currentQuestion.keyboardAnswer;
    const kbStartMidi = kbSpec ? Math.min(57, ...kbSpec.expectedMidis) - 2 : 57;
    const kbEndMidi = kbSpec ? Math.max(76, ...kbSpec.expectedMidis) + 2 : 76;
    const showInteractiveKbLabels = isAnswered || (currentQuestion.topicId !== 'notazione' && !isPlacementExam);

    return (
      <div className="max-w-2xl mx-auto space-y-3.5 sm:space-y-5">
        {/* Compact Session Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              clearAudioTimers();
              audioEngine.stopAll();
              setPhase('setup');
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-2.5 sm:px-3 rounded-xl text-sm font-medium text-[#555C78] hover:bg-white hover:text-[#171A2B] transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Configura</span>
          </button>

          <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#555C78]">
            <span>
              {currentIndex + 1}/{questions.length}
            </span>
            <span className="text-[#171A2B] font-semibold">{(elapsedMs / 1000).toFixed(1)}s</span>
            <span className="text-[#5562C8] font-semibold">{runningScore} pt</span>
            {streak > 1 && <span className="text-[#9E4F7E] font-semibold">{streak}x</span>}
          </div>
        </div>

        {/* Linear Progress */}
        <div className="h-1.5 w-full rounded-full bg-[#E6E9F5] overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              activeQuestionMode === 'ear' || isTargetedReview ? 'bg-[#9E4F7E]' : 'bg-[#5562C8]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Question Card */}
        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-7 space-y-4 sm:space-y-5">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#555C78]">
              <div className="flex flex-wrap items-center gap-2">
                {isPlacementExam && (
                  <>
                    <span className="font-semibold text-[#5562C8]">
                      Esame di Sbarramento → {getLessonById(placementTarget).shortTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                  </>
                )}
                {isTargetedReview && (
                  <>
                    <span className="font-semibold text-[#9E4F7E]">Ripasso Mirato</span>
                    {reviewCardReasons[currentQuestion.id] && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#9E4F7E]">{reviewCardReasons[currentQuestion.id]}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                  </>
                )}
                <span>{activeLesson.shortTitle}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {currentQuestion.subPrompt || (activeQuestionMode === 'ear' ? 'Ear Training' : 'Teoria')}
                </span>
              </div>

              {/* Per-question toggle between Choice and Active Keyboard when eligible */}
              {canUseKeyboardAnswer && !isAnswered && (
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#F1F3FB]">
                  <button
                    type="button"
                    onClick={() => setAnswerInputMode('choice')}
                    className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold transition-colors ${
                      answerInputMode === 'choice'
                        ? 'bg-white text-[#171A2B] shadow-xs'
                        : 'text-[#555C78] hover:text-[#171A2B]'
                    }`}
                  >
                    Opzioni
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerInputMode('keyboard')}
                    className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold transition-colors ${
                      answerInputMode === 'keyboard'
                        ? 'bg-white text-[#5562C8] shadow-xs'
                        : 'text-[#555C78] hover:text-[#171A2B]'
                    }`}
                  >
                    Tastiera
                  </button>
                </div>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#171A2B] leading-snug">
              {currentQuestion.prompt}
            </h2>
          </div>

          {/* Audio Player Trigger + Compact Timbre/Octave Controls */}
          {currentQuestion.audioPrompt && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 space-y-3 ${
                activeQuestionMode === 'ear'
                  ? 'border-[#EADCE5] bg-[#FDF9FB]'
                  : 'border-[#E5E8F4] bg-[#F8F9FD]'
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs sm:text-sm text-[#3E445D]">
                  {activeQuestionMode === 'ear'
                    ? 'Ascolta il segnale audio prima di rispondere.'
                    : 'Riproduci l’esempio sonoro.'}
                </div>
                <button
                  type="button"
                  onClick={() => triggerPromptAudio(currentQuestion)}
                  className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                    activeQuestionMode === 'ear'
                      ? 'bg-[#9E4F7E] hover:bg-[#88416B]'
                      : 'bg-[#5562C8] hover:bg-[#4652B4]'
                  }`}
                >
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>{isPlayingAudio ? 'Suono...' : 'Ascolta'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5E8F4]/70">
                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#DCE0F2]">
                  {TIMBRE_OPTIONS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => handleSelectTimbre(t.id, false)}
                      className={`min-h-[30px] px-2 rounded-md text-[11px] font-semibold transition-colors ${
                        timbre === t.id
                          ? 'bg-[#171A2B] text-white'
                          : 'text-[#555C78] hover:text-[#171A2B]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#DCE0F2]">
                  {OCTAVE_OPTIONS.map((oct) => (
                    <button
                      key={oct.value}
                      type="button"
                      onClick={() => handleSelectOctave(oct.value, false)}
                      className={`min-h-[30px] px-2 rounded-md font-mono text-[11px] font-semibold transition-colors ${
                        octaveShift === oct.value
                          ? 'bg-[#5562C8] text-white'
                          : 'text-[#555C78] hover:text-[#171A2B]'
                      }`}
                    >
                      {oct.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Optional Visual Hint (hidden if we are already in active keyboard construction mode) */}
          {currentQuestion.visualHint?.kind === 'staff' && currentQuestion.visualHint.midiNotes && (
            <MusicalStaffSvg
              midiNotes={currentQuestion.visualHint.midiNotes}
              showNoteLabels={isAnswered}
              preferFlats={currentQuestion.visualHint.preferFlats}
            />
          )}

          {!usingKeyboardAnswer &&
            !isPlacementExam &&
            currentQuestion.visualHint?.kind === 'keyboard' &&
            currentQuestion.visualHint.midiNotes &&
            activeQuestionMode === 'quiz' && (
              <MiniPianoKeyboard
                startMidi={57}
                endMidi={76}
                highlightedMidis={currentQuestion.visualHint.midiNotes}
                rootMidi={currentQuestion.visualHint.highlightRootMidi}
                interactive
                showLabels={isAnswered}
                compact
              />
            )}

          {/* INTERACTIVE KEYBOARD ANSWER CONSTRUCTION MODE */}
          {usingKeyboardAnswer && kbSpec ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#3E445D]">
                <span>{kbSpec.instruction}</span>
                <span className="font-mono tabular-nums text-[#5562C8] font-semibold">
                  {selectedKeyboardMidis.length}/{kbSpec.expectedMidis.length} note
                </span>
              </div>

              <MiniPianoKeyboard
                startMidi={kbStartMidi}
                endMidi={kbEndMidi}
                rootMidi={!isAnswered ? kbSpec.anchorMidi : undefined}
                selectedMidis={!isAnswered ? selectedKeyboardMidis : []}
                correctMidis={isAnswered ? kbSpec.expectedMidis : []}
                wrongMidis={isAnswered && keyboardEval ? keyboardEval.wrongMidis : []}
                interactive={!isAnswered}
                showLabels={showInteractiveKbLabels}
                onToggleMidi={handleToggleKeyboardMidi}
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="text-[#555C78]">
                  Selezionate:{' '}
                  <span className="font-mono font-semibold text-[#171A2B]">
                    {selectedKeyboardMidis.length > 0
                      ? selectedKeyboardMidis.map((m) => midiToNoteName(m)).join(' · ')
                      : 'nessuna nota'}
                  </span>
                </div>

                {!isAnswered && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={selectedKeyboardMidis.length === 0}
                      onClick={() => audioEngine.playChord(selectedKeyboardMidis, true)}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#DCE0F2] text-xs font-semibold text-[#171A2B] hover:bg-[#F4F6FC] disabled:opacity-40 transition-colors"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#5562C8]" />
                      <span>Ascolta</span>
                    </button>
                    <button
                      type="button"
                      disabled={selectedKeyboardMidis.length === 0}
                      onClick={() => setSelectedKeyboardMidis([])}
                      className="inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-lg border border-[#DCE0F2] text-xs font-semibold text-[#555C78] hover:bg-[#F4F6FC] disabled:opacity-40 transition-colors"
                    >
                      <Eraser className="w-3.5 h-3.5" />
                      <span>Azzera</span>
                    </button>
                  </div>
                )}
              </div>

              {!isAnswered && (
                <button
                  type="button"
                  disabled={selectedKeyboardMidis.length === 0}
                  onClick={handleSubmitKeyboardAnswer}
                  className="w-full min-h-[50px] rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] disabled:opacity-45 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <Piano className="w-4 h-4 shrink-0" />
                  <span>Verifica note sulla tastiera</span>
                </button>
              )}
            </div>
          ) : (
            /* STANDARD MULTIPLE CHOICE OPTIONS (48px+ touch targets) */
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQuestion.options.map((opt, idx) => {
                const isChosen = selectedOption === idx;
                const isCorrectChoice = idx === currentQuestion.correctIndex;
                const revealed = isAnswered;

                let btnStyle =
                  'border-[#DCE0F2] bg-white text-[#171A2B] hover:border-[#5562C8] hover:bg-[#F7F8FE]';
                if (revealed) {
                  if (isCorrectChoice) {
                    btnStyle = 'border-[#0F7B55] bg-[#ECFDF5] text-[#0B5B3F]';
                  } else if (isChosen) {
                    btnStyle = 'border-[#C6384B] bg-[#FEF2F2] text-[#9A2535]';
                  } else {
                    btnStyle = 'border-[#EEF0FA] bg-[#FAFBFD] text-[#8C93AE]';
                  }
                }

                return (
                  <button
                    key={`${currentQuestion.id}_${idx}`}
                    type="button"
                    disabled={revealed}
                    onClick={() => handleSelectOption(idx)}
                    className={`min-h-[54px] px-4 py-3 rounded-2xl border text-left text-sm sm:text-[15px] font-medium transition-all flex items-center justify-between gap-2 active:scale-[0.99] ${btnStyle}`}
                  >
                    <span className="flex items-center gap-2.5">
                      <span className="hidden sm:inline-flex items-center justify-center w-5 h-5 rounded-md border border-[#DCE0F2] text-[11px] font-mono text-[#7D85A2] shrink-0">
                        {idx + 1}
                      </span>
                      <span>{opt}</span>
                    </span>
                    {revealed && isCorrectChoice && (
                      <CheckCircle2 className="w-5 h-5 text-[#0F7B55] shrink-0" aria-label="Corretta" />
                    )}
                    {revealed && isChosen && !isCorrectChoice && (
                      <XCircle className="w-5 h-5 text-[#C6384B] shrink-0" aria-label="Errata" />
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Immediate Feedback + Speed Bonus + Sticky Mobile Thumb-Zone CTA */}
          {isAnswered && lastScoreEarned && (
            <div className="pt-4 border-t border-[#EEF0FA] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p
                  className={`text-sm font-semibold ${
                    lastScoreEarned.isCorrect ? 'text-[#0F7B55]' : 'text-[#C6384B]'
                  }`}
                >
                  {lastScoreEarned.isCorrect
                    ? `Risposta esatta · +${lastScoreEarned.totalPoints} punti`
                    : 'Risposta non corretta'}
                </p>
                <p className="font-mono tabular-nums text-xs text-[#555C78]">
                  {(lastScoreEarned.responseMs / 1000).toFixed(2)}s
                  {lastScoreEarned.isCorrect && (
                    <>
                      {' '}
                      · +{lastScoreEarned.speedBonus} bonus · {lastScoreEarned.streakMultiplier}x
                    </>
                  )}
                </p>
              </div>

              <p className="text-sm text-[#3E445D] leading-relaxed">{currentQuestion.explanation}</p>

              {/* Show reveal keyboard only if not already showing the interactive keyboard with green/red feedback */}
              {!usingKeyboardAnswer &&
                currentQuestion.revealKeyboardMidi &&
                currentQuestion.revealKeyboardMidi.length > 0 && (
                  <MiniPianoKeyboard
                    startMidi={Math.min(57, ...currentQuestion.revealKeyboardMidi) - 2}
                    endMidi={Math.max(74, ...currentQuestion.revealKeyboardMidi) + 2}
                    highlightedMidis={currentQuestion.revealKeyboardMidi}
                    rootMidi={currentQuestion.revealKeyboardMidi[0]}
                    interactive
                    showLabels
                    compact
                  />
                )}

              <div className="pt-1 hidden md:block">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleNext()}
                  className="w-full min-h-[48px] rounded-xl bg-[#171A2B] text-white text-sm font-semibold hover:bg-[#272C45] disabled:opacity-60 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                >
                  <span>
                    {isSaving
                      ? 'Salvataggio analisi...'
                      : currentIndex + 1 < questions.length
                        ? 'Prossima domanda'
                        : 'Vedi analisi completa'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
              <p className="hidden sm:block text-[11px] text-[#7D85A2]">
                Scorciatoie tastiera: tasti 1–4 per scegliere, R per riascoltare, Invio per confermare o proseguire.
              </p>
            </div>
          )}
        </div>

        {/* Mobile Sticky Thumb-Zone CTA when answered (replaces hidden bottom nav cleanly) */}
        {isAnswered && (
          <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5E8F4] px-3.5 py-2.5 pb-safe">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleNext()}
              className="w-full min-h-[50px] rounded-2xl bg-[#171A2B] text-white text-sm font-semibold disabled:opacity-60 active:scale-[0.99] transition-transform flex items-center justify-center gap-2"
            >
              <span>
                {isSaving
                  ? 'Salvataggio…'
                  : currentIndex + 1 < questions.length
                    ? 'Prossima domanda'
                    : 'Vedi risultati'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    );
  }

  // Detailed Post-Session Analytics View
  if (phase === 'summary' && analytics) {
    const oppositeMode: PracticeMode = analytics.mode === 'quiz' ? 'ear' : 'quiz';

    return (
      <div className="max-w-3xl mx-auto space-y-4 sm:space-y-6">
        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-8 space-y-4 sm:space-y-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#555C78]">
              <span>
                {analytics.isPlacementExam && analytics.placementTargetTopicId
                  ? `Esame di Sbarramento → ${getLessonById(analytics.placementTargetTopicId).title}`
                  : isTargetedReview
                    ? `Ripasso Mirato (${reviewHeadline || '5 flashcard'})`
                    : getLessonById(analytics.topicId).title}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {analytics.isPlacementExam
                  ? 'Teoria + Ear Training'
                  : analytics.mode === 'ear'
                    ? 'Ear Training'
                    : 'Quiz Teoria'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Valutazione velocità: {analytics.speedTier}</span>
            </div>
            <h1 className="font-display text-xl sm:text-3xl font-semibold text-[#171A2B]">
              Sessione completata: {analytics.totalScore.toLocaleString('it-IT')} punti
            </h1>
            <p className="text-xs font-mono tabular-nums text-[#5562C8]">
              {(analytics.consistencyBonusXp ?? 0) > 0
                ? `+${analytics.consistencyBonusXp} XP bonus costanza (+${analytics.consistencyBonusPct}%) · `
                : ''}
              {analytics.isQualifyingStreak
                ? 'Serie giornaliera convalidata (≥5 dom., ≥70% acc.)'
                : 'Serie giornaliera non aggiornata: richiesti ≥5 dom. e ≥70% di accuratezza'}
            </p>
            {analytics.isPlacementExam && analytics.placementTargetTopicId && (
              <div
                className={`rounded-2xl border p-3.5 sm:p-4 text-xs sm:text-sm ${
                  analytics.placementPassed
                    ? 'border-[#B6E4CF] bg-[#F1FBF6] text-[#0B5B3F]'
                    : 'border-[#EADCE5] bg-[#FDF9FB] text-[#7B2E58]'
                }`}
              >
                {analytics.placementPassed
                  ? `Esame di Sbarramento superato (${analytics.accuracyPct}% in ${(analytics.avgResponseMs / 1000).toFixed(1)}s): il modulo "${getLessonById(analytics.placementTargetTopicId).title}" è ora sbloccato.`
                  : `Soglia sbarramento non raggiunta (${analytics.accuracyPct}% · ${(analytics.avgResponseMs / 1000).toFixed(1)}s). Servono ≥85% e ≤8.0s su "${getLessonById(analytics.topicId).shortTitle}".`}
              </div>
            )}
            <p className="text-xs sm:text-sm text-[#555C78] leading-relaxed">
              {analytics.nextRecommendedAction}
            </p>
          </div>

          {/* 4-column summary metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-3 sm:p-4">
              <p className="text-xs text-[#555C78]">Accuratezza</p>
              <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#171A2B]">
                {analytics.accuracyPct}%
              </p>
              <p className="text-xs text-[#7D85A2] font-mono tabular-nums">
                {analytics.correctCount}/{analytics.totalQuestions} esatte
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-3 sm:p-4">
              <p className="text-xs text-[#555C78]">Velocità media</p>
              <p className="mt-1 font-mono tabular-nums text-xl sm:text-2xl font-semibold text-[#9E4F7E]">
                {(analytics.avgResponseMs / 1000).toFixed(1)}s
              </p>
              <p className="text-xs text-[#7D85A2]">{analytics.speedTier}</p>
            </div>

            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-4">
              <p className="text-xs text-[#555C78]">Bonus velocità</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#5562C8]">
                +{analytics.speedBonusTotal}
              </p>
              <p className="text-xs text-[#7D85A2] font-mono tabular-nums">
                Migliore: {(analytics.fastestMs / 1000).toFixed(1)}s
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-4">
              <p className="text-xs text-[#555C78]">Serie massima</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {analytics.maxStreak}
              </p>
              <p className="text-xs text-[#7D85A2]">Risposte consecutive</p>
            </div>
          </div>

          {/* Mobile Toggle for Detailed Timing Metrics & Per-Question Breakdown */}
          <button
            type="button"
            onClick={() => setMobileSummaryDetailsOpen((v) => !v)}
            className="sm:hidden w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#DCE0F2] bg-[#FAFBFD] text-xs font-semibold text-[#4A506B] flex items-center justify-between"
            aria-expanded={mobileSummaryDetailsOpen}
          >
            <span>
              {mobileSummaryDetailsOpen
                ? 'Nascondi dettagli per domanda'
                : 'Vedi dettagli per domanda'}
            </span>
            {mobileSummaryDetailsOpen ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>

          {/* Per-question response speed & accuracy breakdown */}
          <div className={`${mobileSummaryDetailsOpen ? 'space-y-3' : 'hidden sm:block sm:space-y-3'}`}>
            <h2 className="font-display text-lg font-semibold text-[#171A2B]">
              Dettaglio tempi di risposta per domanda
            </h2>
            <div className="space-y-2">
              {analytics.answers.map((ans, idx) => {
                const widthPct = Math.min(100, Math.max(8, Math.round((ans.responseMs / 10000) * 100)));
                return (
                  <div key={ans.questionId + idx} className="grid grid-cols-12 items-center gap-3 text-xs">
                    <span className="col-span-3 sm:col-span-2 font-mono tabular-nums text-[#555C78]">
                      #{idx + 1} · {ans.isCorrect ? 'OK' : 'Err'}
                    </span>
                    <div className="col-span-5 sm:col-span-7 h-2 rounded-full bg-[#EEF0FA] overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          ans.isCorrect ? 'bg-[#5562C8]' : 'bg-[#C6384B]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="col-span-4 sm:col-span-3 text-right font-mono tabular-nums text-[#171A2B]">
                      {(ans.responseMs / 1000).toFixed(1)}s · +{ans.totalPoints}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-[#EEF0FA] grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3">
            {analytics.isPlacementExam &&
              analytics.placementPassed &&
              analytics.placementTargetTopicId && (
                <button
                  type="button"
                  onClick={() =>
                    startNewSession(analytics.placementTargetTopicId!, 'quiz', 'beginner')
                  }
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#0F7B55] text-white text-sm font-semibold hover:bg-[#0B6445] transition-colors whitespace-nowrap"
                >
                  <Play className="w-4 h-4 shrink-0" />
                  <span>Inizia {getLessonById(analytics.placementTargetTopicId).shortTitle}</span>
                </button>
              )}

            {analytics.weakConcepts.length > 0 && (
              <button
                type="button"
                onClick={startTargetedReview}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#9E4F7E] text-white text-sm font-semibold hover:bg-[#88416B] transition-colors whitespace-nowrap"
              >
                <Zap className="w-4 h-4 shrink-0" />
                <span>Ripassa subito gli errori (5)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                analytics.isPlacementExam && analytics.placementTargetTopicId
                  ? startPlacementExam(analytics.placementTargetTopicId)
                  : isTargetedReview
                    ? startTargetedReview()
                    : startNewSession(analytics.topicId, analytics.mode, analytics.skillLevel)
              }
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>
                {analytics.isPlacementExam
                  ? 'Ripeti Esame di Sbarramento'
                  : isTargetedReview
                    ? 'Nuovo ripasso lampo (5)'
                    : 'Ripeti livello (nuove domande)'}
              </span>
            </button>

            {!isTargetedReview && !analytics.isPlacementExam && (
              <button
                type="button"
                onClick={() => startNewSession(analytics.topicId, oppositeMode, analytics.skillLevel)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#171A2B] text-white text-sm font-semibold hover:bg-[#272C45] transition-colors whitespace-nowrap"
              >
                {oppositeMode === 'ear' ? (
                  <Headphones className="w-4 h-4 shrink-0" />
                ) : (
                  <Sparkles className="w-4 h-4 shrink-0" />
                )}
                <span>
                  Passa a {oppositeMode === 'ear' ? 'Ear Training' : 'Quiz Teoria'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnDashboard}
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl border border-[#DCE0F2] text-sm font-medium text-[#171A2B] hover:bg-[#F4F6FC] transition-colors whitespace-nowrap"
            >
              <span className="sm:hidden">Torna alla Home</span>
              <span className="hidden sm:inline">Torna alla Dashboard</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
