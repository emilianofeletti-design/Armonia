import {
  CHROMATIC_NOTES,
  CIRCLE_OF_FIFTHS,
  CONCRETE_SEVENTHS,
  CONCRETE_TRIADS,
  INTERVALS,
  MAJOR_SCALES,
  NATURAL_MINOR_SCALES,
  NATURAL_NOTES,
  SEVENTH_TYPES,
  TOPIC_ORDER,
  TRIAD_TYPES,
  midiToNoteName,
} from './musicData';
import type {
  AnswerRecord,
  KeyboardAnswerSpec,
  MusicQuestion,
  PracticeMode,
  PracticeSessionRecord,
  SessionAnalytics,
  SkillLevel,
  StudyRecommendation,
  TopicId,
  TopicMastery,
  UserProfile,
} from './types';

/**
 * Mulberry32 deterministic PRNG so any (seed, topic, level, recentHashes)
 * produces an identical, auditable sequence offline and via the REST API.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function deterministicShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function maxDifficultyForLevel(level: SkillLevel): 1 | 2 | 3 {
  if (level === 'beginner') return 1;
  if (level === 'intermediate') return 2;
  return 3;
}

function pickDistractors(
  pool: string[],
  correct: string,
  count: number,
  rng: () => number,
): { options: string[]; correctIndex: number } {
  const unique = Array.from(new Set(pool.filter((x) => x !== correct)));
  const chosen = deterministicShuffle(unique, rng).slice(0, count);
  const options = deterministicShuffle([correct, ...chosen], rng);
  return { options, correctIndex: options.indexOf(correct) };
}

function generateNotazionePool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);

  if (mode === 'quiz') {
    // 1. Italian -> International (natural notes)
    for (const n of NATURAL_NOTES) {
      const { options, correctIndex } = pickDistractors(
        NATURAL_NOTES.map((x) => x.intl),
        n.intl,
        3,
        rng,
      );
      pool.push({
        id: `not_it_intl_${n.intl}`,
        signatureHash: `notazione:quiz:it2intl:${n.intl}`,
        topicId: 'notazione',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `nota_${n.intl}`,
        prompt: `Qual è il simbolo internazionale della nota ${n.it}?`,
        subPrompt: 'Notazione alfabetica A–G',
        options,
        correctIndex,
        explanation: `Nella notazione anglosassone ${n.it} corrisponde sempre alla lettera ${n.intl}.`,
        audioPrompt: { kind: 'note', midiNotes: [n.midi4], playbackStyle: 'melodic-up' },
        visualHint: { kind: 'staff', midiNotes: [n.midi4], clef: 'treble' },
        revealKeyboardMidi: [n.midi4],
        keyboardAnswer: {
          expectedMidis: [n.midi4],
          matchByPitchClass: true,
          instruction: `Tocca la nota ${n.it} (${n.intl}) sulla tastiera.`,
        },
        parMs: 3600,
      });

      // 2. International -> Italian
      const rev = pickDistractors(
        NATURAL_NOTES.map((x) => x.it),
        n.it,
        3,
        rng,
      );
      pool.push({
        id: `not_intl_it_${n.intl}`,
        signatureHash: `notazione:quiz:intl2it:${n.intl}`,
        topicId: 'notazione',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `nota_${n.intl}`,
        prompt: `A quale nota italiana corrisponde la lettera ${n.intl}?`,
        subPrompt: 'Conversione internazionale → latina',
        options: rev.options,
        correctIndex: rev.correctIndex,
        explanation: `La lettera ${n.intl} indica la nota ${n.it}.`,
        audioPrompt: { kind: 'note', midiNotes: [n.midi4], playbackStyle: 'melodic-up' },
        revealKeyboardMidi: [n.midi4],
        parMs: 3600,
      });

      // 3. Staff reading
      const staffPick = pickDistractors(
        NATURAL_NOTES.map((x) => `${x.intl} (${x.it})`),
        `${n.intl} (${n.it})`,
        3,
        rng,
      );
      pool.push({
        id: `not_staff_${n.intl}`,
        signatureHash: `notazione:quiz:staff:${n.midi4}`,
        topicId: 'notazione',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_${n.intl}`,
        prompt: 'Identifica la nota sul pentagramma in chiave di violino.',
        subPrompt: 'Lettura nella quarta ottava',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `La nota raffigurata sul pentagramma è ${n.intl}4 (${n.it} centrale/4ª ottava).`,
        audioPrompt: { kind: 'note', midiNotes: [n.midi4], playbackStyle: 'melodic-up' },
        visualHint: { kind: 'staff', midiNotes: [n.midi4], clef: 'treble' },
        revealKeyboardMidi: [n.midi4],
        keyboardAnswer: {
          expectedMidis: [n.midi4],
          matchByPitchClass: true,
          instruction: 'Suona sulla tastiera la nota raffigurata sul pentagramma.',
        },
        parMs: 5200,
      });
    }

    if (maxDiff >= 2) {
      // Altered notes conversion
      const altered = CHROMATIC_NOTES.filter((n) => n.isBlack);
      for (const n of altered) {
        const useSharp = rng() > 0.5;
        const promptLabel = useSharp ? n.italianSharp : n.italianFlat;
        const answerLabel = useSharp ? n.sharpName : n.flatName;
        const distPool = altered.flatMap((x) => [x.sharpName, x.flatName]);
        const pick = pickDistractors(distPool, answerLabel, 3, rng);
        pool.push({
          id: `not_alt_${answerLabel}`,
          signatureHash: `notazione:quiz:alt:${answerLabel}`,
          topicId: 'notazione',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `alterazione_${answerLabel}`,
          prompt: `Come si scrive ${promptLabel} in notazione internazionale?`,
          subPrompt: 'Alterazioni diesis (#) e bemolle (b)',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `${promptLabel} si scrive ${answerLabel} (alterazione subito dopo la lettera).`,
          audioPrompt: { kind: 'note', midiNotes: [60 + n.pitchClass], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [60 + n.pitchClass],
          parMs: 4200,
        });
      }
    }

    if (maxDiff >= 3) {
      // Scientific pitch notation & octave boundaries
      const octaveQuestions = [
        {
          hash: 'notazione:quiz:oct:C4',
          prompt: 'Quale sigla indica il Do centrale del pianoforte?',
          correct: 'C4',
          distractors: ['C3', 'C5', 'A4'],
          explanation: 'Nella notazione scientifica il Do centrale è C4 (MIDI 60, ~261.6 Hz).',
          midi: 60,
        },
        {
          hash: 'notazione:quiz:oct:A4',
          prompt: 'Quale nota funge da riferimento di accordatura a 440 Hz?',
          correct: 'A4 (La4)',
          distractors: ['C4 (Do4)', 'G4 (Sol4)', 'A3 (La3)'],
          explanation: 'A4 (La sopra il Do centrale) è lo standard internazionale a 440 Hz.',
          midi: 69,
        },
        {
          hash: 'notazione:quiz:oct:B3toC4',
          prompt: 'Quale nota segue immediatamente B3 salendo di un semitono?',
          correct: 'C4',
          distractors: ['C3', 'B4', 'A4'],
          explanation: 'Il numero di ottava scatta sempre in corrispondenza del Do (C): dopo B3 arriva C4.',
          midi: 60,
        },
        {
          hash: 'notazione:quiz:oct:F5',
          prompt: 'Quale nota si trova un’ottava esatta sopra F4?',
          correct: 'F5',
          distractors: ['F3', 'E5', 'G5'],
          explanation: 'Salendo di 12 semitoni (un’ottava) da F4 si raggiunge F5.',
          midi: 77,
        },
      ];
      for (const q of octaveQuestions) {
        const pick = pickDistractors(q.distractors, q.correct, 3, rng);
        pool.push({
          id: q.hash.replace(/:/g, '_'),
          signatureHash: q.hash,
          topicId: 'notazione',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: 'ottave_scientifiche',
          prompt: q.prompt,
          subPrompt: 'Notazione scientifica delle ottave',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: q.explanation,
          audioPrompt: { kind: 'note', midiNotes: [q.midi], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [q.midi],
          parMs: 4800,
        });
      }
    }
  } else {
    // EAR TRAINING (Modulo 01 - Notazione): purely note register, octaves & stepwise orientation from C4
    const registerOptions = [
      'Stessa nota all’ottava superiore (più acuta)',
      'Stessa nota all’ottava inferiore (più grave)',
      'Stessa identica nota (medesima altezza)',
      'Nota diversa (non è la stessa lettera)',
    ];
    for (let i = 0; i < NATURAL_NOTES.length; i++) {
      const n = NATURAL_NOTES[i];
      // Variant A: Octave up vs octave down
      const isUp = i % 2 === 0;
      const octMidi = isUp ? n.midi4 + 12 : n.midi4 - 12;
      const octCorrect = isUp ? registerOptions[0] : registerOptions[1];
      const octPick = pickDistractors(registerOptions, octCorrect, 3, rng);
      pool.push({
        id: `not_ear_oct_${n.intl}_${isUp ? 'up' : 'dn'}`,
        signatureHash: `notazione:ear:oct:${n.intl}:${isUp ? 'up' : 'dn'}`,
        topicId: 'notazione',
        mode: 'ear',
        skillLevel: level,
        conceptTag: `ear_ottava_${n.intl}_${isUp ? 'up' : 'dn'}`,
        prompt: `Ascolta ${n.intl}4 (${n.it}) e poi la seconda nota: come cambia la posizione d’ottava?`,
        subPrompt: 'Ear Training · Registro e Ottave',
        options: octPick.options,
        correctIndex: octPick.correctIndex,
        explanation: `La seconda nota (${midiToNoteName(octMidi)}) è la ${octCorrect.toLowerCase()} rispetto a ${n.intl}4.`,
        audioPrompt: {
          kind: 'interval',
          midiNotes: [n.midi4, octMidi],
          playbackStyle: 'melodic-up',
        },
        revealKeyboardMidi: [n.midi4, octMidi],
        parMs: 4600,
      });

      // Variant B: Same identical pitch vs clearly different neighboring note
      const samePitch = i % 2 === 1;
      const cmpMidi = samePitch ? n.midi4 : n.midi4 + (i % 4 === 0 ? 4 : -3);
      const cmpCorrect = samePitch ? registerOptions[2] : registerOptions[3];
      const cmpPick = pickDistractors(registerOptions, cmpCorrect, 3, rng);
      pool.push({
        id: `not_ear_cmp_${n.intl}_${samePitch ? 'eq' : 'diff'}`,
        signatureHash: `notazione:ear:cmp:${n.intl}:${samePitch ? 'eq' : 'diff'}`,
        topicId: 'notazione',
        mode: 'ear',
        skillLevel: level,
        conceptTag: `ear_confronto_${n.intl}_${samePitch ? 'eq' : 'diff'}`,
        prompt: 'Le due note hanno la stessa altezza/ottava oppure cambia la nota?',
        subPrompt: 'Ear Training · Uguaglianza e altezza',
        options: cmpPick.options,
        correctIndex: cmpPick.correctIndex,
        explanation: samePitch
          ? `Entrambe le note erano ${n.intl}4 (${n.it}): esattamente la stessa altezza.`
          : `La prima nota era ${n.intl}4 e la seconda ${midiToNoteName(cmpMidi)}: sono due note diverse.`,
        audioPrompt: {
          kind: 'interval',
          midiNotes: [n.midi4, cmpMidi],
          playbackStyle: 'melodic-up',
        },
        revealKeyboardMidi: [n.midi4, cmpMidi],
        parMs: 4500,
      });
    }

    // Orientamento su Do centrale (C4): beginners work on immediate neighbors/octave of C4; intermediate/advanced cover all 7 natural notes
    if (maxDiff === 1) {
      const beginnerAnchors = [
        {
          id: 'C4',
          label: 'C4 (Do centrale · stessa nota)',
          midi: 60,
          hint: 'Rimane esattamente su C4 (Do centrale).',
        },
        {
          id: 'D4',
          label: 'D4 (Re · un gradino sopra C4)',
          midi: 62,
          hint: 'Sale di un gradino naturale da Do (C4) a Re (D4).',
        },
        {
          id: 'B3',
          label: 'B3 (Si · subito sotto C4)',
          midi: 59,
          hint: 'Scende appena sotto C4 su B3 (Si dell’ottava inferiore).',
        },
        {
          id: 'C5',
          label: 'C5 (Do · ottava superiore)',
          midi: 72,
          hint: 'Sale all’ottava superiore su C5 (Do dell’ottava 5).',
        },
      ];
      const allLabels = beginnerAnchors.map((a) => a.label);
      for (const anchor of beginnerAnchors) {
        const pick = pickDistractors(allLabels, anchor.label, 3, rng);
        pool.push({
          id: `not_ear_beg_${anchor.id}`,
          signatureHash: `notazione:ear:beg:${anchor.id}`,
          topicId: 'notazione',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_orientamento_${anchor.id}`,
          prompt: 'Ascolta il Do centrale (C4) di riferimento, poi la seconda nota: dove si sposta?',
          subPrompt: 'Ear Training · Orientamento intorno a C4',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: anchor.hint,
          audioPrompt: {
            kind: 'interval',
            midiNotes: [60, anchor.midi],
            playbackStyle: 'melodic-up',
            referenceMidi: 60,
          },
          revealKeyboardMidi: [60, anchor.midi],
          parMs: 4800,
        });
      }
    } else {
      for (const target of NATURAL_NOTES) {
        const pick = pickDistractors(
          NATURAL_NOTES.map((x) => `${x.intl} (${x.it})`),
          `${target.intl} (${target.it})`,
          3,
          rng,
        );
        pool.push({
          id: `not_ear_${target.intl}`,
          signatureHash: `notazione:ear:relC4:${target.intl}`,
          topicId: 'notazione',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_nota_${target.intl}`,
          prompt: 'Ascolta il Do centrale (C4) di riferimento, poi identifica la seconda nota naturale.',
          subPrompt: 'Ear Training · Note naturali su riferimento C4',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Dopo il riferimento C4, la nota riprodotta era ${target.intl}4 (${target.it}).`,
          audioPrompt: {
            kind: 'interval',
            midiNotes: [60, target.midi4],
            playbackStyle: 'melodic-up',
            referenceMidi: 60,
          },
          revealKeyboardMidi: [60, target.midi4],
          parMs: 5500,
        });
      }
    }
  }

  return pool;
}

function generateCromaticaPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);

  if (mode === 'quiz') {
    // 1. Enharmonic pairs
    const enharmonics = CHROMATIC_NOTES.filter((n) => n.isBlack);
    for (const n of enharmonics) {
      const askFromSharp = rng() > 0.5;
      const fromName = askFromSharp ? n.sharpName : n.flatName;
      const correct = askFromSharp ? n.flatName : n.sharpName;
      const pick = pickDistractors(
        enharmonics.flatMap((x) => [x.sharpName, x.flatName]),
        correct,
        3,
        rng,
      );
      pool.push({
        id: `cro_enh_${fromName}`,
        signatureHash: `cromatica:quiz:enh:${fromName}`,
        topicId: 'scala-cromatica',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `enarmonia_${n.sharpName}`,
        prompt: `Qual è l’equivalente enarmonico di ${fromName}?`,
        subPrompt: 'Stesso suono, nome alternativo',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `${fromName} e ${correct} corrispondono allo stesso tasto nero del pianoforte.`,
        audioPrompt: { kind: 'note', midiNotes: [60 + n.pitchClass], playbackStyle: 'melodic-up' },
        revealKeyboardMidi: [60 + n.pitchClass],
        parMs: 3800,
      });
    }

    // 2. Step +1 / -1 semitone across all 12 pitch classes
    for (let pc = 0; pc < 12; pc++) {
      const step = maxDiff === 1 ? 1 : maxDiff === 2 ? (pc % 2 === 0 ? 1 : 2) : (pc % 3) + 1;
      const up = pc % 2 === 0;
      const targetPc = (pc + (up ? step : -step) + 12) % 12;
      const startNote = CHROMATIC_NOTES[pc];
      const targetNote = CHROMATIC_NOTES[targetPc];
      const startLabel = up ? startNote.sharpName : startNote.flatName;
      const correct = up ? targetNote.sharpName : targetNote.flatName;
      const pick = pickDistractors(
        CHROMATIC_NOTES.map((x) => (up ? x.sharpName : x.flatName)),
        correct,
        3,
        rng,
      );
      pool.push({
        id: `cro_step_${pc}_${up ? 'u' : 'd'}_${step}`,
        signatureHash: `cromatica:quiz:step:${pc}:${up ? '+' : '-'}${step}`,
        topicId: 'scala-cromatica',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `spostamento_${step}st`,
        prompt: `Partendo da ${startLabel}, quale nota raggiungi ${up ? 'salendo' : 'scendendo'} di ${step} ${step === 1 ? 'semitono' : 'semitoni'}?`,
        subPrompt: 'Navigazione sulla scala cromatica',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `Da ${startLabel} ${up ? '+' : '-'}${step} semitoni porta esattamente su ${correct}.`,
        audioPrompt: {
          kind: 'interval',
          midiNotes: [60 + pc, 60 + pc + (up ? step : -step)],
          playbackStyle: 'melodic-up',
        },
        revealKeyboardMidi: [60 + pc, 60 + pc + (up ? step : -step)],
        keyboardAnswer: {
          expectedMidis: [60 + pc + (up ? step : -step)],
          matchByPitchClass: true,
          anchorMidi: 60 + pc,
          instruction: `Partendo dal tasto evidenziato (${startLabel}), tocca la nota a ${up ? '+' : '-'}${step} ${step === 1 ? 'semitono' : 'semitoni'}.`,
        },
        parMs: 4800,
      });
    }

    // 3. Semitone distance calculation
    const distancePairs: [number, number][] = [
      [0, 4], [4, 5], [11, 12], [2, 5], [5, 7], [7, 10], [3, 8], [1, 6], [6, 11], [9, 12],
    ];
    for (const [a, b] of distancePairs) {
      const dist = b - a;
      const noteA = CHROMATIC_NOTES[a % 12].sharpName;
      const noteB = CHROMATIC_NOTES[b % 12].sharpName;
      const correct = `${dist} ${dist === 1 ? 'semitono' : 'semitoni'}`;
      const choices = [1, 2, 3, 4, 5, 6].map((d) => `${d} ${d === 1 ? 'semitono' : 'semitoni'}`);
      const pick = pickDistractors(choices, correct, 3, rng);
      pool.push({
        id: `cro_dist_${a}_${b}`,
        signatureHash: `cromatica:quiz:dist:${a}:${b}`,
        topicId: 'scala-cromatica',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: 'distanza_semitoni',
        prompt: `Quanti semitoni separano ${noteA} da ${noteB} salendo?`,
        subPrompt: 'Calcolo cromatico',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `Salendo da ${noteA} a ${noteB} si percorrono ${correct}.`,
        audioPrompt: { kind: 'interval', midiNotes: [60 + a, 60 + b], playbackStyle: 'melodic-up' },
        revealKeyboardMidi: [60 + a, 60 + b],
        parMs: 5200,
      });
    }
  } else {
    // EAR TRAINING (Modulo 02 - Scala Cromatica): purely semitones, whole tones, octaves & chromatic vs natural patterns
    const roots = [58, 60, 62, 64, 65, 67, 69];
    const stepChoices =
      maxDiff === 1
        ? [
            { step: 0, label: 'Stessa nota (0 semitoni)' },
            { step: 1, label: 'Semitono (1 semitono)' },
            { step: 2, label: 'Tono intero (2 semitoni)' },
            { step: 12, label: 'Ottava (12 semitoni)' },
          ]
        : [
            { step: 0, label: 'Stessa nota (0 semitoni)' },
            { step: 1, label: 'Semitono (1 semitono)' },
            { step: 2, label: 'Tono intero (2 semitoni)' },
            { step: 3, label: 'Tre semitoni (1 tono + 1 semitono)' },
          ];
    const stepLabels = stepChoices.map((c) => c.label);

    for (const root of roots) {
      for (const sc of stepChoices) {
        if (maxDiff === 1 && sc.step === 0 && root % 2 === 1) continue;
        const pick = pickDistractors(stepLabels, sc.label, 3, rng);
        const dirUp = sc.step === 12 ? true : rng() > 0.35;
        const second = dirUp ? root + sc.step : root - sc.step;
        pool.push({
          id: `cro_ear_st_${root}_${sc.step}_${dirUp ? 'u' : 'd'}`,
          signatureHash: `cromatica:ear:step:${root}:${sc.step}:${dirUp ? 'u' : 'd'}`,
          topicId: 'scala-cromatica',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_${sc.step}st`,
          prompt: 'Ascolta le due note: quanto distano in semitoni?',
          subPrompt: `Ear Training · Distanza cromatica (${sc.step === 0 ? 'ripetizione' : dirUp ? 'ascendente' : 'discendente'})`,
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Tra ${midiToNoteName(root)} e ${midiToNoteName(second)} la distanza è: ${sc.label}.`,
          audioPrompt: { kind: 'interval', midiNotes: [root, second], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [root, second],
          parMs: 4800,
        });
      }

      // Chromatic vs natural stepwise motifs (only Lesson 01–02 terminology)
      const patternIdx = root % 4;
      const patternChoices = [
        {
          tag: 'ear_moto_crom_asc',
          label: 'Moto cromatico ascendente (solo semitoni)',
          notes: [root, root + 1, root + 2, root + 3, root + 4],
          desc: 'La sequenza sale procedendo per semitoni contigui (+1 ST a ogni nota).',
        },
        {
          tag: 'ear_moto_crom_desc',
          label: 'Moto cromatico discendente (solo semitoni)',
          notes: [root + 4, root + 3, root + 2, root + 1, root],
          desc: 'La sequenza scende procedendo per semitoni contigui (-1 ST a ogni nota).',
        },
        {
          tag: 'ear_note_naturali_vicine',
          label: 'Note naturali vicine (toni e semitoni)',
          notes: [60, 62, 64, 65, 67],
          desc: 'Suona note naturali contigue (Do–Re–Mi–Fa–Sol), alternando toni e semitoni.',
        },
        {
          tag: 'ear_oscillazione_st',
          label: 'Oscillazione di un semitono (avanti e indietro)',
          notes: [root, root + 1, root, root + 1, root],
          desc: 'Alterna avanti e indietro due tasti contigui distanti 1 solo semitono.',
        },
      ];
      const chosenPattern = patternChoices[patternIdx];
      const patPick = pickDistractors(
        patternChoices.map((p) => p.label),
        chosenPattern.label,
        3,
        rng,
      );
      pool.push({
        id: `cro_ear_run_${root}_${chosenPattern.tag}`,
        signatureHash: `cromatica:ear:run:${root}:${chosenPattern.tag}`,
        topicId: 'scala-cromatica',
        mode: 'ear',
        skillLevel: level,
        conceptTag: chosenPattern.tag,
        prompt: 'Ascolta il profilo melodico e riconosci il movimento delle note.',
        subPrompt: 'Ear Training · Moto cromatico e note vicine',
        options: patPick.options,
        correctIndex: patPick.correctIndex,
        explanation: chosenPattern.desc,
        audioPrompt: { kind: 'scale', midiNotes: chosenPattern.notes, playbackStyle: 'melodic-up', tempoBpm: 152 },
        revealKeyboardMidi: chosenPattern.notes,
        parMs: 4800,
      });
    }
  }

  return pool;
}

function generateScaleMaggioriPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const scales = MAJOR_SCALES.filter((s) => s.difficulty <= maxDiff);
  const degreeNames = ['1° (Tonica)', '2°', '3° (Mediante)', '4° (Sottodominante)', '5° (Dominante)', '6°', '7° (Sensibile)'];
  const allNoteNames = Array.from(new Set(MAJOR_SCALES.flatMap((s) => s.notes)));

  if (mode === 'quiz') {
    for (const sc of scales) {
      // 1. Key signature / accidentals
      const sigPick = pickDistractors(
        MAJOR_SCALES.map((s) => s.accidentals),
        sc.accidentals,
        3,
        rng,
      );
      pool.push({
        id: `maj_sig_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:sig:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `armatura_${sc.root}`,
        prompt: `Quali alterazioni caratterizzano la scala di ${sc.root} Maggiore (${sc.italianRoot})?`,
        subPrompt: 'Armatura di chiave · Formula T–T–S–T–T–T–S',
        options: sigPick.options,
        correctIndex: sigPick.correctIndex,
        explanation: `La scala di ${sc.root} Maggiore è [${sc.notes.join(' · ')}] e ha: ${sc.accidentals}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: [0, 2, 4, 5, 7, 9, 11, 12].map((o) => sc.rootMidi + o),
          playbackStyle: 'melodic-up',
          tempoBpm: 132,
        },
        revealKeyboardMidi: [0, 2, 4, 5, 7, 9, 11].map((o) => sc.rootMidi + o),
        parMs: 5500,
      });

      // 2. Find specific degree in major scale
      const targetDegrees = maxDiff === 1 ? [2, 4, 6] : [1, 2, 3, 4, 5, 6];
      for (const degIdx of targetDegrees) {
        const correct = sc.notes[degIdx];
        const pick = pickDistractors(allNoteNames, correct, 3, rng);
        pool.push({
          id: `maj_deg_${sc.root}_${degIdx + 1}`,
          signatureHash: `scale-maggiori:quiz:deg:${sc.root}:${degIdx + 1}`,
          topicId: 'scale-maggiori',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `grado_${degIdx + 1}_maj`,
          prompt: `Qual è il ${degreeNames[degIdx]} grado della scala di ${sc.root} Maggiore?`,
          subPrompt: 'Costruzione gradi scala maggiore',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `In ${sc.root} Maggiore (${sc.notes.join(' - ')}), il ${degIdx + 1}° grado è ${correct}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: [0, 2, 4, 5, 7, 9, 11, 12].slice(0, degIdx + 1).map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 145,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + [0, 2, 4, 5, 7, 9, 11][degIdx]],
          keyboardAnswer: {
            expectedMidis: [sc.rootMidi + [0, 2, 4, 5, 7, 9, 11][degIdx]],
            matchByPitchClass: true,
            anchorMidi: sc.rootMidi,
            instruction: `Con la tonica ${sc.root} evidenziata, tocca il ${degIdx + 1}° grado della scala maggiore.`,
          },
          parMs: 5600,
        });
      }

      // 3. Identify scale from notes
      const scalePick = pickDistractors(
        MAJOR_SCALES.map((s) => `${s.root} Maggiore`),
        `${sc.root} Maggiore`,
        3,
        rng,
      );
      pool.push({
        id: `maj_id_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:id:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `riconoscimento_${sc.root}`,
        prompt: `Quale scala maggiore è formata da: ${sc.notes.join(' · ')}?`,
        subPrompt: 'Riconoscimento tonalità',
        options: scalePick.options,
        correctIndex: scalePick.correctIndex,
        explanation: `La sequenza parte dalla tonica ${sc.root} seguendo T–T–S–T–T–T–S: è ${sc.root} Maggiore.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: [0, 2, 4, 5, 7, 9, 11, 12].map((o) => sc.rootMidi + o),
          playbackStyle: 'melodic-up',
          tempoBpm: 132,
        },
        revealKeyboardMidi: [0, 2, 4, 5, 7, 9, 11].map((o) => sc.rootMidi + o),
        parMs: 4800,
      });
    }
  } else {
    // EAR TRAINING (Modulo 03 - Scale Maggiori): strictly T-T-S-T-T-T-S integrity & major scale degrees (no unstudied modes or minor scale!)
    const scaleVerificationTemplates = [
      {
        name: 'Scala Maggiore corretta (T–T–S–T–T–T–S)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_corretta',
        detail: 'Rispetta esattamente la sequenza T–T–S–T–T–T–S.',
      },
      {
        name: 'Errore sul 3° grado (3° abbassato di 1 ST)',
        offsets: [0, 2, 3, 5, 7, 9, 11, 12],
        tag: 'ear_maj_err3',
        detail: 'Il 3° grado è stato abbassato di un semitono rompendo il carattere maggiore.',
      },
      {
        name: 'Errore sul 7° grado (manca la sensibile)',
        offsets: [0, 2, 4, 5, 7, 9, 10, 12],
        tag: 'ear_maj_err7',
        detail: 'Il 7° grado è abbassato di un semitono e perde la spinta della sensibile verso la tonica.',
      },
      {
        name: 'Scala Cromatica (solo semitoni, Modulo 02)',
        offsets: [0, 1, 2, 3, 4, 5, 6, 7],
        tag: 'ear_maj_cromatica',
        detail: 'Procede esclusivamente per semitoni (scala cromatica) invece di T–T–S–T–T–T–S.',
      },
    ];
    const allVerifyNames = scaleVerificationTemplates.map((t) => t.name);

    const stopDegreeTemplates = [
      {
        name: '3° grado (Mediante)',
        offsets: [0, 2, 4],
        tag: 'ear_maj_stop3',
        detail: 'La scala sale sui primi 3 gradi e si ferma sulla Mediante (3° grado).',
      },
      {
        name: '5° grado (Dominante)',
        offsets: [0, 2, 4, 5, 7],
        tag: 'ear_maj_stop5',
        detail: 'La scala si ferma sul 5° grado (Dominante).',
      },
      {
        name: '7° grado (Sensibile sospesa)',
        offsets: [0, 2, 4, 5, 7, 9, 11],
        tag: 'ear_maj_stop7',
        detail: 'La scala si arresta sulla Sensibile (7° grado), un semitono prima di risolvere.',
      },
      {
        name: '8° grado (Ottava · Tonica raggiunta)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_stop8',
        detail: 'La scala completa tutti i gradi fino alla risoluzione sull’8° grado (Tonica).',
      },
    ];
    const allStopNames = stopDegreeTemplates.map((s) => s.name);

    const earScales = scales.slice(0, 6);
    for (const sc of earScales) {
      for (const tpl of scaleVerificationTemplates) {
        const shuffled = deterministicShuffle(allVerifyNames, rng);
        pool.push({
          id: `maj_ear_${sc.root}_${tpl.tag}`,
          signatureHash: `scale-maggiori:ear:verify:${sc.root}:${tpl.tag}`,
          topicId: 'scale-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${tpl.tag}_${sc.root}`,
          prompt: `Ascolta la sequenza dalla tonica ${sc.root}: rispetta la formula T–T–S–T–T–T–S della Scala Maggiore?`,
          subPrompt: `Ear Training · Verifica formula Scala Maggiore (${sc.root})`,
          options: shuffled,
          correctIndex: shuffled.indexOf(tpl.name),
          explanation: `${tpl.name} su ${sc.root}: ${tpl.detail}`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: tpl.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 132,
          },
          revealKeyboardMidi: tpl.offsets.slice(0, 7).map((o) => sc.rootMidi + o),
          parMs: 6000,
        });
      }

      for (const st of stopDegreeTemplates) {
        const shuffled = deterministicShuffle(allStopNames, rng);
        pool.push({
          id: `maj_ear_stop_${sc.root}_${st.tag}`,
          signatureHash: `scale-maggiori:ear:stop:${sc.root}:${st.tag}`,
          topicId: 'scale-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${st.tag}_${sc.root}`,
          prompt: `Ascolta la scala di ${sc.root} Maggiore partire dalla tonica: su quale grado si ferma?`,
          subPrompt: `Ear Training · Gradi della Scala Maggiore`,
          options: shuffled,
          correctIndex: shuffled.indexOf(st.name),
          explanation: `${st.detail} (Scala di ${sc.root} Maggiore).`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: st.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 136,
          },
          revealKeyboardMidi: st.offsets.map((o) => sc.rootMidi + o),
          parMs: 5600,
        });
      }
    }
  }

  return pool;
}

function generateScalaMinorePool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const scales = NATURAL_MINOR_SCALES.filter((s) => s.difficulty <= maxDiff);
  const allNotes = Array.from(new Set(NATURAL_MINOR_SCALES.flatMap((s) => s.notes)));

  if (mode === 'quiz') {
    for (const sc of scales) {
      // 1. Relative major
      const relPick = pickDistractors(
        NATURAL_MINOR_SCALES.map((s) => `${s.relativeMajor} Maggiore`),
        `${sc.relativeMajor} Maggiore`,
        3,
        rng,
      );
      pool.push({
        id: `min_rel_${sc.root}`,
        signatureHash: `minore:quiz:rel:${sc.root}`,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `relativa_${sc.root}`,
        prompt: `Qual è la tonalità relativa maggiore di ${sc.root} (${sc.italianRoot})?`,
        subPrompt: 'Relazione +3 semitoni · Stessa armatura',
        options: relPick.options,
        correctIndex: relPick.correctIndex,
        explanation: `Salendo di 3 semitoni da ${sc.root} si trova ${sc.relativeMajor} Maggiore (${sc.accidentals}).`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: [0, 2, 3, 5, 7, 8, 10, 12].map((o) => sc.rootMidi + o),
          playbackStyle: 'melodic-up',
          tempoBpm: 126,
        },
        revealKeyboardMidi: [0, 2, 3, 5, 7, 8, 10].map((o) => sc.rootMidi + o),
        parMs: 5200,
      });

      // 2. Characteristic minor degrees (3rd, 6th, 7th)
      for (const degIdx of [2, 5, 6]) {
        const correct = sc.notes[degIdx];
        const pick = pickDistractors(allNotes, correct, 3, rng);
        const degName = degIdx === 2 ? '3° grado (b3)' : degIdx === 5 ? '6° grado (b6)' : '7° grado (b7)';
        pool.push({
          id: `min_deg_${sc.root}_${degIdx + 1}`,
          signatureHash: `minore:quiz:deg:${sc.root}:${degIdx + 1}`,
          topicId: 'scala-minore-naturale',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `grado_min_${degIdx + 1}`,
          prompt: `Qual è il ${degName} della scala di ${sc.italianRoot} naturale?`,
          subPrompt: 'Formula T–S–T–T–S–T–T',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `La scala di ${sc.italianRoot} naturale è [${sc.notes.join(' · ')}]: il ${degIdx + 1}° grado è ${correct}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: [0, 2, 3, 5, 7, 8, 10, 12].slice(0, degIdx + 1).map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 138,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + [0, 2, 3, 5, 7, 8, 10][degIdx]],
          keyboardAnswer: {
            expectedMidis: [sc.rootMidi + [0, 2, 3, 5, 7, 8, 10][degIdx]],
            matchByPitchClass: true,
            anchorMidi: sc.rootMidi,
            instruction: `Con la tonica ${sc.root.replace('m', '')} evidenziata, tocca il ${degIdx + 1}° grado della scala minore naturale.`,
          },
          parMs: 5600,
        });
      }

      // 3. Accidentals
      const accPick = pickDistractors(
        NATURAL_MINOR_SCALES.map((s) => s.accidentals),
        sc.accidentals,
        3,
        rng,
      );
      pool.push({
        id: `min_acc_${sc.root}`,
        signatureHash: `minore:quiz:acc:${sc.root}`,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `armatura_min_${sc.root}`,
        prompt: `Quale armatura di chiave appartiene a ${sc.italianRoot} naturale?`,
        subPrompt: 'Armatura condivisa con la relativa maggiore',
        options: accPick.options,
        correctIndex: accPick.correctIndex,
        explanation: `${sc.italianRoot} condivide l’armatura di ${sc.relativeMajor} Maggiore: ${sc.accidentals}.`,
        revealKeyboardMidi: [0, 2, 3, 5, 7, 8, 10].map((o) => sc.rootMidi + o),
        parMs: 5400,
      });
    }
  } else {
    // EAR TRAINING (Modulo 04 - Minore Naturale): strictly Natural Minor vs Major (studied in Mod 03) + b3/5/b6/b7 characteristic stops
    const flavors = [
      {
        name: 'Scala Minore Naturale (ascendente)',
        offsets: [0, 2, 3, 5, 7, 8, 10, 12],
        tag: 'ear_min_asc',
      },
      {
        name: 'Scala Minore Naturale (discendente)',
        offsets: [12, 10, 8, 7, 5, 3, 2, 0],
        tag: 'ear_min_desc',
      },
      {
        name: 'Scala Maggiore (ascendente)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_asc',
      },
      {
        name: 'Scala Maggiore (discendente)',
        offsets: [12, 11, 9, 7, 5, 4, 2, 0],
        tag: 'ear_maj_desc',
      },
    ];
    const allFlavorNames = flavors.map((x) => x.name);

    const minorStops = [
      {
        name: '3° grado minore (b3)',
        offsets: [0, 2, 3],
        tag: 'ear_min_stop_b3',
        desc: 'Si arresta sul 3° grado abbassato (b3), il tratto distintivo della scala minore.',
      },
      {
        name: '5° grado (Dominante)',
        offsets: [0, 2, 3, 5, 7],
        tag: 'ear_min_stop_5',
        desc: 'Raggiunge stabilmente il 5° grado della scala minore naturale.',
      },
      {
        name: '6° grado minore (b6)',
        offsets: [0, 2, 3, 5, 7, 8],
        tag: 'ear_min_stop_b6',
        desc: 'Si ferma sul 6° grado minore (b6), a un semitono sopra il 5° grado.',
      },
      {
        name: '7° grado minore (b7)',
        offsets: [0, 2, 3, 5, 7, 8, 10],
        tag: 'ear_min_stop_b7',
        desc: 'Si ferma sul 7° grado minore (b7), distante un tono intero dall’ottava.',
      },
    ];
    const allStopNames = minorStops.map((s) => s.name);

    const earMinorScales = scales.slice(0, 6);
    for (const sc of earMinorScales) {
      for (const fl of flavors) {
        const shuffled = deterministicShuffle(allFlavorNames, rng);
        pool.push({
          id: `min_ear_${sc.root}_${fl.tag}`,
          signatureHash: `minore:ear:${sc.root}:${fl.tag}`,
          topicId: 'scala-minore-naturale',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${fl.tag}_${sc.root}`,
          prompt: 'Ascolta la scala e distingui tra Minore Naturale e Maggiore (e la direzione).',
          subPrompt: `Ear Training · Confronto Minore Naturale / Maggiore`,
          options: shuffled,
          correctIndex: shuffled.indexOf(fl.name),
          explanation: `La sequenza era ${fl.name} sulla tonica ${sc.root.replace('m', '')}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: fl.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 126,
          },
          revealKeyboardMidi: [0, 2, 3, 5, 7, 8, 10].map((o) => sc.rootMidi + o),
          parMs: 6000,
        });
      }

      for (const st of minorStops) {
        const shuffled = deterministicShuffle(allStopNames, rng);
        pool.push({
          id: `min_ear_stop_${sc.root}_${st.tag}`,
          signatureHash: `minore:ear:stop:${sc.root}:${st.tag}`,
          topicId: 'scala-minore-naturale',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${st.tag}_${sc.root}`,
          prompt: `Ascolta il frammento di ${sc.italianRoot} naturale: su quale grado caratteristico si ferma?`,
          subPrompt: `Ear Training · Gradi caratteristici b3, b6, b7`,
          options: shuffled,
          correctIndex: shuffled.indexOf(st.name),
          explanation: `${st.desc} (${sc.italianRoot} naturale).`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: st.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 132,
          },
          revealKeyboardMidi: st.offsets.map((o) => sc.rootMidi + o),
          parMs: 5800,
        });
      }
    }
  }

  return pool;
}

function generateIntervalliPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const allowed = INTERVALS.filter((i) => i.difficulty <= maxDiff);
  const roots = [60, 62, 64, 65, 67, 69, 58, 63];

  if (mode === 'quiz') {
    for (const iv of allowed) {
      // 1. Semitones -> Interval name
      const namePick = pickDistractors(
        allowed.map((x) => `${x.italianName} (${x.shortName})`),
        `${iv.italianName} (${iv.shortName})`,
        3,
        rng,
      );
      pool.push({
        id: `int_st_${iv.semitones}`,
        signatureHash: `intervalli:quiz:st2name:${iv.semitones}`,
        topicId: 'intervalli',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `intervallo_${iv.shortName}`,
        prompt: `Quale intervallo misura esattamente ${iv.semitones} ${iv.semitones === 1 ? 'semitono' : 'semitoni'}?`,
        subPrompt: 'Classificazione teorica degli intervalli',
        options: namePick.options,
        correctIndex: namePick.correctIndex,
        explanation: `${iv.italianName} (${iv.shortName}) misura ${iv.semitones} semitoni — ${iv.referenceHint}.`,
        audioPrompt: { kind: 'interval', midiNotes: [60, 60 + iv.semitones], playbackStyle: 'melodic-up' },
        revealKeyboardMidi: [60, 60 + iv.semitones],
        keyboardAnswer: {
          expectedMidis: [60, 60 + iv.semitones],
          matchByPitchClass: false,
          anchorMidi: 60,
          instruction: `Costruisci l’intervallo di ${iv.semitones} ${iv.semitones === 1 ? 'semitono' : 'semitoni'} selezionando C4 e la nota superiore.`,
        },
        parMs: 4500,
      });

      // 2. Identify interval between two concrete notes
      for (const rootMidi of roots.slice(0, 4)) {
        const targetMidi = rootMidi + iv.semitones;
        const rootName = midiToNoteName(rootMidi, false).replace(/\d/, '');
        const preferFlatTarget =
          iv.semitones === 1 || iv.semitones === 3 || iv.semitones === 8 || iv.semitones === 10;
        const targetName = midiToNoteName(targetMidi, preferFlatTarget).replace(/\d/, '');
        const pick = pickDistractors(
          allowed.map((x) => `${x.italianName} (${x.shortName})`),
          `${iv.italianName} (${iv.shortName})`,
          3,
          rng,
        );
        pool.push({
          id: `int_pair_${rootMidi}_${iv.semitones}`,
          signatureHash: `intervalli:quiz:pair:${rootMidi}:${iv.semitones}`,
          topicId: 'intervalli',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `intervallo_${iv.shortName}`,
          prompt: `Quale intervallo ascendente separa ${rootName} da ${targetName}?`,
          subPrompt: 'Calcolo intervallare tra due note',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Da ${rootName} a ${targetName} ci sono ${iv.semitones} semitoni: ${iv.italianName} (${iv.shortName}).`,
          audioPrompt: { kind: 'interval', midiNotes: [rootMidi, targetMidi], playbackStyle: 'melodic-up' },
          visualHint: { kind: 'keyboard', midiNotes: [rootMidi, targetMidi], highlightRootMidi: rootMidi },
          revealKeyboardMidi: [rootMidi, targetMidi],
          parMs: 5600,
        });
      }
    }
  } else {
    // EAR TRAINING: Ascending, descending, and harmonic intervals
    const styles: ('melodic-up' | 'melodic-down' | 'harmonic')[] =
      maxDiff === 1
        ? ['melodic-up']
        : maxDiff === 2
          ? ['melodic-up', 'harmonic']
          : ['melodic-up', 'melodic-down', 'harmonic'];

    const rootsPerInterval = maxDiff === 1 ? 2 : 1;
    for (const iv of allowed) {
      for (const style of styles) {
        const shuffledRoots = deterministicShuffle(roots, rng).slice(0, rootsPerInterval);
        for (const rootMidi of shuffledRoots) {
          const targetMidi = rootMidi + iv.semitones;
          const midiNotes = style === 'melodic-down' ? [targetMidi, rootMidi] : [rootMidi, targetMidi];
          const styleLabel =
            style === 'melodic-up'
              ? 'Melodico ascendente'
              : style === 'melodic-down'
                ? 'Melodico discendente'
                : 'Armonico (simultaneo)';
          const pick = pickDistractors(
            allowed.map((x) => `${x.italianName} (${x.shortName})`),
            `${iv.italianName} (${iv.shortName})`,
            3,
            rng,
          );
          pool.push({
            id: `int_ear_${iv.semitones}_${style}_${rootMidi}`,
            signatureHash: `intervalli:ear:${style}:${rootMidi}:${iv.semitones}`,
            topicId: 'intervalli',
            mode: 'ear',
            skillLevel: level,
            conceptTag: `ear_int_${iv.shortName}`,
            prompt: 'Ascolta l’intervallo e riconoscine la qualità e l’ampiezza.',
            subPrompt: `Ear Training · ${styleLabel}`,
            options: pick.options,
            correctIndex: pick.correctIndex,
            explanation: `Era una ${iv.italianName} (${iv.semitones} semitoni) — ${iv.referenceHint}.`,
            audioPrompt: { kind: 'interval', midiNotes, playbackStyle: style },
            revealKeyboardMidi: [rootMidi, targetMidi],
            parMs: 5800,
          });
        }
      }
    }
  }

  return pool;
}

function generateTriadiPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const triads = CONCRETE_TRIADS.filter((t) => t.difficulty <= maxDiff);
  const qualityNames = TRIAD_TYPES.map((t) => t.italianName);

  if (mode === 'quiz') {
    for (const tr of triads) {
      const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
      const chordMidis = def.semitones.map((o) => tr.rootMidi + o);

      // 1. Identify triad quality from notes
      const qPick = pickDistractors(qualityNames, def.italianName, 3, rng);
      pool.push({
        id: `tri_id_${tr.symbol}`,
        signatureHash: `triadi:quiz:notes2qual:${tr.symbol}`,
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `triade_${tr.quality}`,
        prompt: `Quale tipo di triade formano le note ${tr.notes.join(' · ')}?`,
        subPrompt: `Fondamentale: ${tr.root}`,
        options: qPick.options,
        correctIndex: qPick.correctIndex,
        explanation: `${tr.notes.join(' – ')} è ${tr.symbol} (${def.italianName}): ${def.structureLabel}.`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'arpeggio' },
        visualHint: { kind: 'keyboard', midiNotes: chordMidis, highlightRootMidi: tr.rootMidi },
        revealKeyboardMidi: chordMidis,
        parMs: 5600,
      });

      // 2. Build triad from symbol
      const sameRootTriads = CONCRETE_TRIADS.filter((x) => x.root === tr.root).map((x) => x.notes.join(' · '));
      const extraDistractors = CONCRETE_TRIADS.filter((x) => x.root !== tr.root).map((x) => x.notes.join(' · '));
      const bPick = pickDistractors([...sameRootTriads, ...extraDistractors], tr.notes.join(' · '), 3, rng);
      pool.push({
        id: `tri_build_${tr.symbol}`,
        signatureHash: `triadi:quiz:build:${tr.symbol}`,
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_${tr.quality}`,
        prompt: `Quali note compongono la triade ${tr.symbol} (${def.italianName} di ${tr.root})?`,
        subPrompt: 'Costruzione Fondamentale · 3ª · 5ª',
        options: bPick.options,
        correctIndex: bPick.correctIndex,
        explanation: `${tr.symbol} si costruisce con ${def.structureLabel}: ${tr.notes.join(' · ')}.`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'harmonic' },
        revealKeyboardMidi: chordMidis,
        keyboardAnswer: {
          expectedMidis: chordMidis,
          matchByPitchClass: true,
          anchorMidi: tr.rootMidi,
          instruction: `Costruisci la triade ${tr.symbol} selezionando tutte e 3 le note sulla tastiera.`,
        },
        parMs: 5800,
      });
    }
  } else {
    // EAR TRAINING: Major, Minor, Augmented, Diminished (arpeggio & harmonic)
    const styles: ('arpeggio' | 'harmonic')[] = maxDiff === 1 ? ['arpeggio'] : ['arpeggio', 'harmonic'];
    for (const tr of triads) {
      const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
      const chordMidis = def.semitones.map((o) => tr.rootMidi + o);
      for (const style of styles) {
        const qPick = pickDistractors(qualityNames, def.italianName, 3, rng);
        pool.push({
          id: `tri_ear_${tr.symbol}_${style}`,
          signatureHash: `triadi:ear:${style}:${tr.symbol}`,
          topicId: 'triadi',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_triade_${tr.quality}`,
          prompt: 'Ascolta l’accordo e identifica la qualità della triade.',
          subPrompt: `Ear Training · ${style === 'arpeggio' ? 'Arpeggio + Accordo' : 'Blocco armonico simultaneo'}`,
          options: qPick.options,
          correctIndex: qPick.correctIndex,
          explanation: `Era una ${def.italianName} (${tr.symbol}: ${tr.notes.join('–')}) — carattere: ${def.character}.`,
          audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: style },
          revealKeyboardMidi: chordMidis,
          parMs: 5800,
        });
      }
    }
  }

  return pool;
}

function generateRivoltiPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const baseTriads = CONCRETE_TRIADS.filter(
    (t) =>
      t.difficulty <= maxDiff &&
      (maxDiff === 1 ? t.quality === 'major' || t.quality === 'minor' : true),
  ).slice(0, maxDiff === 1 ? 8 : 14);

  const inversionSpecs = [
    {
      invIdx: 0 as const,
      label: 'Stato fondamentale',
      shortCode: 'root',
      bassRole: 'Fondamentale (1ª)',
    },
    {
      invIdx: 1 as const,
      label: '1° Rivolto (6)',
      shortCode: 'inv1',
      bassRole: 'Terza (3ª)',
    },
    {
      invIdx: 2 as const,
      label: '2° Rivolto (6/4)',
      shortCode: 'inv2',
      bassRole: 'Quinta (5ª)',
    },
  ];

  const allInvLabels = inversionSpecs.map((x) => x.label);

  for (const tr of baseTriads) {
    const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
    const rootMidis = def.semitones.map((o) => tr.rootMidi + o);

    for (const inv of inversionSpecs) {
      let voicedMidis: number[];
      let orderedNotes: string[];
      if (inv.invIdx === 0) {
        voicedMidis = [rootMidis[0], rootMidis[1], rootMidis[2]];
        orderedNotes = [tr.notes[0], tr.notes[1], tr.notes[2]];
      } else if (inv.invIdx === 1) {
        voicedMidis = [rootMidis[1], rootMidis[2], rootMidis[0] + 12];
        orderedNotes = [tr.notes[1], tr.notes[2], tr.notes[0]];
      } else {
        voicedMidis = [rootMidis[2] - 12, rootMidis[0], rootMidis[1]];
        orderedNotes = [tr.notes[2], tr.notes[0], tr.notes[1]];
      }

      const slashSymbol = inv.invIdx === 0 ? tr.symbol : `${tr.symbol}/${orderedNotes[0]}`;

      if (mode === 'quiz') {
        // 1. Identify inversion from bass-to-top note order (only triad terminology, no future 7th-chord terms)
        const invPick = pickDistractors(
          [...allInvLabels, 'Triade incompleta (senza 3ª)'],
          inv.label,
          3,
          rng,
        );
        pool.push({
          id: `riv_id_${tr.symbol}_${inv.shortCode}`,
          signatureHash: `rivolti:quiz:id:${tr.symbol}:${inv.shortCode}`,
          topicId: 'rivolti-triadi',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `rivolto_${inv.shortCode}_${tr.quality}`,
          prompt: `La triade ${tr.symbol} suona dal basso verso l’alto come ${orderedNotes.join(' · ')}: in quale posizione si trova?`,
          subPrompt: `Sigla slash: ${slashSymbol}`,
          options: invPick.options,
          correctIndex: invPick.correctIndex,
          explanation: `Con ${orderedNotes[0]} al basso (${inv.bassRole}), ${tr.symbol} è in ${inv.label} (${slashSymbol}).`,
          audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: 'arpeggio' },
          visualHint: { kind: 'keyboard', midiNotes: voicedMidis, highlightRootMidi: voicedMidis[0] },
          revealKeyboardMidi: voicedMidis,
          parMs: 5600,
        });

        // 2. Which note is in the bass for a given inversion (also keyboard-buildable!)
        if (inv.invIdx > 0) {
          const bassNote = orderedNotes[0];
          const bassPick = pickDistractors(
            [...tr.notes, CHROMATIC_NOTES[(tr.rootMidi + 2) % 12].sharpName],
            bassNote,
            3,
            rng,
          );
          pool.push({
            id: `riv_bass_${tr.symbol}_${inv.shortCode}`,
            signatureHash: `rivolti:quiz:bass:${tr.symbol}:${inv.shortCode}`,
            topicId: 'rivolti-triadi',
            mode: 'quiz',
            skillLevel: level,
            conceptTag: `basso_${inv.shortCode}_${tr.root}`,
            prompt: `Quale nota si trova al basso nella triade ${tr.symbol} in ${inv.label}?`,
            subPrompt: 'Costruzione rivolti e notazione slash',
            options: bassPick.options,
            correctIndex: bassPick.correctIndex,
            explanation: `In ${inv.label}, al basso va la ${inv.bassRole}: per ${tr.symbol} (${tr.notes.join('–')}) è ${bassNote} (${slashSymbol}).`,
            audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: 'arpeggio' },
            revealKeyboardMidi: voicedMidis,
            keyboardAnswer: {
              expectedMidis: voicedMidis,
              matchByPitchClass: true,
              requireExactBass: true,
              anchorMidi: voicedMidis[0],
              instruction: `Costruisci ${slashSymbol} sulla tastiera mettendo ${bassNote} come nota più grave.`,
            },
            parMs: 5800,
          });
        }
      } else {
        // EAR TRAINING: Distinguish Root Position vs 1st Inversion vs 2nd Inversion
        const earPick = pickDistractors(
          [...allInvLabels, 'Triade senza 3ª (solo 1ª e 5ª)'],
          inv.label,
          3,
          rng,
        );
        const style = maxDiff >= 2 && inv.invIdx % 2 === 1 ? 'harmonic' : 'arpeggio';
        pool.push({
          id: `riv_ear_${tr.symbol}_${inv.shortCode}_${style}`,
          signatureHash: `rivolti:ear:${style}:${tr.symbol}:${inv.shortCode}`,
          topicId: 'rivolti-triadi',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_rivolto_${inv.shortCode}_${tr.root}`,
          prompt: 'Ascolta la nota più grave e il colore dell’accordo: in quale rivolto è questa triade?',
          subPrompt: `Ear Training · ${tr.quality === 'major' ? 'Triade Maggiore' : 'Triade Minore'} (${style === 'arpeggio' ? 'Arpeggio' : 'Armonico'})`,
          options: earPick.options,
          correctIndex: earPick.correctIndex,
          explanation: `Era ${slashSymbol} (${orderedNotes.join('–')}): ${inv.label} con ${inv.bassRole} al basso.`,
          audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: style },
          revealKeyboardMidi: voicedMidis,
          parMs: 6000,
        });
      }
    }
  }

  return pool;
}

function generateSettimePool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const allowedTypes = SEVENTH_TYPES.filter((t) => t.difficulty <= maxDiff);
  const allowedChords = CONCRETE_SEVENTHS.filter((c) => c.difficulty <= maxDiff);
  const allQualityNames = SEVENTH_TYPES.map((t) => t.italianName);

  if (mode === 'quiz') {
    for (const ch of allowedChords) {
      const def = SEVENTH_TYPES.find((t) => t.quality === ch.quality)!;
      const chordMidis = def.semitones.map((o) => ch.rootMidi + o);

      // 1. Identify 7th chord quality from notes
      const qPick = pickDistractors(allQualityNames, def.italianName, 3, rng);
      pool.push({
        id: `sev_id_${ch.symbol}`,
        signatureHash: `settime:quiz:notes2qual:${ch.symbol}`,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `settima_${ch.quality}_${ch.root}`,
        prompt: `Quale accordo di settima formano le note ${ch.notes.join(' · ')}?`,
        subPrompt: `Quadriade su fondamentale ${ch.root}`,
        options: qPick.options,
        correctIndex: qPick.correctIndex,
        explanation: `${ch.notes.join(' – ')} è ${ch.symbol} (${def.italianName}): ${def.structureLabel}.`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'arpeggio' },
        visualHint: { kind: 'keyboard', midiNotes: chordMidis, highlightRootMidi: ch.rootMidi },
        revealKeyboardMidi: chordMidis,
        parMs: 6000,
      });

      // 2. Build 7th chord notes (supports Interactive Keyboard Answer!)
      const sameRoot = CONCRETE_SEVENTHS.filter((x) => x.root === ch.root).map((x) => x.notes.join(' · '));
      const others = CONCRETE_SEVENTHS.filter((x) => x.root !== ch.root).map((x) => x.notes.join(' · '));
      const bPick = pickDistractors([...sameRoot, ...others], ch.notes.join(' · '), 3, rng);
      pool.push({
        id: `sev_build_${ch.symbol}`,
        signatureHash: `settime:quiz:build:${ch.symbol}`,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_settima_${ch.quality}_${ch.root}`,
        prompt: `Quali 4 note compongono l’accordo ${ch.symbol} (${def.italianName})?`,
        subPrompt: 'Fondamentale · 3ª · 5ª · 7ª',
        options: bPick.options,
        correctIndex: bPick.correctIndex,
        explanation: `${ch.symbol} si ottiene con ${def.structureLabel}: ${ch.notes.join(' · ')}.`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'harmonic' },
        revealKeyboardMidi: chordMidis,
        keyboardAnswer: {
          expectedMidis: chordMidis,
          matchByPitchClass: true,
          anchorMidi: ch.rootMidi,
          instruction: `Costruisci la quadriade ${ch.symbol} selezionando tutte e 4 le note sulla tastiera.`,
        },
        parMs: 6400,
      });
    }

    // 3. Circle of Fifths questions (dominant V7 -> I & key signatures)
    const circleEntries = CIRCLE_OF_FIFTHS.filter((c) => c.difficulty <= maxDiff);
    for (const entry of circleEntries) {
      const domPick = pickDistractors(
        CIRCLE_OF_FIFTHS.map((c) => `${c.major} Maggiore`),
        `${entry.dominantOf} Maggiore`,
        3,
        rng,
      );
      pool.push({
        id: `cof_dom_${entry.major}`,
        signatureHash: `settime:quiz:cof_dom:${entry.major}`,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `circolo_v7_${entry.major}`,
        prompt: `Nel Circolo delle Quinte, su quale tonica risolve naturalmente la dominante ${entry.major}7 (cadenza V7 → I)?`,
        subPrompt: 'Circolo delle Quinte · Moto di quinta discendente',
        options: domPick.options,
        correctIndex: domPick.correctIndex,
        explanation: `${entry.major}7 è il V7 di ${entry.dominantOf} Maggiore (una quinta giusta sotto ${entry.major}).`,
        parMs: 5200,
      });
    }
  } else {
    // EAR TRAINING: Identify 7th chord qualities
    const styles: ('arpeggio' | 'harmonic')[] = maxDiff === 1 ? ['arpeggio'] : ['arpeggio', 'harmonic'];
    const earNames = allowedTypes.length >= 4 ? allowedTypes.map((t) => t.italianName) : allQualityNames;
    for (const ch of allowedChords) {
      const def = SEVENTH_TYPES.find((t) => t.quality === ch.quality)!;
      const chordMidis = def.semitones.map((o) => ch.rootMidi + o);
      for (const style of styles) {
        const qPick = pickDistractors(earNames, def.italianName, 3, rng);
        pool.push({
          id: `sev_ear_${ch.symbol}_${style}`,
          signatureHash: `settime:ear:${style}:${ch.symbol}`,
          topicId: 'accordi-settima',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_settima_${ch.quality}_${ch.root}`,
          prompt: 'Ascolta la quadriade e riconosci la qualità dell’accordo di settima.',
          subPrompt: `Ear Training · ${style === 'arpeggio' ? 'Arpeggio + Accordo' : 'Blocco armonico simultaneo'}`,
          options: qPick.options,
          correctIndex: qPick.correctIndex,
          explanation: `Era ${ch.symbol} (${def.italianName}: ${ch.notes.join('–')}) — carattere: ${def.character}.`,
          audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: style },
          revealKeyboardMidi: chordMidis,
          parMs: 6200,
        });
      }
    }
  }

  return pool;
}

export interface SequenceGenerationRequest {
  topicId: TopicId;
  mode: PracticeMode;
  skillLevel: SkillLevel;
  count: number;
  seed: number;
  recentHashes?: string[];
  weakConcepts?: string[];
}

/**
 * Deterministic sequence generator optimizing retention without repeating
 * recently seen question signatures.
 */
export function generateDeterministicSequence(req: SequenceGenerationRequest): MusicQuestion[] {
  const seedKey = hashString(`${req.seed}:${req.topicId}:${req.mode}:${req.skillLevel}`);
  const rng = createSeededRng(seedKey);

  let pool: MusicQuestion[];
  switch (req.topicId) {
    case 'notazione':
      pool = generateNotazionePool(req.mode, req.skillLevel, rng);
      break;
    case 'scala-cromatica':
      pool = generateCromaticaPool(req.mode, req.skillLevel, rng);
      break;
    case 'scale-maggiori':
      pool = generateScaleMaggioriPool(req.mode, req.skillLevel, rng);
      break;
    case 'scala-minore-naturale':
      pool = generateScalaMinorePool(req.mode, req.skillLevel, rng);
      break;
    case 'intervalli':
      pool = generateIntervalliPool(req.mode, req.skillLevel, rng);
      break;
    case 'triadi':
      pool = generateTriadiPool(req.mode, req.skillLevel, rng);
      break;
    case 'rivolti-triadi':
      pool = generateRivoltiPool(req.mode, req.skillLevel, rng);
      break;
    case 'accordi-settima':
      pool = generateSettimePool(req.mode, req.skillLevel, rng);
      break;
  }

  const recentSet = new Set(req.recentHashes ?? []);
  const weakSet = new Set(req.weakConcepts ?? []);

  // Deterministic scoring: strictly prioritize fresh (non-recent) items & weak concepts
  const scored = pool.map((q) => {
    const isFresh = !recentSet.has(q.signatureHash);
    const isWeak = weakSet.has(q.conceptTag);
    const jitter = rng() * 25;
    const priority = (isFresh ? 1000 : 0) + (isWeak ? 120 : 0) + jitter;
    return { q, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);

  // Interleave so consecutive questions never test the exact same conceptTag
  const selected: MusicQuestion[] = [];
  const remaining = scored.map((s) => s.q);
  const targetCount = Math.min(Math.max(1, req.count), remaining.length);

  while (selected.length < targetCount && remaining.length > 0) {
    const lastTag = selected.length > 0 ? selected[selected.length - 1].conceptTag : null;
    const idx = remaining.findIndex((item) => item.conceptTag !== lastTag);
    const chosenIdx = idx >= 0 ? idx : 0;
    selected.push(remaining.splice(chosenIdx, 1)[0]);
  }

  return selected;
}

export interface QuestionScoreInput {
  isCorrect: boolean;
  responseMs: number;
  parMs: number;
  currentStreak: number;
}

export interface QuestionScoreOutput {
  basePoints: number;
  speedBonus: number;
  streakMultiplier: number;
  totalPoints: number;
}

/**
 * Rewards both accuracy and speed with transparent multiplier mechanics.
 */
export function calculateQuestionScore(input: QuestionScoreInput): QuestionScoreOutput {
  if (!input.isCorrect) {
    return { basePoints: 0, speedBonus: 0, streakMultiplier: 1, totalPoints: 0 };
  }

  const basePoints = 100;
  const clampedMs = Math.max(250, Math.min(input.responseMs, 30000));
  const fastThresholdMs = Math.round(input.parMs * 0.45);
  const zeroBonusMs = Math.round(input.parMs * 2.3);

  let speedFactor = 0;
  if (clampedMs <= fastThresholdMs) {
    speedFactor = 1;
  } else if (clampedMs < zeroBonusMs) {
    speedFactor = 1 - (clampedMs - fastThresholdMs) / (zeroBonusMs - fastThresholdMs);
  }

  const speedBonus = Math.round(60 * speedFactor);
  const streakMultiplier = Number((1 + Math.min(Math.max(input.currentStreak - 1, 0), 5) * 0.15).toFixed(2));
  const totalPoints = Math.round((basePoints + speedBonus) * streakMultiplier);

  return { basePoints, speedBonus, streakMultiplier, totalPoints };
}

export function computeSessionAnalytics(
  topicId: TopicId,
  mode: PracticeMode,
  skillLevel: SkillLevel,
  seed: number,
  answers: AnswerRecord[],
): SessionAnalytics {
  const totalQuestions = Math.max(1, answers.length);
  const correctCount = answers.filter((a) => a.isCorrect).length;
  const accuracyPct = Math.round((correctCount / totalQuestions) * 100);
  const totalMs = answers.reduce((acc, a) => acc + a.responseMs, 0);
  const avgResponseMs = Math.round(totalMs / totalQuestions);
  const fastestMs = answers.length > 0 ? Math.min(...answers.map((a) => a.responseMs)) : 0;
  const totalScore = answers.reduce((acc, a) => acc + a.totalPoints, 0);
  const speedBonusTotal = answers.reduce((acc, a) => acc + a.speedBonus, 0);

  let maxStreak = 0;
  let curStreak = 0;
  const conceptStats = new Map<string, { ok: number; total: number }>();

  for (const a of answers) {
    if (a.isCorrect) {
      curStreak += 1;
      maxStreak = Math.max(maxStreak, curStreak);
    } else {
      curStreak = 0;
    }
    const prev = conceptStats.get(a.conceptTag) ?? { ok: 0, total: 0 };
    conceptStats.set(a.conceptTag, { ok: prev.ok + (a.isCorrect ? 1 : 0), total: prev.total + 1 });
  }

  const weakConcepts: string[] = [];
  const strongConcepts: string[] = [];
  conceptStats.forEach((stat, tag) => {
    if (stat.ok / stat.total < 0.75) {
      weakConcepts.push(tag);
    } else {
      strongConcepts.push(tag);
    }
  });

  const speedTier: SessionAnalytics['speedTier'] =
    avgResponseMs < 2800
      ? 'Fulmine'
      : avgResponseMs < 4800
        ? 'Rapido'
        : avgResponseMs < 7500
          ? 'Costante'
          : 'Riflessivo';

  let nextRecommendedAction = 'Ripeti questo livello con una nuova sequenza anti-ripetizione per consolidare la velocità.';
  if (accuracyPct >= 90 && avgResponseMs < 4500) {
    nextRecommendedAction =
      mode === 'quiz'
        ? 'Ottima padronanza teorica e rapidità: passa ora all’Ear Training sullo stesso argomento o aumenta il livello.'
        : 'Orecchio preciso e reattivo: sei pronto per aumentare il livello o avanzare all’argomento successivo.';
  } else if (accuracyPct < 70) {
    nextRecommendedAction = 'Rileggi la scheda teorica con gli esempi audio interattivi, poi riprova la sessione mirata sui concetti deboli.';
  }

  return {
    topicId,
    mode,
    skillLevel,
    seed,
    totalQuestions,
    correctCount,
    accuracyPct,
    avgResponseMs,
    fastestMs,
    totalScore,
    speedBonusTotal,
    maxStreak,
    speedTier,
    weakConcepts: weakConcepts.slice(0, 15),
    strongConcepts: strongConcepts.slice(0, 15),
    nextRecommendedAction,
    answers,
  };
}

/**
 * Deterministic SM-2 inspired spaced-repetition mastery update.
 */
export function updateTopicMasteryAfterSession(
  existing: TopicMastery | undefined,
  userId: string,
  analytics: SessionAnalytics,
  nowDate: Date = new Date(),
): TopicMastery {
  const base: TopicMastery = existing ?? {
    userId,
    topicId: analytics.topicId,
    quizMastery: 0,
    earMastery: 0,
    questionsAnswered: 0,
    correctAnswers: 0,
    avgResponseMs: 0,
    bestScore: 0,
    currentLevel: 1,
    easeFactor: 2.5,
    intervalDays: 0,
    nextReviewAt: nowDate.toISOString(),
    recentHashes: [],
  };

  // Quality score 0..5 combining accuracy & response speed
  const speedQuality = analytics.avgResponseMs <= 4200 ? 0.5 : analytics.avgResponseMs <= 6800 ? 0.25 : 0;
  const quality = Math.min(5, Math.max(0, Math.round((analytics.accuracyPct / 20) + speedQuality)));

  let easeFactor = base.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  easeFactor = Number(Math.max(1.3, Math.min(3.2, easeFactor)).toFixed(2));

  let intervalDays: number;
  if (quality < 3) {
    intervalDays = 1;
  } else if (base.intervalDays === 0) {
    intervalDays = 1;
  } else if (base.intervalDays === 1) {
    intervalDays = 3;
  } else {
    intervalDays = Math.min(90, Math.round(base.intervalDays * easeFactor));
  }

  const nextReviewDate = new Date(nowDate.getTime() + intervalDays * 86400000);

  const blend = (prev: number, current: number) =>
    prev === 0 ? current : Math.round(prev * 0.55 + current * 0.45);

  const quizMastery =
    analytics.mode === 'quiz' ? blend(base.quizMastery, analytics.accuracyPct) : base.quizMastery;
  const earMastery =
    analytics.mode === 'ear' ? blend(base.earMastery, analytics.accuracyPct) : base.earMastery;

  const newQuestionsAnswered = base.questionsAnswered + analytics.totalQuestions;
  const newCorrectAnswers = base.correctAnswers + analytics.correctCount;
  const newAvgMs =
    base.questionsAnswered === 0
      ? analytics.avgResponseMs
      : Math.round(
          (base.avgResponseMs * base.questionsAnswered + analytics.avgResponseMs * analytics.totalQuestions) /
            newQuestionsAnswered,
        );

  const combinedMastery = Math.round((quizMastery + earMastery) / 2);
  const currentLevel = combinedMastery >= 82 ? 3 : combinedMastery >= 55 ? 2 : 1;

  // Bounded 40-item ring buffer preventing systematic question repetition
  const mergedHashes = Array.from(
    new Set([...analytics.answers.map((a) => a.signatureHash), ...base.recentHashes]),
  ).slice(0, 40);

  return {
    userId,
    topicId: analytics.topicId,
    quizMastery,
    earMastery,
    questionsAnswered: newQuestionsAnswered,
    correctAnswers: newCorrectAnswers,
    avgResponseMs: newAvgMs,
    bestScore: Math.max(base.bestScore, analytics.totalScore),
    currentLevel,
    easeFactor,
    intervalDays,
    nextReviewAt: nextReviewDate.toISOString(),
    recentHashes: mergedHashes,
  };
}

/**
 * Deterministic daily study plan scheduler based on mastery, due dates, and user focus topics.
 */
export function buildDailyStudyRecommendations(
  profile: UserProfile,
  masteryMap: Partial<Record<TopicId, TopicMastery>>,
  nowDate: Date = new Date(),
): StudyRecommendation[] {
  const nowMs = nowDate.getTime();
  const focusSet = new Set(profile.focusTopics);

  const recs: StudyRecommendation[] = TOPIC_ORDER.map((topicId, idx) => {
    const m = masteryMap[topicId];
    const isFocus = focusSet.has(topicId);
    const quizM = m?.quizMastery ?? 0;
    const earM = m?.earMastery ?? 0;
    const dueForReview = m ? new Date(m.nextReviewAt).getTime() <= nowMs : true;

    // Decide whether quiz or ear training gives higher retention lift
    const mode: PracticeMode = quizM >= 55 && earM < quizM - 10 ? 'ear' : 'quiz';
    const avgM = (quizM + earM) / 2;

    const priorityScore =
      (isFocus ? 35 : 0) +
      (dueForReview ? 30 : 0) +
      Math.round((100 - avgM) * 0.5) -
      idx * 2;

    let reason = 'Primo modulo consigliato per avviare il percorso.';
    if (!m || m.questionsAnswered === 0) {
      reason = isFocus
        ? 'Incluso nel tuo piano di studio · ancora da iniziare.'
        : 'Nuovo argomento pronto per la prima sessione.';
    } else if (dueForReview) {
      reason = `Ripasso programmato per massima ritenzione (${mode === 'ear' ? 'Ear Training' : 'Teoria'}).`;
    } else if (mode === 'ear') {
      reason = `Teoria solida (${quizM}%): bilancia ora con l’Ear Training (${earM}%).`;
    } else {
      reason = `Consolida precisione e velocità (padronanza attuale ${Math.round(avgM)}%).`;
    }

    const adaptiveLevel: SkillLevel =
      profile.skillLevel === 'advanced'
        ? 'advanced'
        : m && m.currentLevel >= 3
          ? 'advanced'
          : m && m.currentLevel === 2
            ? 'intermediate'
            : profile.skillLevel;

    return {
      topicId,
      mode,
      skillLevel: adaptiveLevel,
      reason,
      priorityScore,
      dueForReview,
    };
  });

  return recs.sort((a, b) => b.priorityScore - a.priorityScore);
}

/**
 * Formats a Date into local calendar YYYY-MM-DD (avoiding UTC midnight drift).
 */
export function toLocalIsoDate(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Evaluates user-selected MIDI keys on the interactive piano keyboard against a KeyboardAnswerSpec.
 */
export function evaluateKeyboardAnswer(
  selectedMidis: number[],
  spec: KeyboardAnswerSpec,
): { isCorrect: boolean; matchedMidis: number[]; wrongMidis: number[] } {
  const uniqueSelected = Array.from(new Set(selectedMidis)).sort((a, b) => a - b);
  const expected = [...spec.expectedMidis].sort((a, b) => a - b);

  if (spec.matchByPitchClass) {
    const expectedPcs = new Set(expected.map((m) => ((m % 12) + 12) % 12));
    const selectedPcs = new Set(uniqueSelected.map((m) => ((m % 12) + 12) % 12));

    const matchedMidis = uniqueSelected.filter((m) => expectedPcs.has(((m % 12) + 12) % 12));
    const wrongMidis = uniqueSelected.filter((m) => !expectedPcs.has(((m % 12) + 12) % 12));

    const samePcSet =
      selectedPcs.size === expectedPcs.size &&
      Array.from(expectedPcs).every((pc) => selectedPcs.has(pc));

    const exactBassOk =
      !spec.requireExactBass ||
      (uniqueSelected.length > 0 &&
        ((uniqueSelected[0] % 12) + 12) % 12 === ((expected[0] % 12) + 12) % 12);

    return {
      isCorrect: samePcSet && wrongMidis.length === 0 && exactBassOk,
      matchedMidis,
      wrongMidis,
    };
  }

  const expectedSet = new Set(expected);
  const matchedMidis = uniqueSelected.filter((m) => expectedSet.has(m));
  const wrongMidis = uniqueSelected.filter((m) => !expectedSet.has(m));
  const isCorrect =
    uniqueSelected.length === expectedSet.size &&
    wrongMidis.length === 0 &&
    matchedMidis.length === expectedSet.size;

  return { isCorrect, matchedMidis, wrongMidis };
}

export interface TargetedReviewRequest {
  profile: UserProfile;
  masteryMap: Partial<Record<TopicId, TopicMastery>>;
  sessions: PracticeSessionRecord[];
  seed: number;
  count?: number;
  nowDate?: Date;
}

export interface TargetedReviewPlan {
  questions: MusicQuestion[];
  primaryTopicId: TopicId;
  targetedWeakCount: number;
  dueTopicsCount: number;
  headline: string;
}

/**
 * Deterministic 5-question "Ripasso Mirato dagli Errori" generator.
 * Pulls fresh questions specifically covering recent weak concepts and due spaced-repetition modules.
 */
export function generateTargetedReviewSequence(req: TargetedReviewRequest): TargetedReviewPlan {
  const targetCount = Math.min(10, Math.max(3, req.count ?? 5));
  const nowDate = req.nowDate ?? new Date();
  const nowMs = nowDate.getTime();
  const rng = createSeededRng(hashString(`targeted-review:${req.seed}:${req.profile.skillLevel}`));

  // Aggregate recent weak concepts grouped by topic & mode
  const weakByBucket = new Map<string, { topicId: TopicId; mode: PracticeMode; concepts: Set<string> }>();
  const allWeakTags = new Set<string>();
  for (const s of req.sessions.slice(0, 14)) {
    const tags = s.weakConcepts ?? [];
    if (tags.length === 0) continue;
    const key = `${s.topicId}:${s.mode}`;
    const entry = weakByBucket.get(key) ?? { topicId: s.topicId, mode: s.mode, concepts: new Set<string>() };
    for (const tag of tags) {
      entry.concepts.add(tag);
      allWeakTags.add(tag);
    }
    weakByBucket.set(key, entry);
  }

  // Also include due or lowest-mastery topics so the 5-card flash review always has rich variety
  const recs = buildDailyStudyRecommendations(req.profile, req.masteryMap, nowDate);
  const dueTopicsCount = TOPIC_ORDER.filter((tid) => {
    const m = req.masteryMap[tid];
    return Boolean(m && m.questionsAnswered > 0 && new Date(m.nextReviewAt).getTime() <= nowMs);
  }).length;

  const candidateBuckets: { topicId: TopicId; mode: PracticeMode; weakConcepts: string[]; weight: number }[] = [];

  weakByBucket.forEach((b) => {
    candidateBuckets.push({
      topicId: b.topicId,
      mode: b.mode,
      weakConcepts: Array.from(b.concepts),
      weight: 200 + b.concepts.size * 25,
    });
  });

  for (const rec of recs.slice(0, 4)) {
    const exists = candidateBuckets.some((b) => b.topicId === rec.topicId && b.mode === rec.mode);
    if (!exists) {
      candidateBuckets.push({
        topicId: rec.topicId,
        mode: rec.mode,
        weakConcepts: [],
        weight: rec.priorityScore,
      });
    }
  }

  candidateBuckets.sort((a, b) => b.weight - a.weight);

  const combinedCandidates: { q: MusicQuestion; priority: number }[] = [];
  const seenHashes = new Set<string>();

  for (const bucket of candidateBuckets.slice(0, 5)) {
    const mastery = req.masteryMap[bucket.topicId];
    const seq = generateDeterministicSequence({
      topicId: bucket.topicId,
      mode: bucket.mode,
      skillLevel: req.profile.skillLevel,
      count: 6,
      seed: hashString(`${req.seed}:${bucket.topicId}:${bucket.mode}`),
      recentHashes: mastery?.recentHashes ?? [],
      weakConcepts: bucket.weakConcepts,
    });

    const weakSet = new Set(bucket.weakConcepts);
    for (const q of seq) {
      if (seenHashes.has(q.signatureHash)) continue;
      seenHashes.add(q.signatureHash);
      const isWeakMatch = weakSet.has(q.conceptTag);
      const priority = (isWeakMatch ? 1200 : 0) + bucket.weight + rng() * 35;
      combinedCandidates.push({ q, priority });
    }
  }

  combinedCandidates.sort((a, b) => b.priority - a.priority);

  // Interleave by conceptTag so all 5 flashcards feel snappy and varied
  const selected: MusicQuestion[] = [];
  const remaining = combinedCandidates.map((c) => c.q);
  while (selected.length < targetCount && remaining.length > 0) {
    const lastTag = selected.length > 0 ? selected[selected.length - 1].conceptTag : null;
    const idx = remaining.findIndex((item) => item.conceptTag !== lastTag);
    const chosenIdx = idx >= 0 ? idx : 0;
    selected.push(remaining.splice(chosenIdx, 1)[0]);
  }

  const primaryTopicId = selected[0]?.topicId ?? recs[0]?.topicId ?? 'notazione';
  const headline =
    allWeakTags.size > 0
      ? `${allWeakTags.size} ${allWeakTags.size === 1 ? 'concetto debole rilevato' : 'concetti deboli rilevati'} · 5 flashcard mirate`
      : dueTopicsCount > 0
        ? `${dueTopicsCount} ${dueTopicsCount === 1 ? 'modulo in scadenza' : 'moduli in scadenza'} · ripasso lampo da 5 domande`
        : 'Riscaldamento flash · 5 domande dai tuoi argomenti prioritari';

  return {
    questions: selected,
    primaryTopicId,
    targetedWeakCount: allWeakTags.size,
    dueTopicsCount,
    headline,
  };
}

