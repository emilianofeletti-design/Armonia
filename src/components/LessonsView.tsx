import React, { useEffect, useRef, useState } from 'react';
import { Award, Headphones, Lock, Play, ShieldCheck, Sparkles, Volume2 } from 'lucide-react';
import { CURRICULUM_LESSONS, getLessonById } from '../shared/musicData';
import { SEAL_LABELS } from '../shared/learningEngine';
import type {
  CurriculumProgressionSnapshot,
  InstrumentTimbre,
  PracticeMode,
  TopicId,
} from '../shared/types';
import { audioEngine } from '../engine/audioEngine';
import { MiniPianoKeyboard } from './MiniPianoKeyboard';
import { MusicalStaffSvg } from './MusicalStaffSvg';

interface LessonsViewProps {
  selectedTopicId: TopicId;
  progression: CurriculumProgressionSnapshot;
  onSelectTopic: (topicId: TopicId) => void;
  onStartPractice: (topicId: TopicId, mode: PracticeMode) => void;
  onStartPlacementExam: (targetTopicId: TopicId) => void;
}

export const LessonsView: React.FC<LessonsViewProps> = ({
  selectedTopicId,
  progression,
  onSelectTopic,
  onStartPractice,
  onStartPlacementExam,
}) => {
  const lesson = getLessonById(selectedTopicId);
  const currentProg = progression.byTopic[lesson.id];
  const [activeHighlight, setActiveHighlight] = useState<number[]>(
    lesson.sections[0]?.interactiveExample?.highlightMidi ?? [60, 64, 67],
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [timbre, setTimbre] = useState<InstrumentTimbre>(() => audioEngine.getTimbre());
  const playTimerRef = useRef<number | null>(null);

  const handleSelectTimbre = (next: InstrumentTimbre) => {
    audioEngine.setTimbre(next);
    setTimbre(next);
    audioEngine.playNote(60, 0.7, 0.22, 0);
  };

  useEffect(() => {
    const next = getLessonById(selectedTopicId);
    setActiveHighlight(next.sections[0]?.interactiveExample?.highlightMidi ?? [60, 64, 67]);
  }, [selectedTopicId]);

  useEffect(() => {
    return () => {
      if (playTimerRef.current !== null) {
        window.clearTimeout(playTimerRef.current);
      }
      audioEngine.stopAll();
    };
  }, []);

  const handleSelectTopic = (id: TopicId) => {
    if (playTimerRef.current !== null) {
      window.clearTimeout(playTimerRef.current);
      playTimerRef.current = null;
    }
    audioEngine.stopAll();
    setIsPlaying(false);
    onSelectTopic(id);
    const next = getLessonById(id);
    setActiveHighlight(next.sections[0]?.interactiveExample?.highlightMidi ?? [60, 64, 67]);
  };

  const playExample = (sectionIdx: number) => {
    const example = lesson.sections[sectionIdx]?.interactiveExample;
    if (!example) return;
    if (playTimerRef.current !== null) {
      window.clearTimeout(playTimerRef.current);
    }
    setActiveHighlight(example.highlightMidi);
    setIsPlaying(true);
    const durationMs = audioEngine.playAudioPrompt(example.audioPrompt);
    playTimerRef.current = window.setTimeout(() => {
      setIsPlaying(false);
      playTimerRef.current = null;
    }, Math.max(400, durationMs));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
      {/* Topic selector: horizontal scroll on mobile, clean vertical list on desktop */}
      <aside className="lg:col-span-4 min-w-0 space-y-2.5 sm:space-y-3">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#171A2B]">Lezioni Offline</h1>
          <p className="text-xs sm:text-sm text-[#555C78] mt-0.5 sm:mt-1">
            Schede teoriche sempre accessibili con sintetizzatore audio integrato.
          </p>
        </div>

        <nav
          aria-label="Argomenti di teoria musicale"
          className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0 -mx-1 px-1"
        >
          {CURRICULUM_LESSONS.map((item) => {
            const active = item.id === lesson.id;
            const itemProg = progression.byTopic[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTopic(item.id)}
                className={`text-left min-h-[46px] px-3 py-2 sm:px-4 sm:py-3 rounded-2xl border transition-colors shrink-0 lg:shrink lg:w-full ${
                  active
                    ? 'bg-[#5562C8] border-[#5562C8] text-white'
                    : 'bg-white border-[#E5E8F4] text-[#171A2B] hover:border-[#C7CEE9]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs">
                  <span className={`font-mono tabular-nums ${active ? 'text-white/80' : 'text-[#5562C8]'}`}>
                    {String(item.order).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true" className={active ? 'text-white/50' : 'text-[#C5CBE4]'}>
                    ·
                  </span>
                  <span className={active ? 'text-white/80' : 'text-[#555C78]'}>
                    {!itemProg.unlocked
                      ? 'Bloccato (studio aperto)'
                      : itemProg.seal !== 'none'
                        ? `Sigillo ${SEAL_LABELS[itemProg.seal]}`
                        : `${item.estimatedMinutes} min`}
                  </span>
                </div>
                <p className="mt-0.5 text-xs sm:text-sm font-semibold whitespace-nowrap lg:whitespace-normal">
                  {item.title}
                </p>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Lesson Content */}
      <article className="lg:col-span-8 min-w-0 rounded-3xl bg-white border border-[#E5E8F4] p-4 sm:p-8 space-y-5 sm:space-y-8">
        <header className="space-y-2.5 sm:space-y-3 border-b border-[#EEF0FA] pb-4 sm:pb-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#555C78]">
            <span className="font-mono tabular-nums text-[#5562C8] font-medium">
              Modulo {String(lesson.order).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span>{lesson.estimatedMinutes} min di lettura</span>
            <span aria-hidden="true">·</span>
            {currentProg.unlocked ? (
              <span className="inline-flex items-center gap-1 font-medium text-[#171A2B]">
                <Award className="w-3.5 h-3.5 text-[#5562C8]" />
                <span>
                  {currentProg.seal !== 'none'
                    ? `Sigillo ${SEAL_LABELS[currentProg.seal]}`
                    : 'Disponibile offline'}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-[#9E4F7E]">
                <Lock className="w-3.5 h-3.5" />
                <span>Verifica bloccata · teoria leggibile</span>
              </span>
            )}
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#171A2B]">
            {lesson.title}
          </h2>
          <p className="text-sm sm:text-base text-[#555C78] leading-relaxed">{lesson.summary}</p>
          {!currentProg.unlocked && (
            <p className="text-xs text-[#555C78]">{currentProg.lockReason}</p>
          )}
          <div className="pt-2 grid grid-cols-2 sm:flex gap-2.5">
            {currentProg.unlocked ? (
              <>
                <button
                  type="button"
                  onClick={() => onStartPractice(lesson.id, 'quiz')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#5562C8] text-white text-xs sm:text-sm font-semibold hover:bg-[#4652B4] transition-colors whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Quiz rapido</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartPractice(lesson.id, 'ear')}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 rounded-xl bg-[#9E4F7E] text-white text-xs sm:text-sm font-semibold hover:bg-[#88416B] transition-colors whitespace-nowrap"
                >
                  <Headphones className="w-4 h-4 shrink-0" />
                  <span>Ear Training</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => onStartPlacementExam(lesson.id)}
                className="col-span-2 inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#171A2B] text-white text-xs sm:text-sm font-semibold hover:bg-[#272C45] transition-colors whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Sblocca con Esame di Sbarramento (8 domande)</span>
              </button>
            )}
          </div>
        </header>

        {/* Lesson Sections */}
        <div className="space-y-6 sm:space-y-8">
          {lesson.sections.map((section, idx) => (
            <section key={section.heading} className="space-y-3.5">
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#171A2B]">
                {section.heading}
              </h3>
              <p className="text-sm sm:text-[15px] text-[#3E445D] leading-relaxed">{section.body}</p>

              {section.formula && (
                <div className="rounded-xl border border-[#DCE0F2] bg-[#F8F9FD] px-4 py-3 font-mono text-xs sm:text-sm text-[#171A2B] overflow-x-auto">
                  {section.formula}
                </div>
              )}

              {section.interactiveExample && (
                <div className="rounded-2xl border border-[#E5E8F4] bg-[#F8F9FD] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#171A2B]">
                        {section.interactiveExample.label}
                      </p>
                      <p className="text-xs text-[#555C78] mt-0.5">
                        {section.interactiveExample.caption}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => playExample(idx)}
                      className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#5562C8] text-white text-xs font-semibold hover:bg-[#4652B4] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                    >
                      {isPlaying ? <Volume2 className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      <span>{isPlaying ? 'In riproduzione...' : 'Ascolta esempio'}</span>
                    </button>
                  </div>

                  <MiniPianoKeyboard
                    startMidi={57}
                    endMidi={79}
                    highlightedMidis={activeHighlight}
                    rootMidi={activeHighlight[0]}
                    interactive
                    showLabels
                  />

                  {lesson.id === 'notazione' && (
                    <MusicalStaffSvg midiNotes={[60, 62, 64, 65, 67, 69, 71]} showNoteLabels />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-[#555C78]">
                      Tocca qualsiasi tasto della tastiera per ascoltare la nota corrispondente.
                    </p>
                    <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white border border-[#DCE0F2]">
                      {(
                        [
                          { id: 'piano', label: 'Piano' },
                          { id: 'guitar', label: 'Chitarra' },
                          { id: 'synth', label: 'Synth' },
                        ] as { id: InstrumentTimbre; label: string }[]
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => handleSelectTimbre(t.id)}
                          className={`min-h-[32px] px-2.5 rounded-md text-[11px] font-semibold transition-colors ${
                            timbre === t.id
                              ? 'bg-[#5562C8] text-white'
                              : 'text-[#555C78] hover:text-[#171A2B]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {section.keyPoints && (
                <ul className="space-y-2 pt-1">
                  {section.keyPoints.map((pt) => (
                    <li
                      key={pt}
                      className="text-sm text-[#3E445D] leading-relaxed pl-4 relative before:content-[''] before:absolute before:left-0 before:top-2.5 before:h-1.5 before:w-1.5 before:rounded-full before:bg-[#9E4F7E]"
                    >
                      {pt}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Ear Training Focus Box */}
        <section className="rounded-2xl border border-[#EADCE5] bg-[#FDF9FB] p-5 space-y-1.5">
          <p className="text-xs font-semibold text-[#9E4F7E]">Obiettivo Ear Training</p>
          <p className="text-sm text-[#3E445D] leading-relaxed">{lesson.earTrainingFocus}</p>
        </section>

        {/* Quick Reference Table */}
        <section className="space-y-3">
          <h3 className="font-display text-lg font-semibold text-[#171A2B]">
            Tabella di riferimento rapido
          </h3>
          <div className="overflow-x-auto rounded-2xl border border-[#E5E8F4]">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="bg-[#F8F9FD] border-b border-[#E5E8F4] text-[#555C78]">
                  {lesson.quickReference.headers.map((h) => (
                    <th key={h} className="px-4 py-3 font-semibold whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F2FA]">
                {lesson.quickReference.rows.map((row, rowIdx) => (
                  <tr key={rowIdx} className="hover:bg-[#FAFBFD]">
                    {row.map((cell, cellIdx) => (
                      <td
                        key={cellIdx}
                        className={`px-4 py-2.5 ${
                          cellIdx === 0
                            ? 'font-semibold text-[#171A2B]'
                            : 'text-[#3E445D] font-mono tabular-nums text-xs sm:text-[13px]'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Practice CTAs */}
        <footer className="pt-4 border-t border-[#EEF0FA] grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-3">
          {currentProg.unlocked ? (
            <>
              <button
                type="button"
                onClick={() => onStartPractice(lesson.id, 'quiz')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#5562C8] text-white text-sm font-semibold hover:bg-[#4652B4] transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>Metti alla prova la teoria</span>
              </button>
              <button
                type="button"
                onClick={() => onStartPractice(lesson.id, 'ear')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#9E4F7E] text-white text-sm font-semibold hover:bg-[#88416B] transition-colors whitespace-nowrap"
              >
                <Headphones className="w-4 h-4 shrink-0" />
                <span>Avvia Ear Training</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onStartPlacementExam(lesson.id)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[48px] px-5 rounded-xl bg-[#171A2B] text-white text-sm font-semibold hover:bg-[#272C45] transition-colors whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Sblocca con Esame di Sbarramento</span>
            </button>
          )}
        </footer>
      </article>
    </div>
  );
};
