import {
  CHORD_PROGRESSIONS,
  CHROMATIC_NOTES,
  CIRCLE_OF_FIFTHS,
  CONCRETE_SEVENTHS,
  CONCRETE_TRIADS,
  CURRICULUM_LESSONS,
  INTERVALS,
  MAJOR_MODES,
  MAJOR_SCALES,
  MINOR_MODES,
  NATURAL_MINOR_SCALES,
  NATURAL_NOTES,
  SEVENTH_TYPES,
  TOPIC_ORDER,
  TRIAD_TYPES,
  midiToNoteName,
} from './musicData';
import type {
  AnswerRecord,
  ConsistencyBonusSummary,
  CurriculumProgressionSnapshot,
  KeyboardAnswerSpec,
  MasterySeal,
  MusicQuestion,
  MusicianRankSummary,
  PracticeMode,
  PracticeSessionRecord,
  SessionAnalytics,
  SkillLevel,
  StudyRecommendation,
  TopicId,
  TopicMastery,
  TopicProgressionState,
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

function pickPrioritizedDistractors(
  primaryPool: string[],
  fallbackPool: string[],
  correct: string,
  count: number,
  rng: () => number,
): { options: string[]; correctIndex: number } {
  const primaryUnique = Array.from(new Set(primaryPool.filter((x) => x !== correct)));
  const chosen = deterministicShuffle(primaryUnique, rng).slice(0, count);
  if (chosen.length < count) {
    const used = new Set([correct, ...chosen]);
    const fallbackUnique = Array.from(new Set(fallbackPool.filter((x) => !used.has(x))));
    const extra = deterministicShuffle(fallbackUnique, rng).slice(0, count - chosen.length);
    chosen.push(...extra);
  }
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
    // 1. Italian -> International & International -> Italian & Staff C4..B4 (natural notes)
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
          instruction: `Tocca la nota ${n.it} sulla tastiera.`,
        },
        parMs: 3600,
      });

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

    // 2. Treble clef lines/spaces & accidental writing foundations (all levels)
    const theoryBasics = [
      {
        id: 'not_rule_righe',
        hash: 'notazione:quiz:rule:righe',
        tag: 'pentagramma_regole',
        prompt: 'Quali note corrispondono alle 5 righe del pentagramma in chiave di violino (dal basso verso l’alto)?',
        subPrompt: 'Lettura rapida sul pentagramma',
        correct: 'E – G – B – D – F (Mi – Sol – Si – Re – Fa)',
        choices: [
          'E – G – B – D – F (Mi – Sol – Si – Re – Fa)',
          'F – A – C – E (Fa – La – Do – Mi)',
          'C – D – E – F – G (Do – Re – Mi – Fa – Sol)',
          'G – B – D – F – A (Sol – Si – Re – Fa – La)',
        ],
        exp: 'Le 5 righe in chiave di violino dal basso verso l’alto sono Mi–Sol–Si–Re–Fa (E–G–B–D–F).',
        midis: [64, 67, 71],
      },
      {
        id: 'not_rule_spazi',
        hash: 'notazione:quiz:rule:spazi',
        tag: 'pentagramma_regole',
        prompt: 'Quale parola mnemonica forma la sequenza dei 4 spazi del pentagramma in chiave di violino dal basso verso l’alto?',
        subPrompt: 'Spazi della chiave di violino',
        correct: 'F – A – C – E (Fa – La – Do – Mi)',
        choices: [
          'F – A – C – E (Fa – La – Do – Mi)',
          'E – G – B – D (Mi – Sol – Si – Re)',
          'C – E – G – B (Do – Mi – Sol – Si)',
          'D – F – A – C (Re – Fa – La – Do)',
        ],
        exp: 'I 4 spazi dal basso verso l’alto formano la parola inglese F–A–C–E (Fa–La–Do–Mi).',
        midis: [65, 69],
      },
      {
        id: 'not_rule_alter_pos',
        hash: 'notazione:quiz:rule:alter_pos',
        tag: 'regole_alterazioni',
        prompt: 'Come si scrivono correttamente le alterazioni nella notazione alfabetica internazionale?',
        subPrompt: 'Sintassi di sigle e alterazioni',
        correct: 'Sempre dopo la lettera: F# e Bb',
        choices: [
          'Sempre dopo la lettera: F# e Bb',
          'Sempre prima della lettera: #F e bB',
          'In lettere minuscole senza simboli: f e b',
          'Tra parentesi quadre prima della nota',
        ],
        exp: 'A differenza dello spartito (dove il segno precede la testa della nota), nelle sigle l’alterazione segue la lettera: F#, Bb.',
        midis: [66, 70],
      },
      {
        id: 'not_rule_bequadro',
        hash: 'notazione:quiz:rule:bequadro',
        tag: 'regole_alterazioni',
        prompt: 'Qual è la funzione del bequadro (♮) davanti a una nota?',
        subPrompt: 'Segni di alterazione',
        correct: 'Annulla un diesis o un bemolle precedente riportando la nota naturale',
        choices: [
          'Annulla un diesis o un bemolle precedente riportando la nota naturale',
          'Alza la nota di due semitoni consecutivi',
          'Abbassa la nota di un’ottava intera',
          'Indica di suonare la nota all’ottava superiore',
        ],
        exp: 'Il bequadro (♮) cancella diesis o bemolle nella battuta, restituendo l’altezza naturale della lettera.',
        midis: [60, 61, 60],
      },
    ];
    for (const tb of theoryBasics) {
      const pick = pickDistractors(tb.choices, tb.correct, 3, rng);
      pool.push({
        id: tb.id,
        signatureHash: tb.hash,
        topicId: 'notazione',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: tb.tag,
        prompt: tb.prompt,
        subPrompt: tb.subPrompt,
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: tb.exp,
        revealKeyboardMidi: tb.midis,
        parMs: 4600,
      });
    }

    if (maxDiff >= 2) {
      // Altered notes conversion + staff reading on C4..B4 (60..71 preserved)
      const altered = CHROMATIC_NOTES.filter((n) => n.isBlack);
      for (const n of altered) {
        const useSharp = rng() > 0.5;
        const promptLabel = useSharp ? n.italianSharp : n.italianFlat;
        const answerLabel = useSharp ? n.sharpName : n.flatName;
        const distPool = altered.flatMap((x) => [x.sharpName, x.flatName]);
        const pick = pickDistractors(distPool, answerLabel, 3, rng);
        const midi4 = 60 + n.pitchClass;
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
          audioPrompt: { kind: 'note', midiNotes: [midi4], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [midi4],
          keyboardAnswer: {
            expectedMidis: [midi4],
            matchByPitchClass: true,
            instruction: `Tocca il tasto ${promptLabel} sulla tastiera.`,
          },
          parMs: 4200,
        });

        // Altered note on staff within C4..B4 (60..71 invariant maintained)
        const staffUseFlat = !useSharp;
        const staffAnswer = staffUseFlat ? `${n.flatName} (${n.italianFlat})` : `${n.sharpName} (${n.italianSharp})`;
        const staffAltPool = altered.flatMap((x) => [
          `${x.sharpName} (${x.italianSharp})`,
          `${x.flatName} (${x.italianFlat})`,
        ]);
        const staffPick = pickDistractors(staffAltPool, staffAnswer, 3, rng);
        pool.push({
          id: `not_staff_alt_${n.pitchClass}_${staffUseFlat ? 'b' : 's'}`,
          signatureHash: `notazione:quiz:staffalt:${midi4}:${staffUseFlat ? 'b' : 's'}`,
          topicId: 'notazione',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `pentagramma_alt_${n.pitchClass}`,
          prompt: 'Identifica la nota alterata sul pentagramma in chiave di violino.',
          subPrompt: 'Lettura di note alterate nella quarta ottava',
          options: staffPick.options,
          correctIndex: staffPick.correctIndex,
          explanation: `Sul pentagramma è scritta la nota alterata ${staffAnswer} (quarta ottava).`,
          audioPrompt: { kind: 'note', midiNotes: [midi4], playbackStyle: 'melodic-up' },
          visualHint: { kind: 'staff', midiNotes: [midi4], clef: 'treble', preferFlats: staffUseFlat },
          revealKeyboardMidi: [midi4],
          keyboardAnswer: {
            expectedMidis: [midi4],
            matchByPitchClass: true,
            instruction: 'Suona sulla tastiera la nota alterata indicata sul pentagramma.',
          },
          parMs: 5400,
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
        {
          hash: 'notazione:quiz:oct:C4toB3',
          prompt: 'Quale nota precede immediatamente C4 scendendo di un semitono?',
          correct: 'B3',
          distractors: ['B4', 'C3', 'Bb4'],
          explanation: 'Scendendo sotto C4 si cambia numero di ottava: il Si subito inferiore è B3.',
          midi: 59,
        },
        {
          hash: 'notazione:quiz:oct:A3hz',
          prompt: 'Se A4 vibra a 440 Hz, a quale frequenza vibra A3 (un’ottava sotto)?',
          correct: '220 Hz',
          distractors: ['880 Hz', '330 Hz', '110 Hz'],
          explanation: 'Scendere di un’ottava dimezza la frequenza: 440 Hz ÷ 2 = 220 Hz (A3).',
          midi: 57,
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
        {
          id: 'C3',
          label: 'C3 (Do · ottava inferiore)',
          midi: 48,
          hint: 'Scende all’ottava inferiore su C3 (Do dell’ottava 3).',
        },
        {
          id: 'G4',
          label: 'G4 (Sol · registro medio acuto)',
          midi: 67,
          hint: 'Sale fino a G4 (Sol sopra il Do centrale).',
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
    // 1. Enharmonic pairs (both directions: sharp->flat and flat->sharp)
    const enharmonics = CHROMATIC_NOTES.filter((n) => n.isBlack);
    for (const n of enharmonics) {
      const directions: [boolean, string][] = [
        [true, 's2f'],
        [false, 'f2s'],
      ];
      for (const [askFromSharp, dirTag] of directions) {
        if (maxDiff === 1 && ((n.pitchClass === 1 || n.pitchClass === 8) && !askFromSharp)) continue;
        const fromName = askFromSharp ? n.sharpName : n.flatName;
        const correct = askFromSharp ? n.flatName : n.sharpName;
        const pick = pickDistractors(
          enharmonics.flatMap((x) => [x.sharpName, x.flatName]),
          correct,
          3,
          rng,
        );
        pool.push({
          id: `cro_enh_${fromName}_${dirTag}`,
          signatureHash: `cromatica:quiz:enh:${fromName}`,
          topicId: 'scala-cromatica',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `enarmonia_${n.sharpName}_${dirTag}`,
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
    }

    // 2. Step navigation decoupled cleanly across ascending & descending directions
    const stepSizes = maxDiff === 1 ? [1] : maxDiff === 2 ? [1, 2] : [1, 2, 3];
    for (let pc = 0; pc < 12; pc++) {
      const stepAsc = stepSizes[pc % stepSizes.length];
      const stepDesc = stepSizes[(pc + 1) % stepSizes.length];
      const variants: [boolean, number][] = [
        [true, stepAsc],
        ...(pc % 2 === 0 || maxDiff >= 2 ? [[false, stepDesc] as [boolean, number]] : []),
      ];

      for (const [up, step] of variants) {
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
          conceptTag: `spostamento_${up ? 'asc' : 'disc'}_${step}st`,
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

    // 4. Chromatic scale structural rules (natural semitones, octave count, whole tone = 2 ST, sharp/flat convention)
    const chromaticTheoryQs = [
      {
        id: 'cro_rule_nat_semi',
        hash: 'cromatica:quiz:rule:nat_semi',
        tag: 'semitoni_naturali',
        prompt: 'Tra quali coppie di note naturali esiste già un solo semitono (senza tasto nero in mezzo)?',
        correct: 'E–F e B–C (Mi–Fa e Si–Do)',
        choices: [
          'E–F e B–C (Mi–Fa e Si–Do)',
          'C–D e G–A (Do–Re e Sol–La)',
          'D–E e F–G (Re–Mi e Fa–Sol)',
          'A–B e C–D (La–Si e Do–Re)',
        ],
        exp: 'Sulla tastiera mancano i tasti neri proprio tra Mi–Fa (E–F) e Si–Do (B–C), che distano un solo semitono naturale.',
        midis: [64, 65, 71, 72],
      },
      {
        id: 'cro_rule_octave_count',
        hash: 'cromatica:quiz:rule:octave_count',
        tag: 'dodici_semitoni',
        prompt: 'Quanti semitoni separano una nota dalla sua ottava nella scala cromatica temperata?',
        correct: '12 semitoni',
        choices: ['12 semitoni', '7 semitoni', '8 semitoni', '10 semitoni'],
        exp: 'Un’ottava completa si divide in 12 semitoni equidistanti.',
        midis: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72],
      },
      {
        id: 'cro_rule_whole_tone',
        hash: 'cromatica:quiz:rule:whole_tone',
        tag: 'tono_semitono',
        prompt: 'Quanti semitoni formano esattamente un tono intero?',
        correct: '2 semitoni',
        choices: ['2 semitoni', '1 semitono', '3 semitoni', '4 semitoni'],
        exp: 'Un tono intero equivale sempre a 2 semitoni contigui (es. da C a D passando per C#).',
        midis: [60, 62],
      },
      {
        id: 'cro_rule_asc_desc',
        hash: 'cromatica:quiz:rule:asc_desc',
        tag: 'convenzione_asc_disc',
        prompt: 'Quale convenzione grafica si segue di norma scrivendo la scala cromatica?',
        correct: 'Diesis (#) salendo e bemolli (b) scendendo',
        choices: [
          'Diesis (#) salendo e bemolli (b) scendendo',
          'Bemolli (b) salendo e diesis (#) scendendo',
          'Solo diesis in entrambe le direzioni',
          'Solo note naturali senza alterazioni',
        ],
        exp: 'Salendo si innalza con i diesis (#); scendendo si abbassa con i bemolli (b) per evitare continui bequadri.',
        midis: [60, 61, 62],
      },
    ];
    for (const q of chromaticTheoryQs) {
      const pick = pickDistractors(q.choices, q.correct, 3, rng);
      pool.push({
        id: q.id,
        signatureHash: q.hash,
        topicId: 'scala-cromatica',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: q.tag,
        prompt: q.prompt,
        subPrompt: 'Fondamenti della Scala Cromatica',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: q.exp,
        revealKeyboardMidi: q.midis,
        parMs: 4600,
      });
    }
  } else {
    // EAR TRAINING (Modulo 02 - Scala Cromatica): semitones, whole tones, octaves & properly transposed chromatic vs natural patterns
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
          subPrompt: 'Ear Training · Distanza cromatica',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Tra ${midiToNoteName(root)} e ${midiToNoteName(second)} la distanza è: ${sc.label}.`,
          audioPrompt: { kind: 'interval', midiNotes: [root, second], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [root, second],
          parMs: 4800,
        });
      }

      // Properly transposed melodic patterns starting on `root` (no C4 pitch giveaway)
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
          tag: 'ear_note_vicine_miste',
          label: 'Gradi congiunti misti (toni e semitoni T–T–S–T)',
          notes: [root, root + 2, root + 4, root + 5, root + 7],
          desc: 'Procede per gradi congiunti alternando toni e semitoni (T–T–S–T) anziché soli semitoni.',
        },
        {
          tag: 'ear_oscillazione_st',
          label: 'Oscillazione di un semitono (avanti e indietro)',
          notes: [root, root + 1, root, root + 1, root],
          desc: 'Alterna avanti e indietro due tasti contigui distanti 1 solo semitono.',
        },
      ];
      for (const patIdx of [root % 4, (root + 2) % 4]) {
        const chosenPattern = patternChoices[patIdx];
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
          subPrompt: 'Ear Training · Moto cromatico e gradi vicini',
          options: patPick.options,
          correctIndex: patPick.correctIndex,
          explanation: chosenPattern.desc,
          audioPrompt: { kind: 'scale', midiNotes: chosenPattern.notes, playbackStyle: 'melodic-up', tempoBpm: 152 },
          revealKeyboardMidi: chosenPattern.notes,
          parMs: 4800,
        });
      }
    }
  }

  return pool;
}

function buildDiatonicScaleSpellingDistractors(
  notes: string[],
  rng: () => number,
): { options: string[]; correctIndex: number } {
  const correct = notes.join(' · ');
  const enharmonicSwap: Record<string, string> = {
    'F#': 'Gb',
    'C#': 'Db',
    'G#': 'Ab',
    'D#': 'Eb',
    'A#': 'Bb',
    'E#': 'F',
    'B#': 'C',
    Bb: 'A#',
    Eb: 'D#',
    Ab: 'G#',
    Db: 'C#',
    Gb: 'F#',
    Cb: 'B',
    Fb: 'E',
  };

  const candidates: string[] = [];

  // 1. Enharmonic letter collision
  const alteredIndices = notes
    .map((n, idx) => (n.includes('#') || n.includes('b') ? idx : -1))
    .filter((idx) => idx >= 0);
  if (alteredIndices.length > 0) {
    const pickIdx = alteredIndices[alteredIndices.length - 1];
    const swapped = [...notes];
    swapped[pickIdx] = enharmonicSwap[swapped[pickIdx]] ?? `${swapped[pickIdx][0]}`;
    candidates.push(swapped.join(' · '));
  }

  // 2. Missing accidental (naturalized altered note)
  if (alteredIndices.length > 0) {
    const pickIdx = alteredIndices[0];
    const stripped = [...notes];
    stripped[pickIdx] = stripped[pickIdx][0];
    candidates.push(stripped.join(' · '));
  }

  // 3. Wrong accidental on 3rd/4th/6th/7th/2nd degree
  for (const tweakIdx of [6, 3, 2, 5, 1]) {
    const mutated = [...notes];
    const note = mutated[tweakIdx];
    if (note.includes('#')) {
      mutated[tweakIdx] = `${note[0]}b`;
    } else if (note.includes('b')) {
      mutated[tweakIdx] = `${note[0]}#`;
    } else {
      mutated[tweakIdx] = tweakIdx === 3 || tweakIdx === 6 ? `${note}#` : `${note}b`;
    }
    candidates.push(mutated.join(' · '));
  }

  const uniqueWrongs: string[] = [];
  for (const c of candidates) {
    if (c !== correct && !uniqueWrongs.includes(c)) {
      uniqueWrongs.push(c);
    }
    if (uniqueWrongs.length === 3) break;
  }

  const options = deterministicShuffle([correct, ...uniqueWrongs], rng);
  return { options, correctIndex: options.indexOf(correct) };
}

function generateScaleMaggioriPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const scales = MAJOR_SCALES.filter((s) => s.difficulty <= maxDiff);
  const degreeNames = [
    '1° (Tonica)',
    '2° (Sopratonica)',
    '3° (Mediante)',
    '4° (Sottodominante)',
    '5° (Dominante)',
    '6° (Sopradominante)',
    '7° (Sensibile)',
  ];
  const allNoteNames = Array.from(new Set(MAJOR_SCALES.flatMap((s) => s.notes)));
  const sharpOrder = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'];
  const flatOrder = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'];

  if (mode === 'quiz') {
    for (const sc of scales) {
      const usesFlats = sc.accidentals.includes('bemoll');
      const fullOctaveMidis = [0, 2, 4, 5, 7, 9, 11, 12].map((o) => sc.rootMidi + o);
      const sevenNoteMidis = [0, 2, 4, 5, 7, 9, 11].map((o) => sc.rootMidi + o);

      // 1. Key signature / accidentals (forward)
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
        prompt: `Quali alterazioni caratterizzano l’armatura di ${sc.root} Maggiore (${sc.italianRoot})?`,
        subPrompt: 'Armatura di chiave',
        options: sigPick.options,
        correctIndex: sigPick.correctIndex,
        explanation: `La scala di ${sc.root} Maggiore è [${sc.notes.join(' · ')}] e ha: ${sc.accidentals}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: fullOctaveMidis,
          playbackStyle: 'melodic-up',
          tempoBpm: 132,
        },
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5500,
      });

      // 2. Reverse key signature (accidentals -> major key)
      const revPick = pickDistractors(
        MAJOR_SCALES.map((s) => `${s.root} Maggiore (${s.italianRoot})`),
        `${sc.root} Maggiore (${sc.italianRoot})`,
        3,
        rng,
      );
      pool.push({
        id: `maj_rev_sig_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:revsig:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `armatura_inversa_${sc.root}`,
        prompt: `Quale scala maggiore corrisponde a questa armatura di chiave: ${sc.accidentals}?`,
        subPrompt: 'Dall’armatura alla tonalità maggiore',
        options: revPick.options,
        correctIndex: revPick.correctIndex,
        explanation: `L’armatura "${sc.accidentals}" individua ${sc.root} Maggiore (${sc.notes.join(' · ')}).`,
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5400,
      });

      // 3. Identify major scale from its 7 notes (rotated off tonic so the first note does not reveal the key)
      const rotatedScaleNotes = [...sc.notes.slice(3), ...sc.notes.slice(0, 3)];
      const notes2KeyPick = pickDistractors(
        MAJOR_SCALES.map((s) => `${s.root} Maggiore (${s.italianRoot})`),
        `${sc.root} Maggiore (${sc.italianRoot})`,
        3,
        rng,
      );
      pool.push({
        id: `maj_id_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:id:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `identifica_scala_${sc.root}`,
        prompt: `Quale scala maggiore utilizza esattamente questo insieme di note (non in ordine di tonica): ${rotatedScaleNotes.join(' · ')}?`,
        subPrompt: 'Riconoscimento della tonalità dalle alterazioni',
        options: notes2KeyPick.options,
        correctIndex: notes2KeyPick.correctIndex,
        explanation: `Riordinando le note a partire dalla tonica si ottiene ${sc.root} Maggiore: ${sc.notes.join(' – ')}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: fullOctaveMidis,
          playbackStyle: 'melodic-up',
          tempoBpm: 132,
        },
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5200,
      });

      // 4. Specific degree lookup & interactive single-note keyboard answer
      const targetDegrees = maxDiff === 1 ? [2, 3, 4, 6] : [1, 2, 3, 4, 5, 6];
      for (const degIdx of targetDegrees) {
        const correct = sc.notes[degIdx];
        const pick = pickDistractors(allNoteNames, correct, 3, rng);
        const targetOffset = [0, 2, 4, 5, 7, 9, 11][degIdx];
        pool.push({
          id: `maj_deg_${sc.root}_${degIdx + 1}`,
          signatureHash: `scale-maggiori:quiz:deg:${sc.root}:${degIdx + 1}`,
          topicId: 'scale-maggiori',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `grado_${degIdx + 1}_maj`,
          prompt: `Qual è il ${degreeNames[degIdx]} della scala di ${sc.root} Maggiore?`,
          subPrompt: 'Gradi della scala maggiore',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `In ${sc.root} Maggiore (${sc.notes.join(' - ')}), il ${degreeNames[degIdx]} è ${correct}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: fullOctaveMidis.slice(0, degIdx + 1),
            playbackStyle: 'melodic-up',
            tempoBpm: 145,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + targetOffset],
          keyboardAnswer: {
            expectedMidis: [sc.rootMidi + targetOffset],
            matchByPitchClass: true,
            anchorMidi: sc.rootMidi,
            instruction: `Con la tonica ${sc.root} evidenziata, tocca il ${degreeNames[degIdx]} di ${sc.root} Maggiore.`,
          },
          parMs: 5600,
        });
      }

      // 5. Reverse degree function (note -> degree role in key)
      const functionDegrees = maxDiff === 1 ? [2, 3, 4, 6] : [1, 2, 3, 4, 5, 6];
      const funcPool = functionDegrees.map((idx) => degreeNames[idx]);
      for (const degIdx of maxDiff === 1 ? [3, 4, 6] : [2, 3, 4, 6]) {
        const correctLabel = degreeNames[degIdx];
        const pickFunc = pickDistractors(funcPool, correctLabel, 3, rng);
        pool.push({
          id: `maj_func_${sc.root}_${degIdx + 1}`,
          signatureHash: `scale-maggiori:quiz:func:${sc.root}:${degIdx + 1}`,
          topicId: 'scale-maggiori',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `funzione_grado_${degIdx + 1}`,
          prompt: `Nella scala di ${sc.root} Maggiore, quale funzione ha la nota ${sc.notes[degIdx]}?`,
          subPrompt: 'Funzione tonale dei gradi',
          options: pickFunc.options,
          correctIndex: pickFunc.correctIndex,
          explanation: `Contando da ${sc.root} (${sc.notes.join(' · ')}), ${sc.notes[degIdx]} è il ${correctLabel}.`,
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + [0, 2, 4, 5, 7, 9, 11][degIdx]],
          parMs: 5200,
        });
      }

      // 6. Full 7-note interactive scale construction on the piano keyboard
      const buildSpelling = buildDiatonicScaleSpellingDistractors(sc.notes, rng);
      pool.push({
        id: `maj_build_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:build:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_scala_${sc.root}`,
        prompt: `Costruisci sulla tastiera le 7 note della scala di ${sc.root} Maggiore (${sc.italianRoot}).`,
        subPrompt: 'Costruzione completa della scala sulla tastiera',
        options: buildSpelling.options,
        correctIndex: buildSpelling.correctIndex,
        explanation: `Seguendo T–T–S–T–T–T–S da ${sc.root} si ottengono: ${sc.notes.join(' · ')}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: fullOctaveMidis,
          playbackStyle: 'melodic-up',
          tempoBpm: 130,
        },
        revealKeyboardMidi: sevenNoteMidis,
        keyboardAnswer: {
          expectedMidis: sevenNoteMidis,
          matchByPitchClass: true,
          anchorMidi: sc.rootMidi,
          instruction: `Partendo dalla tonica ${sc.root} evidenziata, seleziona tutte e 7 le note di ${sc.root} Maggiore.`,
        },
        parMs: 8500,
      });

      // 7. Staff reading (first 5 notes of the scale on treble staff with proper flat/sharp spelling)
      const staffPick = pickDistractors(
        MAJOR_SCALES.map((s) => `${s.root} Maggiore`),
        `${sc.root} Maggiore`,
        3,
        rng,
      );
      pool.push({
        id: `maj_staff_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:staff:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_maj_${sc.root}`,
        prompt: 'Osserva i primi 5 gradi sul pentagramma: a quale scala maggiore appartengono?',
        subPrompt: 'Lettura sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Le prime cinque note (${sc.notes.slice(0, 5).join(' · ')}) aprono la scala di ${sc.root} Maggiore.`,
        visualHint: {
          kind: 'staff',
          midiNotes: [0, 2, 4, 5, 7].map((o) => sc.rootMidi + o),
          preferFlats: usesFlats,
        },
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 6200,
      });

      // 8. Diatonic spelling rule (every letter A-G appears once without enharmonic collisions)
      if (sc.notes.some((n) => n.includes('#') || n.includes('b'))) {
        const spellPick = buildDiatonicScaleSpellingDistractors(sc.notes, rng);
        pool.push({
          id: `maj_spell_${sc.root}`,
          signatureHash: `scale-maggiori:quiz:spell:${sc.root}`,
          topicId: 'scale-maggiori',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `ortografia_diatonica`,
          prompt: `Qual è la scrittura diatonica corretta della scala di ${sc.root} Maggiore (tutte e 7 le lettere una volta)?`,
          subPrompt: 'Ortografia diatonica di conservatorio',
          options: spellPick.options,
          correctIndex: spellPick.correctIndex,
          explanation: `In ${sc.root} Maggiore ogni lettera compare esattamente una volta senza salti o doppioni: ${sc.notes.join(' · ')}.`,
          revealKeyboardMidi: sevenNoteMidis,
          parMs: 6200,
        });
      }

      // 9. Second tetrachord (degrees 5-6-7-8)
      const secondTetr = [sc.notes[4], sc.notes[5], sc.notes[6], sc.notes[0]].join(' · ');
      const otherTetrList = MAJOR_SCALES.map((s) =>
        [s.notes[4], s.notes[5], s.notes[6], s.notes[0]].join(' · '),
      );
      const tetrPick = pickDistractors(otherTetrList, secondTetr, 3, rng);
      pool.push({
        id: `maj_tetr_${sc.root}`,
        signatureHash: `scale-maggiori:quiz:tetr:${sc.root}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `tetracordo_${sc.root}`,
        prompt: `Quali note formano il 2° tetracordo (gradi 5°–6°–7°–8°) di ${sc.root} Maggiore?`,
        subPrompt: 'Struttura a due tetracordi',
        options: tetrPick.options,
        correctIndex: tetrPick.correctIndex,
        explanation: `Il 2° tetracordo sale dal 5° grado all’ottava con formula T–T–S: ${secondTetr}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: [7, 9, 11, 12].map((o) => sc.rootMidi + o),
          playbackStyle: 'melodic-up',
          tempoBpm: 126,
        },
        revealKeyboardMidi: [7, 9, 11, 12].map((o) => sc.rootMidi + o),
        parMs: 5800,
      });
    }

    // 10. Semitone placement rule in Major Scale
    const semiRuleCorrect = 'Tra 3°–4° grado e tra 7°–8° grado';
    const semiRuleOpts = deterministicShuffle(
      [
        semiRuleCorrect,
        'Tra 2°–3° grado e tra 5°–6° grado',
        'Tra 1°–2° grado e tra 4°–5° grado',
        'Tra 4°–5° grado e tra 6°–7° grado',
      ],
      rng,
    );
    pool.push({
      id: 'maj_rule_semitones',
      signatureHash: 'scale-maggiori:quiz:rule:semitones',
      topicId: 'scale-maggiori',
      mode: 'quiz',
      skillLevel: level,
      conceptTag: 'struttura_tts',
      prompt: 'Tra quali gradi cadono sempre i due semitoni naturali di ogni scala maggiore?',
      subPrompt: 'Struttura della scala maggiore',
      options: semiRuleOpts,
      correctIndex: semiRuleOpts.indexOf(semiRuleCorrect),
      explanation:
        'Nella formula T–T–S–T–T–T–S i due semitoni si trovano sempre tra 3°–4° grado e tra 7° (sensibile) e 8° grado (tonica).',
      parMs: 4800,
    });

    // 11. Order of sharps & flats
    const orderMax = maxDiff === 1 ? 4 : maxDiff === 2 ? 5 : 7;
    for (let idx = 0; idx < orderMax; idx++) {
      const sharp = sharpOrder[idx];
      const sharpPick = pickDistractors(sharpOrder, sharp, 3, rng);
      pool.push({
        id: `maj_order_sharp_${idx + 1}`,
        signatureHash: `scale-maggiori:quiz:ordersharp:${idx + 1}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: 'ordine_diesis',
        prompt: `Qual è il ${idx + 1}° diesis nell’ordine progressivo delle armature di chiave?`,
        subPrompt: 'Ordine progressivo delle alterazioni in chiave',
        options: sharpPick.options,
        correctIndex: sharpPick.correctIndex,
        explanation: `La sequenza fissa dei diesis è F# – C# – G# – D# – A# – E# – B#: al posto n° ${idx + 1} c’è ${sharp}.`,
        parMs: 4600,
      });

      const flat = flatOrder[idx];
      const flatPick = pickDistractors(flatOrder, flat, 3, rng);
      pool.push({
        id: `maj_order_flat_${idx + 1}`,
        signatureHash: `scale-maggiori:quiz:orderflat:${idx + 1}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: 'ordine_bemolli',
        prompt: `Qual è il ${idx + 1}° bemolle nell’ordine progressivo delle armature di chiave?`,
        subPrompt: 'Ordine progressivo delle alterazioni in chiave',
        options: flatPick.options,
        correctIndex: flatPick.correctIndex,
        explanation: `La sequenza fissa dei bemolli è Bb – Eb – Ab – Db – Gb – Cb – Fb: al posto n° ${idx + 1} c’è ${flat}.`,
        parMs: 4600,
      });
    }

    // 12. Fifths progression: which accidental is added?
    const sharpChain = [
      { from: 'C', to: 'G', added: 'F#' },
      { from: 'G', to: 'D', added: 'C#' },
      { from: 'D', to: 'A', added: 'G#' },
      { from: 'A', to: 'E', added: 'D#' },
      { from: 'E', to: 'B', added: 'A#' },
    ];
    for (let i = 0; i < (maxDiff === 1 ? 2 : maxDiff === 2 ? 4 : 5); i++) {
      const step = sharpChain[i];
      const pick = pickDistractors(sharpOrder, step.added, 3, rng);
      pool.push({
        id: `maj_chain_sharp_${step.from}_${step.to}`,
        signatureHash: `scale-maggiori:quiz:chainsharp:${step.from}:${step.to}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: 'progressione_quinte',
        prompt: `Passando da ${step.from} Maggiore a ${step.to} Maggiore (una 5ª sopra), quale nuovo diesis si aggiunge?`,
        subPrompt: 'Progressione delle alterazioni in chiave',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `Ogni salto di 5ª giusta ascendente alza il nuovo 7° grado (sensibile): da ${step.from} a ${step.to} entra ${step.added}.`,
        parMs: 5200,
      });
    }

    const flatChain = [
      { from: 'C', to: 'F', added: 'Bb' },
      { from: 'F', to: 'Bb', added: 'Eb' },
      { from: 'Bb', to: 'Eb', added: 'Ab' },
      { from: 'Eb', to: 'Ab', added: 'Db' },
    ];
    for (let i = 0; i < (maxDiff === 1 ? 1 : maxDiff === 2 ? 3 : 4); i++) {
      const step = flatChain[i];
      const pick = pickDistractors(flatOrder, step.added, 3, rng);
      pool.push({
        id: `maj_chain_flat_${step.from}_${step.to}`,
        signatureHash: `scale-maggiori:quiz:chainflat:${step.from}:${step.to}`,
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: 'progressione_bemolli',
        prompt: `Passando da ${step.from} Maggiore a ${step.to} Maggiore, quale nuovo bemolle entra in armatura?`,
        subPrompt: 'Progressione delle alterazioni con bemolli',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `Scendendo di 5ª giusta (o salendo di 4ª) si abbassa il nuovo 4° grado: da ${step.from} a ${step.to} entra ${step.added}.`,
        parMs: 5200,
      });
    }
  } else {
    // EAR TRAINING (Modulo 03 - Scale Maggiori)
    const scaleVerificationTemplates = [
      {
        name: 'Scala Maggiore corretta (T–T–S–T–T–T–S)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_corretta',
        detail: 'Rispetta fedelmente tutta la formula T–T–S–T–T–T–S fino all’ottava.',
      },
      {
        name: '3° grado alterato (abbassato di 1 semitono)',
        offsets: [0, 2, 3, 5, 7, 9, 11, 12],
        tag: 'ear_maj_err3',
        detail: 'Il 3° grado è stato abbassato di un semitono, spegnendo la luminosità della Mediante maggiore.',
      },
      {
        name: '4° grado alterato (alzato di 1 semitono)',
        offsets: [0, 2, 4, 6, 7, 9, 11, 12],
        tag: 'ear_maj_err4',
        detail: 'Il 4° grado è alzato di un semitono: manca il semitono atteso tra 3° e 4° grado.',
      },
      {
        name: '7° grado alterato (manca la sensibile)',
        offsets: [0, 2, 4, 5, 7, 9, 10, 12],
        tag: 'ear_maj_err7',
        detail: 'Il 7° grado è abbassato di un semitono e perde la spinta della sensibile verso la tonica.',
      },
    ];
    const allVerifyNames = scaleVerificationTemplates.map((t) => t.name);

    const stopDegreeTemplates = [
      {
        name: '2° grado (Sopratonica)',
        offsets: [0, 2],
        tag: 'ear_maj_stop2',
        detail: 'La scala sale di un solo tono e si ferma sul 2° grado.',
        minDiff: 2,
      },
      {
        name: '3° grado (Mediante)',
        offsets: [0, 2, 4],
        tag: 'ear_maj_stop3',
        detail: 'La scala sale sui primi 3 gradi e si ferma sulla Mediante (3° grado).',
        minDiff: 1,
      },
      {
        name: '4° grado (Sottodominante)',
        offsets: [0, 2, 4, 5],
        tag: 'ear_maj_stop4',
        detail: 'Si ferma sul 4° grado, subito dopo il primo semitono (3°–4°).',
        minDiff: 2,
      },
      {
        name: '5° grado (Dominante)',
        offsets: [0, 2, 4, 5, 7],
        tag: 'ear_maj_stop5',
        detail: 'La scala si ferma sul 5° grado (Dominante).',
        minDiff: 1,
      },
      {
        name: '6° grado (Sopradominante)',
        offsets: [0, 2, 4, 5, 7, 9],
        tag: 'ear_maj_stop6',
        detail: 'Sale oltre la Dominante e si ferma sul 6° grado.',
        minDiff: 2,
      },
      {
        name: '7° grado (Sensibile sospesa)',
        offsets: [0, 2, 4, 5, 7, 9, 11],
        tag: 'ear_maj_stop7',
        detail: 'La scala si arresta sulla Sensibile (7° grado), un semitono prima di risolvere.',
        minDiff: 1,
      },
      {
        name: '8° grado (Ottava · Tonica raggiunta)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_stop8',
        detail: 'La scala completa tutti i gradi fino alla risoluzione sull’8° grado (Tonica).',
        minDiff: 1,
      },
    ];
    const activeStops = stopDegreeTemplates.filter((s) => s.minDiff <= maxDiff);
    const activeStopNames = activeStops.map((s) => s.name);

    const degreeContextTemplates = [
      { label: '2° grado (Sopratonica)', offset: 2, tag: 'ear_ctx_2', minDiff: 2 },
      { label: '3° grado (Mediante)', offset: 4, tag: 'ear_ctx_3', minDiff: 1 },
      { label: '4° grado (Sottodominante)', offset: 5, tag: 'ear_ctx_4', minDiff: 1 },
      { label: '5° grado (Dominante)', offset: 7, tag: 'ear_ctx_5', minDiff: 1 },
      { label: '6° grado (Sopradominante)', offset: 9, tag: 'ear_ctx_6', minDiff: 2 },
      { label: '7° grado (Sensibile)', offset: 11, tag: 'ear_ctx_7', minDiff: 1 },
    ];
    const activeCtxDegrees = degreeContextTemplates.filter((d) => d.minDiff <= maxDiff);
    const activeCtxLabels = activeCtxDegrees.map((d) => d.label);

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
          prompt: `Ascolta la scala dalla tonica ${sc.root}: la formula T–T–S–T–T–T–S è integra o c’è un grado alterato?`,
          subPrompt: `Ear Training · Diagnosi Scala Maggiore (${sc.root})`,
          options: shuffled,
          correctIndex: shuffled.indexOf(tpl.name),
          explanation: `${tpl.name} su ${sc.root}: ${tpl.detail}`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: tpl.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 130,
          },
          revealKeyboardMidi: tpl.offsets.slice(0, 7).map((o) => sc.rootMidi + o),
          parMs: 6000,
        });
      }

      for (const st of activeStops) {
        const stopPick = pickDistractors(activeStopNames, st.name, 3, rng);
        pool.push({
          id: `maj_ear_stop_${sc.root}_${st.tag}`,
          signatureHash: `scale-maggiori:ear:stop:${sc.root}:${st.tag}`,
          topicId: 'scale-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${st.tag}_${sc.root}`,
          prompt: `Ascolta la scala di ${sc.root} Maggiore dalla tonica: su quale grado si ferma?`,
          subPrompt: 'Ear Training · Arresto sui gradi della scala',
          options: stopPick.options,
          correctIndex: stopPick.correctIndex,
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

      for (const deg of activeCtxDegrees) {
        const ctxPick = pickDistractors(activeCtxLabels, deg.label, 3, rng);
        pool.push({
          id: `maj_ear_ctx_${sc.root}_${deg.tag}`,
          signatureHash: `scale-maggiori:ear:ctx:${sc.root}:${deg.tag}`,
          topicId: 'scale-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${deg.tag}_${sc.root}`,
          prompt: `Dopo il richiamo iniziale in ${sc.root} Maggiore, quale grado viene suonato e tenuto per ultimo?`,
          subPrompt: 'Ear Training · Riconoscimento grado nel contesto tonale',
          options: ctxPick.options,
          correctIndex: ctxPick.correctIndex,
          explanation: `In ${sc.root} Maggiore la nota finale sostenuta è il ${deg.label}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: [0, 2, 4, 5, 7, 0, deg.offset].map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 126,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + deg.offset],
          parMs: 6200,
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
      const minorOffsets = [0, 2, 3, 5, 7, 8, 10];
      const fullOctaveMidis = [...minorOffsets, 12].map((o) => sc.rootMidi + o);
      const sevenNoteMidis = minorOffsets.map((o) => sc.rootMidi + o);
      const usesFlats = sc.accidentals.includes('bemoll');

      // 1. Relative major (minor -> major)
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
        subPrompt: 'Tonalità relative · Stessa armatura',
        options: relPick.options,
        correctIndex: relPick.correctIndex,
        explanation: `Salendo di 3 semitoni da ${sc.root} si trova ${sc.relativeMajor} Maggiore (${sc.accidentals}).`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: fullOctaveMidis,
          playbackStyle: 'melodic-up',
          tempoBpm: 126,
        },
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5200,
      });

      // 2. Reverse relative minor (major -> minor)
      const revRelPick = pickDistractors(
        NATURAL_MINOR_SCALES.map((s) => `${s.root} (${s.italianRoot})`),
        `${sc.root} (${sc.italianRoot})`,
        3,
        rng,
      );
      pool.push({
        id: `min_rev_rel_${sc.root}`,
        signatureHash: `minore:quiz:revrel:${sc.root}`,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `relativa_inversa_${sc.root}`,
        prompt: `Qual è la tonalità relativa minore naturale di ${sc.relativeMajor} Maggiore?`,
        subPrompt: 'Tonalità relative · Dalla maggiore alla minore',
        options: revRelPick.options,
        correctIndex: revRelPick.correctIndex,
        explanation: `Scendendo di 3 semitoni da ${sc.relativeMajor} si trova ${sc.root} (${sc.italianRoot}), con armatura: ${sc.accidentals}.`,
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5200,
      });

      // 3. Characteristic minor degrees (3rd, 6th, 7th, plus 2nd/4th/5th at int+)
      const targetDegs = maxDiff === 1 ? [2, 5, 6] : [1, 2, 4, 5, 6];
      const degLabelMap: Record<number, string> = {
        1: '2° grado',
        2: '3° grado (b3)',
        4: '5° grado',
        5: '6° grado (b6)',
        6: '7° grado (b7)',
      };
      for (const degIdx of targetDegs) {
        const correct = sc.notes[degIdx];
        const pick = pickDistractors(allNotes, correct, 3, rng);
        const degName = degLabelMap[degIdx];
        pool.push({
          id: `min_deg_${sc.root}_${degIdx + 1}`,
          signatureHash: `minore:quiz:deg:${sc.root}:${degIdx + 1}`,
          topicId: 'scala-minore-naturale',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `grado_min_${degIdx + 1}`,
          prompt: `Qual è il ${degName} della scala di ${sc.italianRoot} naturale?`,
          subPrompt: 'Gradi della scala minore naturale',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `La scala di ${sc.italianRoot} naturale è [${sc.notes.join(' · ')}]: il ${degIdx + 1}° grado è ${correct}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: fullOctaveMidis.slice(0, degIdx + 1),
            playbackStyle: 'melodic-up',
            tempoBpm: 138,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + minorOffsets[degIdx]],
          keyboardAnswer: {
            expectedMidis: [sc.rootMidi + minorOffsets[degIdx]],
            matchByPitchClass: true,
            anchorMidi: sc.rootMidi,
            instruction: `Con la tonica ${sc.root.replace('m', '')} evidenziata, tocca il ${degIdx + 1}° grado della scala minore naturale.`,
          },
          parMs: 5600,
        });
      }

      // 4. Full 7-note interactive keyboard construction for Natural Minor
      const buildSpelling = buildDiatonicScaleSpellingDistractors(sc.notes, rng);
      pool.push({
        id: `min_build_${sc.root}`,
        signatureHash: `minore:quiz:build:${sc.root}`,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_min_${sc.root}`,
        prompt: `Costruisci sulla tastiera le 7 note della scala di ${sc.italianRoot} naturale (${sc.root}).`,
        subPrompt: 'Costruzione completa della scala sulla tastiera',
        options: buildSpelling.options,
        correctIndex: buildSpelling.correctIndex,
        explanation: `Seguendo T–S–T–T–S–T–T da ${sc.root.replace('m', '')} si ottengono: ${sc.notes.join(' · ')}.`,
        audioPrompt: {
          kind: 'scale',
          midiNotes: fullOctaveMidis,
          playbackStyle: 'melodic-up',
          tempoBpm: 126,
        },
        revealKeyboardMidi: sevenNoteMidis,
        keyboardAnswer: {
          expectedMidis: sevenNoteMidis,
          matchByPitchClass: true,
          anchorMidi: sc.rootMidi,
          instruction: `Partendo dalla tonica evidenziata, seleziona tutte e 7 le note di ${sc.italianRoot} naturale.`,
        },
        parMs: 8500,
      });

      // 5. Diatonic spelling for scales with accidentals
      if (sc.notes.some((n) => n.includes('#') || n.includes('b'))) {
        const spellPick = buildDiatonicScaleSpellingDistractors(sc.notes, rng);
        pool.push({
          id: `min_spell_${sc.root}`,
          signatureHash: `minore:quiz:spell:${sc.root}`,
          topicId: 'scala-minore-naturale',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: 'ortografia_min_diatonica',
          prompt: `Qual è la scrittura diatonica corretta della scala di ${sc.italianRoot} naturale?`,
          subPrompt: 'Ortografia diatonica (tutte le 7 lettere una volta)',
          options: spellPick.options,
          correctIndex: spellPick.correctIndex,
          explanation: `In ${sc.italianRoot} naturale ogni lettera A–G compare una sola volta: ${sc.notes.join(' · ')}.`,
          revealKeyboardMidi: sevenNoteMidis,
          parMs: 6000,
        });
      }

      // 6. Staff reading (first 5 degrees)
      const staffPick = pickDistractors(
        NATURAL_MINOR_SCALES.map((s) => `${s.italianRoot} (${s.root})`),
        `${sc.italianRoot} (${sc.root})`,
        3,
        rng,
      );
      pool.push({
        id: `min_staff_${sc.root}`,
        signatureHash: `minore:quiz:staff:${sc.root}`,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_min_${sc.root}`,
        prompt: 'Osserva i primi 5 gradi sul pentagramma: a quale scala minore naturale appartengono?',
        subPrompt: 'Lettura sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Le prime cinque note (${sc.notes.slice(0, 5).join(' · ')}) aprono la scala di ${sc.italianRoot} naturale.`,
        visualHint: {
          kind: 'staff',
          midiNotes: [0, 2, 3, 5, 7].map((o) => sc.rootMidi + o),
          preferFlats: usesFlats,
        },
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 6000,
      });

      // 7. Accidentals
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
        revealKeyboardMidi: sevenNoteMidis,
        parMs: 5400,
      });
    }

    // 8. Core rules of the Natural Minor scale
    const minorRuleQs = [
      {
        id: 'min_rule_semitones',
        hash: 'minore:quiz:rule:semitones',
        tag: 'struttura_min_tsttstt',
        prompt: 'Tra quali gradi cadono sempre i due semitoni di ogni scala minore naturale?',
        subPrompt: 'Struttura della scala minore naturale',
        correct: 'Tra 2°–3° grado e tra 5°–6° grado',
        choices: [
          'Tra 2°–3° grado e tra 5°–6° grado',
          'Tra 3°–4° grado e tra 7°–8° grado',
          'Tra 1°–2° grado e tra 6°–7° grado',
          'Tra 4°–5° grado e tra 7°–8° grado',
        ],
        exp: 'Nella formula T–S–T–T–S–T–T i semitoni cadono tra 2°–3° grado e tra 5°–6° grado.',
      },
      {
        id: 'min_rule_parallel',
        hash: 'minore:quiz:rule:parallel',
        tag: 'gradi_abbassati',
        prompt: 'Confrontata con la scala maggiore parallela dalla stessa tonica, quali gradi abbassa la minore naturale?',
        subPrompt: 'Confronto parallelo Maggiore / Minore',
        correct: '3°, 6° e 7° grado (b3, b6, b7)',
        choices: [
          '3°, 6° e 7° grado (b3, b6, b7)',
          'Solo il 3° grado (b3)',
          '2°, 4° e 6° grado (b2, b4, b6)',
          '3° e 5° grado (b3, b5)',
        ],
        exp: 'Rispetto alla maggiore (1–2–3–4–5–6–7), la minore naturale abbassa 3°, 6° e 7° grado: 1–2–b3–4–5–b6–b7.',
      },
      {
        id: 'min_rule_distance',
        hash: 'minore:quiz:rule:distance',
        tag: 'distanza_relativa',
        prompt: 'Di quanti semitoni si scende da una tonica maggiore per trovare la sua relativa minore naturale?',
        subPrompt: 'Relazione tra tonalità relative',
        correct: '3 semitoni (una terza minore sotto)',
        choices: [
          '3 semitoni (una terza minore sotto)',
          '2 semitoni (un tono sotto)',
          '4 semitoni (una terza maggiore sotto)',
          '5 semitoni (una quarta sotto)',
        ],
        exp: 'La relativa minore si trova sul 6° grado della scala maggiore, cioè esattamente 3 semitoni sotto la tonica maggiore.',
      },
    ];
    for (const q of minorRuleQs) {
      const pick = pickDistractors(q.choices, q.correct, 3, rng);
      pool.push({
        id: q.id,
        signatureHash: q.hash,
        topicId: 'scala-minore-naturale',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: q.tag,
        prompt: q.prompt,
        subPrompt: q.subPrompt,
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: q.exp,
        parMs: 4900,
      });
    }
  } else {
    // EAR TRAINING (Modulo 04 - Minore Naturale)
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

    const minorCtxDegrees = [
      { label: '2° grado (Sopratonica)', offset: 2, tag: 'ear_min_ctx_2', minDiff: 2 },
      { label: '3° grado minore (b3)', offset: 3, tag: 'ear_min_ctx_b3', minDiff: 1 },
      { label: '4° grado (Sottodominante)', offset: 5, tag: 'ear_min_ctx_4', minDiff: 1 },
      { label: '5° grado (Dominante)', offset: 7, tag: 'ear_min_ctx_5', minDiff: 1 },
      { label: '6° grado minore (b6)', offset: 8, tag: 'ear_min_ctx_b6', minDiff: 1 },
      { label: '7° grado minore (b7)', offset: 10, tag: 'ear_min_ctx_b7', minDiff: 1 },
    ];
    const activeMinorCtx = minorCtxDegrees.filter((d) => d.minDiff <= maxDiff);
    const activeMinorCtxLabels = activeMinorCtx.map((d) => d.label);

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
          subPrompt: 'Ear Training · Confronto Minore Naturale / Maggiore',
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
          subPrompt: 'Ear Training · Gradi caratteristici b3, b6, b7',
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

      for (const deg of activeMinorCtx) {
        const ctxPick = pickDistractors(activeMinorCtxLabels, deg.label, 3, rng);
        pool.push({
          id: `min_ear_ctx_${sc.root}_${deg.tag}`,
          signatureHash: `minore:ear:ctx:${sc.root}:${deg.tag}`,
          topicId: 'scala-minore-naturale',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${deg.tag}_${sc.root}`,
          prompt: `Dopo il richiamo iniziale in ${sc.italianRoot} naturale, quale grado viene suonato per ultimo?`,
          subPrompt: 'Ear Training · Gradi nel contesto minore naturale',
          options: ctxPick.options,
          correctIndex: ctxPick.correctIndex,
          explanation: `In ${sc.italianRoot} naturale la nota finale sostenuta è il ${deg.label}.`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: [0, 2, 3, 5, 7, 0, deg.offset].map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 124,
          },
          revealKeyboardMidi: [sc.rootMidi, sc.rootMidi + deg.offset],
          parMs: 6200,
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
      const preferFlatTarget =
        iv.semitones === 1 || iv.semitones === 3 || iv.semitones === 8 || iv.semitones === 10;

      // 1. Semitones -> Interval name (+ keyboard construction on C4)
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

      // 2. Identify ascending interval between two concrete notes (preserves int_pair_65_1 Gb!)
      for (const rootMidi of roots.slice(0, 4)) {
        const targetMidi = rootMidi + iv.semitones;
        const rootName = midiToNoteName(rootMidi, false).replace(/\d/, '');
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

      // 3. Multi-root keyboard construction & descending calculation (int/adv)
      const buildRoot = roots[(iv.semitones + 1) % 5];
      const buildTarget = buildRoot + iv.semitones;
      const buildRootName = midiToNoteName(buildRoot, false).replace(/\d/, '');
      const buildTargetName = midiToNoteName(buildTarget, preferFlatTarget).replace(/\d/, '');
      const noteChoices = CHROMATIC_NOTES.map((n) => (preferFlatTarget ? n.flatName : n.sharpName));
      const buildPick = pickDistractors(noteChoices, buildTargetName, 3, rng);
      pool.push({
        id: `int_build_${buildRoot}_${iv.semitones}`,
        signatureHash: `intervalli:quiz:build:${buildRoot}:${iv.semitones}`,
        topicId: 'intervalli',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_int_${iv.shortName}`,
        prompt: `Partendo da ${buildRootName}, quale nota completa una ${iv.italianName} (${iv.shortName}) ascendente?`,
        subPrompt: 'Costruzione intervalli su fondamentali diverse',
        options: buildPick.options,
        correctIndex: buildPick.correctIndex,
        explanation: `Salendo di ${iv.semitones} semitoni da ${buildRootName} si raggiunge ${buildTargetName}.`,
        audioPrompt: { kind: 'interval', midiNotes: [buildRoot, buildTarget], playbackStyle: 'melodic-up' },
        revealKeyboardMidi: [buildRoot, buildTarget],
        keyboardAnswer: {
          expectedMidis: [buildRoot, buildTarget],
          matchByPitchClass: false,
          anchorMidi: buildRoot,
          instruction: `Seleziona ${buildRootName} e la nota che forma una ${iv.italianName} ascendente.`,
        },
        parMs: 5400,
      });

      // 4. Staff reading of ascending intervals
      const staffPick = pickDistractors(
        allowed.map((x) => `${x.italianName} (${x.shortName})`),
        `${iv.italianName} (${iv.shortName})`,
        3,
        rng,
      );
      pool.push({
        id: `int_staff_${iv.semitones}`,
        signatureHash: `intervalli:quiz:staff:${iv.semitones}`,
        topicId: 'intervalli',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_int_${iv.shortName}`,
        prompt: 'Leggi le due note sul pentagramma da Do (C4): quale intervallo rappresentano?',
        subPrompt: 'Lettura degli intervalli sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Sul pentagramma sono raffigurati C4 e ${midiToNoteName(60 + iv.semitones, preferFlatTarget)}: ${iv.italianName} (${iv.semitones} semitoni).`,
        audioPrompt: { kind: 'interval', midiNotes: [60, 60 + iv.semitones], playbackStyle: 'melodic-up' },
        visualHint: {
          kind: 'staff',
          midiNotes: [60, 60 + iv.semitones],
          preferFlats: preferFlatTarget,
        },
        revealKeyboardMidi: [60, 60 + iv.semitones],
        parMs: 5800,
      });

      if (maxDiff >= 2) {
        const descRoot = roots[(iv.semitones + 2) % 4];
        const descTop = descRoot + iv.semitones;
        const descTopName = midiToNoteName(descTop, preferFlatTarget).replace(/\d/, '');
        const descLowName = midiToNoteName(descRoot, false).replace(/\d/, '');
        const descPick = pickDistractors(
          allowed.map((x) => `${x.italianName} (${x.shortName})`),
          `${iv.italianName} (${iv.shortName})`,
          3,
          rng,
        );
        pool.push({
          id: `int_desc_${descTop}_${descRoot}`,
          signatureHash: `intervalli:quiz:desc:${descTop}:${descRoot}`,
          topicId: 'intervalli',
          mode: 'quiz',
          skillLevel: level,
          conceptTag: `intervallo_disc_${iv.shortName}`,
          prompt: `Quale intervallo discendente separa ${descTopName} scendendo fino a ${descLowName}?`,
          subPrompt: 'Calcolo intervallare discendente',
          options: descPick.options,
          correctIndex: descPick.correctIndex,
          explanation: `Scendendo da ${descTopName} a ${descLowName} si coprono ${iv.semitones} semitoni: ${iv.italianName}.`,
          audioPrompt: { kind: 'interval', midiNotes: [descTop, descRoot], playbackStyle: 'melodic-down' },
          revealKeyboardMidi: [descRoot, descTop],
          parMs: 5800,
        });
      }
    }

    // 5. Interval classification rules (strictly avoiding forbidden terms like 'rivolto', 'triade')
    const intervalTheoryQs = [
      {
        id: 'int_rule_giusti',
        hash: 'intervalli:quiz:rule:giusti',
        tag: 'famiglia_giusti',
        prompt: 'Oltre all’unisono, quali gradi intervallari appartengono alla famiglia degli intervalli "Giusti" (consonanze perfette)?',
        correct: '4ª, 5ª e 8ª',
        choices: [
          '4ª, 5ª e 8ª',
          '2ª, 3ª e 6ª',
          '3ª, 6ª e 7ª',
          '2ª, 4ª e 7ª',
        ],
        exp: 'Nell’armonia classica gli intervalli di 4ª, 5ª e 8ª (oltre all’unisono) appartengono alla categoria dei Giusti.',
        midis: [60, 67],
      },
      {
        id: 'int_rule_terze',
        hash: 'intervalli:quiz:rule:terze',
        tag: 'qualita_terze',
        prompt: 'Quanti semitoni separano una 3ª minore da una 3ª maggiore?',
        correct: 'La 3ª minore misura 3 semitoni, la 3ª maggiore 4 semitoni',
        choices: [
          'La 3ª minore misura 3 semitoni, la 3ª maggiore 4 semitoni',
          'La 3ª minore misura 2 semitoni, la 3ª maggiore 5 semitoni',
          'Misurano entrambe esattamente 4 semitoni',
          'La 3ª minore misura 4 semitoni, la 3ª maggiore 5 semitoni',
        ],
        exp: 'La differenza tra modo maggiore e minore nasce proprio da quel singolo semitono tra 3m (3 ST) e 3M (4 ST).',
        midis: [60, 63, 60, 64],
      },
      ...(maxDiff >= 3
        ? [
            {
              id: 'int_rule_tritone',
              hash: 'intervalli:quiz:rule:tritone',
              tag: 'tritono_simmetria',
              prompt: 'Quale intervallo divide esattamente a metà l’ottava (in due parti simmetriche uguali) generando la massima tensione armonica?',
              correct: 'Tritono (4ª aumentata / 5ª diminuita)',
              choices: [
                'Tritono (4ª aumentata / 5ª diminuita)',
                '5ª giusta',
                '4ª giusta',
                '6ª minore',
              ],
              exp: 'Il tritono misura 6 semitoni (3 toni interi), esattamente metà dei 12 semitoni dell’ottava.',
              midis: [60, 66],
            },
          ]
        : []),
    ];
    for (const q of intervalTheoryQs) {
      const pick = pickDistractors(q.choices, q.correct, 3, rng);
      pool.push({
        id: q.id,
        signatureHash: q.hash,
        topicId: 'intervalli',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: q.tag,
        prompt: q.prompt,
        subPrompt: 'Classificazione e consonanza degli intervalli',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: q.exp,
        revealKeyboardMidi: q.midis,
        parMs: 5000,
      });
    }
  } else {
    // EAR TRAINING: Ascending, descending, and harmonic intervals
    const styles: ('melodic-up' | 'melodic-down' | 'harmonic')[] =
      maxDiff === 1 ? ['melodic-up'] : ['melodic-up', 'melodic-down', 'harmonic'];

    const rootsPerInterval = maxDiff === 1 ? 3 : 2;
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
      const preferFlats = tr.notes.some((n) => n.includes('b'));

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

      // 2. Build triad from symbol — strictly prioritize same-root variants (+ synthetic same-root spellings if needed)
      const sameRootTriads = CONCRETE_TRIADS.filter((x) => x.root === tr.root).map((x) => x.notes.join(' · '));
      const syntheticSameRoot = TRIAD_TYPES.filter((t) => t.quality !== tr.quality).map((t) =>
        t.semitones
          .map((o, idx) =>
            idx === 0 ? tr.root : midiToNoteName(tr.rootMidi + o, preferFlats || o === 3 || o === 6).replace(/\d/, ''),
          )
          .join(' · '),
      );
      const primarySameRoot = Array.from(new Set([...sameRootTriads, ...syntheticSameRoot]));
      const extraDistractors = CONCRETE_TRIADS.filter((x) => x.root !== tr.root).map((x) => x.notes.join(' · '));
      const bPick = pickPrioritizedDistractors(
        primarySameRoot,
        extraDistractors,
        tr.notes.join(' · '),
        3,
        rng,
      );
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

      // 3. Staff reading of triads (first 16 triads)
      const staffPick = pickDistractors(qualityNames, def.italianName, 3, rng);
      pool.push({
        id: `tri_staff_${tr.symbol}`,
        signatureHash: `triadi:quiz:staff:${tr.symbol}`,
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_triade_${tr.quality}`,
        prompt: `Osserva l’accordo su fondamentale ${tr.root} sul pentagramma: quale triade è scritta?`,
        subPrompt: 'Lettura delle triadi sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Le note sovrapposte (${tr.notes.join(' · ')}) formano ${tr.symbol} (${def.italianName}).`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'harmonic' },
        visualHint: { kind: 'staff', midiNotes: chordMidis, preferFlats },
        revealKeyboardMidi: chordMidis,
        parMs: 6000,
      });

      // 4. Missing 3rd note completion with single-note keyboard answer
      const altThirdFlat = midiToNoteName(tr.rootMidi + (def.semitones[1] === 4 ? 3 : 4), true).replace(/\d/, '');
      const altThirdSharp = midiToNoteName(tr.rootMidi + (def.semitones[1] === 4 ? 3 : 4), false).replace(/\d/, '');
      const secondDeg = midiToNoteName(tr.rootMidi + 2, preferFlats).replace(/\d/, '');
      const fourthDeg = midiToNoteName(tr.rootMidi + 5, preferFlats).replace(/\d/, '');
      const thirdPick = pickPrioritizedDistractors(
        [altThirdFlat, altThirdSharp, secondDeg, fourthDeg],
        CHROMATIC_NOTES.map((n) => (preferFlats ? n.flatName : n.sharpName)),
        tr.notes[1],
        3,
        rng,
      );
      pool.push({
        id: `tri_miss3_${tr.symbol}`,
        signatureHash: `triadi:quiz:miss3:${tr.symbol}`,
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `mancante_3_${tr.quality}`,
        prompt: `Per formare ${tr.symbol} (${def.italianName}) hai già ${tr.notes[0]} e ${tr.notes[2]}: quale 3ª manca?`,
        subPrompt: 'Completamento della terza dell’accordo',
        options: thirdPick.options,
        correctIndex: thirdPick.correctIndex,
        explanation: `In ${tr.symbol} (${tr.notes.join(' – ')}) la 3ª è ${tr.notes[1]}.`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'arpeggio' },
        revealKeyboardMidi: chordMidis,
        keyboardAnswer: {
          expectedMidis: [chordMidis[1]],
          matchByPitchClass: true,
          anchorMidi: tr.rootMidi,
          instruction: `Con la fondamentale ${tr.root} evidenziata, tocca la 3ª mancante di ${tr.symbol}.`,
        },
        parMs: 5200,
      });
    }

    // 5. Triad interval architecture theory questions
    for (const def of TRIAD_TYPES) {
      const pick = pickDistractors(
        TRIAD_TYPES.map((t) => t.structureLabel),
        def.structureLabel,
        3,
        rng,
      );
      pool.push({
        id: `tri_struct_${def.quality}`,
        signatureHash: `triadi:quiz:struct:${def.quality}`,
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `struttura_triade_${def.quality}`,
        prompt: `Quale combinazione di terze costruisce una ${def.italianName}?`,
        subPrompt: 'Architettura intervallare delle triadi',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `La ${def.italianName} si costruisce con ${def.structureLabel}: suono ${def.character.toLowerCase()}.`,
        parMs: 4900,
      });
    }
  } else {
    // EAR TRAINING: Major, Minor, Augmented, Diminished (arpeggio & harmonic across beginner too)
    const styles: ('arpeggio' | 'harmonic')[] = ['arpeggio', 'harmonic'];
    for (const tr of triads) {
      const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
      const chordMidis = def.semitones.map((o) => tr.rootMidi + o);
      for (const style of styles) {
        if (maxDiff === 1 && style === 'harmonic' && tr.rootMidi % 2 === 1) continue;
        const qPick = pickDistractors(qualityNames, def.italianName, 3, rng);
        pool.push({
          id: `tri_ear_${tr.symbol}_${style}`,
          signatureHash: `triadi:ear:${style}:${tr.symbol}`,
          topicId: 'triadi',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_triade_${tr.quality}_${style}`,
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

  const availableQualities = Array.from(new Set(baseTriads.map((t) => t.quality)));
  const allQualInvLabels = availableQualities.flatMap((q) => {
    const qDef = TRIAD_TYPES.find((t) => t.quality === q)!;
    return inversionSpecs.map((inv) => `${qDef.italianName} · ${inv.label}`);
  });

  for (const tr of baseTriads) {
    const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
    const rootMidis = def.semitones.map((o) => tr.rootMidi + o);
    const preferFlats = tr.notes.some((n) => n.includes('b'));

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
      const qualInvLabel = `${def.italianName} · ${inv.label}`;
      const sameQualOtherInvs = inversionSpecs
        .filter((x) => x.invIdx !== inv.invIdx)
        .map((x) => `${def.italianName} · ${x.label}`);

      if (mode === 'quiz') {
        // 1. Identify triad quality + inversion from bass-to-top note order (4 genuine musical options)
        const invPick = pickPrioritizedDistractors(
          sameQualOtherInvs,
          allQualInvLabels,
          qualInvLabel,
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
          prompt: `Le note suonate dal basso verso l’alto sono ${orderedNotes.join(' · ')} (fondamentale ${tr.root}): quale qualità e posizione rappresentano?`,
          subPrompt: 'Riconoscimento qualità e rivolto dalle note',
          options: invPick.options,
          correctIndex: invPick.correctIndex,
          explanation: `Con ${orderedNotes[0]} al basso (${inv.bassRole}), ${tr.symbol} è una ${qualInvLabel} (${slashSymbol}).`,
          audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: 'arpeggio' },
          visualHint: { kind: 'keyboard', midiNotes: voicedMidis, highlightRootMidi: voicedMidis[0] },
          revealKeyboardMidi: voicedMidis,
          parMs: 5600,
        });

        // 2. Bass note / voicing construction for a given position (no bass-note or anchorMidi spoiler!)
        const bassNote = orderedNotes[0];
        if (inv.invIdx === 0) {
          const rootOrder = `${tr.notes[0]} · ${tr.notes[1]} · ${tr.notes[2]}`;
          const inv1Order = `${tr.notes[1]} · ${tr.notes[2]} · ${tr.notes[0]}`;
          const inv2Order = `${tr.notes[2]} · ${tr.notes[0]} · ${tr.notes[1]}`;
          const altMidNote = midiToNoteName(
            tr.rootMidi + (def.semitones[1] === 4 ? 3 : 4),
            preferFlats || def.semitones[1] === 4,
          ).replace(/\d/, '');
          const wrongQualOrder = `${tr.notes[0]} · ${altMidNote} · ${tr.notes[2]}`;
          const voicingPick = pickDistractors(
            [inv1Order, inv2Order, wrongQualOrder],
            rootOrder,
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
            prompt: `Qual è la disposizione corretta delle note (dal basso verso l’alto) per la triade ${tr.symbol} in Stato fondamentale?`,
            subPrompt: 'Disposizione delle voci nei rivolti',
            options: voicingPick.options,
            correctIndex: voicingPick.correctIndex,
            explanation: `In Stato fondamentale le note salgono in ordine 1ª–3ª–5ª: ${rootOrder}.`,
            audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: 'arpeggio' },
            revealKeyboardMidi: voicedMidis,
            keyboardAnswer: {
              expectedMidis: voicedMidis,
              matchByPitchClass: true,
              requireExactBass: true,
              instruction: `Costruisci ${tr.symbol} in Stato fondamentale posizionando le note dal basso verso l’alto.`,
            },
            parMs: 5800,
          });
        } else {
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
              instruction: `Costruisci ${tr.symbol} in ${inv.label} mettendo al basso la nota corretta.`,
            },
            parMs: 5800,
          });
        }

        // 3. Slash-chord decoding & staff reading for 1st/2nd inversions (no literal bassNote match in options)
        if (inv.invIdx > 0) {
          const correctSlashMeaning = `${def.italianName} di ${tr.root} in ${inv.label} (${inv.bassRole} al basso)`;
          const wrongSlashMeanings = [
            ...inversionSpecs
              .filter((x) => x.invIdx !== inv.invIdx)
              .map((x) => `${def.italianName} di ${tr.root} in ${x.label} (${x.bassRole} al basso)`),
            `Triade con fondamentale ${bassNote} in stato fondamentale`,
          ];
          const slashPick = pickDistractors(wrongSlashMeanings, correctSlashMeaning, 3, rng);
          pool.push({
            id: `riv_slash_${tr.symbol}_${inv.shortCode}`,
            signatureHash: `rivolti:quiz:slash:${tr.symbol}:${inv.shortCode}`,
            topicId: 'rivolti-triadi',
            mode: 'quiz',
            skillLevel: level,
            conceptTag: `slash_${inv.shortCode}_${tr.quality}`,
            prompt: `Cosa indica la sigla ${slashSymbol} su uno spartito moderno?`,
            subPrompt: 'Decodifica della notazione slash',
            options: slashPick.options,
            correctIndex: slashPick.correctIndex,
            explanation: `Nella sigla ${slashSymbol}, a sinistra (${tr.symbol}) c’è l’accordo e a destra (${bassNote}) la nota al basso: ${correctSlashMeaning}.`,
            audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: 'harmonic' },
            visualHint: { kind: 'staff', midiNotes: voicedMidis, preferFlats },
            revealKeyboardMidi: voicedMidis,
            parMs: 5500,
          });
        }
      } else {
        // EAR TRAINING: Distinguish genuine Triad Quality + Inversion combinations (zero fake chords, zero quality leak)
        const earPick = pickPrioritizedDistractors(
          sameQualOtherInvs,
          allQualInvLabels,
          qualInvLabel,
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
          prompt: 'Ascolta la nota più grave e il colore dell’accordo: riconosci qualità e rivolto della triade.',
          subPrompt: `Ear Training · Qualità e rivolto (${style === 'arpeggio' ? 'Arpeggio' : 'Armonico'})`,
          options: earPick.options,
          correctIndex: earPick.correctIndex,
          explanation: `Era ${slashSymbol} (${orderedNotes.join('–')}): ${qualInvLabel} con ${inv.bassRole} al basso.`,
          audioPrompt: { kind: 'chord', midiNotes: voicedMidis, playbackStyle: style },
          revealKeyboardMidi: voicedMidis,
          parMs: 6000,
        });
      }
    }
  }

  if (mode === 'quiz') {
    // Adjacent-interval geometry questions (how to spot inversions visually on keyboard/staff)
    const geometryQs = [
      {
        id: 'riv_geom_root',
        hash: 'rivolti:quiz:geom:root',
        tag: 'geometria_rivolti',
        prompt: 'Quale disposizione intervallare tra voci adiacenti (dal basso verso l’alto) caratterizza lo Stato fondamentale?',
        correct: 'Due terze sovrapposte (nessuna 4ª giusta tra note adiacenti)',
        choices: [
          'Due terze sovrapposte (nessuna 4ª giusta tra note adiacenti)',
          'Una 3ª in basso seguita da una 4ª giusta in alto',
          'Una 4ª giusta in basso seguita da una 3ª in alto',
          'Due quarte giuste consecutive',
        ],
        exp: 'In posizione stretta lo Stato fondamentale impila esclusivamente terze (1–3–5); la 4ª giusta compare solo nei rivolti.',
      },
      {
        id: 'riv_geom_inv1',
        hash: 'rivolti:quiz:geom:inv1',
        tag: 'geometria_rivolti',
        prompt: 'Nel 1° rivolto di una triade in posizione stretta, dove si trova l’intervallo caratteristico di 4ª giusta tra note adiacenti?',
        correct: 'In alto (tra la 5ª dell’accordo e la fondamentale raddoppiata sopra)',
        choices: [
          'In alto (tra la 5ª dell’accordo e la fondamentale raddoppiata sopra)',
          'In basso (tra il basso e la nota intermedia)',
          'Non compare nessuna 4ª giusta nel 1° rivolto',
          'Solo tra la nota più grave e la più acuta',
        ],
        exp: 'Nel 1° rivolto (3–5–1), tra 3ª e 5ª c’è una terza, mentre tra 5ª e 1ª superiore compare la 4ª giusta.',
      },
      {
        id: 'riv_geom_inv2',
        hash: 'rivolti:quiz:geom:inv2',
        tag: 'geometria_rivolti',
        prompt: 'Nel 2° rivolto di una triade in posizione stretta, dove si trova l’intervallo di 4ª giusta tra note adiacenti?',
        correct: 'In basso (tra la 5ª al basso e la fondamentale sopra di essa)',
        choices: [
          'In basso (tra la 5ª al basso e la fondamentale sopra di essa)',
          'In alto (tra le due voci superiori)',
          'Non ci sono intervalli di 4ª nel 2° rivolto',
          'Tra fondamentale e 3ª soltanto all’ottava sotto',
        ],
        exp: 'Il 2° rivolto è chiamato "quarta e sesta" (6/4) proprio perché la 4ª giusta parte dal basso (tra 5ª e tonica).',
      },
    ];
    for (const gq of geometryQs) {
      const pick = pickDistractors(gq.choices, gq.correct, 3, rng);
      pool.push({
        id: gq.id,
        signatureHash: gq.hash,
        topicId: 'rivolti-triadi',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: gq.tag,
        prompt: gq.prompt,
        subPrompt: 'Lettura visiva dei rivolti (regola della 4ª)',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: gq.exp,
        parMs: 5200,
      });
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
      const preferFlats = ch.notes.some((n) => n.includes('b'));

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

      // 2. Build 7th chord notes — strictly prioritize same-root variants (+ synthetic same-root spellings)
      const sameRoot = CONCRETE_SEVENTHS.filter((x) => x.root === ch.root).map((x) => x.notes.join(' · '));
      const syntheticSameRoot = SEVENTH_TYPES.filter((t) => t.quality !== ch.quality).map((t) =>
        t.semitones
          .map((o, idx) =>
            idx === 0 ? ch.root : midiToNoteName(ch.rootMidi + o, preferFlats || o === 3 || o === 6 || o === 10).replace(/\d/, ''),
          )
          .join(' · '),
      );
      const primarySameRoot = Array.from(new Set([...sameRoot, ...syntheticSameRoot]));
      const others = CONCRETE_SEVENTHS.filter((x) => x.root !== ch.root).map((x) => x.notes.join(' · '));
      const bPick = pickPrioritizedDistractors(
        primarySameRoot,
        others,
        ch.notes.join(' · '),
        3,
        rng,
      );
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

      // 3. Staff reading of 7th chord
      const staffPick = pickDistractors(allQualityNames, def.italianName, 3, rng);
      pool.push({
        id: `sev_staff_${ch.symbol}`,
        signatureHash: `settime:quiz:staff:${ch.symbol}`,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_settima_${ch.quality}`,
        prompt: `Osserva la quadriade su fondamentale ${ch.root} sul pentagramma: quale accordo di settima è scritto?`,
        subPrompt: 'Lettura delle quadriadi sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Sul pentagramma compaiono ${ch.notes.join(' · ')}: accordo ${ch.symbol} (${def.italianName}).`,
        audioPrompt: { kind: 'chord', midiNotes: chordMidis, playbackStyle: 'harmonic' },
        visualHint: { kind: 'staff', midiNotes: chordMidis, preferFlats },
        revealKeyboardMidi: chordMidis,
        parMs: 6200,
      });
    }

    // 4. Circle of Fifths questions (dominant V7 -> I & key signatures)
    const circleEntries = CIRCLE_OF_FIFTHS.filter((c) => c.difficulty <= maxDiff);
    const allAccLabels = CIRCLE_OF_FIFTHS.map((c) => c.accidentalsLabel);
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
        subPrompt: 'Circolo delle Quinte · Risoluzione armonica',
        options: domPick.options,
        correctIndex: domPick.correctIndex,
        explanation: `${entry.major}7 è il V7 di ${entry.dominantOf} Maggiore (una quinta giusta sotto ${entry.major}).`,
        parMs: 5200,
      });

      const accPick = pickDistractors(allAccLabels, entry.accidentalsLabel, 3, rng);
      pool.push({
        id: `cof_sig_${entry.major}`,
        signatureHash: `settime:quiz:cof_sig:${entry.major}`,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `circolo_armatura_${entry.major}`,
        prompt: `Nel Circolo delle Quinte, quante alterazioni ha la tonalità di ${entry.major} Maggiore (relativa ${entry.minor})?`,
        subPrompt: 'Geometria delle tonalità nel Circolo delle Quinte',
        options: accPick.options,
        correctIndex: accPick.correctIndex,
        explanation: `${entry.major} Maggiore (relativa minore ${entry.minor}) occupa il passo ${entry.fifthsStep >= 0 ? `+${entry.fifthsStep}` : entry.fifthsStep} con ${entry.accidentalsLabel}.`,
        parMs: 5200,
      });
    }

    // 5. Seventh chord theory & V7 tritone resolution
    const seventhTheoryQs = [
      {
        id: 'sev_rule_tritone',
        hash: 'settime:quiz:rule:tritone',
        tag: 'tritono_dominante',
        prompt: 'Quali due note di un accordo di Settima di Dominante (es. G7: G–B–D–F) formano il tritono che spinge alla risoluzione su Do?',
        correct: 'La 3ª maggiore (B) e la 7ª minore (F)',
        choices: [
          'La 3ª maggiore (B) e la 7ª minore (F)',
          'La fondamentale (G) e la 5ª giusta (D)',
          'La fondamentale (G) e la 3ª maggiore (B)',
          'La 5ª giusta (D) e la 7ª minore (F)',
        ],
        exp: 'Tra la 3ª maggiore (sensibile B) e la 7ª minore (F) ci sono 6 semitoni (tritono): B sale a C ed F scende a E.',
        midis: [67, 71, 74, 77],
      },
      {
        id: 'sev_rule_diatonic_v',
        hash: 'settime:quiz:rule:diatonic_v',
        tag: 'settima_gradi_maj',
        prompt: 'Armonizzando la Scala Maggiore a 4 voci, su quale grado nasce l’unico accordo naturale di Settima di Dominante?',
        correct: 'Sul V grado',
        choices: [
          'Sul V grado',
          'Sul I grado',
          'Sul II grado',
          'Sul IV grado',
        ],
        exp: 'Sui gradi I e IV nasce Maj7, su II–III–VI nasce m7, sul VII m7b5 e solo sul V grado nasce la Settima di Dominante (7, es. G7 in Do Maggiore).',
        midis: [67, 71, 74, 77],
      },
      ...(maxDiff >= 2
        ? [
            {
              id: 'sev_rule_diatonic_vii',
              hash: 'settime:quiz:rule:diatonic_vii',
              tag: 'settima_gradi_maj',
              prompt: 'Quale quadriade si costruisce diatonicamente sul VII grado di ogni Scala Maggiore (es. su Si in Do Maggiore)?',
              correct: 'Semidiminuito (m7b5)',
              choices: [
                'Semidiminuito (m7b5)',
                'Settima diminuita (°7)',
                'Minore settima (m7)',
                'Settima di dominante (7)',
              ],
              exp: 'Sovrapponendo B–D–F–A nella scala di Do Maggiore si ottiene Bm7b5 (triade diminuita + 7ª minore).',
              midis: [59, 62, 65, 69],
            },
          ]
        : []),
    ];
    for (const q of seventhTheoryQs) {
      const pick = pickDistractors(q.choices, q.correct, 3, rng);
      pool.push({
        id: q.id,
        signatureHash: q.hash,
        topicId: 'accordi-settima',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: q.tag,
        prompt: q.prompt,
        subPrompt: 'Funzioni e struttura delle quadriadi',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: q.exp,
        audioPrompt: { kind: 'chord', midiNotes: q.midis, playbackStyle: 'arpeggio' },
        revealKeyboardMidi: q.midis,
        parMs: 5400,
      });
    }
  } else {
    // EAR TRAINING: Identify 7th chord qualities
    const styles: ('arpeggio' | 'harmonic')[] = ['arpeggio', 'harmonic'];
    const earNames = allowedTypes.length >= 4 ? allowedTypes.map((t) => t.italianName) : allQualityNames;
    for (const ch of allowedChords) {
      const def = SEVENTH_TYPES.find((t) => t.quality === ch.quality)!;
      const chordMidis = def.semitones.map((o) => ch.rootMidi + o);
      for (const style of styles) {
        if (maxDiff === 1 && style === 'harmonic' && ch.rootMidi % 2 === 1) continue;
        const qPick = pickDistractors(earNames, def.italianName, 3, rng);
        pool.push({
          id: `sev_ear_${ch.symbol}_${style}`,
          signatureHash: `settime:ear:${style}:${ch.symbol}`,
          topicId: 'accordi-settima',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_settima_${ch.quality}_${style}`,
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

function generateScaleMinoriArmMelPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);

  const minorVariants = [
    {
      root: 'Am',
      tonic: 'A',
      rootMidi: 57,
      nat7: 'G',
      arm7: 'G#',
      mel6: 'F#',
      armNotes: ['A', 'B', 'C', 'D', 'E', 'F', 'G#'],
      melNotes: ['A', 'B', 'C', 'D', 'E', 'F#', 'G#'],
      v7Chord: 'E7',
      difficulty: 1,
    },
    {
      root: 'Em',
      tonic: 'E',
      rootMidi: 64,
      nat7: 'D',
      arm7: 'D#',
      mel6: 'C#',
      armNotes: ['E', 'F#', 'G', 'A', 'B', 'C', 'D#'],
      melNotes: ['E', 'F#', 'G', 'A', 'B', 'C#', 'D#'],
      v7Chord: 'B7',
      difficulty: 1,
    },
    {
      root: 'Dm',
      tonic: 'D',
      rootMidi: 62,
      nat7: 'C',
      arm7: 'C#',
      mel6: 'B',
      armNotes: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C#'],
      melNotes: ['D', 'E', 'F', 'G', 'A', 'B', 'C#'],
      v7Chord: 'A7',
      difficulty: 1,
    },
    {
      root: 'Cm',
      tonic: 'C',
      rootMidi: 60,
      nat7: 'Bb',
      arm7: 'B',
      mel6: 'A',
      armNotes: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'B'],
      melNotes: ['C', 'D', 'Eb', 'F', 'G', 'A', 'B'],
      v7Chord: 'G7',
      difficulty: 1,
    },
    {
      root: 'Gm',
      tonic: 'G',
      rootMidi: 67,
      nat7: 'F',
      arm7: 'F#',
      mel6: 'E',
      armNotes: ['G', 'A', 'Bb', 'C', 'D', 'Eb', 'F#'],
      melNotes: ['G', 'A', 'Bb', 'C', 'D', 'E', 'F#'],
      v7Chord: 'D7',
      difficulty: 2,
    },
    {
      root: 'Fm',
      tonic: 'F',
      rootMidi: 65,
      nat7: 'Eb',
      arm7: 'E',
      mel6: 'D',
      armNotes: ['F', 'G', 'Ab', 'Bb', 'C', 'Db', 'E'],
      melNotes: ['F', 'G', 'Ab', 'Bb', 'C', 'D', 'E'],
      v7Chord: 'C7',
      difficulty: 2,
    },
    {
      root: 'Bm',
      tonic: 'B',
      rootMidi: 59,
      nat7: 'A',
      arm7: 'A#',
      mel6: 'G#',
      armNotes: ['B', 'C#', 'D', 'E', 'F#', 'G', 'A#'],
      melNotes: ['B', 'C#', 'D', 'E', 'F#', 'G#', 'A#'],
      v7Chord: 'F#7',
      difficulty: 3,
    },
  ];

  const allowedKeys = minorVariants.filter((k) => k.difficulty <= maxDiff);
  const allArm7 = minorVariants.map((k) => k.arm7);
  const allMelPairs = minorVariants.map((k) => `${k.mel6} e ${k.arm7}`);
  const allV7s = minorVariants.map((k) => k.v7Chord);

  if (mode === 'quiz') {
    for (const k of allowedKeys) {
      const armMidis = [0, 2, 3, 5, 7, 8, 11, 12].map((o) => k.rootMidi + o);
      const melMidis = [0, 2, 3, 5, 7, 9, 11, 12].map((o) => k.rootMidi + o);
      const preferFlats = k.armNotes.some((n) => n.includes('b'));

      // 1. Leading tone in Harmonic Minor + single-note keyboard answer
      const pick7 = pickDistractors(allArm7, k.arm7, 3, rng);
      pool.push({
        id: `minam_arm7_${k.root}`,
        signatureHash: `min-arm-mel:quiz:arm7:${k.root}`,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `sensibile_armonica_${k.root}`,
        prompt: `Qual è il 7° grado innalzato (sensibile) della scala di ${k.root} Armonica?`,
        subPrompt: 'Minore Armonica · Innalzamento del 7° grado',
        options: pick7.options,
        correctIndex: pick7.correctIndex,
        explanation: `In ${k.root} naturale il 7° grado è ${k.nat7}; innalzandolo di un semitono si ottiene la sensibile ${k.arm7} (${k.armNotes.join(' – ')}).`,
        audioPrompt: { kind: 'scale', midiNotes: armMidis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        revealKeyboardMidi: armMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: [k.rootMidi + 11],
          matchByPitchClass: true,
          anchorMidi: k.rootMidi,
          instruction: `Con la tonica ${k.tonic} evidenziata, tocca il 7° grado (sensibile) di ${k.root} Armonica.`,
        },
        parMs: 5200,
      });

      // 2. Full 7-note interactive keyboard construction for Harmonic Minor
      const armBuildSpelling = buildDiatonicScaleSpellingDistractors(k.armNotes, rng);
      pool.push({
        id: `minam_arm_build_${k.root}`,
        signatureHash: `min-arm-mel:quiz:armbuild:${k.root}`,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `costruzione_armonica_${k.root}`,
        prompt: `Costruisci sulla tastiera le 7 note della scala di ${k.root} Armonica.`,
        subPrompt: 'Costruzione scala Minore Armonica',
        options: armBuildSpelling.options,
        correctIndex: armBuildSpelling.correctIndex,
        explanation: `${k.root} Armonica combina b6 (${k.armNotes[5]}) e sensibile 7M (${k.arm7}): [${k.armNotes.join(' · ')}].`,
        audioPrompt: { kind: 'scale', midiNotes: armMidis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        revealKeyboardMidi: armMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: armMidis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: k.rootMidi,
          instruction: `Seleziona tutte e 7 le note della scala di ${k.root} Armonica.`,
        },
        parMs: 7800,
      });

      // 3. Melodic Minor 6th and 7th degrees + 7-note keyboard construction
      const correctPair = `${k.mel6} e ${k.arm7}`;
      const pickMel = pickDistractors(allMelPairs, correctPair, 3, rng);
      pool.push({
        id: `minam_mel67_${k.root}`,
        signatureHash: `min-arm-mel:quiz:mel67:${k.root}`,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `sesta_settima_melodica_${k.root}`,
        prompt: `Quali sono il 6° e il 7° grado della scala di ${k.root} Melodica ascendente?`,
        subPrompt: 'Gradi superiori della Minore Melodica',
        options: pickMel.options,
        correctIndex: pickMel.correctIndex,
        explanation: `${k.root} Melodica innalza sia il 6° (${k.mel6}) sia il 7° (${k.arm7}) grado rispetto alla minore naturale: [${k.melNotes.join(' – ')}].`,
        audioPrompt: { kind: 'scale', midiNotes: melMidis, playbackStyle: 'melodic-up', tempoBpm: 128 },
        revealKeyboardMidi: melMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: melMidis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: k.rootMidi,
          instruction: `Costruisci le 7 note di ${k.root} Melodica ascendente sulla tastiera.`,
        },
        parMs: 5600,
      });

      // 4. Staff reading of upper tetrachord (5-b6-7-8 Harmonic vs 5-6-7-8 Melodic)
      const isHarmonic = k.rootMidi % 2 === 1;
      const tetrLabel = isHarmonic
        ? `${k.root} Armonica (b6 e 7M)`
        : `${k.root} Melodica ascendente (6M e 7M)`;
      const tetrChoices = [
        `${k.root} Armonica (b6 e 7M)`,
        `${k.root} Melodica ascendente (6M e 7M)`,
        `${k.root} Minore Naturale (b6 e b7)`,
        `${k.tonic} Maggiore (3M, 6M, 7M)`,
      ];
      const staffTetrMidis = isHarmonic
        ? [7, 8, 11, 12].map((o) => k.rootMidi + o)
        : [7, 9, 11, 12].map((o) => k.rootMidi + o);
      const staffPick = pickDistractors(tetrChoices, tetrLabel, 3, rng);
      pool.push({
        id: `minam_staff_${k.root}`,
        signatureHash: `min-arm-mel:quiz:staff:${k.root}`,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `pentagramma_minam_${k.root}`,
        prompt: `Osserva il 2° tetracordo (gradi 5°–6°–7°–8°) su ${k.tonic} sul pentagramma: quale scala identifica?`,
        subPrompt: 'Lettura del 2° tetracordo sul pentagramma',
        options: staffPick.options,
        correctIndex: staffPick.correctIndex,
        explanation: `Il 2° tetracordo mostra chiaramente le alterazioni di ${tetrLabel}.`,
        visualHint: { kind: 'staff', midiNotes: staffTetrMidis, preferFlats },
        audioPrompt: { kind: 'scale', midiNotes: isHarmonic ? armMidis : melMidis, playbackStyle: 'melodic-up', tempoBpm: 124 },
        revealKeyboardMidi: (isHarmonic ? armMidis : melMidis).slice(0, 7),
        parMs: 6000,
      });

      // 5. Dominant V7 generated by Harmonic/Melodic Minor
      const pickV7 = pickDistractors(allV7s, k.v7Chord, 3, rng);
      pool.push({
        id: `minam_v7_${k.root}`,
        signatureHash: `min-arm-mel:quiz:v7:${k.root}`,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `dominante_v7_${k.root}`,
        prompt: `Quale accordo di settima di dominante nasce sul V grado di ${k.root} Armonica?`,
        subPrompt: 'Funzione della sensibile nella cadenza V7 → i',
        options: pickV7.options,
        correctIndex: pickV7.correctIndex,
        explanation: `La sensibile ${k.arm7} diventa la 3ª maggiore dell’accordo sul V grado, generando ${k.v7Chord} che risolve su ${k.root}.`,
        revealKeyboardMidi: [k.rootMidi + 7, k.rootMidi + 11, k.rootMidi + 14, k.rootMidi + 17],
        parMs: 5400,
      });
    }

    // 6. Structural & interval questions across harmonic/melodic minor
    const theoryQs = [
      {
        id: 'minam_aug2',
        hash: 'min-arm-mel:quiz:aug2',
        tag: 'intervallo_2aum',
        prompt: 'Quale intervallo caratteristico si forma tra il 6° e il 7° grado nella scala Minore Armonica?',
        correct: '2ª aumentata (3 semitoni)',
        choices: ['2ª aumentata (3 semitoni)', '2ª maggiore (2 semitoni)', '2ª minore (1 semitono)', '4ª giusta (5 semitoni)'],
        exp: 'Tra b6 (8 ST) e 7M (11 ST) intercorrono esattamente 3 semitoni (una 2ª aumentata), fonte del timbro esotico della minore armonica.',
        midis: [65, 68],
      },
      {
        id: 'minam_mel_why',
        hash: 'min-arm-mel:quiz:melwhy',
        tag: 'scopo_melodica',
        prompt: 'Perché nasce storicamente la scala Minore Melodica rispetto alla Minore Armonica?',
        correct: 'Innalza il 6° grado per eliminare il salto di 2ª aumentata tra b6 e 7',
        choices: [
          'Innalza il 6° grado per eliminare il salto di 2ª aumentata tra b6 e 7',
          'Abbassa il 5° grado per creare un tritono con la tonica',
          'Elimina la 3ª minore rendendo la scala uguale alla maggiore',
          'Raddoppia il numero di note fino a 12 semitoni',
        ],
        exp: 'Innalzando il 6° grado a 6ª maggiore, la distanza tra 6° e 7° grado torna a essere un tono intero (2 ST), rendendo fluida la melodia.',
        midis: [57, 59, 60, 62, 64, 66, 68, 69],
      },
      {
        id: 'minam_mel_desc',
        hash: 'min-arm-mel:quiz:meldesc',
        tag: 'melodica_discendente',
        prompt: 'Nella pratica classica, come viene eseguita di regola la scala Minore Melodica nella fase discendente?',
        correct: 'Scende come Minore Naturale (ripristinando b7 e b6)',
        choices: [
          'Scende come Minore Naturale (ripristinando b7 e b6)',
          'Mantiene invariati sia 6° che 7° grado innalzati',
          'Abbassa anche il 2° grado di un semitono',
          'Elimina il 3° grado minore diventando maggiore',
        ],
        exp: 'Nella tradizione classica, scendendo non serve la sensibile verso l’alto: si ripristinano b7 e b6 tornando alla Minore Naturale.',
        midis: [69, 67, 65, 64, 62, 60, 59, 57],
      },
      {
        id: 'minam_tonic_chord',
        hash: 'min-arm-mel:quiz:tonichord',
        tag: 'accordo_tonica_arm',
        prompt: 'Quale quadriade si costruisce sul I grado sia della Minore Armonica che della Minore Melodica?',
        correct: 'Minore con settima maggiore: m(maj7)',
        choices: [
          'Minore con settima maggiore: m(maj7)',
          'Minore settima standard: m7',
          'Settima di dominante: 7',
          'Semidiminuito: m7b5',
        ],
        exp: 'Sovrapponendo 1–b3–5–7M si ottiene l’accordo m(maj7), simbolo tipico della tonica in minore armonica e melodica.',
        midis: [57, 60, 64, 68],
      },
      {
        id: 'minam_tetrachord',
        hash: 'min-arm-mel:quiz:tetrachord',
        tag: 'tetracordo_superiore',
        prompt: 'Quali gradi differenziano la Minore Melodica ascendente dalla Scala Maggiore parallela?',
        correct: 'Solo il 3° grado (b3 invece di 3M)',
        choices: [
          'Solo il 3° grado (b3 invece di 3M)',
          'Sia il 3° che il 6° grado (b3, b6)',
          'Il 3°, il 6° e il 7° grado (b3, b6, b7)',
          'Solo il 7° grado (b7)',
        ],
        exp: 'La Minore Melodica ha formula 1–2–b3–4–5–6–7: è identica a una Scala Maggiore tranne che per la 3ª minore (b3).',
        midis: [60, 62, 63, 65, 67, 69, 71, 72],
      },
      ...(maxDiff >= 2
        ? [
            {
              id: 'minam_vii_dim7',
              hash: 'min-arm-mel:quiz:viidim7',
              tag: 'accordo_vii_dim7',
              prompt: 'Quale quadriade nasce sul VII grado (la sensibile) della Minore Armonica?',
              correct: 'Accordo di Settima Diminuita (°7)',
              choices: [
                'Accordo di Settima Diminuita (°7)',
                'Accordo di Settima Maggiore (Maj7)',
                'Accordo di Settima di Dominante (7)',
                'Accordo Minore Settima (m7)',
              ],
              exp: 'Costruendo per terze sopra il 7° grado innalzato in Minore Armonica (es. G#–B–D–F in Am) nasce la quadriade G#°7.',
              midis: [68, 71, 74, 77],
            },
          ]
        : []),
    ];

    for (const t of theoryQs) {
      const pick = pickDistractors(t.choices, t.correct, 3, rng);
      pool.push({
        id: t.id,
        signatureHash: t.hash,
        topicId: 'scale-minori-arm-mel',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: t.tag,
        prompt: t.prompt,
        subPrompt: 'Teoria delle Scale Minori Armonica e Melodica',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: t.exp,
        audioPrompt: { kind: 'scale', midiNotes: t.midis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        revealKeyboardMidi: t.midis,
        parMs: 5600,
      });
    }
  } else {
    // EAR TRAINING: Distinguish Natural vs Harmonic vs Melodic Minor vs Major across minor roots
    const scaleFlavors = [
      {
        name: 'Minore Naturale (b6, b7)',
        offsets: [0, 2, 3, 5, 7, 8, 10, 12],
        tag: 'ear_min_nat',
        desc: 'Mantiene sia il 6° sia il 7° grado minori (nessuna sensibile verso la tonica).',
      },
      {
        name: 'Minore Armonica (b6, 7M — salto 2ª aum.)',
        offsets: [0, 2, 3, 5, 7, 8, 11, 12],
        tag: 'ear_min_arm',
        desc: 'Combina 6ª minore (b6) e 7ª maggiore (7M), creando il salto drammatico di 3 semitoni.',
      },
      {
        name: 'Minore Melodica (6M, 7M — suono fluido)',
        offsets: [0, 2, 3, 5, 7, 9, 11, 12],
        tag: 'ear_min_mel',
        desc: 'Innalza sia il 6° sia il 7° grado: parte bassa minore (b3), parte alta maggiore (6M, 7M).',
      },
      {
        name: 'Scala Maggiore parallela (3M, 6M, 7M)',
        offsets: [0, 2, 4, 5, 7, 9, 11, 12],
        tag: 'ear_maj_par',
        desc: 'Ha la 3ª maggiore (3M) oltre a 6M e 7M: suono interamente maggiore.',
      },
    ];
    const flavorNames = scaleFlavors.map((f) => f.name);

    const earRoots = allowedKeys.slice(0, 5);
    for (const k of earRoots) {
      for (const fl of scaleFlavors) {
        const shuffled = deterministicShuffle(flavorNames, rng);
        pool.push({
          id: `minam_ear_${k.root}_${fl.tag}`,
          signatureHash: `min-arm-mel:ear:${k.root}:${fl.tag}`,
          topicId: 'scale-minori-arm-mel',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `${fl.tag}_${k.root}`,
          prompt: `Ascolta la scala sulla tonica ${k.tonic}: quale variante minore (o maggiore) riconosci?`,
          subPrompt: 'Ear Training · Confronto Naturale / Armonica / Melodica',
          options: shuffled,
          correctIndex: shuffled.indexOf(fl.name),
          explanation: `${fl.name} su ${k.tonic}: ${fl.desc}`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: fl.offsets.map((o) => k.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 122,
          },
          revealKeyboardMidi: fl.offsets.slice(0, 7).map((o) => k.rootMidi + o),
          parMs: 6200,
        });
      }
    }
  }

  return pool;
}

function generateModiMaggioriPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const allowedModes = MAJOR_MODES.filter((m) => m.difficulty <= maxDiff);
  const modeNamePool = allowedModes.map((m) => m.name);
  const charPool = allowedModes.map((m) => m.characteristicNote);
  const cleanChordQualityByModeId: Record<string, string> = {
    ionico: 'Maj7 (Settima Maggiore)',
    dorico: 'm7 (Minore Settima)',
    frigio: 'm7 (Minore Settima)',
    lidio: 'Maj7 (Settima Maggiore)',
    misolidio: '7 (Settima di Dominante)',
    eolio: 'm7 (Minore Settima)',
    locrio: 'm7b5 (Semidiminuito)',
  };
  const cleanChordQualityPool = [
    'Maj7 (Settima Maggiore)',
    'm7 (Minore Settima)',
    '7 (Settima di Dominante)',
    'm7b5 (Semidiminuito)',
  ];

  const nonCRootsByModeId: Record<string, { label: string; midi: number; preferFlats?: boolean }> = {
    ionico: { label: 'C (Do)', midi: 60 },
    dorico: { label: 'D (Re)', midi: 62 },
    frigio: { label: 'E (Mi)', midi: 64 },
    lidio: { label: 'F (Fa)', midi: 65 },
    misolidio: { label: 'G (Sol)', midi: 67 },
    eolio: { label: 'A (La)', midi: 57 },
    locrio: { label: 'B (Si)', midi: 59 },
  };

  if (mode === 'quiz') {
    for (const m of allowedModes) {
      // 1. Characteristic note of each mode (strictly level-gated)
      const charPick = pickDistractors(charPool, m.characteristicNote, 3, rng);
      const cMidis = m.semitones.map((o) => 60 + o);
      pool.push({
        id: `modmaj_char_${m.id}`,
        signatureHash: `modi-maggiori:quiz:char:${m.id}`,
        topicId: 'modi-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `caratteristica_${m.id}`,
        prompt: `Quale nota o intervallo caratterizza maggiormente il modo ${m.name}?`,
        subPrompt: `Grado ${m.degreeRoman} della Scala Maggiore`,
        options: charPick.options,
        correctIndex: charPick.correctIndex,
        explanation: `Il modo ${m.name} (${m.degreeRoman} grado) si riconosce per: ${m.characteristicNote}.`,
        audioPrompt: { kind: 'scale', midiNotes: cMidis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        revealKeyboardMidi: cMidis.slice(0, 7),
        parMs: 5400,
      });

      // 2. Harmonized chord quality on degree (degree-free options so Roman numeral never leaks!) + C keyboard construction
      const cleanChordQuality = cleanChordQualityByModeId[m.id] ?? 'Maj7 (Settima Maggiore)';
      const chordPick = pickDistractors(cleanChordQualityPool, cleanChordQuality, 3, rng);
      pool.push({
        id: `modmaj_harm_${m.id}`,
        signatureHash: `modi-maggiori:quiz:harm:${m.id}`,
        topicId: 'modi-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `armonizzazione_${m.id}`,
        prompt: `Quale quadriade nasce armonizzando il ${m.degreeRoman} grado (modo ${m.name}) della Scala Maggiore?`,
        subPrompt: 'Armonizzazione a 4 voci della Scala Maggiore',
        options: chordPick.options,
        correctIndex: chordPick.correctIndex,
        explanation: `Sul ${m.degreeRoman} grado (${m.name}) della scala maggiore si costruisce l’accordo ${cleanChordQuality} (es. in Do: ${m.chordSymbolOnC}).`,
        revealKeyboardMidi: cMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: cMidis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: 60,
          instruction: `Costruisci il modo C ${m.name} sulla tastiera partendo dalla tonica C evidenziata.`,
        },
        parMs: 5200,
      });

      // 3. Natural diatonic mode on its native C-major degree + keyboard & staff reading (no mode-name leak in instruction!)
      const nativeRoot = nonCRootsByModeId[m.id];
      const nativeMidis = m.semitones.map((o) => nativeRoot.midi + o);
      const degPick = pickDistractors(modeNamePool, m.name, 3, rng);
      pool.push({
        id: `modmaj_native_${m.id}`,
        signatureHash: `modi-maggiori:quiz:native:${m.id}:${nativeRoot.midi}`,
        topicId: 'modi-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `modo_su_${nativeRoot.midi}_${m.id}`,
        prompt: `Suonando solo tasti bianchi (scala di Do Maggiore) a partire da ${nativeRoot.label} (${m.degreeRoman} grado), quale modo si ottiene?`,
        subPrompt: 'Derivazione dei modi dai gradi della scala madre',
        options: degPick.options,
        correctIndex: degPick.correctIndex,
        explanation: `Partendo da ${nativeRoot.label} sui tasti di Do Maggiore nasce il modo ${nativeRoot.label.split(' ')[0]} ${m.name}.`,
        audioPrompt: { kind: 'scale', midiNotes: nativeMidis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        visualHint: { kind: 'staff', midiNotes: nativeMidis.slice(0, 5), preferFlats: false },
        revealKeyboardMidi: nativeMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: nativeMidis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: nativeRoot.midi,
          instruction: `Partendo dalla tonica ${nativeRoot.label} evidenziata, suona le 7 note del modo richiesto (solo tasti bianchi).`,
        },
        parMs: 5800,
      });
    }

    // 4. Concrete Scale-Chord relation across tonalities C, G, F, strictly gated by mode difficulty
    const chordScaleRelations = [
      { chord: 'Cmaj7', key: 'tonalità di Do (I grado)', modeName: 'Ionico (Maggiore)', rootMidi: 60, offsets: MAJOR_MODES[0].semitones, difficulty: 1 },
      { chord: 'Dm7', key: 'tonalità di Do (II grado)', modeName: 'Dorico', rootMidi: 62, offsets: MAJOR_MODES[1].semitones, difficulty: 1 },
      { chord: 'Em7', key: 'tonalità di Do (III grado)', modeName: 'Frigio', rootMidi: 64, offsets: MAJOR_MODES[2].semitones, difficulty: 2 },
      { chord: 'Fmaj7', key: 'tonalità di Do (IV grado)', modeName: 'Lidio', rootMidi: 65, offsets: MAJOR_MODES[3].semitones, difficulty: 1 },
      { chord: 'G7', key: 'tonalità di Do (V grado)', modeName: 'Misolidio', rootMidi: 67, offsets: MAJOR_MODES[4].semitones, difficulty: 1 },
      { chord: 'Am7', key: 'tonalità di Do (VI grado)', modeName: 'Eolio (Minore Naturale)', rootMidi: 57, offsets: MAJOR_MODES[5].semitones, difficulty: 2 },
      { chord: 'Bm7b5', key: 'tonalità di Do (VII grado)', modeName: 'Locrio', rootMidi: 59, offsets: MAJOR_MODES[6].semitones, difficulty: 3 },
      { chord: 'Am7', key: 'tonalità di Sol (II grado)', modeName: 'Dorico', rootMidi: 57, offsets: MAJOR_MODES[1].semitones, difficulty: 1 },
      { chord: 'D7', key: 'tonalità di Sol (V grado)', modeName: 'Misolidio', rootMidi: 62, offsets: MAJOR_MODES[4].semitones, difficulty: 1 },
      { chord: 'Cmaj7', key: 'tonalità di Sol (IV grado)', modeName: 'Lidio', rootMidi: 60, offsets: MAJOR_MODES[3].semitones, difficulty: 1 },
      { chord: 'Gm7', key: 'tonalità di Fa (II grado)', modeName: 'Dorico', rootMidi: 67, offsets: MAJOR_MODES[1].semitones, difficulty: 1 },
      { chord: 'C7', key: 'tonalità di Fa (V grado)', modeName: 'Misolidio', rootMidi: 60, offsets: MAJOR_MODES[4].semitones, difficulty: 1 },
      { chord: 'Bbmaj7', key: 'tonalità di Fa (IV grado)', modeName: 'Lidio', rootMidi: 58, offsets: MAJOR_MODES[3].semitones, difficulty: 1 },
    ].filter((r) => r.difficulty <= maxDiff);

    for (let i = 0; i < chordScaleRelations.length; i++) {
      const rel = chordScaleRelations[i];
      const pick = pickDistractors(modeNamePool, rel.modeName, 3, rng);
      const midis = rel.offsets.map((o) => rel.rootMidi + o);
      pool.push({
        id: `modmaj_rel_${i}_${rel.chord}`,
        signatureHash: `modi-maggiori:quiz:rel:${i}:${rel.chord}:${rel.modeName}`,
        topicId: 'modi-maggiori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `relazione_${rel.modeName.split(' ')[0]}`,
        prompt: `Su un accordo ${rel.chord} in ${rel.key}, quale modo della scala madre suona in relazione scala–accordo?`,
        subPrompt: 'Relazione Scala–Accordo · Improvvisazione e Armonia',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `${rel.chord} occupa quel grado in ${rel.key}: il modo associato è quindi ${rel.modeName} dalla stessa tonica dell’accordo.`,
        audioPrompt: { kind: 'scale', midiNotes: midis, playbackStyle: 'melodic-up', tempoBpm: 126 },
        revealKeyboardMidi: midis.slice(0, 7),
        parMs: 5500,
      });
    }
  } else {
    // EAR TRAINING: Identify major modes by ear across roots C, D, F, G (beginner=4 modes*4 roots=16; int=6*4=24; adv=7*4=28)
    const earRoots = [
      { label: 'C (Do)', midi: 60 },
      { label: 'D (Re)', midi: 62 },
      { label: 'F (Fa)', midi: 65 },
      { label: 'G (Sol)', midi: 67 },
    ];
    const earOptions = allowedModes.map((m) => m.name);

    for (const root of earRoots) {
      for (const m of allowedModes) {
        const pick = pickDistractors(earOptions, m.name, 3, rng);
        const midis = m.semitones.map((o) => root.midi + o);
        pool.push({
          id: `modmaj_ear_${m.id}_${root.midi}`,
          signatureHash: `modi-maggiori:ear:${m.id}:${root.midi}`,
          topicId: 'modi-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_modo_${m.id}_${root.midi}`,
          prompt: `Ascolta il modo costruito sulla tonica ${root.label}: quale modo riconosci?`,
          subPrompt: 'Ear Training · Colori dei modi diatonici',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Era il modo ${m.name} (${m.degreeRoman} grado) — tratto tipico: ${m.characteristicNote}.`,
          audioPrompt: { kind: 'scale', midiNotes: midis, playbackStyle: 'melodic-up', tempoBpm: 124 },
          revealKeyboardMidi: midis.slice(0, 7),
          parMs: 6200,
        });
      }
    }
  }

  return pool;
}

function generateModiMinoriPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const allowedModes = MINOR_MODES.filter((m) => m.difficulty <= maxDiff);
  const modeNamePool = allowedModes.map((m) => m.name);
  const chordQualityPool = allowedModes.map((m) => m.chordQualityLabel);
  const charPool = allowedModes.map((m) => m.characteristicNote);

  const practicalRoots: Record<string, { label: string; midi: number }> = {
    'minore-melodico-i': { label: 'A (La)', midi: 57 },
    'dorico-b2': { label: 'D (Re)', midi: 62 },
    'lidio-aumentato': { label: 'Eb (Mib)', midi: 63 },
    'lidio-dominante': { label: 'F (Fa)', midi: 65 },
    'misolidio-b13': { label: 'G (Sol)', midi: 67 },
    'locrio-nat2': { label: 'A (La)', midi: 57 },
    'superlocrio-alterata': { label: 'G (Sol)', midi: 67 },
    'frigio-dominante': { label: 'E (Mi)', midi: 64 },
  };

  const chordDescByModeId: Record<string, string> = {
    'minore-melodico-i': 'una quadriade di tonica m(maj7) con 6ª e 7ª maggiori',
    'dorico-b2': 'un accordo m7sus4 con 9ª minore sul II grado',
    'lidio-aumentato': 'una quadriade con 3ª maggiore, 5ª eccedente e 7ª maggiore',
    'lidio-dominante': 'un accordo di 7ª con 11ª eccedente (#11) non risolutivo',
    'misolidio-b13': 'un accordo di 7ª con 6ª minore sul V grado della Minore Melodica',
    'locrio-nat2': 'un accordo semidiminuito (m7b5) con 9ª naturale',
    'superlocrio-alterata': 'un accordo di 7ª sul VII grado con tensioni b9, #9, #11 e b13',
    'frigio-dominante': 'un accordo di 7ª con 9ª minore che risolve su tonica minore',
  };

  if (mode === 'quiz') {
    for (const m of allowedModes) {
      const parentName = m.parentSystem === 'harmonic-minor' ? 'Minore Armonica' : 'Minore Melodica';
      // 1. Parent system + degree -> Characteristic tension/intervals (+ keyboard on C, no mode alias spoiler!)
      const charPick = pickDistractors(charPool, m.characteristicNote, 3, rng);
      const midis = m.semitones.map((o) => 60 + o);
      pool.push({
        id: `modmin_char_${m.id}`,
        signatureHash: `modi-minori:quiz:char:${m.id}`,
        topicId: 'modi-minori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `char_${m.id}`,
        prompt: `Quali alterazioni o tensioni caratterizzano il modo costruito sul grado ${m.degreeRoman} della scala ${parentName}?`,
        subPrompt: 'Tensioni caratteristiche dei modi minori',
        options: charPick.options,
        correctIndex: charPick.correctIndex,
        explanation: `${m.name} (${m.degreeRoman} della ${parentName}) è caratterizzato da: ${m.characteristicNote}.`,
        audioPrompt: { kind: 'scale', midiNotes: midis, playbackStyle: 'melodic-up', tempoBpm: 124 },
        revealKeyboardMidi: midis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: midis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: 60,
          instruction: `Costruisci il modo del grado ${m.degreeRoman} (${parentName}) partendo da Do (C) evidenziato.`,
        },
        parMs: 5600,
      });

      // 2. Harmonized chord description -> Mode (without repeating mode-name tokens!)
      const modePick = pickDistractors(modeNamePool, m.name, 3, rng);
      const chordDesc = chordDescByModeId[m.id] ?? m.chordQualityLabel;
      pool.push({
        id: `modmin_chord2mode_${m.id}`,
        signatureHash: `modi-minori:quiz:c2m:${m.id}`,
        topicId: 'modi-minori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `relazione_${m.id}`,
        prompt: `Quale modo minore si abbina per eccellenza a ${chordDesc}?`,
        subPrompt: 'Armonizzazione e relazione scala–accordo minore',
        options: modePick.options,
        correctIndex: modePick.correctIndex,
        explanation: `Su ${m.chordQualityLabel} (${m.degreeRoman}) la scelta idiomatica è ${m.name}.`,
        audioPrompt: { kind: 'scale', midiNotes: midis, playbackStyle: 'melodic-up', tempoBpm: 124 },
        revealKeyboardMidi: midis.slice(0, 7),
        parMs: 5600,
      });

      // 3. Degree + parent system -> Chord Quality + non-C idiomatic keyboard construction (no mode-name spoiler!)
      const qualPick = pickDistractors(chordQualityPool, m.chordQualityLabel, 3, rng);
      const idiomaticRoot = practicalRoots[m.id] ?? { label: 'D (Re)', midi: 62 };
      const idiomaticMidis = m.semitones.map((o) => idiomaticRoot.midi + o);
      pool.push({
        id: `modmin_mode2chord_${m.id}`,
        signatureHash: `modi-minori:quiz:m2c:${m.id}`,
        topicId: 'modi-minori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `accordo_${m.id}`,
        prompt: `Quale qualità di accordo nasce armonizzando il grado ${m.degreeRoman} della scala ${parentName}?`,
        subPrompt: `Armonizzazione delle scale minori · Costruzione su ${idiomaticRoot.label}`,
        options: qualPick.options,
        correctIndex: qualPick.correctIndex,
        explanation: `Il grado ${m.degreeRoman} (${m.name}) genera un accordo di qualità ${m.chordQualityLabel}.`,
        revealKeyboardMidi: idiomaticMidis.slice(0, 7),
        keyboardAnswer: {
          expectedMidis: idiomaticMidis.slice(0, 7),
          matchByPitchClass: true,
          anchorMidi: idiomaticRoot.midi,
          instruction: `Costruisci su ${idiomaticRoot.label.split(' ')[0]} il modo del grado ${m.degreeRoman} dalla tonica evidenziata.`,
        },
        parMs: 5500,
      });
    }

    // 4. Concrete applied harmonic situations (difficulty-gated, zero literal token leaks)
    const appliedMinorModes = [
      {
        id: 'app_e7_am',
        prompt: 'Su un accordo E7(b9) che risolve su La minore (V7 → i), quale modo della Minore Armonica di La suoni su Mi?',
        correct: 'Frigio Dominante (Spagnola / V Arm)',
        exp: 'La Minore Armonica suonata a partire dal suo V grado (E) produce E Frigio Dominante: E–F–G#–A–B–C–D.',
        midis: [64, 65, 68, 69, 71, 72, 74, 76],
        difficulty: 1,
      },
      {
        id: 'app_g7alt',
        prompt: 'Su un accordo G7 con b9, #9, #11 e b13 diretto verso Do, quale modo di Ab Minore Melodica usi su Sol?',
        correct: 'Superlocrio / Scala Alterata',
        exp: 'Il VII modo di Ab Minore Melodica partendo da G è G Superlocrio (Scala Alterata), contenente tutte le estensioni alterate.',
        midis: [67, 68, 70, 71, 73, 75, 77, 79],
        difficulty: 1,
      },
      {
        id: 'app_c7s11',
        prompt: 'Su un accordo F7#11 (IV7 o sostituzione di tritono), quale modo di Do Minore Melodica si applica su Fa?',
        correct: 'Lidio Dominante (Lidio b7)',
        exp: 'Il IV grado di C Minore Melodica produce F Lidio Dominante (F–G–A–B–C–D–Eb), con #11 (B) e b7 (Eb).',
        midis: [65, 67, 69, 71, 72, 74, 75, 77],
        difficulty: 1,
      },
      {
        id: 'app_ammaj7',
        prompt: 'Su un accordo di tonica minore Am(maj7) con 6ª e 7ª maggiori, quale modo scegli sul I grado?',
        correct: 'Minore Melodico (Ipoionico)',
        exp: 'Il I grado della scala Minore Melodica contiene 1–2–b3–4–5–6M–7M ed è la scala naturale di Am(maj7).',
        midis: [57, 59, 60, 62, 64, 66, 68, 69],
        difficulty: 1,
      },
      {
        id: 'app_am7b5',
        prompt: 'Su un IIm7b5 (Am7b5) in II–V–i minore, quale modo della Minore Melodica evita la b9 aspra offrendo una 9ª naturale?',
        correct: 'Locrio #2 (Eolio b5)',
        exp: 'Il VI grado di C Minore Melodica suonato su La è A Locrio #2 (A–B–C–D–Eb–F–G), molto più morbido del Locrio diatonico.',
        midis: [57, 59, 60, 62, 63, 65, 67, 69],
        difficulty: 2,
      },
      {
        id: 'app_ebmaj7s5',
        prompt: 'Su una quadriade con 3ª maggiore, 5ª eccedente e 7ª maggiore sul III grado di Do Minore Melodica, quale modo si utilizza?',
        correct: 'Lidio Aumentato (#5)',
        exp: 'Il III modo della Minore Melodica combina #4 (#11) e #5: è il modo di Eb Lidio Aumentato.',
        midis: [63, 65, 67, 69, 71, 72, 74, 75],
        difficulty: 2,
      },
    ].filter((a) => a.difficulty <= maxDiff);

    for (const app of appliedMinorModes) {
      const pick = pickDistractors(modeNamePool, app.correct, 3, rng);
      pool.push({
        id: `modmin_${app.id}`,
        signatureHash: `modi-minori:quiz:${app.id}`,
        topicId: 'modi-minori',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `applicazione_${app.id}`,
        prompt: app.prompt,
        subPrompt: 'Impiego pratico Scala–Accordo',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: app.exp,
        audioPrompt: { kind: 'scale', midiNotes: app.midis, playbackStyle: 'melodic-up', tempoBpm: 124 },
        revealKeyboardMidi: app.midis.slice(0, 7),
        parMs: 5800,
      });
    }
  } else {
    // EAR TRAINING: Hear & identify modes of Melodic/Harmonic Minor across 4 roots (4*4=16 beginner; 7*4=28 int; 8*4=32 adv)
    const earRoots = [
      { label: 'C (Do)', midi: 60 },
      { label: 'D (Re)', midi: 62 },
      { label: 'E (Mi)', midi: 64 },
      { label: 'G (Sol)', midi: 67 },
    ];
    const earOptions = allowedModes.map((m) => m.name);

    for (const root of earRoots) {
      for (const m of allowedModes) {
        const pick = pickDistractors(earOptions, m.name, 3, rng);
        const midis = m.semitones.map((o) => root.midi + o);
        pool.push({
          id: `modmin_ear_${m.id}_${root.midi}`,
          signatureHash: `modi-minori:ear:${m.id}:${root.midi}`,
          topicId: 'modi-minori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_modmin_${m.id}_${root.midi}`,
          prompt: `Ascolta il modo sulla tonica ${root.label}: quale modo del sistema minore riconosci?`,
          subPrompt: 'Ear Training · Modi delle Scale Minori',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Era ${m.name} (${m.degreeRoman}, accordo ${m.chordQualityLabel}) — ${m.characteristicNote}.`,
          audioPrompt: { kind: 'scale', midiNotes: midis, playbackStyle: 'melodic-up', tempoBpm: 122 },
          revealKeyboardMidi: midis.slice(0, 7),
          parMs: 6400,
        });
      }
    }
  }

  return pool;
}

function generateProgressioniPool(
  mode: PracticeMode,
  level: SkillLevel,
  rng: () => number,
): MusicQuestion[] {
  const pool: MusicQuestion[] = [];
  const maxDiff = maxDifficultyForLevel(level);
  const allowedProgs = CHORD_PROGRESSIONS.filter((p) => p.difficulty <= maxDiff);
  const allowedRomans = allowedProgs.map(
    (p) => `${p.romans} (${p.tonalityType === 'major' ? 'Maggiore' : 'Minore nat.'})`,
  );

  const keyContexts: Record<
    string,
    { label: string; tonicMidi: number; major?: string[]; minor?: string[] }
  > = {
    C: { label: 'Do Maggiore (C)', tonicMidi: 60, major: ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°'] },
    G: { label: 'Sol Maggiore (G)', tonicMidi: 55, major: ['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#°'] },
    F: { label: 'Fa Maggiore (F)', tonicMidi: 53, major: ['F', 'Gm', 'Am', 'Bb', 'C', 'Dm', 'E°'] },
    D: { label: 'Re Maggiore (D)', tonicMidi: 62, major: ['D', 'Em', 'F#m', 'G', 'A', 'Bm', 'C#°'] },
    Am: { label: 'La Minore Naturale (Am)', tonicMidi: 57, minor: ['Am', 'B°', 'C', 'Dm', 'Em', 'F', 'G'] },
    Dm: { label: 'Re Minore Naturale (Dm)', tonicMidi: 62, minor: ['Dm', 'E°', 'F', 'Gm', 'Am', 'Bb', 'C'] },
    Em: { label: 'Mi Minore Naturale (Em)', tonicMidi: 64, minor: ['Em', 'F#°', 'G', 'Am', 'Bm', 'C', 'D'] },
    Cm: { label: 'Do Minore Naturale (Cm)', tonicMidi: 60, minor: ['Cm', 'D°', 'Eb', 'Fm', 'Gm', 'Ab', 'Bb'] },
  };

  if (mode === 'quiz') {
    // 1. Concrete Roman-to-Chords & Chords-to-Roman across major & natural minor keys (difficulty-gated!)
    const allConcreteExercises = [
      {
        id: 'c_1451',
        progId: 'maj_1_4_5_1',
        key: keyContexts.C,
        chords: 'C – F – G – C',
        romans: 'I – IV – V – I (Maggiore)',
        tag: 'prog_maj_1451',
        missingIdx: 2,
        missingAnswer: 'G',
        missingMidis: [67, 71, 74],
      },
      {
        id: 'g_1451',
        progId: 'maj_1_4_5_1',
        key: keyContexts.G,
        chords: 'G – C – D – G',
        romans: 'I – IV – V – I (Maggiore)',
        tag: 'prog_maj_1451',
        missingIdx: 1,
        missingAnswer: 'C',
        missingMidis: [60, 64, 67],
      },
      {
        id: 'f_1451',
        progId: 'maj_1_4_5_1',
        key: keyContexts.F,
        chords: 'F – Bb – C – F',
        romans: 'I – IV – V – I (Maggiore)',
        tag: 'prog_maj_1451',
        missingIdx: 1,
        missingAnswer: 'Bb',
        missingMidis: [58, 62, 65],
      },
      {
        id: 'd_1451',
        progId: 'maj_1_4_5_1',
        key: keyContexts.D,
        chords: 'D – G – A – D',
        romans: 'I – IV – V – I (Maggiore)',
        tag: 'prog_maj_1451',
        missingIdx: 2,
        missingAnswer: 'A',
        missingMidis: [69, 73, 76],
      },
      {
        id: 'c_251',
        progId: 'maj_2_5_1',
        key: keyContexts.C,
        chords: 'Dm – G – C',
        romans: 'IIm – V – I (Maggiore)',
        tag: 'prog_maj_251',
        missingIdx: 1,
        missingAnswer: 'G',
        missingMidis: [67, 71, 74],
      },
      {
        id: 'f_251',
        progId: 'maj_2_5_1',
        key: keyContexts.F,
        chords: 'Gm – C – F',
        romans: 'IIm – V – I (Maggiore)',
        tag: 'prog_maj_251',
        missingIdx: 0,
        missingAnswer: 'Gm',
        missingMidis: [55, 58, 62],
      },
      {
        id: 'g_1564',
        progId: 'maj_1_5_6_4',
        key: keyContexts.G,
        chords: 'G – D – Em – C',
        romans: 'I – V – VIm – IV (Maggiore)',
        tag: 'prog_maj_1564',
        missingIdx: 2,
        missingAnswer: 'Em',
        missingMidis: [64, 67, 71],
      },
      {
        id: 'f_1564',
        progId: 'maj_1_5_6_4',
        key: keyContexts.F,
        chords: 'F – C – Dm – Bb',
        romans: 'I – V – VIm – IV (Maggiore)',
        tag: 'prog_maj_1564',
        missingIdx: 2,
        missingAnswer: 'Dm',
        missingMidis: [62, 65, 69],
      },
      {
        id: 'c_1645',
        progId: 'maj_1_6_4_5',
        key: keyContexts.C,
        chords: 'C – Am – F – G',
        romans: 'I – VIm – IV – V (Maggiore)',
        tag: 'prog_maj_1645',
        missingIdx: 1,
        missingAnswer: 'Am',
        missingMidis: [69, 72, 76],
      },
      {
        id: 'am_1451',
        progId: 'min_1_4_5_1',
        key: keyContexts.Am,
        chords: 'Am – Dm – Em – Am',
        romans: 'i – iv – v – i (Minore nat.)',
        tag: 'prog_min_1451',
        missingIdx: 2,
        missingAnswer: 'Em',
        missingMidis: [64, 67, 71],
      },
      {
        id: 'dm_1451',
        progId: 'min_1_4_5_1',
        key: keyContexts.Dm,
        chords: 'Dm – Gm – Am – Dm',
        romans: 'i – iv – v – i (Minore nat.)',
        tag: 'prog_min_1451',
        missingIdx: 1,
        missingAnswer: 'Gm',
        missingMidis: [67, 70, 74],
      },
      {
        id: 'am_1671',
        progId: 'min_1_6_7_1',
        key: keyContexts.Am,
        chords: 'Am – F – G – Am',
        romans: 'i – VI – VII – i (Minore nat.)',
        tag: 'prog_min_1671',
        missingIdx: 1,
        missingAnswer: 'F',
        missingMidis: [65, 69, 72],
      },
      {
        id: 'em_1671',
        progId: 'min_1_6_7_1',
        key: keyContexts.Em,
        chords: 'Em – C – D – Em',
        romans: 'i – VI – VII – i (Minore nat.)',
        tag: 'prog_min_1671',
        missingIdx: 2,
        missingAnswer: 'D',
        missingMidis: [62, 66, 69],
      },
      {
        id: 'am_1637',
        progId: 'min_1_6_3_7',
        key: keyContexts.Am,
        chords: 'Am – F – C – G',
        romans: 'i – VI – III – VII (Minore nat.)',
        tag: 'prog_min_1637',
        missingIdx: 2,
        missingAnswer: 'C',
        missingMidis: [60, 64, 67],
      },
      {
        id: 'am_1765',
        progId: 'min_1_7_6_5',
        key: keyContexts.Am,
        chords: 'Am – G – F – Em',
        romans: 'i – VII – VI – v (Minore nat.)',
        tag: 'prog_min_1765',
        missingIdx: 3,
        missingAnswer: 'Em',
        missingMidis: [64, 67, 71],
      },
    ];

    const concreteExercises = allConcreteExercises.filter((ex) => {
      const progDef = CHORD_PROGRESSIONS.find((p) => p.id === ex.progId)!;
      return progDef.difficulty <= maxDiff;
    });

    const allChordsList = concreteExercises.map((e) => e.chords);
    const sameTonalityExtras = {
      major: ['I – IV – I – V (Maggiore)', 'I – IIIm – IV – V (Maggiore)'],
      minor: ['i – iv – VII – i (Minore nat.)', 'i – III – VII – i (Minore nat.)'],
    };

    for (const ex of concreteExercises) {
      const progDef = CHORD_PROGRESSIONS.find((p) => p.id === ex.progId)!;
      const seq = progDef.chordOffsets.map((offsets) => offsets.map((o) => ex.key.tonicMidi + o));
      const keyTriads = ex.key.major ?? ex.key.minor ?? ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'B°'];

      // Forward: Roman -> concrete chords (generate same-key diatonic distractors so tonic never reveals the answer!)
      const isThreeChord = ex.chords.split(' – ').length === 3;
      const sameKeyDistractors = isThreeChord
        ? [
            `${keyTriads[3]} – ${keyTriads[4]} – ${keyTriads[0]}`,
            `${keyTriads[5]} – ${keyTriads[3]} – ${keyTriads[0]}`,
            `${keyTriads[2]} – ${keyTriads[4]} – ${keyTriads[0]}`,
            `${keyTriads[1]} – ${keyTriads[3]} – ${keyTriads[0]}`,
          ]
        : [
            `${keyTriads[0]} – ${keyTriads[4]} – ${keyTriads[5]} – ${keyTriads[3]}`,
            `${keyTriads[0]} – ${keyTriads[3]} – ${keyTriads[4]} – ${keyTriads[0]}`,
            `${keyTriads[0]} – ${keyTriads[5]} – ${keyTriads[3]} – ${keyTriads[4]}`,
            `${keyTriads[0]} – ${keyTriads[3]} – ${keyTriads[5]} – ${keyTriads[4]}`,
            `${keyTriads[0]} – ${keyTriads[4]} – ${keyTriads[3]} – ${keyTriads[0]}`,
            `${keyTriads[0]} – ${keyTriads[5]} – ${keyTriads[2]} – ${keyTriads[6]}`,
            `${keyTriads[0]} – ${keyTriads[6]} – ${keyTriads[5]} – ${keyTriads[4]}`,
          ];
      const chPick = pickPrioritizedDistractors(sameKeyDistractors, allChordsList, ex.chords, 3, rng);
      pool.push({
        id: `prog_r2c_${ex.id}`,
        signatureHash: `progressioni:quiz:r2c:${ex.id}`,
        topicId: 'progressioni-armoniche',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `${ex.tag}_accordi`,
        prompt: `In tonalità di ${ex.key.label}, quali accordi realizzano la progressione ${progDef.romans}?`,
        subPrompt: `${progDef.displayName}`,
        options: chPick.options,
        correctIndex: chPick.correctIndex,
        explanation: `In ${ex.key.label} la sequenza ${progDef.romans} corrisponde a ${ex.chords} (${progDef.functionPattern}).`,
        audioPrompt: {
          kind: 'chord',
          midiNotes: seq[0],
          chordSequence: seq,
          playbackStyle: 'harmonic',
          tempoBpm: 72,
        },
        revealKeyboardMidi: seq[0],
        parMs: 5600,
      });

      // Reverse: concrete chords -> Roman analysis (strictly prioritize same-tonality Roman options!)
      const sameTonalityRomans = [
        ...allowedProgs
          .filter((p) => p.tonalityType === progDef.tonalityType)
          .map((p) => `${p.romans} (${p.tonalityType === 'major' ? 'Maggiore' : 'Minore nat.'})`),
        ...sameTonalityExtras[progDef.tonalityType],
      ];
      const romPick = pickPrioritizedDistractors(sameTonalityRomans, allowedRomans, ex.romans, 3, rng);
      pool.push({
        id: `prog_c2r_${ex.id}`,
        signatureHash: `progressioni:quiz:c2r:${ex.id}`,
        topicId: 'progressioni-armoniche',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `${ex.tag}_analisi`,
        prompt: `In ${ex.key.label}, quale progressione romana rappresenta la sequenza ${ex.chords}?`,
        subPrompt: 'Analisi armonica con numeri romani',
        options: romPick.options,
        correctIndex: romPick.correctIndex,
        explanation: `${ex.chords} in ${ex.key.label} corrisponde a ${ex.romans}: ${progDef.functionPattern}.`,
        audioPrompt: {
          kind: 'chord',
          midiNotes: seq[0],
          chordSequence: seq,
          playbackStyle: 'harmonic',
          tempoBpm: 72,
        },
        revealKeyboardMidi: seq[seq.length - 1],
        parMs: 5600,
      });

      // Missing chord completion with interactive keyboard triad build (zero missing-chord or anchorMidi spoiler!)
      const parts = ex.chords.split(' – ');
      const maskedParts = parts.map((p, idx) => (idx === ex.missingIdx ? '[ ? ]' : p));
      const fillPick = pickDistractors(keyTriads, ex.missingAnswer, 3, rng);
      pool.push({
        id: `prog_fill_${ex.id}`,
        signatureHash: `progressioni:quiz:fill:${ex.id}`,
        topicId: 'progressioni-armoniche',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: `completa_${ex.tag}`,
        prompt: `In ${ex.key.label}, quale accordo completa la progressione ${progDef.romans}: ${maskedParts.join(' – ')}?`,
        subPrompt: 'Completamento accordo mancante nella cadenza',
        options: fillPick.options,
        correctIndex: fillPick.correctIndex,
        explanation: `Nella progressione ${progDef.romans} in ${ex.key.label}, al posto mancante va ${ex.missingAnswer}: ${ex.chords}.`,
        audioPrompt: {
          kind: 'chord',
          midiNotes: seq[0],
          chordSequence: seq,
          playbackStyle: 'harmonic',
          tempoBpm: 72,
        },
        revealKeyboardMidi: ex.missingMidis,
        keyboardAnswer: {
          expectedMidis: ex.missingMidis,
          matchByPitchClass: true,
          instruction: 'Costruisci sulla tastiera la triade mancante che completa la progressione.',
        },
        parMs: 6200,
      });
    }

    // 2. Tonal functions (verbal theory questions without answer-leaking keyboard hints)
    const functionQs = [
      {
        id: 'func_tonica',
        prompt: 'Quali gradi nella Scala Maggiore condividono la funzione armonica di Tonica (stabilità / riposo)?',
        correct: 'I, IIIm e VIm',
        choices: ['I, IIIm e VIm', 'IV e V solamente', 'IIm e VII°', 'IV, V e VII°'],
        exp: 'I, IIIm e VIm condividono due note con l’accordo di Tonica I (es. in C: C, Em, Am) e svolgono funzione di riposo/sostituzione.',
        kbMidis: [60, 64, 67],
      },
      {
        id: 'func_sottodominante',
        prompt: 'Quali due accordi rappresentano la funzione di Sottodominante (movimento preparatorio) in Scala Maggiore?',
        correct: 'IV (Maggiore) e IIm (Minore)',
        choices: ['IV (Maggiore) e IIm (Minore)', 'I (Maggiore) e V (Maggiore)', 'IIIm e VIm', 'V e VII°'],
        exp: 'Sia IV (es. F) sia IIm (es. Dm) contengono il 4° grado della scala e preparano naturalmente la Dominante V.',
        kbMidis: [65, 69, 72],
      },
      {
        id: 'func_dominante',
        prompt: 'Quale funzione armonica spinge con maggiore tensione alla risoluzione sull’accordo I?',
        correct: 'Dominante (V grado)',
        choices: ['Dominante (V grado)', 'Tonica (I grado)', 'Sottodominante (IV grado)', 'Mediante (IIIm grado)'],
        exp: 'L’accordo di Dominante (V) contiene la sensibile che tende verso la tonica I nelle cadenze autentiche V → I.',
        kbMidis: [67, 71, 74],
      },
      {
        id: 'func_min_nat_v',
        prompt: 'Nella Scala Minore Naturale pura (senza alterare il 7° grado), che qualità hanno gli accordi sui gradi 4°, 5°, 6° e 7°?',
        correct: 'iv minore, v minore, VI maggiore, VII maggiore',
        choices: [
          'iv minore, v minore, VI maggiore, VII maggiore',
          'IV maggiore, V maggiore, vi minore, vii° diminuito',
          'Tutti e quattro sono accordi minori',
          'Tutti e quattro sono accordi diminuiti',
        ],
        exp: 'Armonizzando la minore naturale (es. Am): i=Am, ii°=B°, III=C, iv=Dm, v=Em, VI=F, VII=G.',
        kbMidis: [65, 69, 72],
      },
    ];

    for (const fq of functionQs) {
      const pick = pickDistractors(fq.choices, fq.correct, 3, rng);
      pool.push({
        id: `prog_${fq.id}`,
        signatureHash: `progressioni:quiz:${fq.id}`,
        topicId: 'progressioni-armoniche',
        mode: 'quiz',
        skillLevel: level,
        conceptTag: fq.id,
        prompt: fq.prompt,
        subPrompt: 'Funzioni Tonali · Tonica, Sottodominante, Dominante',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: fq.exp,
        audioPrompt: { kind: 'chord', midiNotes: fq.kbMidis, playbackStyle: 'harmonic' },
        revealKeyboardMidi: fq.kbMidis,
        parMs: 5400,
      });
    }
  } else {
    // EAR TRAINING: Hear real multi-chord progressions transposed across Major & Natural Minor tonalities
    // Prompt gives ONLY the tonic note (never "Maggiore"/"Minore") so students hear both mode & progression!
    const majorRoots = [
      { label: 'Do (C)', midi: 60 },
      { label: 'Sol (G)', midi: 55 },
      { label: 'Fa (F)', midi: 53 },
      { label: 'Re (D)', midi: 62 },
    ];
    const minorRoots = [
      { label: 'La (A)', midi: 57 },
      { label: 'Re (D)', midi: 62 },
      { label: 'Mi (E)', midi: 64 },
      { label: 'Do (C)', midi: 60 },
    ];

    const earOptionPool = allowedRomans;

    for (const prog of allowedProgs) {
      const roots = prog.tonalityType === 'major' ? majorRoots : minorRoots;
      const correctLabel = `${prog.romans} (${prog.tonalityType === 'major' ? 'Maggiore' : 'Minore nat.'})`;

      for (const r of roots) {
        const seq = prog.chordOffsets.map((offsets) => offsets.map((o) => r.midi + o));
        const pick = pickDistractors(earOptionPool, correctLabel, 3, rng);
        pool.push({
          id: `prog_ear_${prog.id}_${r.midi}`,
          signatureHash: `progressioni:ear:${prog.id}:${r.midi}`,
          topicId: 'progressioni-armoniche',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_${prog.id}_${r.midi}`,
          prompt: `Ascolta la sequenza completa di accordi dalla tonica ${r.label}: quale progressione armonica senti?`,
          subPrompt: 'Ear Training · Progressioni armoniche reali',
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `La sequenza era ${correctLabel} (${prog.displayName}): ${prog.functionPattern}.`,
          audioPrompt: {
            kind: 'chord',
            midiNotes: seq[0],
            chordSequence: seq,
            playbackStyle: 'harmonic',
            tempoBpm: 72,
          },
          revealKeyboardMidi: seq[0],
          parMs: 7500,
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
    case 'scale-minori-arm-mel':
      pool = generateScaleMinoriArmMelPool(req.mode, req.skillLevel, rng);
      break;
    case 'modi-maggiori':
      pool = generateModiMaggioriPool(req.mode, req.skillLevel, rng);
      break;
    case 'modi-minori':
      pool = generateModiMinoriPool(req.mode, req.skillLevel, rng);
      break;
    case 'progressioni-armoniche':
      pool = generateProgressioniPool(req.mode, req.skillLevel, rng);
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
    // High-accuracy clean passes should not immediately resurrect the module the very next day
    intervalDays = quality >= 5 ? 5 : quality === 4 ? 3 : 1;
  } else if (base.intervalDays === 1) {
    intervalDays = quality >= 4 ? 4 : 3;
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
 * Passed/mastered modules are automatically deprioritized so learners advance forward instead of repeating earlier modules.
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
    const isPassed = quizM >= 80 && earM >= 75;
    const isMastered = quizM >= 88 && earM >= 85;

    const focusWeight = isFocus && !isPassed ? 35 : 0;
    const dueWeight = !dueForReview ? 0 : isMastered ? 4 : isPassed ? 10 : 30;
    const completedPenalty = isMastered ? 35 : isPassed ? 20 : 0;

    const priorityScore =
      focusWeight +
      dueWeight +
      Math.round((100 - avgM) * 0.5) -
      completedPenalty -
      idx * 2;

    let reason = 'Primo modulo consigliato per avviare il percorso.';
    if (!m || m.questionsAnswered === 0) {
      reason = isFocus
        ? 'Incluso nel tuo piano di studio · ancora da iniziare.'
        : 'Nuovo argomento pronto per la prima sessione.';
    } else if (isPassed) {
      reason = dueForReview
        ? `Modulo già superato (${Math.round(avgM)}%): richiamo leggero opzionale.`
        : `Modulo consolidato (${Math.round(avgM)}%): prosegui con i moduli successivi.`;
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

export interface ActiveWeakConceptBucket {
  topicId: TopicId;
  mode: PracticeMode;
  concepts: string[];
}

export interface ActiveWeakConceptsSummary {
  buckets: ActiveWeakConceptBucket[];
  allTags: string[];
  byTopic: Partial<Record<TopicId, string[]>>;
}

/**
 * Chronologically resolves historical weakConcepts per (topicId, mode):
 * once a newer session on the same bucket passes cleanly (>=85%, or >=80% with 0 errors),
 * or the module/mode mastery is already solidly passed (>=85% or quiz>=80 && ear>=75) without
 * a fresh failing session (<75%), older mistakes are automatically retired.
 */
export function extractActiveWeakConcepts(
  sessions: PracticeSessionRecord[],
  masteryMap: Partial<Record<TopicId, TopicMastery>>,
  targetTopicId?: TopicId,
): ActiveWeakConceptsSummary {
  const filtered = sessions
    .filter((s) => !targetTopicId || s.topicId === targetTopicId)
    .map((s, index) => ({ s, index, ts: Date.parse(s.completedAt) }))
    .sort((a, b) => {
      const aValid = Number.isFinite(a.ts);
      const bValid = Number.isFinite(b.ts);
      if (aValid && bValid && b.ts !== a.ts) return b.ts - a.ts;
      return a.index - b.index;
    })
    .map((entry) => entry.s);

  const grouped = new Map<string, PracticeSessionRecord[]>();
  for (const s of filtered) {
    const key = `${s.topicId}:${s.mode}`;
    const list = grouped.get(key) ?? [];
    list.push(s);
    grouped.set(key, list);
  }

  const buckets: ActiveWeakConceptBucket[] = [];
  const allTagSet = new Set<string>();
  const byTopicSets = new Map<TopicId, Set<string>>();

  grouped.forEach((bucketSessions) => {
    const newest = bucketSessions[0];
    if (!newest) return;
    const { topicId, mode } = newest;
    const m = masteryMap[topicId];
    const modeMastery = mode === 'quiz' ? (m?.quizMastery ?? 0) : (m?.earMastery ?? 0);
    const modulePassed = Boolean(m && m.quizMastery >= 80 && m.earMastery >= 75);
    const modePassed = modeMastery >= 85 || modulePassed;

    // If the learner has already passed this module/mode and did not bomb the latest session,
    // historical mistakes from earlier training are considered overcome.
    if (modePassed && (newest.accuracyPct >= 75 || (newest.weakConcepts ?? []).length === 0)) {
      return;
    }

    const activeTags = new Set<string>();
    for (let i = 0; i < bucketSessions.length && i < 8; i++) {
      const s = bucketSessions[i];
      const tags = s.weakConcepts ?? [];
      if (i === 0) {
        for (const tag of tags) activeTags.add(tag);
      } else {
        for (const tag of tags) activeTags.add(tag);
      }
      // Once we reach a clean passing session, any older errors before it were superseded.
      if (s.accuracyPct >= 85 || (s.accuracyPct >= 80 && tags.length === 0)) {
        break;
      }
    }

    if (activeTags.size > 0) {
      const concepts = Array.from(activeTags);
      buckets.push({ topicId, mode, concepts });
      const topicSet = byTopicSets.get(topicId) ?? new Set<string>();
      for (const tag of concepts) {
        allTagSet.add(tag);
        topicSet.add(tag);
      }
      byTopicSets.set(topicId, topicSet);
    }
  });

  const byTopic: Partial<Record<TopicId, string[]>> = {};
  byTopicSets.forEach((set, tid) => {
    byTopic[tid] = Array.from(set);
  });

  return {
    buckets,
    allTags: Array.from(allTagSet),
    byTopic,
  };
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
  cardReasons: Record<string, string>;
}

/**
 * Deterministic 5-question "Ripasso Mirato dagli Errori" generator.
 * Pulls fresh questions specifically covering unresolved active weak concepts
 * and active/due unlocked modules (without resurrecting already-overcome mistakes).
 */
export function generateTargetedReviewSequence(req: TargetedReviewRequest): TargetedReviewPlan {
  const targetCount = Math.min(10, Math.max(3, req.count ?? 5));
  const nowDate = req.nowDate ?? new Date();
  const nowMs = nowDate.getTime();
  const rng = createSeededRng(hashString(`targeted-review:${req.seed}:${req.profile.skillLevel}`));

  const activeWeak = extractActiveWeakConcepts(req.sessions, req.masteryMap);
  const progression = computeCurriculumProgression(
    req.masteryMap,
    req.sessions,
    req.profile.currentStreak,
  );
  const recs = buildDailyStudyRecommendations(req.profile, req.masteryMap, nowDate);
  const dueTopicsCount = TOPIC_ORDER.filter((tid) => {
    const m = req.masteryMap[tid];
    const passed = Boolean(m && m.quizMastery >= 85 && m.earMastery >= 80);
    return Boolean(
      !passed && m && m.questionsAnswered > 0 && new Date(m.nextReviewAt).getTime() <= nowMs,
    );
  }).length;

  const candidateBuckets: {
    topicId: TopicId;
    mode: PracticeMode;
    weakConcepts: string[];
    weight: number;
    dueForReview: boolean;
  }[] = [];

  for (const b of activeWeak.buckets) {
    const m = req.masteryMap[b.topicId];
    const due = Boolean(m && m.questionsAnswered > 0 && new Date(m.nextReviewAt).getTime() <= nowMs);
    candidateBuckets.push({
      topicId: b.topicId,
      mode: b.mode,
      weakConcepts: b.concepts,
      weight: 220 + b.concepts.length * 25,
      dueForReview: due,
    });
  }

  const unlockedRecs = recs.filter((r) => progression.byTopic[r.topicId]?.unlocked);
  const recPool = unlockedRecs.length > 0 ? unlockedRecs : recs;

  for (const rec of recPool.slice(0, 5)) {
    const exists = candidateBuckets.some((b) => b.topicId === rec.topicId && b.mode === rec.mode);
    if (!exists) {
      const m = req.masteryMap[rec.topicId];
      const due = Boolean(m && m.questionsAnswered > 0 && rec.dueForReview);
      candidateBuckets.push({
        topicId: rec.topicId,
        mode: rec.mode,
        weakConcepts: [],
        weight: rec.priorityScore,
        dueForReview: due,
      });
    }
  }

  candidateBuckets.sort((a, b) => b.weight - a.weight);

  const combinedCandidates: { q: MusicQuestion; priority: number; reasonLabel: string }[] = [];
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
      const reasonLabel = isWeakMatch
        ? 'Da errore recente non ancora consolidato'
        : bucket.dueForReview
          ? 'Richiamo programmato'
          : 'Modulo attivo prioritario';
      const priority = (isWeakMatch ? 1200 : 0) + bucket.weight + rng() * 35;
      combinedCandidates.push({ q, priority, reasonLabel });
    }
  }

  combinedCandidates.sort((a, b) => b.priority - a.priority);

  // Interleave by conceptTag so all 5 flashcards feel snappy and varied
  const selected: MusicQuestion[] = [];
  const cardReasons: Record<string, string> = {};
  const remaining = [...combinedCandidates];
  while (selected.length < targetCount && remaining.length > 0) {
    const lastTag = selected.length > 0 ? selected[selected.length - 1].conceptTag : null;
    const idx = remaining.findIndex((item) => item.q.conceptTag !== lastTag);
    const chosenIdx = idx >= 0 ? idx : 0;
    const picked = remaining.splice(chosenIdx, 1)[0];
    selected.push(picked.q);
    cardReasons[picked.q.id] = picked.reasonLabel;
  }

  const primaryTopicId = selected[0]?.topicId ?? recPool[0]?.topicId ?? 'notazione';
  const weakCount = activeWeak.allTags.length;
  const headline =
    weakCount > 0
      ? `${weakCount} ${weakCount === 1 ? 'concetto debole attivo' : 'concetti deboli attivi'} · 5 flashcard mirate`
      : dueTopicsCount > 0
        ? `${dueTopicsCount} ${dueTopicsCount === 1 ? 'modulo in scadenza' : 'moduli in scadenza'} · ripasso lampo da 5 domande`
        : 'Riscaldamento flash · 5 domande dai tuoi argomenti attuali';

  return {
    questions: selected,
    primaryTopicId,
    targetedWeakCount: weakCount,
    dueTopicsCount,
    headline,
    cardReasons,
  };
}

/**
 * Anti-farming daily streak validation:
 * Passive app opens or low-effort attempts NEVER count toward the streak.
 * Requires at least 5 completed questions AND >= 70% accuracy.
 */
export function isQualifyingStreakSession(
  analytics: Pick<SessionAnalytics, 'totalQuestions' | 'accuracyPct'>,
): boolean {
  return analytics.totalQuestions >= 5 && analytics.accuracyPct >= 70;
}

/**
 * Computes the capped consistency bonus multiplier (+5% per streak day, max +25% at 5+ days).
 * Crucially, it only triggers when accuracyPct >= 80% and only boosts XP — never mastery %, seals, or unlocks.
 */
export function computeConsistencyBonus(
  streakDays: number,
  accuracyPct: number,
  baseSessionScore: number,
  totalQuestions = 5,
): ConsistencyBonusSummary {
  const qualifiedForStreak = totalQuestions >= 5 && accuracyPct >= 70;
  const clampedStreak = Math.max(0, Math.round(streakDays));
  const eligibleForBonus = accuracyPct >= 80 && clampedStreak >= 1 && baseSessionScore > 0;
  const bonusPct = eligibleForBonus ? Math.min(25, clampedStreak * 5) : 0;
  const multiplier = Number((1 + bonusPct / 100).toFixed(2));
  const bonusXp = eligibleForBonus ? Math.round(baseSessionScore * (bonusPct / 100)) : 0;

  return {
    qualifiedForStreak,
    eligibleForBonus,
    multiplier,
    bonusPct,
    bonusXp,
  };
}

/**
 * Derives per-module Mastery Seal ("Sigillo") from Theory, Ear Training, and response latency.
 */
export function computeTopicSeal(mastery: TopicMastery | undefined): MasterySeal {
  if (!mastery || mastery.questionsAnswered === 0) return 'none';
  if (
    mastery.quizMastery >= 90 &&
    mastery.earMastery >= 90 &&
    mastery.avgResponseMs > 0 &&
    mastery.avgResponseMs <= 4500
  ) {
    return 'gold';
  }
  if (mastery.quizMastery >= 75 && mastery.earMastery >= 75) {
    return 'silver';
  }
  if (mastery.quizMastery >= 75 || mastery.earMastery >= 75) {
    return 'bronze';
  }
  return 'none';
}

export const SEAL_LABELS: Record<MasterySeal, string> = {
  none: 'In corso',
  bronze: 'Bronzo',
  silver: 'Argento',
  gold: 'Oro',
};

/**
 * Computes progressive module unlocks (01 -> 12), per-module difficulty unlocks
 * (Principiante -> Intermedio -> Avanzato), Mastery Seals, and Musician Rank purely from persisted mastery + sessions.
 */
export function computeCurriculumProgression(
  masteryMap: Partial<Record<TopicId, TopicMastery>>,
  sessions: PracticeSessionRecord[] = [],
  currentStreak = 0,
): CurriculumProgressionSnapshot {
  const byTopic = {} as Record<TopicId, TopicProgressionState>;
  const lessonById = new Map(CURRICULUM_LESSONS.map((l) => [l.id, l]));

  let bronzeOrBetterCount = 0;
  let silverOrBetterCount = 0;
  let goldCount = 0;
  let unlockedModulesCount = 0;

  TOPIC_ORDER.forEach((topicId, idx) => {
    const order = idx + 1;
    const mastery = masteryMap[topicId];
    const topicSessions = sessions.filter((s) => s.topicId === topicId);
    const prerequisiteTopicId = idx >= 2 ? TOPIC_ORDER[idx - 1] : null;
    const prevMastery = prerequisiteTopicId ? masteryMap[prerequisiteTopicId] : undefined;
    const prevLessonTitle = prerequisiteTopicId
      ? lessonById.get(prerequisiteTopicId)?.shortTitle ?? prerequisiteTopicId
      : '';

    const hasOwnActivity = Boolean((mastery && mastery.questionsAnswered > 0) || topicSessions.length > 0);
    const prevCompetenceMet = Boolean(
      prevMastery && prevMastery.quizMastery >= 75 && prevMastery.earMastery >= 70,
    );

    // Modules 01 and 02 are open immediately so beginners can learn notation & chromatic steps right away.
    const unlocked = idx <= 1 || prevCompetenceMet || hasOwnActivity;
    const lockReason = unlocked
      ? ''
      : `Completa "${prevLessonTitle}" (Teoria ≥75% e Ear ≥70%) oppure supera l’Esame di Sbarramento.`;

    const unlockedLevels: SkillLevel[] = [];
    const levelLockReasons: Record<SkillLevel, string> = {
      beginner: '',
      intermediate: 'Sblocca con Teoria ≥75% ed Ear ≥65% (o ≥80% entro 6.0s in Principiante).',
      advanced: 'Sblocca con Teoria ≥85%, Ear ≥80% e ≤5.0s (o ≥85% entro 5.0s in Intermedio).',
    };

    if (unlocked) {
      unlockedModulesCount += 1;
      unlockedLevels.push('beginner');

      const qm = mastery?.quizMastery ?? 0;
      const em = mastery?.earMastery ?? 0;
      const avgMs = mastery?.avgResponseMs ?? 0;

      const hasFastBeginnerWin = topicSessions.some(
        (s) =>
          s.skillLevel === 'beginner' &&
          s.accuracyPct >= 80 &&
          (s.avgResponseMs <= 6000 || s.avgResponseMs === 0),
      );
      const hasLegacyIntermediateOrHigher = topicSessions.some(
        (s) => s.skillLevel === 'intermediate' || s.skillLevel === 'advanced',
      );
      const intermediateUnlocked =
        (qm >= 75 && em >= 65) ||
        hasFastBeginnerWin ||
        hasLegacyIntermediateOrHigher ||
        (mastery?.currentLevel ?? 1) >= 2;

      if (intermediateUnlocked) {
        unlockedLevels.push('intermediate');
        levelLockReasons.intermediate = '';
      }

      const hasFastIntermediateWin = topicSessions.some(
        (s) =>
          s.skillLevel === 'intermediate' &&
          s.accuracyPct >= 85 &&
          s.avgResponseMs > 0 &&
          s.avgResponseMs <= 5000,
      );
      const hasLegacyAdvanced = topicSessions.some((s) => s.skillLevel === 'advanced');
      const advancedUnlocked =
        intermediateUnlocked &&
        ((qm >= 85 && em >= 80 && avgMs > 0 && avgMs <= 5000) ||
          hasFastIntermediateWin ||
          hasLegacyAdvanced ||
          (mastery?.currentLevel ?? 1) >= 3);

      if (advancedUnlocked) {
        unlockedLevels.push('advanced');
        levelLockReasons.advanced = '';
      }
    } else {
      levelLockReasons.beginner = lockReason;
      levelLockReasons.intermediate = lockReason;
      levelLockReasons.advanced = lockReason;
    }

    const seal = computeTopicSeal(mastery);
    if (seal === 'gold') {
      goldCount += 1;
      silverOrBetterCount += 1;
      bronzeOrBetterCount += 1;
    } else if (seal === 'silver') {
      silverOrBetterCount += 1;
      bronzeOrBetterCount += 1;
    } else if (seal === 'bronze') {
      bronzeOrBetterCount += 1;
    }

    byTopic[topicId] = {
      topicId,
      order,
      unlocked,
      unlockedLevels,
      prerequisiteTopicId,
      lockReason,
      levelLockReasons,
      seal,
      canTakePlacementExam: !unlocked,
    };
  });

  let rankTitle = 'Esordiente';
  let nextRankTitle: string | null = 'Apprendista';
  let nextRankThresholdLabel: string | null = 'Ottieni 1 Sigillo Bronzo o superiore';

  if (goldCount >= 4 && silverOrBetterCount >= 9) {
    rankTitle = 'Maestro';
    nextRankTitle = null;
    nextRankThresholdLabel = null;
  } else if (silverOrBetterCount >= 6) {
    rankTitle = 'Armonista';
    nextRankTitle = 'Maestro';
    nextRankThresholdLabel = '4 Sigilli Oro + 9 moduli Argento+';
  } else if (silverOrBetterCount >= 3) {
    rankTitle = 'Esecutore';
    nextRankTitle = 'Armonista';
    nextRankThresholdLabel = '6 Sigilli Argento o Oro';
  } else if (bronzeOrBetterCount >= 1) {
    rankTitle = 'Apprendista';
    nextRankTitle = 'Esecutore';
    nextRankThresholdLabel = '3 Sigilli Argento o Oro';
  }

  const rank: MusicianRankSummary = {
    rankTitle,
    nextRankTitle,
    nextRankThresholdLabel,
    unlockedModulesCount,
    totalModulesCount: TOPIC_ORDER.length,
    bronzeOrBetterCount,
    silverOrBetterCount,
    goldCount,
    consistencyBonusPct: Math.min(25, Math.max(0, Math.round(currentStreak)) * 5),
    maxConsistencyBonusPct: 25,
  };

  return { byTopic, rank };
}

/**
 * Generates an 8-question mixed (4 Quiz + 4 Ear Training) Placement / Skip Exam
 * verifying mastery on the prerequisite module so experienced students can unlock locked modules cleanly.
 */
export function generatePlacementExamSequence(
  targetTopicId: TopicId,
  seed: number,
  recentHashes: string[] = [],
): { prerequisiteTopicId: TopicId; questions: MusicQuestion[] } {
  const idx = TOPIC_ORDER.indexOf(targetTopicId);
  const prerequisiteTopicId: TopicId = idx >= 1 ? TOPIC_ORDER[idx - 1] : TOPIC_ORDER[0];

  const quizQuestions = generateDeterministicSequence({
    topicId: prerequisiteTopicId,
    mode: 'quiz',
    skillLevel: 'intermediate',
    count: 4,
    seed: hashString(`${seed}:placement:quiz:${targetTopicId}`),
    recentHashes,
  });

  const earQuestions = generateDeterministicSequence({
    topicId: prerequisiteTopicId,
    mode: 'ear',
    skillLevel: 'intermediate',
    count: 4,
    seed: hashString(`${seed}:placement:ear:${targetTopicId}`),
    recentHashes,
  });

  const interleaved: MusicQuestion[] = [];
  const maxLen = Math.max(quizQuestions.length, earQuestions.length);
  for (let i = 0; i < maxLen; i++) {
    if (quizQuestions[i]) interleaved.push(quizQuestions[i]);
    if (earQuestions[i]) interleaved.push(earQuestions[i]);
  }

  return {
    prerequisiteTopicId,
    questions: interleaved.slice(0, 8),
  };
}

/**
 * Placement exam passes when accuracy >= 85% across >= 6 questions with prompt recall (<= 8.0s avg).
 */
export function isPlacementExamPassed(
  analytics: Pick<SessionAnalytics, 'totalQuestions' | 'accuracyPct' | 'avgResponseMs'>,
): boolean {
  return analytics.totalQuestions >= 6 && analytics.accuracyPct >= 85 && analytics.avgResponseMs <= 8000;
}

/**
 * Applies a passing Placement Exam result onto the prerequisite TopicMastery record
 * so competence gates (>=75% Theory, >=70% Ear) unlock the target module consistently online & offline.
 */
export function applyPlacementExamPass(
  existing: TopicMastery | undefined,
  userId: string,
  prerequisiteTopicId: TopicId,
  analytics: SessionAnalytics,
  nowDate: Date = new Date(),
): TopicMastery {
  const updated = updateTopicMasteryAfterSession(
    existing,
    userId,
    { ...analytics, topicId: prerequisiteTopicId },
    nowDate,
  );

  const quizMastery = Math.max(updated.quizMastery, 75);
  const earMastery = Math.max(updated.earMastery, 70);
  const combined = Math.round((quizMastery + earMastery) / 2);

  return {
    ...updated,
    topicId: prerequisiteTopicId,
    quizMastery,
    earMastery,
    currentLevel: Math.max(updated.currentLevel, combined >= 82 ? 3 : 2),
  };
}


