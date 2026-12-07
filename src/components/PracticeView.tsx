import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_LESSONS, getLessonById } from '../shared/musicData';
import {
  calculateQuestionScore,
  computeSessionAnalytics,
  generateDeterministicSequence,
} from '../shared/learningEngine';
import type {
  AnswerRecord,
  MusicQuestion,
  PracticeMode,
  PracticeSessionRecord,
  SessionAnalytics,
  SkillLevel,
  TopicId,
  TopicMastery,
} from '../shared/types';
import { audioEngine } from '../engine/audioEngine';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';
import { MusicalStaffSvg } from './MusicalStaffSvg';

interface PracticeViewProps {
  initialTopicId: TopicId;
  initialMode: PracticeMode;
  initialLevel: SkillLevel;
  autoStartSignal: number;
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  onSessionComplete: (analytics: SessionAnalytics) => Promise<void>;
  onReturnDashboard: () => void;
}

const LEVEL_OPTIONS: { id: SkillLevel; label: string; hint: string }[] = [
  { id: 'beginner', label: 'Principiante', hint: 'Basi e tonalità naturali' },
  { id: 'intermediate', label: 'Intermedio', hint: 'Alterazioni, 6ª e triadi complete' },
  { id: 'advanced', label: 'Avanzato', hint: 'Tritono, 7ª, enarmonia e modi' },
];

export const PracticeView: React.FC<PracticeViewProps> = ({
  initialTopicId,
  initialMode,
  initialLevel,
  autoStartSignal,
  masteryMap,
  sessions,
  onSessionComplete,
  onReturnDashboard,
}) => {
  const [topicId, setTopicId] = useState<TopicId>(initialTopicId);
  const [mode, setMode] = useState<PracticeMode>(initialMode);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(initialLevel);
  const [questionCount, setQuestionCount] = useState<number>(8);

  const [phase, setPhase] = useState<'setup' | 'active' | 'summary'>('setup');
  const [questions, setQuestions] = useState<MusicQuestion[]>([]);
  const [sessionSeed, setSessionSeed] = useState<number>(0);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<AnswerRecord[]>([]);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [lastScoreEarned, setLastScoreEarned] = useState<AnswerRecord | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [analytics, setAnalytics] = useState<SessionAnalytics | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const questionStartRef = useRef<number>(0);
  const lastAutoSignalRef = useRef<number>(0);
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

  const triggerPromptAudio = useCallback(
    (q: MusicQuestion) => {
      if (!q.audioPrompt) return;
      if (audioTimerRef.current !== null) {
        window.clearTimeout(audioTimerRef.current);
      }
      setIsPlayingAudio(true);
      const ms = audioEngine.playAudioPrompt(q.audioPrompt);
      audioTimerRef.current = window.setTimeout(() => {
        setIsPlayingAudio(false);
        audioTimerRef.current = null;
      }, Math.max(350, ms));
    },
    [],
  );

  const startNewSession = useCallback(
    (targetTopic: TopicId, targetMode: PracticeMode, targetLevel: SkillLevel, count = questionCount) => {
      clearAudioTimers();
      audioEngine.stopAll();
      setIsPlayingAudio(false);
      isSubmittingRef.current = false;
      setIsSaving(false);

      const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
      const existingMastery = masteryMap[targetTopic];
      const weakConcepts = Array.from(
        new Set(
          sessions
            .filter((s) => s.topicId === targetTopic)
            .slice(0, 5)
            .flatMap((s) => s.weakConcepts ?? []),
        ),
      ).slice(0, 20);

      const seq = generateDeterministicSequence({
        topicId: targetTopic,
        mode: targetMode,
        skillLevel: targetLevel,
        count,
        seed,
        recentHashes: existingMastery?.recentHashes ?? [],
        weakConcepts,
      });

      setTopicId(targetTopic);
      setMode(targetMode);
      setSkillLevel(targetLevel);
      setSessionSeed(seed);
      setQuestions(seq);
      setCurrentIndex(0);
      setAnswers([]);
      setSelectedOption(null);
      setLastScoreEarned(null);
      setStreak(0);
      setAnalytics(null);
      setElapsedMs(0);
      setPhase('active');
      questionStartRef.current = performance.now();

      if (seq[0] && targetMode === 'ear') {
        autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(seq[0]), 220);
      }
    },
    [clearAudioTimers, masteryMap, questionCount, sessions, triggerPromptAudio],
  );

  // Sync external navigation triggers (e.g. clicking Quiz/Ear from Dashboard or Lessons)
  useEffect(() => {
    if (autoStartSignal > 0 && autoStartSignal !== lastAutoSignalRef.current) {
      lastAutoSignalRef.current = autoStartSignal;
      startNewSession(initialTopicId, initialMode, initialLevel, questionCount);
    }
  }, [autoStartSignal, initialLevel, initialMode, initialTopicId, questionCount, startNewSession]);

  // Live precision response timer while question is unanswered
  useEffect(() => {
    if (phase !== 'active' || selectedOption !== null) return;
    const id = window.setInterval(() => {
      setElapsedMs(Math.round(performance.now() - questionStartRef.current));
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, selectedOption, currentIndex]);

  const currentQuestion = questions[currentIndex];
  const runningScore = answers.reduce((acc, a) => acc + a.totalPoints, 0);

  const handleSelectOption = useCallback(
    (optionIdx: number) => {
      if (selectedOption !== null || !currentQuestion || optionIdx < 0 || optionIdx >= currentQuestion.options.length) {
        return;
      }

      const responseMs = Math.max(250, Math.round(performance.now() - questionStartRef.current));
      setElapsedMs(responseMs);
      const isCorrect = optionIdx === currentQuestion.correctIndex;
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
        selectedIndex: optionIdx,
        correctIndex: currentQuestion.correctIndex,
        isCorrect,
        responseMs,
        basePoints: scoreOut.basePoints,
        speedBonus: scoreOut.speedBonus,
        streakMultiplier: scoreOut.streakMultiplier,
        totalPoints: scoreOut.totalPoints,
      };

      setSelectedOption(optionIdx);
      setStreak(nextStreak);
      setLastScoreEarned(record);
      setAnswers((prev) => [...prev, record]);
      audioEngine.playFeedbackTone(isCorrect);
    },
    [currentQuestion, selectedOption, streak],
  );

  const handleNext = useCallback(async () => {
    if (isSubmittingRef.current) return;
    clearAudioTimers();
    audioEngine.stopAll();
    setIsPlayingAudio(false);

    if (currentIndex + 1 < questions.length) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setSelectedOption(null);
      setLastScoreEarned(null);
      setElapsedMs(0);
      questionStartRef.current = performance.now();
      if (mode === 'ear' && questions[nextIdx]) {
        autoPlayTimerRef.current = window.setTimeout(() => triggerPromptAudio(questions[nextIdx]), 180);
      }
      return;
    }

    // Complete session & compute full analytics with double-tap guard
    isSubmittingRef.current = true;
    setIsSaving(true);
    try {
      const result = computeSessionAnalytics(topicId, mode, skillLevel, sessionSeed, answers);
      await onSessionComplete(result);
      setAnalytics(result);
      setPhase('summary');
    } finally {
      isSubmittingRef.current = false;
      setIsSaving(false);
    }
  }, [answers, clearAudioTimers, currentIndex, mode, onSessionComplete, questions, sessionSeed, skillLevel, topicId, triggerPromptAudio]);

  // Desktop keyboard shortcuts (1-4 options, R/Space audio replay, Enter next)
  useEffect(() => {
    if (phase !== 'active' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) {
        return;
      }
      if (selectedOption === null && ['1', '2', '3', '4'].includes(e.key)) {
        const idx = Number(e.key) - 1;
        if (idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(idx);
        }
      } else if ((e.key === ' ' || e.key.toLowerCase() === 'r') && currentQuestion.audioPrompt) {
        e.preventDefault();
        triggerPromptAudio(currentQuestion);
      } else if (e.key === 'Enter' && selectedOption !== null) {
        e.preventDefault();
        void handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentQuestion, handleNext, handleSelectOption, phase, selectedOption, triggerPromptAudio]);

  if (phase === 'setup') {
    const selectedLesson = getLessonById(topicId);
    const recentCount = masteryMap[topicId]?.recentHashes.length ?? 0;

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#171A2B]">
            Sessione di Esercizio
          </h1>
          <p className="mt-1 text-sm text-[#555C78]">
            Scegli argomento, modalità e livello: il motore deterministico evita la ripetizione sistematica delle domande già viste.
          </p>
        </div>

        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-6 sm:p-8 space-y-6">
          {/* Segmented Mode Control */}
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

          {/* Topic Selection */}
          <div className="space-y-2">
            <label className="text-xs font-semibold text-[#555C78]">Argomento</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {CURRICULUM_LESSONS.map((item) => {
                const active = item.id === topicId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTopicId(item.id)}
                    className={`text-left min-h-[54px] px-4 py-3 rounded-2xl border transition-colors ${
                      active
                        ? 'border-[#5562C8] bg-[#F4F6FD] text-[#171A2B]'
                        : 'border-[#E5E8F4] bg-white text-[#3E445D] hover:border-[#C7CEE9]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono text-[#5562C8] font-medium">0{item.order}</span>
                      <span className="font-mono tabular-nums text-[#7D85A2]">
                        {mode === 'ear'
                          ? `${masteryMap[item.id]?.earMastery ?? 0}%`
                          : `${masteryMap[item.id]?.quizMastery ?? 0}%`}
                      </span>
                    </div>
                    <p className="mt-0.5 text-sm font-semibold text-[#171A2B]">{item.title}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Skill Level & Question Count */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {LEVEL_OPTIONS.map((lv) => {
              const active = skillLevel === lv.id;
              return (
                <button
                  key={lv.id}
                  type="button"
                  onClick={() => setSkillLevel(lv.id)}
                  className={`text-left min-h-[60px] px-4 py-3 rounded-2xl border transition-colors ${
                    active
                      ? 'border-[#5562C8] bg-[#F4F6FD]'
                      : 'border-[#E5E8F4] bg-white hover:border-[#C7CEE9]'
                  }`}
                >
                  <p className="text-sm font-semibold text-[#171A2B]">{lv.label}</p>
                  <p className="text-xs text-[#555C78] mt-0.5">{lv.hint}</p>
                </button>
              );
            })}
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
          </div>

          <p className="text-xs text-[#7D85A2]">
            Motore anti-ripetizione attivo: {recentCount} firme recenti escluse automaticamente dalla prossima sequenza.
          </p>
        </div>
      </div>
    );
  }

  if (phase === 'active' && currentQuestion) {
    const progressPct = Math.round(((currentIndex + (selectedOption !== null ? 1 : 0)) / questions.length) * 100);

    return (
      <div className="max-w-2xl mx-auto space-y-5">
        {/* Compact Session Header */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              audioEngine.stopAll();
              setPhase('setup');
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-xl text-sm font-medium text-[#555C78] hover:bg-white hover:text-[#171A2B] transition-colors shrink-0"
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
              mode === 'ear' ? 'bg-[#9E4F7E]' : 'bg-[#5562C8]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Question Card */}
        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-5 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-[#555C78]">
              <span>{getLessonById(topicId).shortTitle}</span>
              <span aria-hidden="true">·</span>
              <span>{currentQuestion.subPrompt || (mode === 'ear' ? 'Ear Training' : 'Teoria')}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#171A2B] leading-snug">
              {currentQuestion.prompt}
            </h2>
          </div>

          {/* Audio Player Trigger */}
          {currentQuestion.audioPrompt && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 ${
                mode === 'ear'
                  ? 'border-[#EADCE5] bg-[#FDF9FB]'
                  : 'border-[#E5E8F4] bg-[#F8F9FD]'
              }`}
            >
              <div className="text-xs sm:text-sm text-[#3E445D]">
                {mode === 'ear'
                  ? 'Ascolta il segnale audio prima di rispondere.'
                  : 'Riproduci l’esempio sonoro.'}
              </div>
              <button
                type="button"
                onClick={() => triggerPromptAudio(currentQuestion)}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl text-white text-xs sm:text-sm font-semibold transition-all active:scale-[0.98] whitespace-nowrap shrink-0 ${
                  mode === 'ear'
                    ? 'bg-[#9E4F7E] hover:bg-[#88416B]'
                    : 'bg-[#5562C8] hover:bg-[#4652B4]'
                }`}
              >
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>{isPlayingAudio ? 'Suono...' : 'Ascolta'}</span>
              </button>
            </div>
          )}

          {/* Optional Visual Hint */}
          {currentQuestion.visualHint?.kind === 'staff' && currentQuestion.visualHint.midiNotes && (
            <MusicalStaffSvg
              midiNotes={currentQuestion.visualHint.midiNotes}
              showNoteLabels={selectedOption !== null}
            />
          )}

          {currentQuestion.visualHint?.kind === 'keyboard' &&
            currentQuestion.visualHint.midiNotes &&
            mode === 'quiz' && (
              <MiniPianoKeyboard
                startMidi={57}
                endMidi={76}
                highlightedMidis={currentQuestion.visualHint.midiNotes}
                rootMidi={currentQuestion.visualHint.highlightRootMidi}
                interactive
                showLabels={selectedOption !== null}
                compact
              />
            )}

          {/* Answer Options (48px+ touch targets) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isChosen = selectedOption === idx;
              const isCorrectChoice = idx === currentQuestion.correctIndex;
              const revealed = selectedOption !== null;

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

          {/* Immediate Feedback + Speed Bonus + Sticky Mobile Thumb-Zone CTA */}
          {selectedOption !== null && lastScoreEarned && (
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

              {currentQuestion.revealKeyboardMidi && currentQuestion.revealKeyboardMidi.length > 0 && (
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

              <div className="sticky bottom-20 md:static z-20 pt-1">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => void handleNext()}
                  className="w-full min-h-[50px] rounded-xl bg-[#171A2B] text-white text-sm font-semibold shadow-lg shadow-[#171A2B]/15 md:shadow-none hover:bg-[#272C45] disabled:opacity-60 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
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
                Scorciatoie tastiera: tasti 1–4 per scegliere, R per riascoltare, Invio per proseguire.
              </p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Detailed Post-Session Analytics View
  if (phase === 'summary' && analytics) {
    const oppositeMode: PracticeMode = analytics.mode === 'quiz' ? 'ear' : 'quiz';

    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="rounded-3xl bg-white border border-[#E5E8F4] p-6 sm:p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#555C78]">
              <span>{getLessonById(analytics.topicId).title}</span>
              <span aria-hidden="true">·</span>
              <span>{analytics.mode === 'ear' ? 'Ear Training' : 'Quiz Teoria'}</span>
              <span aria-hidden="true">·</span>
              <span>Valutazione velocità: {analytics.speedTier}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#171A2B]">
              Sessione completata: {analytics.totalScore.toLocaleString('it-IT')} punti
            </h1>
            <p className="text-sm text-[#555C78] leading-relaxed">
              {analytics.nextRecommendedAction}
            </p>
          </div>

          {/* 4-column summary metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-4">
              <p className="text-xs text-[#555C78]">Accuratezza</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#171A2B]">
                {analytics.accuracyPct}%
              </p>
              <p className="text-xs text-[#7D85A2] font-mono tabular-nums">
                {analytics.correctCount}/{analytics.totalQuestions} esatte
              </p>
            </div>

            <div className="rounded-2xl bg-[#F8F9FD] border border-[#E5E8F4] p-4">
              <p className="text-xs text-[#555C78]">Velocità media</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#9E4F7E]">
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

          {/* Per-question response speed & accuracy breakdown */}
          <div className="space-y-3">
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
            <button
              type="button"
              onClick={() => startNewSession(analytics.topicId, analytics.mode, analytics.skillLevel)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>Ripeti livello (nuove domande)</span>
            </button>

            <button
              type="button"
              onClick={() => startNewSession(analytics.topicId, oppositeMode, analytics.skillLevel)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#9E4F7E] text-white text-sm font-semibold hover:bg-[#88416B] transition-colors whitespace-nowrap"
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

            <button
              type="button"
              onClick={onReturnDashboard}
              className="w-full sm:w-auto inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl border border-[#DCE0F2] text-sm font-medium text-[#171A2B] hover:bg-[#F4F6FC] transition-colors whitespace-nowrap"
            >
              Torna alla Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};
