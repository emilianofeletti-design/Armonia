import {
  CHROMATIC_NOTES,
  CONCRETE_TRIADS,
  INTERVALS,
  MAJOR_SCALES,
  NATURAL_MINOR_SCALES,
  NATURAL_NOTES,
  TOPIC_ORDER,
  TRIAD_TYPES,
  midiToNoteName,
} from './musicData';
import type {
  AnswerRecord,
  MusicQuestion,
  PracticeMode,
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
    // EAR TRAINING: Relative pitch from C4 reference
    const earTargets =
      maxDiff === 1
        ? NATURAL_NOTES.filter((n) => ['C', 'D', 'E', 'F', 'G'].includes(n.intl))
        : NATURAL_NOTES;

    for (const target of earTargets) {
      const pick = pickDistractors(
        earTargets.map((x) => `${x.intl} (${x.it})`),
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
        prompt: 'Ascolta il Do centrale (C4) di riferimento, poi identifica la seconda nota.',
        subPrompt: 'Ear Training · Altezza relativa su C4',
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

    // High vs low octave comparison across all 7 natural notes
    for (const n of NATURAL_NOTES) {
      const higher = rng() > 0.5;
      const secondMidi = higher ? n.midi4 + 12 : n.midi4 - 12;
      const correct = higher ? 'Un’ottava sopra (+12 ST)' : 'Un’ottava sotto (-12 ST)';
      const pick = pickDistractors(
        ['Un’ottava sopra (+12 ST)', 'Un’ottava sotto (-12 ST)', 'Stessa ottava (Unisono)', 'Quinta sopra (+7 ST)'],
        correct,
        3,
        rng,
      );
      pool.push({
        id: `not_ear_oct_${n.intl}_${higher ? 'up' : 'dn'}`,
        signatureHash: `notazione:ear:oct:${n.intl}:${higher ? 'up' : 'dn'}`,
        topicId: 'notazione',
        mode: 'ear',
        skillLevel: level,
        conceptTag: `ear_ottava_${n.intl}`,
        prompt: 'La seconda nota è la stessa classe di altezza in un’altra ottava: in quale direzione?',
        subPrompt: 'Ear Training · Registro e Ottave',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `La seconda nota (${midiToNoteName(secondMidi)}) è ${correct.toLowerCase()} rispetto a ${n.intl}4.`,
        audioPrompt: {
          kind: 'interval',
          midiNotes: [n.midi4, secondMidi],
          playbackStyle: 'melodic-up',
        },
        revealKeyboardMidi: [n.midi4, secondMidi],
        parMs: 4800,
      });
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
    // EAR TRAINING: Semitone vs Whole tone vs 3 semitones + ascending/descending chromatic run
    const roots = [58, 60, 62, 64, 65, 67, 69];
    for (const root of roots) {
      for (const step of [1, 2, 3]) {
        if (step === 3 && maxDiff === 1) continue;
        const label =
          step === 1
            ? 'Semitono (1 ST)'
            : step === 2
              ? 'Tono intero (2 ST)'
              : 'Tre semitoni (3 ST)';
        const pick = pickDistractors(
          ['Semitono (1 ST)', 'Tono intero (2 ST)', 'Tre semitoni (3 ST)', 'Unisono (0 ST)'],
          label,
          3,
          rng,
        );
        const dirUp = rng() > 0.35;
        const second = dirUp ? root + step : root - step;
        pool.push({
          id: `cro_ear_st_${root}_${step}_${dirUp ? 'u' : 'd'}`,
          signatureHash: `cromatica:ear:step:${root}:${step}:${dirUp ? 'u' : 'd'}`,
          topicId: 'scala-cromatica',
          mode: 'ear',
          skillLevel: level,
          conceptTag: `ear_${step}st`,
          prompt: 'Ascolta le due note: quanto distano tra loro?',
          subPrompt: `Ear Training · Distanza cromatica (${dirUp ? 'ascendente' : 'discendente'})`,
          options: pick.options,
          correctIndex: pick.correctIndex,
          explanation: `Tra ${midiToNoteName(root)} e ${midiToNoteName(second)} c’è esattamente: ${label}.`,
          audioPrompt: { kind: 'interval', midiNotes: [root, second], playbackStyle: 'melodic-up' },
          revealKeyboardMidi: [root, second],
          parMs: 4800,
        });
      }

      // Chromatic direction & pattern
      const asc = rng() > 0.5;
      const run = asc
        ? [root, root + 1, root + 2, root + 3, root + 4]
        : [root + 4, root + 3, root + 2, root + 1, root];
      const correct = asc ? 'Moto cromatico ascendente' : 'Moto cromatico discendente';
      const pick = pickDistractors(
        [
          'Moto cromatico ascendente',
          'Moto cromatico discendente',
          'Scala per toni interi',
          'Arpeggio maggiore',
        ],
        correct,
        3,
        rng,
      );
      pool.push({
        id: `cro_ear_run_${root}_${asc ? 'a' : 'd'}`,
        signatureHash: `cromatica:ear:run:${root}:${asc ? 'a' : 'd'}`,
        topicId: 'scala-cromatica',
        mode: 'ear',
        skillLevel: level,
        conceptTag: 'ear_moto_cromatico',
        prompt: 'Riconosci il profilo melodico appena riprodotto.',
        subPrompt: 'Ear Training · Frammento cromatico',
        options: pick.options,
        correctIndex: pick.correctIndex,
        explanation: `La sequenza procede per semitoni contigui: ${correct}.`,
        audioPrompt: { kind: 'scale', midiNotes: run, playbackStyle: 'melodic-up', tempoBpm: 155 },
        revealKeyboardMidi: run,
        parMs: 4600,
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
    // EAR TRAINING: Major vs altered/minor scale + hearing degree inside major scale
    const templates = [
      { name: 'Scala Maggiore', offsets: [0, 2, 4, 5, 7, 9, 11, 12], tag: 'ear_scala_maggiore' },
      { name: 'Scala Minore Naturale', offsets: [0, 2, 3, 5, 7, 8, 10, 12], tag: 'ear_contrasto_minore' },
      { name: 'Scala Lidia (#4)', offsets: [0, 2, 4, 6, 7, 9, 11, 12], tag: 'ear_contrasto_lidia' },
      { name: 'Scala Misolidia (b7)', offsets: [0, 2, 4, 5, 7, 9, 10, 12], tag: 'ear_contrasto_misolidia' },
    ];
    const activeTemplates = maxDiff === 1 ? templates.slice(0, 2) : templates;
    const allOptionNames = templates.map((t) => t.name);
    const earScales = MAJOR_SCALES.slice(0, 6);
    for (const sc of earScales) {
      for (const tpl of activeTemplates) {
        const shuffled = deterministicShuffle(allOptionNames, rng);
        pool.push({
          id: `maj_ear_${sc.root}_${tpl.tag}`,
          signatureHash: `scale-maggiori:ear:mode:${sc.root}:${tpl.tag}`,
          topicId: 'scale-maggiori',
          mode: 'ear',
          skillLevel: level,
          conceptTag: tpl.tag,
          prompt: 'Ascolta la scala riprodotta: si tratta di una Scala Maggiore o di un altro modo?',
          subPrompt: `Ear Training · Tonica ${sc.root}`,
          options: shuffled,
          correctIndex: shuffled.indexOf(tpl.name),
          explanation: `La sequenza riprodotta era: ${tpl.name} a partire da ${sc.root}.`,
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
    // EAR TRAINING: Natural Minor vs Major vs Harmonic Minor vs Dorian
    const flavors = [
      { name: 'Minore Naturale (Eolia)', offsets: [0, 2, 3, 5, 7, 8, 10, 12], tag: 'ear_min_naturale' },
      { name: 'Scala Maggiore', offsets: [0, 2, 4, 5, 7, 9, 11, 12], tag: 'ear_min_vs_maj' },
      { name: 'Minore Armonica (7ª magg)', offsets: [0, 2, 3, 5, 7, 8, 11, 12], tag: 'ear_min_armonica' },
      { name: 'Minore Dorica (6ª magg)', offsets: [0, 2, 3, 5, 7, 9, 10, 12], tag: 'ear_min_dorica' },
    ];
    const active = maxDiff === 1 ? flavors.slice(0, 2) : maxDiff === 2 ? flavors.slice(0, 3) : flavors;
    const allFlavorNames = flavors.map((x) => x.name);
    const earMinorScales = NATURAL_MINOR_SCALES.slice(0, 6);
    for (const sc of earMinorScales) {
      for (const fl of active) {
        const shuffled = deterministicShuffle(allFlavorNames, rng);
        pool.push({
          id: `min_ear_${sc.root}_${fl.tag}`,
          signatureHash: `minore:ear:${sc.root}:${fl.tag}`,
          topicId: 'scala-minore-naturale',
          mode: 'ear',
          skillLevel: level,
          conceptTag: fl.tag,
          prompt: 'Ascolta attentamente il 3°, 6° e 7° grado: che scala stai ascoltando?',
          subPrompt: `Ear Training · Confronto scale minori`,
          options: shuffled,
          correctIndex: shuffled.indexOf(fl.name),
          explanation: `La scala ascoltata era ${fl.name} (tonica ${sc.root.replace('m', '')}).`,
          audioPrompt: {
            kind: 'scale',
            midiNotes: fl.offsets.map((o) => sc.rootMidi + o),
            playbackStyle: 'melodic-up',
            tempoBpm: 126,
          },
          revealKeyboardMidi: fl.offsets.slice(0, 7).map((o) => sc.rootMidi + o),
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

