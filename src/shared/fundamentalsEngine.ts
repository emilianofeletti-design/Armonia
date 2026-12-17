import { createSeededRng } from './learningEngine';
import type { FundamentalsDrillId, FundamentalsDrillMastery } from './solfeggioTypes';

export type NotationSymbolId =
  | 'whole'
  | 'half'
  | 'quarter'
  | 'eighth'
  | 'sixteenth'
  | 'dotted-half'
  | 'dotted-quarter'
  | 'rest-whole'
  | 'rest-half'
  | 'rest-quarter'
  | 'rest-eighth';

export type WritableFigureId = 'whole' | 'half' | 'quarter' | 'eighth';

export type StemDirection = 'up' | 'down' | 'none';

export interface NoteValueSpec {
  id: NotationSymbolId;
  italianName: string;
  shortName: string;
  fractionLabel: string;
  beatsIn44: number;
  beatsLabel: string;
  isRest: boolean;
  matchingRestId?: NotationSymbolId;
  visualParts: string;
  equivalenceHint: string;
  exampleSubdivisionBeats: number[];
}

export const NOTE_VALUE_CATALOG: NoteValueSpec[] = [
  {
    id: 'whole',
    italianName: 'Semibreve',
    shortName: 'Semibreve',
    fractionLabel: '4/4',
    beatsIn44: 4,
    beatsLabel: '4 tempi',
    isRest: false,
    matchingRestId: 'rest-whole',
    visualParts: 'Testa ovale vuota (bianca), senza gambo',
    equivalenceHint: 'Vale 1 intera battuta in 4/4 (2 minime o 4 semiminime)',
    exampleSubdivisionBeats: [4],
  },
  {
    id: 'half',
    italianName: 'Minima',
    shortName: 'Minima',
    fractionLabel: '2/4',
    beatsIn44: 2,
    beatsLabel: '2 tempi',
    isRest: false,
    matchingRestId: 'rest-half',
    visualParts: 'Testa ovale vuota (bianca) + gambo',
    equivalenceHint: 'Vale metà semibreve (2 semiminime o 4 crome)',
    exampleSubdivisionBeats: [2, 2],
  },
  {
    id: 'quarter',
    italianName: 'Semiminima',
    shortName: 'Semiminima',
    fractionLabel: '1/4',
    beatsIn44: 1,
    beatsLabel: '1 tempo',
    isRest: false,
    matchingRestId: 'rest-quarter',
    visualParts: 'Testa ovale piena (nera) + gambo',
    equivalenceHint: 'È l’unità del battito in 4/4, 3/4 e 2/4 (2 crome)',
    exampleSubdivisionBeats: [1, 1, 1, 1],
  },
  {
    id: 'eighth',
    italianName: 'Croma',
    shortName: 'Croma',
    fractionLabel: '1/8',
    beatsIn44: 0.5,
    beatsLabel: '½ tempo',
    isRest: false,
    matchingRestId: 'rest-eighth',
    visualParts: 'Testa piena + gambo + 1 codetta (o travatura orizzontale)',
    equivalenceHint: '2 crome formano 1 semiminima (1 battito)',
    exampleSubdivisionBeats: [0.5, 0.5, 0.5, 0.5],
  },
  {
    id: 'sixteenth',
    italianName: 'Semicroma',
    shortName: 'Semicroma',
    fractionLabel: '1/16',
    beatsIn44: 0.25,
    beatsLabel: '¼ tempo',
    isRest: false,
    visualParts: 'Testa piena + gambo + 2 codette (o doppia travatura)',
    equivalenceHint: '4 semicrome formano 1 semiminima (2 semicrome = 1 croma)',
    exampleSubdivisionBeats: [0.25, 0.25, 0.25, 0.25],
  },
  {
    id: 'dotted-half',
    italianName: 'Minima col punto',
    shortName: 'Minima puntata',
    fractionLabel: '3/4',
    beatsIn44: 3,
    beatsLabel: '3 tempi',
    isRest: false,
    visualParts: 'Minima con un punto a destra della testa (+ metà del valore)',
    equivalenceHint: '2 tempi + 1 tempo = 3 tempi (riempie un’intera battuta in 3/4)',
    exampleSubdivisionBeats: [3, 1],
  },
  {
    id: 'dotted-quarter',
    italianName: 'Semiminima col punto',
    shortName: 'Semim. puntata',
    fractionLabel: '3/8',
    beatsIn44: 1.5,
    beatsLabel: '1½ tempi',
    isRest: false,
    visualParts: 'Semiminima con punto a destra (+ metà del valore)',
    equivalenceHint: '1 tempo + ½ tempo = 1,5 tempi (3 crome)',
    exampleSubdivisionBeats: [1.5, 0.5, 1, 1],
  },
  {
    id: 'rest-whole',
    italianName: 'Pausa di semibreve',
    shortName: 'Pausa 4/4',
    fractionLabel: '4/4',
    beatsIn44: 4,
    beatsLabel: '4 tempi di silenzio',
    isRest: true,
    visualParts: 'Rettangolo nero appeso sotto la 4ª riga del pentagramma',
    equivalenceHint: 'Silenzio per tutta la misura in 4/4 (o intera misura vuota)',
    exampleSubdivisionBeats: [4],
  },
  {
    id: 'rest-half',
    italianName: 'Pausa di minima',
    shortName: 'Pausa 2/4',
    fractionLabel: '2/4',
    beatsIn44: 2,
    beatsLabel: '2 tempi di silenzio',
    isRest: true,
    visualParts: 'Rettangolo nero appoggiato sopra la 3ª riga (a «cappello»)',
    equivalenceHint: 'Silenzio lungo quanto una minima (2 battiti)',
    exampleSubdivisionBeats: [2, 2],
  },
  {
    id: 'rest-quarter',
    italianName: 'Pausa di semiminima',
    shortName: 'Pausa 1/4',
    fractionLabel: '1/4',
    beatsIn44: 1,
    beatsLabel: '1 tempo di silenzio',
    isRest: true,
    visualParts: 'Segno spezzato al centro del pentagramma',
    equivalenceHint: 'Silenzio di 1 battito (equivalente a 1 semiminima)',
    exampleSubdivisionBeats: [1, 1, 1, 1],
  },
  {
    id: 'rest-eighth',
    italianName: 'Pausa di croma',
    shortName: 'Pausa 1/8',
    fractionLabel: '1/8',
    beatsIn44: 0.5,
    beatsLabel: '½ tempo di silenzio',
    isRest: true,
    visualParts: 'Asta inclinata con 1 bandierina curva a sinistra',
    equivalenceHint: 'Silenzio di metà battito (equivalente a 1 croma)',
    exampleSubdivisionBeats: [0.5, 0.5, 1, 1],
  },
];

export const NOTE_VALUE_MAP: Record<NotationSymbolId, NoteValueSpec> = NOTE_VALUE_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<NotationSymbolId, NoteValueSpec>,
);

export interface StaffPositionSpec {
  stepFromE4: number; // -2 = Do4 ... 10 = La5
  midi: number;
  noteName: string; // 'Do', 'Re', ...
  fullItalianName: string; // 'Do4', 'Sol4', ...
  slotLabel: string; // '1ª riga', '2° spazio', '1° taglio sotto'
  shortSlot: string;
  isLine: boolean;
  isLedger: boolean;
  expectedStem: 'up' | 'down';
  mnemonicGroup: 'righe' | 'spazi' | 'aggiuntive';
}

export const STAFF_POSITIONS: StaffPositionSpec[] = [
  {
    stepFromE4: -2,
    midi: 60,
    noteName: 'Do',
    fullItalianName: 'Do4',
    slotLabel: '1° taglio addizionale sotto il pentagramma',
    shortSlot: 'Taglio sotto',
    isLine: true,
    isLedger: true,
    expectedStem: 'up',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: -1,
    midi: 62,
    noteName: 'Re',
    fullItalianName: 'Re4',
    slotLabel: 'Spazio sotto la 1ª riga',
    shortSlot: 'Sotto 1ª riga',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: 0,
    midi: 64,
    noteName: 'Mi',
    fullItalianName: 'Mi4',
    slotLabel: '1ª riga (la più bassa)',
    shortSlot: '1ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 1,
    midi: 65,
    noteName: 'Fa',
    fullItalianName: 'Fa4',
    slotLabel: '1° spazio',
    shortSlot: '1° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 2,
    midi: 67,
    noteName: 'Sol',
    fullItalianName: 'Sol4',
    slotLabel: '2ª riga (dove nasce la chiave di violino)',
    shortSlot: '2ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 3,
    midi: 69,
    noteName: 'La',
    fullItalianName: 'La4',
    slotLabel: '2° spazio',
    shortSlot: '2° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 4,
    midi: 71,
    noteName: 'Si',
    fullItalianName: 'Si4',
    slotLabel: '3ª riga (riga centrale del pentagramma)',
    shortSlot: '3ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 5,
    midi: 72,
    noteName: 'Do',
    fullItalianName: 'Do5',
    slotLabel: '3° spazio',
    shortSlot: '3° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 6,
    midi: 74,
    noteName: 'Re',
    fullItalianName: 'Re5',
    slotLabel: '4ª riga',
    shortSlot: '4ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 7,
    midi: 76,
    noteName: 'Mi',
    fullItalianName: 'Mi5',
    slotLabel: '4° spazio',
    shortSlot: '4° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 8,
    midi: 77,
    noteName: 'Fa',
    fullItalianName: 'Fa5',
    slotLabel: '5ª riga (la più alta)',
    shortSlot: '5ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 9,
    midi: 79,
    noteName: 'Sol',
    fullItalianName: 'Sol5',
    slotLabel: 'Spazio sopra la 5ª riga',
    shortSlot: 'Sopra 5ª riga',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: 10,
    midi: 81,
    noteName: 'La',
    fullItalianName: 'La5',
    slotLabel: '1° taglio addizionale sopra il pentagramma',
    shortSlot: 'Taglio sopra',
    isLine: true,
    isLedger: true,
    expectedStem: 'down',
    mnemonicGroup: 'aggiuntive',
  },
];

export function getStaffPositionByStep(stepFromE4: number): StaffPositionSpec {
  return STAFF_POSITIONS.find((p) => p.stepFromE4 === stepFromE4) ?? STAFF_POSITIONS[4]; // Sol4 fallback
}

export function getExpectedStemDirection(
  stepFromE4: number,
  figure: WritableFigureId,
): StemDirection {
  if (figure === 'whole') return 'none';
  return stepFromE4 < 4 ? 'up' : 'down';
}

export interface FundamentalsDrillDef {
  id: FundamentalsDrillId;
  order: number;
  code: string;
  title: string;
  subtitle: string;
  focusSummary: string;
  questionCount: number;
  passMinAccuracyPct: number;
}

export const FUNDAMENTALS_DRILLS: FundamentalsDrillDef[] = [
  {
    id: 'valori',
    order: 1,
    code: 'F1',
    title: 'Figure, Pause e Valori',
    subtitle: 'Riconosci durata, nome e corrispondenze tra figure e pause',
    focusSummary: 'Semibreve, minima, semiminima, croma, semicroma e pause',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'battuta',
    order: 2,
    code: 'F2',
    title: 'Completa la Battuta',
    subtitle: 'Calcola il valore mancante per chiudere misure in 2/4, 3/4 e 4/4',
    focusSummary: 'Somma dei tempi · Punto di valore e pause in misura',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'lettura',
    order: 3,
    code: 'F3',
    title: 'Lettura sul Pentagramma',
    subtitle: 'Riconosci note su righe, spazi e tagli addizionali in chiave di violino',
    focusSummary: 'Do4–Sol5 · 5 righe, 4 spazi e taglio centrale',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'scrittura',
    order: 4,
    code: 'F4',
    title: 'Scrivi sul Pentagramma',
    subtitle: 'Posiziona la nota richiesta scegliendo figura e direzione del gambo',
    focusSummary: 'Calligrafia musicale · Posizione, figura e regola della 3ª riga',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
];

export interface FundamentalsChoiceQuestion {
  kind: 'choice';
  id: string;
  drillId: 'valori' | 'battuta' | 'lettura';
  prompt: string;
  subPrompt?: string;
  symbolToShow?: NotationSymbolId;
  staffStepToShow?: number;
  staffFigureToShow?: WritableFigureId;
  measureSpec?: {
    numerator: 2 | 3 | 4;
    denominator: 4;
    itemsBefore: NotationSymbolId[];
    itemsAfter: NotationSymbolId[];
    missingSymbolId: NotationSymbolId;
  };
  options: { label: string; subLabel?: string; symbolId?: NotationSymbolId }[];
  correctIndex: number;
  explanation: string;
  playMidi?: number;
}

export interface FundamentalsWriteQuestion {
  kind: 'write';
  id: string;
  drillId: 'scrittura';
  prompt: string;
  subPrompt: string;
  targetStepFromE4: number;
  targetMidi: number;
  targetFigure: WritableFigureId;
  targetStemDirection: StemDirection;
  requireStemChoice: boolean;
  explanation: string;
}

export type FundamentalsQuestion = FundamentalsChoiceQuestion | FundamentalsWriteQuestion;

export interface StaffWritingCheckResult {
  isCorrect: boolean;
  pitchCorrect: boolean;
  figureCorrect: boolean;
  stemCorrect: boolean;
  feedbackTitle: string;
  feedbackDetail: string;
}

export function evaluateStaffWritingAnswer(
  question: FundamentalsWriteQuestion,
  answer: {
    selectedStepFromE4: number | null;
    selectedFigure: WritableFigureId;
    selectedStem: StemDirection;
  },
): StaffWritingCheckResult {
  const targetPos = getStaffPositionByStep(question.targetStepFromE4);
  const targetFigSpec = NOTE_VALUE_MAP[question.targetFigure];
  const chosenPos =
    answer.selectedStepFromE4 !== null ? getStaffPositionByStep(answer.selectedStepFromE4) : null;

  const pitchCorrect = answer.selectedStepFromE4 === question.targetStepFromE4;
  const figureCorrect = answer.selectedFigure === question.targetFigure;
  const stemCorrect =
    !question.requireStemChoice ||
    question.targetFigure === 'whole' ||
    answer.selectedStem === question.targetStemDirection;

  const isCorrect = pitchCorrect && figureCorrect && stemCorrect;

  if (isCorrect) {
    return {
      isCorrect: true,
      pitchCorrect: true,
      figureCorrect: true,
      stemCorrect: true,
      feedbackTitle: 'Scrittura impeccabile!',
      feedbackDetail: question.explanation,
    };
  }

  const issues: string[] = [];
  if (!pitchCorrect) {
    issues.push(
      chosenPos
        ? `Hai posizionato ${chosenPos.fullItalianName} (${chosenPos.shortSlot}), invece di ${targetPos.fullItalianName} (${targetPos.slotLabel}).`
        : `Seleziona la posizione di ${targetPos.fullItalianName} (${targetPos.slotLabel}) sul pentagramma.`,
    );
  }
  if (!figureCorrect) {
    issues.push(
      `Serviva la figura ${targetFigSpec.italianName} (${targetFigSpec.beatsLabel}), non ${NOTE_VALUE_MAP[answer.selectedFigure].italianName}.`,
    );
  }
  if (!stemCorrect) {
    const dirLabel =
      question.targetStemDirection === 'up'
        ? 'verso l’alto a destra (nota sotto la 3ª riga)'
        : 'verso il basso a sinistra (nota sulla 3ª riga o sopra)';
    issues.push(`Direzione del gambo da correggere: per ${targetPos.fullItalianName} il gambo va ${dirLabel}.`);
  }

  return {
    isCorrect: false,
    pitchCorrect,
    figureCorrect,
    stemCorrect,
    feedbackTitle: 'Quasi! Controlla i dettagli sul pentagramma',
    feedbackDetail: issues.join(' '),
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateValoriQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed * 97 + 11);

  const bank: (() => FundamentalsChoiceQuestion)[] = [
    // 1. Identify symbol name from SVG
    ...(['whole', 'half', 'quarter', 'eighth', 'sixteenth', 'dotted-half'] as NotationSymbolId[]).map(
      (sym) => () => {
        const spec = NOTE_VALUE_MAP[sym];
        const distractors = shuffleWithRng(
          NOTE_VALUE_CATALOG.filter((n) => !n.isRest && n.id !== sym),
          rng,
        ).slice(0, 3);
        const rawOpts = shuffleWithRng([spec, ...distractors], rng);
        return {
          kind: 'choice' as const,
          id: `val_name_${sym}_${Math.floor(rng() * 10000)}`,
          drillId: 'valori' as const,
          prompt: 'Come si chiama questa figura musicale?',
          subPrompt: 'Osserva testa della nota, gambo, eventuali codette o punto.',
          symbolToShow: sym,
          options: rawOpts.map((o) => ({ label: o.italianName })),
          correctIndex: rawOpts.findIndex((o) => o.id === sym),
          explanation: `È una ${spec.italianName}: ${spec.visualParts.toLowerCase()}, dura ${spec.beatsLabel} in 4/4.`,
        };
      },
    ),
    // 2. Identify rest name from SVG
    ...(['rest-whole', 'rest-half', 'rest-quarter', 'rest-eighth'] as NotationSymbolId[]).map(
      (sym) => () => {
        const spec = NOTE_VALUE_MAP[sym];
        const allRests = NOTE_VALUE_CATALOG.filter((n) => n.isRest);
        const rawOpts = shuffleWithRng(allRests, rng);
        return {
          kind: 'choice' as const,
          id: `val_rest_${sym}_${Math.floor(rng() * 10000)}`,
          drillId: 'valori' as const,
          prompt: 'Quale pausa è disegnata qui sopra?',
          subPrompt: 'Fai attenzione alla posizione rispetto alla 3ª e 4ª riga.',
          symbolToShow: sym,
          options: rawOpts.map((o) => ({ label: o.italianName })),
          correctIndex: rawOpts.findIndex((o) => o.id === sym),
          explanation: `È la ${spec.italianName}: ${spec.visualParts.toLowerCase()} e vale ${spec.beatsLabel}.`,
        };
      },
    ),
    // 3. Identify duration in beats from SVG
    ...(['whole', 'half', 'quarter', 'eighth', 'dotted-half', 'dotted-quarter'] as NotationSymbolId[]).map(
      (sym) => () => {
        const spec = NOTE_VALUE_MAP[sym];
        const durationPool = ['4 tempi', '3 tempi', '2 tempi', '1½ tempi', '1 tempo', '½ tempo', '¼ tempo'];
        const distractors = shuffleWithRng(
          durationPool.filter((d) => d !== spec.beatsLabel),
          rng,
        ).slice(0, 3);
        const rawOpts = shuffleWithRng([spec.beatsLabel, ...distractors], rng);
        return {
          kind: 'choice' as const,
          id: `val_dur_${sym}_${Math.floor(rng() * 10000)}`,
          drillId: 'valori' as const,
          prompt: 'Quanto dura questa figura in un tempo di 4/4?',
          subPrompt: 'In 4/4 ogni battito corrisponde a 1 semiminima (1/4).',
          symbolToShow: sym,
          options: rawOpts.map((d) => ({ label: d })),
          correctIndex: rawOpts.indexOf(spec.beatsLabel),
          explanation: `La ${spec.italianName} vale ${spec.beatsLabel} (${spec.fractionLabel}). ${spec.equivalenceHint}.`,
        };
      },
    ),
    // 4. Equivalences without leaking answer
    () => {
      const opts = shuffleWithRng(['2 crome', '4 crome', '3 crome', '8 crome'], rng);
      return {
        kind: 'choice',
        id: `val_eq_half_eighth_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: 'Quante crome servono per ottenere la stessa durata di una minima?',
        symbolToShow: 'half',
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf('4 crome'),
        explanation: 'Una minima vale 2 tempi; poiché ogni croma vale ½ tempo, servono 4 crome (2 ÷ ½ = 4).',
      };
    },
    () => {
      const opts = shuffleWithRng(['2 semiminime', '4 semiminime', '3 semiminime', '8 semiminime'], rng);
      return {
        kind: 'choice',
        id: `val_eq_whole_quarter_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: 'Quante semiminime equivalgono a una semibreve?',
        symbolToShow: 'whole',
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf('4 semiminime'),
        explanation: 'La semibreve dura 4 tempi e ogni semiminima vale 1 tempo: quindi 1 semibreve = 4 semiminime.',
      };
    },
    () => {
      const opts = shuffleWithRng(['4 semicrome', '2 semicrome', '8 semicrome', '3 semicrome'], rng);
      return {
        kind: 'choice',
        id: `val_eq_quarter_sixteenth_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: 'Quante semicrome riempiono esattamente 1 battito di semiminima?',
        symbolToShow: 'quarter',
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf('4 semicrome'),
        explanation: 'Ogni semicroma vale ¼ di tempo: una quartina di 4 semicrome dura esattamente 1 tempo (1 semiminima).',
      };
    },
    () => {
      const opts = shuffleWithRng(
        [
          'Aggiunge metà del valore della nota',
          'Raddoppia il valore della nota',
          'Dimezza il valore della nota',
          'Indica una pausa di 1 tempo',
        ],
        rng,
      );
      return {
        kind: 'choice',
        id: `val_eq_dot_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: 'Qual è l’effetto del punto di valore posto alla destra di una nota?',
        symbolToShow: 'dotted-half',
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf('Aggiunge metà del valore della nota'),
        explanation: 'Il punto di valore prolunga la figura della metà della sua durata: una minima (2) + punto (1) = 3 tempi.',
      };
    },
  ];

  return shuffleWithRng(bank, rng)
    .slice(0, count)
    .map((build) => build());
}

interface MeasurePuzzleTemplate {
  numerator: 2 | 3 | 4;
  itemsBefore: NotationSymbolId[];
  itemsAfter: NotationSymbolId[];
  missing: NotationSymbolId;
  distractors: NotationSymbolId[];
}

const MEASURE_PUZZLE_BANK: MeasurePuzzleTemplate[] = [
  {
    numerator: 4,
    itemsBefore: ['half', 'quarter'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'whole'],
  },
  {
    numerator: 4,
    itemsBefore: ['quarter', 'quarter'],
    itemsAfter: [],
    missing: 'half',
    distractors: ['quarter', 'dotted-half', 'eighth'],
  },
  {
    numerator: 4,
    itemsBefore: ['dotted-half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'rest-half'],
  },
  {
    numerator: 4,
    itemsBefore: ['quarter'],
    itemsAfter: ['quarter'],
    missing: 'half',
    distractors: ['quarter', 'dotted-half', 'eighth'],
  },
  {
    numerator: 4,
    itemsBefore: ['quarter', 'eighth', 'eighth', 'quarter'],
    itemsAfter: [],
    missing: 'rest-quarter',
    distractors: ['rest-half', 'rest-eighth', 'half'],
  },
  {
    numerator: 4,
    itemsBefore: ['half', 'rest-quarter'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-half'],
  },
  {
    numerator: 4,
    itemsBefore: ['quarter', 'dotted-quarter'],
    itemsAfter: ['quarter'],
    missing: 'eighth',
    distractors: ['quarter', 'half', 'sixteenth'],
  },
  {
    numerator: 3,
    itemsBefore: ['half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-half'],
  },
  {
    numerator: 3,
    itemsBefore: ['quarter'],
    itemsAfter: [],
    missing: 'half',
    distractors: ['quarter', 'dotted-half', 'eighth'],
  },
  {
    numerator: 3,
    itemsBefore: ['quarter', 'eighth', 'eighth'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'rest-half'],
  },
  {
    numerator: 3,
    itemsBefore: ['dotted-quarter', 'eighth'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-quarter'],
  },
  {
    numerator: 2,
    itemsBefore: ['quarter'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-quarter'],
  },
  {
    numerator: 2,
    itemsBefore: ['dotted-quarter'],
    itemsAfter: [],
    missing: 'eighth',
    distractors: ['quarter', 'half', 'sixteenth'],
  },
  {
    numerator: 2,
    itemsBefore: ['eighth', 'eighth'],
    itemsAfter: [],
    missing: 'rest-quarter',
    distractors: ['rest-half', 'rest-eighth', 'half'],
  },
];

function generateBattutaQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed * 131 + 29);
  const picked = shuffleWithRng(MEASURE_PUZZLE_BANK, rng).slice(0, count);

  return picked.map((tpl, idx) => {
    const missingSpec = NOTE_VALUE_MAP[tpl.missing];
    const usedBeats = [...tpl.itemsBefore, ...tpl.itemsAfter].reduce(
      (sum, id) => sum + NOTE_VALUE_MAP[id].beatsIn44,
      0,
    );
    const neededBeats = Number((tpl.numerator - usedBeats).toFixed(2));
    const optIds = shuffleWithRng([tpl.missing, ...tpl.distractors], rng);

    return {
      kind: 'choice',
      id: `bat_${tpl.numerator}_${idx}_${Math.floor(rng() * 10000)}`,
      drillId: 'battuta',
      prompt: `Quale figura o pausa completa esattamente questa battuta in ${tpl.numerator}/4?`,
      subPrompt: `Una battuta in ${tpl.numerator}/4 deve sommare esattamente ${tpl.numerator} tempi.`,
      measureSpec: {
        numerator: tpl.numerator,
        denominator: 4,
        itemsBefore: tpl.itemsBefore,
        itemsAfter: tpl.itemsAfter,
        missingSymbolId: tpl.missing,
      },
      options: optIds.map((id) => {
        const s = NOTE_VALUE_MAP[id];
        return {
          label: s.italianName,
          subLabel: s.fractionLabel,
          symbolId: id,
        };
      }),
      correctIndex: optIds.indexOf(tpl.missing),
      explanation: `Le figure presenti sommano ${usedBeats} ${usedBeats === 1 ? 'tempo' : 'tempi'}: per arrivare a ${tpl.numerator} tempi manca ${neededBeats} (${missingSpec.italianName}).`,
    };
  });
}

function generateLetturaQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed * 173 + 43);
  // Core beginner reading range: Do4 (-2) to Sol5 (9)
  const pool = STAFF_POSITIONS.filter((p) => p.stepFromE4 >= -2 && p.stepFromE4 <= 9);
  const picked = shuffleWithRng(pool, rng).slice(0, count);
  const noteNames = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Si'];

  return picked.map((pos, idx) => {
    const askSlotPosition = idx % 3 === 2;
    const figure: WritableFigureId = (['whole', 'half', 'quarter'] as WritableFigureId[])[idx % 3];

    if (askSlotPosition) {
      const slotDistractors = shuffleWithRng(
        pool.filter((p) => p.stepFromE4 !== pos.stepFromE4),
        rng,
      )
        .slice(0, 3)
        .map((p) => p.shortSlot);
      const rawOpts = shuffleWithRng([pos.shortSlot, ...slotDistractors], rng);
      return {
        kind: 'choice',
        id: `let_slot_${pos.stepFromE4}_${idx}`,
        drillId: 'lettura',
        prompt: 'In quale posizione del pentagramma è scritta questa nota?',
        subPrompt: 'Conta righe e spazi sempre dal basso verso l’alto.',
        staffStepToShow: pos.stepFromE4,
        staffFigureToShow: figure,
        options: rawOpts.map((label) => ({ label })),
        correctIndex: rawOpts.indexOf(pos.shortSlot),
        explanation: `La nota si trova su: ${pos.slotLabel} — corrisponde a ${pos.fullItalianName}.`,
        playMidi: pos.midi,
      };
    }

    const nameDistractors = shuffleWithRng(
      noteNames.filter((n) => n !== pos.noteName),
      rng,
    ).slice(0, 3);
    const rawOpts = shuffleWithRng([pos.noteName, ...nameDistractors], rng);
    return {
      kind: 'choice',
      id: `let_note_${pos.stepFromE4}_${idx}`,
      drillId: 'lettura',
      prompt: 'Quale nota è scritta sul pentagramma in chiave di violino?',
      subPrompt: 'Usa la 2ª riga (Sol) come punto di riferimento.',
      staffStepToShow: pos.stepFromE4,
      staffFigureToShow: figure,
      options: rawOpts.map((label) => ({ label })),
      correctIndex: rawOpts.indexOf(pos.noteName),
      explanation: `È un ${pos.fullItalianName}: si trova su ${pos.slotLabel}.`,
      playMidi: pos.midi,
    };
  });
}

function generateScritturaQuestions(seed: number, count: number): FundamentalsWriteQuestion[] {
  const rng = createSeededRng(seed * 211 + 61);
  // Avoid Si4 (step 4) when testing strict stem direction so there is zero ambiguity,
  // while covering ledger Do4, lower notes (stem up), and upper notes (stem down).
  const targetPool = STAFF_POSITIONS.filter(
    (p) => p.stepFromE4 >= -2 && p.stepFromE4 <= 9 && p.stepFromE4 !== 4,
  );
  const pickedPositions = shuffleWithRng(targetPool, rng).slice(0, count);
  const figuresCycle: WritableFigureId[] = [
    'quarter',
    'half',
    'whole',
    'eighth',
    'quarter',
    'half',
    'eighth',
    'quarter',
  ];

  return pickedPositions.map((pos, idx) => {
    const figure = figuresCycle[idx % figuresCycle.length];
    const figSpec = NOTE_VALUE_MAP[figure];
    const expectedStem = getExpectedStemDirection(pos.stepFromE4, figure);
    const requireStemChoice = figure !== 'whole';
    const stemRuleExplanation =
      figure === 'whole'
        ? 'La semibreve ha solo la testa ovale vuota senza gambo.'
        : expectedStem === 'up'
          ? 'Stando sotto la 3ª riga, il gambo si scrive a destra verso l’alto.'
          : 'Stando sopra la 3ª riga, il gambo si scrive a sinistra verso il basso.';

    return {
      kind: 'write',
      id: `scr_${pos.stepFromE4}_${figure}_${idx}`,
      drillId: 'scrittura',
      prompt: `Scrivi un ${pos.fullItalianName} come ${figSpec.italianName} (${figSpec.beatsLabel})`,
      subPrompt: requireStemChoice
        ? '1) Scegli la figura  2) Imposta la direzione del gambo  3) Tocca la riga o lo spazio giusto sul pentagramma.'
        : '1) Scegli la figura corretta (senza gambo)  2) Tocca la riga o lo spazio giusto sul pentagramma.',
      targetStepFromE4: pos.stepFromE4,
      targetMidi: pos.midi,
      targetFigure: figure,
      targetStemDirection: expectedStem,
      requireStemChoice,
      explanation: `${pos.fullItalianName} si scrive su: ${pos.slotLabel}. ${stemRuleExplanation}`,
    };
  });
}

export function generateFundamentalsSession(
  drillId: FundamentalsDrillId,
  seed: number,
  count = 8,
): FundamentalsQuestion[] {
  switch (drillId) {
    case 'valori':
      return generateValoriQuestions(seed, count);
    case 'battuta':
      return generateBattutaQuestions(seed, count);
    case 'lettura':
      return generateLetturaQuestions(seed, count);
    case 'scrittura':
      return generateScritturaQuestions(seed, count);
  }
}

export interface FundamentalsProgressSummary {
  passedCount: number;
  totalDrills: number;
  completed: boolean;
  byDrill: Record<FundamentalsDrillId, FundamentalsDrillMastery | null>;
}

export function computeFundamentalsProgress(
  masteryMap?: Partial<Record<FundamentalsDrillId, FundamentalsDrillMastery>>,
): FundamentalsProgressSummary {
  const byDrill: Record<FundamentalsDrillId, FundamentalsDrillMastery | null> = {
    valori: masteryMap?.valori ?? null,
    battuta: masteryMap?.battuta ?? null,
    lettura: masteryMap?.lettura ?? null,
    scrittura: masteryMap?.scrittura ?? null,
  };
  let passedCount = 0;
  for (const drill of FUNDAMENTALS_DRILLS) {
    if (byDrill[drill.id]?.passed) passedCount++;
  }
  return {
    passedCount,
    totalDrills: FUNDAMENTALS_DRILLS.length,
    completed: passedCount >= FUNDAMENTALS_DRILLS.length,
    byDrill,
  };
}
