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
  | 'rest-eighth'
  | 'rest-sixteenth';

export type WritableFigureId = 'whole' | 'half' | 'quarter' | 'eighth';

export type StemDirection = 'up' | 'down' | 'none';

export type StaffClef = 'treble' | 'bass';

export type AccidentalType = 'none' | 'sharp' | 'flat' | 'natural';

export type FundamentalsTrackId = 'ritmo' | 'lettura' | 'sintesi';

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
    equivalenceHint: '2 crome formano 1 semiminima (1 battito); in 6/8 si raggruppano a 3',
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
    matchingRestId: 'rest-sixteenth',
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
    equivalenceHint: '2 + 1 = 3 tempi (equivale a una minima legata a una semiminima)',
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
    equivalenceHint: '1 + ½ = 1,5 tempi (3 crome; è il battito principale del 6/8)',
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
  {
    id: 'rest-sixteenth',
    italianName: 'Pausa di semicroma',
    shortName: 'Pausa 1/16',
    fractionLabel: '1/16',
    beatsIn44: 0.25,
    beatsLabel: '¼ tempo di silenzio',
    isRest: true,
    visualParts: 'Asta inclinata con 2 bandierine curve a sinistra',
    equivalenceHint: 'Silenzio di un quarto di battito (equivalente a 1 semicroma)',
    exampleSubdivisionBeats: [0.25, 0.25, 0.5, 1],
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
  /** Diatonic step relative to the 1st (bottom) line of the staff: 0 = 1st line, 2 = 2nd, 4 = 3rd, 6 = 4th, 8 = 5th */
  stepFromE4: number;
  midi: number;
  noteName: string; // 'Do', 'Re', ...
  fullItalianName: string; // 'Do4', 'Sol4', 'Fa3', ...
  slotLabel: string; // '1ª riga', '2° spazio', '1° taglio sotto'
  shortSlot: string;
  isLine: boolean;
  isLedger: boolean;
  expectedStem: 'up' | 'down';
  mnemonicGroup: 'righe' | 'spazi' | 'aggiuntive';
}

/** Treble Clef (Chiave di Violino / Sol sulla 2ª riga): Do4 (-2) through La5 (10) */
export const STAFF_POSITIONS: StaffPositionSpec[] = [
  {
    stepFromE4: -2,
    midi: 60,
    noteName: 'Do',
    fullItalianName: 'Do4',
    slotLabel: '1° taglio addizionale sotto il pentagramma (Do centrale)',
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

/** Bass Clef (Chiave di Basso / Fa sulla 4ª riga): Mi2 (-2) through Do4 (10, Do centrale) */
export const BASS_STAFF_POSITIONS: StaffPositionSpec[] = [
  {
    stepFromE4: -2,
    midi: 40,
    noteName: 'Mi',
    fullItalianName: 'Mi2',
    slotLabel: '1° taglio addizionale sotto il pentagramma',
    shortSlot: 'Taglio sotto',
    isLine: true,
    isLedger: true,
    expectedStem: 'up',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: -1,
    midi: 41,
    noteName: 'Fa',
    fullItalianName: 'Fa2',
    slotLabel: 'Spazio sotto la 1ª riga',
    shortSlot: 'Sotto 1ª riga',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: 0,
    midi: 43,
    noteName: 'Sol',
    fullItalianName: 'Sol2',
    slotLabel: '1ª riga (la più bassa in chiave di basso)',
    shortSlot: '1ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 1,
    midi: 45,
    noteName: 'La',
    fullItalianName: 'La2',
    slotLabel: '1° spazio',
    shortSlot: '1° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 2,
    midi: 47,
    noteName: 'Si',
    fullItalianName: 'Si2',
    slotLabel: '2ª riga',
    shortSlot: '2ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 3,
    midi: 48,
    noteName: 'Do',
    fullItalianName: 'Do3',
    slotLabel: '2° spazio',
    shortSlot: '2° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'up',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 4,
    midi: 50,
    noteName: 'Re',
    fullItalianName: 'Re3',
    slotLabel: '3ª riga (riga centrale del pentagramma)',
    shortSlot: '3ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 5,
    midi: 52,
    noteName: 'Mi',
    fullItalianName: 'Mi3',
    slotLabel: '3° spazio',
    shortSlot: '3° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 6,
    midi: 53,
    noteName: 'Fa',
    fullItalianName: 'Fa3',
    slotLabel: '4ª riga (tra i due puntini della chiave di basso)',
    shortSlot: '4ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 7,
    midi: 55,
    noteName: 'Sol',
    fullItalianName: 'Sol3',
    slotLabel: '4° spazio',
    shortSlot: '4° spazio',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'spazi',
  },
  {
    stepFromE4: 8,
    midi: 57,
    noteName: 'La',
    fullItalianName: 'La3',
    slotLabel: '5ª riga (la più alta in chiave di basso)',
    shortSlot: '5ª riga',
    isLine: true,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'righe',
  },
  {
    stepFromE4: 9,
    midi: 59,
    noteName: 'Si',
    fullItalianName: 'Si3',
    slotLabel: 'Spazio sopra la 5ª riga',
    shortSlot: 'Sopra 5ª riga',
    isLine: false,
    isLedger: false,
    expectedStem: 'down',
    mnemonicGroup: 'aggiuntive',
  },
  {
    stepFromE4: 10,
    midi: 60,
    noteName: 'Do',
    fullItalianName: 'Do4',
    slotLabel: '1° taglio addizionale sopra il pentagramma (Do centrale)',
    shortSlot: 'Taglio sopra',
    isLine: true,
    isLedger: true,
    expectedStem: 'down',
    mnemonicGroup: 'aggiuntive',
  },
];

export function getStaffPositions(clef: StaffClef = 'treble'): StaffPositionSpec[] {
  return clef === 'bass' ? BASS_STAFF_POSITIONS : STAFF_POSITIONS;
}

export function getStaffPositionByStep(
  stepFromE4: number,
  clef: StaffClef = 'treble',
): StaffPositionSpec {
  const list = getStaffPositions(clef);
  return list.find((p) => p.stepFromE4 === stepFromE4) ?? list[clef === 'bass' ? 8 : 4];
}

export function getExpectedStemDirection(
  stepFromE4: number,
  figure: WritableFigureId,
): StemDirection {
  if (figure === 'whole') return 'none';
  return stepFromE4 < 4 ? 'up' : 'down';
}

export function formatAccidentalNote(
  pos: StaffPositionSpec,
  accidental: AccidentalType,
): {
  symbol: string;
  shortLabel: string;
  fullLabel: string;
  spokenName: string;
  midi: number;
} {
  const octaveMatch = pos.fullItalianName.match(/(\d+)$/);
  const octave = octaveMatch ? octaveMatch[1] : '';
  if (accidental === 'sharp') {
    return {
      symbol: '♯',
      shortLabel: `${pos.noteName}♯`,
      fullLabel: `${pos.noteName}♯${octave}`,
      spokenName: `${pos.noteName} diesis`,
      midi: pos.midi + 1,
    };
  }
  if (accidental === 'flat') {
    return {
      symbol: '♭',
      shortLabel: `${pos.noteName}♭`,
      fullLabel: `${pos.noteName}♭${octave}`,
      spokenName: `${pos.noteName} bemolle`,
      midi: pos.midi - 1,
    };
  }
  if (accidental === 'natural') {
    return {
      symbol: '♮',
      shortLabel: `${pos.noteName}♮`,
      fullLabel: `${pos.noteName}♮${octave}`,
      spokenName: `${pos.noteName} bequadro (naturale)`,
      midi: pos.midi,
    };
  }
  return {
    symbol: '',
    shortLabel: pos.noteName,
    fullLabel: pos.fullItalianName,
    spokenName: `${pos.noteName} naturale`,
    midi: pos.midi,
  };
}

export function getMeasureTotalQuarterBeats(
  numerator: 2 | 3 | 4 | 6,
  denominator: 4 | 8 = 4,
): number {
  return denominator === 8 ? numerator * 0.5 : numerator;
}

export interface FundamentalsDrillDef {
  id: FundamentalsDrillId;
  order: number;
  code: string;
  track: FundamentalsTrackId;
  trackLabel: string;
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
    track: 'ritmo',
    trackLabel: 'Ritmo e Metri',
    title: 'Figure, Pause, Punto e Legatura',
    subtitle: 'Riconosci tutte le 12 figure/pause, le durate e il confronto tra punto e legatura',
    focusSummary: 'Dalla semibreve alla pausa di semicroma · Punto di valore vs legatura',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'battuta',
    order: 2,
    code: 'F2',
    track: 'ritmo',
    trackLabel: 'Ritmo e Metri',
    title: 'Metri, Battute e Raggruppamenti',
    subtitle: 'Completa misure in 2/4, 3/4, 4/4 e 6/8 con travature e significato della frazione',
    focusSummary: 'Tempi semplici e composto 6/8 · Somma dei tempi e travature',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'lettura',
    order: 3,
    code: 'F3',
    track: 'lettura',
    trackLabel: 'Chiavi e Alterazioni',
    title: 'Lettura in Chiave di Violino',
    subtitle: 'Riconosci con sicurezza tutte le note da Do4 a La5 su righe, spazi e tagli',
    focusSummary: 'Chiave di Sol (2ª riga) · Do4–La5 completo inclusi tagli addizionali',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'chiave_basso',
    order: 4,
    code: 'F4',
    track: 'lettura',
    trackLabel: 'Chiavi e Alterazioni',
    title: 'Lettura in Chiave di Basso',
    subtitle: 'Padroneggia la chiave di Fa (4ª riga) da Mi2 fino al Do centrale (Do4)',
    focusSummary: 'Chiave di Fa (4ª riga) · Righe Sol-Si-Re-Fa-La, spazi La-Do-Mi-Sol',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'alterazioni',
    order: 5,
    code: 'F5',
    track: 'lettura',
    trackLabel: 'Chiavi e Alterazioni',
    title: 'Alterazioni (♯, ♭, ♮) e Semitoni',
    subtitle: 'Leggi diesis, bemolle e bequadro in chiave di violino e basso con regola di battuta',
    focusSummary: '♯ (+1 semitono), ♭ (-1 semitono), ♮ (annulla) · Validità nella misura',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'scrittura',
    order: 6,
    code: 'F6',
    track: 'sintesi',
    trackLabel: 'Calligrafia e Ponte',
    title: 'Calligrafia, Gambi e Pause sul Rigo',
    subtitle: 'Scrivi note in chiave di violino e basso (regola 3ª riga inclusa) e posiziona le pause',
    focusSummary: 'Si4 / Re3 (3ª riga) · Gambi corretti · Pausa di semibreve vs minima sul rigo',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
  {
    id: 'ponte',
    order: 7,
    code: 'F7',
    track: 'sintesi',
    trackLabel: 'Calligrafia e Ponte',
    title: 'Prova Ponte Integrata (Lettura + Ritmo)',
    subtitle: 'Sintesi completa tra altezza, alterazioni, durata e metrica prima di R1 e M1',
    focusSummary: 'Nota + figura insieme · Violino, basso, alterazioni e battute 2/4–6/8',
    questionCount: 8,
    passMinAccuracyPct: 80,
  },
];

export interface FundamentalsChoiceQuestion {
  kind: 'choice';
  id: string;
  drillId: FundamentalsDrillId;
  prompt: string;
  subPrompt?: string;
  symbolToShow?: NotationSymbolId;
  staffStepToShow?: number;
  staffFigureToShow?: WritableFigureId;
  staffClef?: StaffClef;
  staffAccidentalToShow?: AccidentalType;
  measureSpec?: {
    numerator: 2 | 3 | 4 | 6;
    denominator: 4 | 8;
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
  clef?: StaffClef;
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
  const clef: StaffClef = question.clef ?? 'treble';
  const targetPos = getStaffPositionByStep(question.targetStepFromE4, clef);
  const targetFigSpec = NOTE_VALUE_MAP[question.targetFigure];
  const chosenPos =
    answer.selectedStepFromE4 !== null
      ? getStaffPositionByStep(answer.selectedStepFromE4, clef)
      : null;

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
    issues.push(
      `Direzione del gambo da correggere: per ${targetPos.fullItalianName} il gambo va ${dirLabel}.`,
    );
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

// ============================================================================
// F1 — FIGURE, PAUSE, PUNTO E LEGATURA
// ============================================================================

function generateValoriQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed ^ 0x51a701);
  const bank: (() => FundamentalsChoiceQuestion)[] = [];

  // 1. Identify symbol name — ALL 12 symbols included (including dotted-quarter & rest-sixteenth)
  const nameIds: NotationSymbolId[] = [
    'whole',
    'half',
    'quarter',
    'eighth',
    'sixteenth',
    'dotted-half',
    'dotted-quarter',
    'rest-whole',
    'rest-half',
    'rest-quarter',
    'rest-eighth',
    'rest-sixteenth',
  ];
  for (const id of nameIds) {
    bank.push(() => {
      const target = NOTE_VALUE_MAP[id];
      const sameFamily = NOTE_VALUE_CATALOG.filter((n) => n.id !== id && n.isRest === target.isRest);
      const distractors = shuffleWithRng(sameFamily, rng).slice(0, 3);
      const rawOptions = shuffleWithRng([target, ...distractors], rng);
      const correctIndex = rawOptions.findIndex((o) => o.id === target.id);
      return {
        kind: 'choice',
        id: `val_name_${id}_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: target.isRest
          ? 'Come si chiama questa pausa musicale?'
          : 'Come si chiama questa figura di durata?',
        subPrompt: 'Osserva testa, gambo, codette, punto o posizione della pausa sul rigo.',
        symbolToShow: id,
        options: rawOptions.map((o) => ({ label: o.italianName })),
        correctIndex,
        explanation: `${target.italianName} (${target.fractionLabel}, ${target.beatsLabel}): ${target.visualParts}. ${target.equivalenceHint}.`,
      };
    });
  }

  // 2. Duration in 4/4 — includes sixteenth (¼ tempo) & rest-sixteenth!
  const durationPool: { id: NotationSymbolId; answer: string; distractors: string[] }[] = [
    { id: 'whole', answer: '4 tempi', distractors: ['2 tempi', '3 tempi', '1 tempo'] },
    { id: 'half', answer: '2 tempi', distractors: ['4 tempi', '1 tempo', '3 tempi'] },
    { id: 'quarter', answer: '1 tempo', distractors: ['2 tempi', '½ tempo', '¼ tempo'] },
    { id: 'eighth', answer: '½ tempo', distractors: ['1 tempo', '¼ tempo', '1½ tempi'] },
    { id: 'sixteenth', answer: '¼ tempo', distractors: ['½ tempo', '1 tempo', '1½ tempi'] },
    { id: 'dotted-half', answer: '3 tempi', distractors: ['2 tempi', '4 tempi', '1½ tempi'] },
    { id: 'dotted-quarter', answer: '1½ tempi', distractors: ['2 tempi', '1 tempo', '3 tempi'] },
    { id: 'rest-sixteenth', answer: '¼ tempo di silenzio', distractors: ['½ tempo di silenzio', '1 tempo di silenzio', '2 tempi di silenzio'] },
  ];
  for (const item of durationPool) {
    bank.push(() => {
      const target = NOTE_VALUE_MAP[item.id];
      const opts = shuffleWithRng([item.answer, ...item.distractors], rng);
      return {
        kind: 'choice',
        id: `val_dur_${item.id}_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: 'Quanto dura questo simbolo in un tempo di 4/4?',
        subPrompt: 'In 4/4 l’unità di 1 tempo è la semiminima (1/4).',
        symbolToShow: item.id,
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf(item.answer),
        explanation: `${target.italianName} vale ${target.beatsLabel} (${target.fractionLabel}). ${target.equivalenceHint}.`,
      };
    });
  }

  // 3. Note <-> Equivalent Rest matching (with visual symbols on options!)
  const restMatchPairs: { noteId: NotationSymbolId; restId: NotationSymbolId }[] = [
    { noteId: 'whole', restId: 'rest-whole' },
    { noteId: 'half', restId: 'rest-half' },
    { noteId: 'quarter', restId: 'rest-quarter' },
    { noteId: 'eighth', restId: 'rest-eighth' },
    { noteId: 'sixteenth', restId: 'rest-sixteenth' },
  ];
  for (const pair of restMatchPairs) {
    bank.push(() => {
      const noteSpec = NOTE_VALUE_MAP[pair.noteId];
      const restSpec = NOTE_VALUE_MAP[pair.restId];
      const otherRests = shuffleWithRng(
        NOTE_VALUE_CATALOG.filter((n) => n.isRest && n.id !== pair.restId),
        rng,
      ).slice(0, 3);
      const opts = shuffleWithRng([restSpec, ...otherRests], rng);
      return {
        kind: 'choice',
        id: `val_match_${pair.noteId}_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: `Quale pausa ha la stessa durata della figura mostrata (${noteSpec.italianName})?`,
        subPrompt: 'Confronta il silenzio equivalente a questa nota.',
        symbolToShow: pair.noteId,
        options: opts.map((o) => ({ label: o.italianName, symbolId: o.id })),
        correctIndex: opts.findIndex((o) => o.id === pair.restId),
        explanation: `La ${noteSpec.italianName} (${noteSpec.beatsLabel}) corrisponde alla ${restSpec.italianName}: ${restSpec.visualParts}.`,
      };
    });
  }

  // 4. Equivalences + Punto di valore vs Legatura di valore
  const eqItems: {
    id: string;
    prompt: string;
    correct: string;
    distractors: string[];
    explanation: string;
  }[] = [
    {
      id: 'eq_tie_dotted_half',
      prompt: 'Una minima legata con legatura di valore a una semiminima equivale a…',
      correct: 'Una minima col punto (3 tempi)',
      distractors: ['Una semibreve (4 tempi)', 'Una semiminima col punto (1½ tempi)', 'Due semiminime (2 tempi)'],
      explanation: 'La legatura di valore somma due note della stessa altezza: minima (2) + semiminima (1) = 3 tempi, esattamente come la minima col punto.',
    },
    {
      id: 'eq_tie_dotted_quarter',
      prompt: 'Una semiminima legata con legatura di valore a una croma equivale a…',
      correct: 'Una semiminima col punto (1½ tempi)',
      distractors: ['Una minima (2 tempi)', 'Due crome (1 tempo)', 'Una minima col punto (3 tempi)'],
      explanation: 'Semiminima (1) + croma (½) = 1½ tempi (3 crome), cioè il valore esatto della semiminima col punto.',
    },
    {
      id: 'eq_dot_rule',
      prompt: 'Che effetto ha il punto di valore posto alla destra di una figura?',
      correct: 'Aggiunge metà del valore della figura stessa',
      distractors: ['Raddoppia sempre il valore della figura', 'Aggiunge sempre esattamente 1 tempo', 'Riduce la durata della metà'],
      explanation: 'Il punto prolunga qualsiasi nota o pausa della sua metà: minima (2) → 2+1 = 3; semiminima (1) → 1+½ = 1½.',
    },
    {
      id: 'eq_tie_rule',
      prompt: 'Quando si usa la legatura di valore tra due note della stessa altezza?',
      correct: 'Si somma la loro durata tenendo il suono senza ribattere la seconda',
      distractors: ['Si suonano entrambe staccate più forte', 'Si alza la seconda nota di un semitono', 'Si accelera il tempo del doppio'],
      explanation: 'La legatura di valore fonde due figure della stessa altezza in un unico suono continuo (indispensabile anche a cavallo di stanghetta).',
    },
    {
      id: 'eq_sixteenths_quarter',
      prompt: 'Quante semicrome (1/16) occorrono per formare 1 semiminima (1/4)?',
      correct: '4 semicrome',
      distractors: ['2 semicrome', '6 semicrome', '8 semicrome'],
      explanation: 'Ogni semicroma vale ¼ di tempo: 4 × ¼ = 1 tempo intero (1 quartina = 1 battito).',
    },
    {
      id: 'eq_eighths_dotted_q',
      prompt: 'Quante crome (1/8) equivalgono a una semiminima col punto?',
      correct: '3 crome',
      distractors: ['2 crome', '4 crome', '6 crome'],
      explanation: 'Semiminima col punto = 1 + ½ = 1½ tempi = 3 crome da ½ tempo ciascuna.',
    },
  ];
  for (const eq of eqItems) {
    bank.push(() => {
      const opts = shuffleWithRng([eq.correct, ...eq.distractors], rng);
      return {
        kind: 'choice',
        id: `${eq.id}_${Math.floor(rng() * 10000)}`,
        drillId: 'valori',
        prompt: eq.prompt,
        subPrompt: 'Ragiona per suddivisioni binarie, punto e somma con legatura.',
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf(eq.correct),
        explanation: eq.explanation,
      };
    });
  }

  return shuffleWithRng(bank, rng)
    .slice(0, count)
    .map((fn) => fn());
}

// ============================================================================
// F2 — METRI, BATTUTE E RAGGRUPPAMENTI (2/4, 3/4, 4/4, 6/8)
// ============================================================================

interface MeasurePuzzleTemplate {
  id: string;
  numerator: 2 | 3 | 4 | 6;
  denominator: 4 | 8;
  itemsBefore: NotationSymbolId[];
  itemsAfter: NotationSymbolId[];
  missing: NotationSymbolId;
  distractors: [NotationSymbolId, NotationSymbolId, NotationSymbolId];
  explanation: string;
}

const MEASURE_PUZZLE_BANK: MeasurePuzzleTemplate[] = [
  // 4/4 (4.0 quarter-beats)
  {
    id: 'm44_half_q_q',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['half', 'quarter'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-half'],
    explanation: 'In 4/4 servono 4 tempi: minima (2) + semiminima (1) = 3, quindi manca 1 semiminima (1).',
  },
  {
    id: 'm44_q_q_resth',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['quarter', 'quarter'],
    itemsAfter: [],
    missing: 'rest-half',
    distractors: ['rest-quarter', 'rest-whole', 'quarter'],
    explanation: 'In 4/4 ci sono già 2 tempi (2 semiminime): mancano 2 tempi di silenzio, cioè la pausa di minima.',
  },
  {
    id: 'm44_beamed_eighths',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['quarter', 'eighth', 'eighth', 'quarter'],
    itemsAfter: [],
    missing: 'rest-quarter',
    distractors: ['rest-half', 'rest-eighth', 'half'],
    explanation: 'Semiminima (1) + coppia di crome (1) + semiminima (1) = 3 tempi. Manca 1 tempo: pausa di semiminima.',
  },
  {
    id: 'm44_dotted_half_fill',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['dotted-half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-quarter'],
    explanation: 'La minima col punto vale 3 tempi: per chiudere la battuta di 4/4 manca esattamente 1 semiminima (1 tempo).',
  },
  {
    id: 'm44_dotted_q_eighth',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['dotted-quarter'],
    itemsAfter: ['half'],
    missing: 'eighth',
    distractors: ['quarter', 'sixteenth', 'dotted-quarter'],
    explanation: 'Semiminima col punto (1½) + minima (2) = 3½ tempi. Manca ½ tempo: 1 croma (che completa i primi 2 battiti!).',
  },
  {
    id: 'm44_sixteenth_quartet',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['sixteenth', 'sixteenth', 'sixteenth', 'sixteenth', 'half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'rest-half'],
    explanation: '4 semicrome travate = 1 tempo, più 1 minima (2 tempi) = 3 tempi. Per 4/4 manca 1 semiminima.',
  },
  {
    id: 'm44_rest_q_half',
    numerator: 4,
    denominator: 4,
    itemsBefore: ['rest-quarter', 'half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-half'],
    explanation: 'Pausa di semiminima (1) + minima (2) = 3 tempi: serve 1 semiminima per arrivare a 4.',
  },

  // 3/4 (3.0 quarter-beats)
  {
    id: 'm34_half_q',
    numerator: 3,
    denominator: 4,
    itemsBefore: ['half'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-half'],
    explanation: 'In 3/4 servono 3 tempi: dopo una minima (2) manca 1 semiminima (1).',
  },
  {
    id: 'm34_q_beamed_q',
    numerator: 3,
    denominator: 4,
    itemsBefore: ['eighth', 'eighth', 'quarter'],
    itemsAfter: [],
    missing: 'rest-quarter',
    distractors: ['rest-half', 'rest-eighth', 'half'],
    explanation: '2 crome (1 tempo) + semiminima (1 tempo) = 2 tempi: manca 1 tempo di silenzio (pausa di semiminima).',
  },
  {
    id: 'm34_dotted_q_eighth_q',
    numerator: 3,
    denominator: 4,
    itemsBefore: ['dotted-quarter', 'eighth'],
    itemsAfter: [],
    missing: 'quarter',
    distractors: ['half', 'eighth', 'dotted-quarter'],
    explanation: 'Semiminima puntata (1½) + croma (½) = 2 tempi. Per completare il 3/4 manca 1 semiminima.',
  },
  {
    id: 'm34_empty_dotted_half',
    numerator: 3,
    denominator: 4,
    itemsBefore: [],
    itemsAfter: [],
    missing: 'dotted-half',
    distractors: ['whole', 'half', 'dotted-quarter'],
    explanation: 'Per riempire con un’unica nota un’intera battuta di 3/4 serve la minima col punto (3 tempi).',
  },

  // 2/4 (2.0 quarter-beats)
  {
    id: 'm24_q_beamed_end',
    numerator: 2,
    denominator: 4,
    itemsBefore: ['quarter', 'eighth'],
    itemsAfter: [],
    missing: 'eighth',
    distractors: ['quarter', 'sixteenth', 'half'],
    explanation: 'In 2/4 abbiamo 1 + ½ = 1½ tempi: manca ½ tempo, cioè 1 croma.',
  },
  {
    id: 'm24_dotted_q_rest_e',
    numerator: 2,
    denominator: 4,
    itemsBefore: ['dotted-quarter'],
    itemsAfter: [],
    missing: 'rest-eighth',
    distractors: ['rest-quarter', 'quarter', 'rest-sixteenth'],
    explanation: 'In 2/4 la semiminima col punto vale 1½ tempi: manca ½ tempo di silenzio (pausa di croma).',
  },
  {
    id: 'm24_full_half',
    numerator: 2,
    denominator: 4,
    itemsBefore: [],
    itemsAfter: [],
    missing: 'half',
    distractors: ['whole', 'dotted-half', 'quarter'],
    explanation: 'Una battuta di 2/4 vale 2 tempi esatti: la figura singola che la riempie è la minima.',
  },

  // 6/8 Compound meter (3.0 quarter-beats = 6 eighth notes grouped 3 + 3)
  {
    id: 'm68_dotted_q_pair',
    numerator: 6,
    denominator: 8,
    itemsBefore: ['dotted-quarter'],
    itemsAfter: [],
    missing: 'dotted-quarter',
    distractors: ['quarter', 'half', 'dotted-half'],
    explanation: 'In 6/8 la battuta è divisa in 2 movimenti da 3 crome ciascuno (semiminima col punto + semiminima col punto).',
  },
  {
    id: 'm68_triplet_and_dq',
    numerator: 6,
    denominator: 8,
    itemsBefore: ['eighth', 'eighth', 'eighth'],
    itemsAfter: [],
    missing: 'dotted-quarter',
    distractors: ['quarter', 'half', 'eighth'],
    explanation: 'Le prime 3 crome formano il 1° movimento del 6/8; per il 2° movimento servono altre 3 crome, cioè 1 semiminima col punto.',
  },
  {
    id: 'm68_dq_q_eighth',
    numerator: 6,
    denominator: 8,
    itemsBefore: ['dotted-quarter', 'quarter'],
    itemsAfter: [],
    missing: 'eighth',
    distractors: ['quarter', 'sixteenth', 'dotted-quarter'],
    explanation: 'In 6/8 servono 6 crome totali: semiminima puntata (3 crome) + semiminima (2 crome) = 5 crome. Manca 1 croma!',
  },
  {
    id: 'm68_six_eighths_missing_rest',
    numerator: 6,
    denominator: 8,
    itemsBefore: ['eighth', 'eighth', 'eighth', 'quarter'],
    itemsAfter: [],
    missing: 'rest-eighth',
    distractors: ['rest-quarter', 'rest-sixteenth', 'quarter'],
    explanation: '3 crome + semiminima (2 crome) = 5 crome su 6: per chiudere la battuta di 6/8 manca 1 pausa di croma.',
  },
];

function generateBattutaQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed ^ 0x9b2c13);

  // Mix 6 visual measure completion puzzles (including guaranteed 6/8!) + 2 time-signature concept checks
  const simplePuzzles = shuffleWithRng(
    MEASURE_PUZZLE_BANK.filter((m) => m.denominator === 4),
    rng,
  ).slice(0, 4);
  const compoundPuzzles = shuffleWithRng(
    MEASURE_PUZZLE_BANK.filter((m) => m.denominator === 8),
    rng,
  ).slice(0, 2);

  const puzzleQuestions: FundamentalsChoiceQuestion[] = [...simplePuzzles, ...compoundPuzzles].map((tpl) => {
    const allIds = shuffleWithRng([tpl.missing, ...tpl.distractors], rng);
    const correctIndex = allIds.indexOf(tpl.missing);
    return {
      kind: 'choice',
      id: `bat_${tpl.id}_${Math.floor(rng() * 10000)}`,
      drillId: 'battuta',
      prompt: `Quale figura o pausa completa correttamente questa battuta in ${tpl.numerator}/${tpl.denominator}?`,
      subPrompt:
        tpl.denominator === 8
          ? 'In 6/8 conta 6 crome totali divise in 2 gruppi da 3 (2 movimenti ternari).'
          : `Somma i tempi già presenti: il totale deve essere esattamente ${tpl.numerator} tempi.`,
      measureSpec: {
        numerator: tpl.numerator,
        denominator: tpl.denominator,
        itemsBefore: tpl.itemsBefore,
        itemsAfter: tpl.itemsAfter,
        missingSymbolId: tpl.missing,
      },
      options: allIds.map((id) => ({
        label: NOTE_VALUE_MAP[id].italianName,
        subLabel: NOTE_VALUE_MAP[id].beatsLabel,
        symbolId: id,
      })),
      correctIndex,
      explanation: tpl.explanation,
    };
  });

  const meterTheoryBank: {
    id: string;
    prompt: string;
    subPrompt: string;
    correct: string;
    distractors: string[];
    explanation: string;
  }[] = [
    {
      id: 'meter_top_34',
      prompt: 'Nell’indicazione di tempo 3/4, cosa indica il numero superiore (3)?',
      subPrompt: 'Distingui il ruolo del numeratore e del denominatore nei tempi semplici.',
      correct: 'Che ogni battuta contiene 3 tempi (3 semiminime)',
      distractors: [
        'Che si suonano sempre 3 note per battuta',
        'Che il brano dura 3 minuti',
        'Che la semiminima vale 3 battiti',
      ],
      explanation: 'Nei tempi semplici (/4), il numeratore dice quanti battiti compongono la misura (3) e il denominatore 4 indica la semiminima.',
    },
    {
      id: 'meter_68_group',
      prompt: 'Nel tempo composto 6/8, come si raggruppano naturalmente le 6 crome?',
      subPrompt: 'Pensa alla pulsazione ternaria del 6/8 (uno-due-tre, quattro-cinque-sei).',
      correct: 'In 2 movimenti da 3 crome ciascuno (3 + 3)',
      distractors: [
        'In 3 movimenti da 2 crome ciascuno (2 + 2 + 2)',
        'In 6 semiminime separate',
        'In 4 crome + 2 semiminime',
      ],
      explanation: 'Il 6/8 è un tempo composto binario: ha 2 movimenti principali, ciascuno formato da 3 crome (1 semiminima col punto).',
    },
    {
      id: 'meter_denom_4',
      prompt: 'In 2/4, 3/4 e 4/4, cosa rappresenta il numero inferiore (4)?',
      subPrompt: 'Collega il denominatore alla frazione della figura di riferimento.',
      correct: 'La semiminima (1/4) come unità di tempo',
      distractors: [
        'La minima (2/4) come unità di tempo',
        'La croma (1/8) come unità di tempo',
        'Il numero massimo di note nella battuta',
      ],
      explanation: 'Il 4 al denominatore indica la quarta parte della semibreve, cioè la semiminima (1/4).',
    },
    {
      id: 'meter_68_unit',
      prompt: 'Quale figura corrisponde a un intero movimento (pulsazione) in 6/8?',
      subPrompt: 'Ogni movimento del 6/8 racchiude 3 crome.',
      correct: 'Semiminima col punto (3 crome)',
      distractors: ['Semiminima (2 crome)', 'Minima (4 crome)', 'Croma (1 croma)'],
      explanation: 'In tutti i tempi composti con denominatore 8 (6/8, 9/8, 12/8), ogni movimento vale 3 crome = 1 semiminima col punto.',
    },
  ];

  const theoryQuestions: FundamentalsChoiceQuestion[] = shuffleWithRng(meterTheoryBank, rng)
    .slice(0, Math.max(0, count - puzzleQuestions.length))
    .map((item) => {
      const opts = shuffleWithRng([item.correct, ...item.distractors], rng);
      return {
        kind: 'choice',
        id: `bat_${item.id}_${Math.floor(rng() * 10000)}`,
        drillId: 'battuta',
        prompt: item.prompt,
        subPrompt: item.subPrompt,
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf(item.correct),
        explanation: item.explanation,
      };
    });

  return shuffleWithRng([...puzzleQuestions, ...theoryQuestions], rng).slice(0, count);
}

// ============================================================================
// F3 — LETTURA IN CHIAVE DI VIOLINO (Do4–La5 COMPLETO)
// ============================================================================

function generateClefReadingQuestions(
  clef: StaffClef,
  drillId: 'lettura' | 'chiave_basso',
  seed: number,
  count: number,
): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed ^ (clef === 'bass' ? 0x44f1a9 : 0x3c81d4));
  const allPositions = getStaffPositions(clef);
  const picked = shuffleWithRng(allPositions, rng).slice(0, count);
  const figureChoices: WritableFigureId[] = ['quarter', 'half', 'whole', 'eighth'];
  const clefName = clef === 'bass' ? 'chiave di basso' : 'chiave di violino';
  const anchorTip =
    clef === 'bass'
      ? 'Ricorda il riferimento: 4ª riga tra i due puntini = Fa3 (righe Sol–Si–Re–Fa–La, spazi La–Do–Mi–Sol).'
      : 'Ricorda il riferimento: 2ª riga = Sol4 (righe Mi–Sol–Si–Re–Fa, spazi Fa–La–Do–Mi).';

  return picked.map((pos, idx) => {
    const figure = figureChoices[idx % figureChoices.length];
    const distractors = shuffleWithRng(
      allPositions.filter((p) => p.fullItalianName !== pos.fullItalianName && p.noteName !== pos.noteName),
      rng,
    ).slice(0, 3);
    const opts = shuffleWithRng([pos, ...distractors], rng);
    const correctIndex = opts.findIndex((o) => o.fullItalianName === pos.fullItalianName);

    return {
      kind: 'choice',
      id: `${drillId}_${pos.fullItalianName}_${idx}_${Math.floor(rng() * 10000)}`,
      drillId,
      prompt: `Che nota è scritta su questo pentagramma in ${clefName}?`,
      subPrompt: anchorTip,
      staffClef: clef,
      staffStepToShow: pos.stepFromE4,
      staffFigureToShow: figure,
      staffAccidentalToShow: 'none',
      options: opts.map((o) => ({
        label: o.fullItalianName,
      })),
      correctIndex,
      explanation: `È ${pos.fullItalianName}, posizionata su: ${pos.slotLabel}.`,
      playMidi: pos.midi,
    };
  });
}

// ============================================================================
// F5 — ALTERAZIONI (#, b, ♮) E SEMITONI
// ============================================================================

function generateAlterazioniQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed ^ 0x71e4b2);

  // 5 visual staff reading questions with #, b, ♮ (3 Treble + 2 Bass) + 3 accidental rules questions
  const staffReadingSpecs: {
    clef: StaffClef;
    step: number;
    accidental: AccidentalType;
    figure: WritableFigureId;
  }[] = [
    { clef: 'treble', step: 1, accidental: 'sharp', figure: 'quarter' }, // Fa♯4
    { clef: 'treble', step: 4, accidental: 'flat', figure: 'half' }, // Si♭4
    { clef: 'treble', step: 5, accidental: 'sharp', figure: 'quarter' }, // Do♯5
    { clef: 'treble', step: 7, accidental: 'flat', figure: 'quarter' }, // Mi♭5
    { clef: 'treble', step: 2, accidental: 'natural', figure: 'half' }, // Sol♮4
    { clef: 'treble', step: 8, accidental: 'sharp', figure: 'quarter' }, // Fa♯5
    { clef: 'bass', step: 6, accidental: 'sharp', figure: 'quarter' }, // Fa♯3
    { clef: 'bass', step: 2, accidental: 'flat', figure: 'half' }, // Si♭2
    { clef: 'bass', step: 5, accidental: 'flat', figure: 'quarter' }, // Mi♭3
    { clef: 'bass', step: 3, accidental: 'natural', figure: 'quarter' }, // Do♮3
  ];

  const treblePicked = shuffleWithRng(
    staffReadingSpecs.filter((s) => s.clef === 'treble'),
    rng,
  ).slice(0, 3);
  const bassPicked = shuffleWithRng(
    staffReadingSpecs.filter((s) => s.clef === 'bass'),
    rng,
  ).slice(0, 2);

  const staffQuestions: FundamentalsChoiceQuestion[] = [...treblePicked, ...bassPicked].map((spec, idx) => {
    const pos = getStaffPositionByStep(spec.step, spec.clef);
    const formatted = formatAccidentalNote(pos, spec.accidental);
    const clefLabel = spec.clef === 'bass' ? 'chiave di basso' : 'chiave di violino';

    // Build plausible distractors: same note with wrong accidentals + neighbor pitch with same accidental
    const otherAccs: AccidentalType[] = (['sharp', 'flat', 'natural'] as AccidentalType[]).filter(
      (a) => a !== spec.accidental,
    );
    const neighborPos = getStaffPositionByStep(
      spec.step < 8 ? spec.step + 1 : spec.step - 1,
      spec.clef,
    );
    const distractorLabels = [
      formatAccidentalNote(pos, otherAccs[0]).fullLabel,
      formatAccidentalNote(pos, otherAccs[1]).fullLabel,
      formatAccidentalNote(neighborPos, spec.accidental).fullLabel,
    ];
    const allLabels = shuffleWithRng([formatted.fullLabel, ...distractorLabels], rng);

    const accExplain =
      spec.accidental === 'sharp'
        ? 'Il diesis (♯) alza la nota di 1 semitono.'
        : spec.accidental === 'flat'
          ? 'Il bemolle (♭) abbassa la nota di 1 semitono.'
          : 'Il bequadro (♮) annulla eventuali diesis o bemolli e riporta la nota allo stato naturale.';

    return {
      kind: 'choice',
      id: `alt_read_${spec.clef}_${spec.step}_${spec.accidental}_${idx}_${Math.floor(rng() * 10000)}`,
      drillId: 'alterazioni',
      prompt: `Leggi correttamente questa nota alterata in ${clefLabel}:`,
      subPrompt: 'Identifica prima la posizione sul pentagramma, poi leggi il simbolo davanti alla nota.',
      staffClef: spec.clef,
      staffStepToShow: spec.step,
      staffFigureToShow: spec.figure,
      staffAccidentalToShow: spec.accidental,
      options: allLabels.map((label) => ({ label })),
      correctIndex: allLabels.indexOf(formatted.fullLabel),
      explanation: `La nota è ${formatted.fullLabel} (${formatted.spokenName}) su ${pos.shortSlot}. ${accExplain}`,
      playMidi: formatted.midi,
    };
  });

  const rulesBank: {
    id: string;
    prompt: string;
    subPrompt: string;
    correct: string;
    distractors: string[];
    explanation: string;
  }[] = [
    {
      id: 'rule_sharp',
      prompt: 'Cosa fa il simbolo del diesis (♯) posto davanti a una nota?',
      subPrompt: 'Pensa allo spostamento sulla tastiera del pianoforte.',
      correct: 'Alza la nota di 1 semitono (tasto subito a destra)',
      distractors: [
        'Abbassa la nota di 1 semitono',
        'Alza la nota di 1 tono intero (2 semitoni)',
        'Annulla le alterazioni precedenti',
      ],
      explanation: 'Il diesis (♯) innalza l’altezza della nota di un semitono (es. Fa → Fa♯).',
    },
    {
      id: 'rule_flat',
      prompt: 'Cosa fa il simbolo del bemolle (♭) posto davanti a una nota?',
      subPrompt: 'Osserva la direzione dello spostamento cromatico.',
      correct: 'Abbassa la nota di 1 semitono (tasto subito a sinistra)',
      distractors: [
        'Alza la nota di 1 semitono',
        'Abbassa la nota di un’ottava',
        'Prolunga la durata di metà valore',
      ],
      explanation: 'Il bemolle (♭) abbassa la nota di un semitono (es. Si → Si♭).',
    },
    {
      id: 'rule_natural',
      prompt: 'A cosa serve il simbolo del bequadro (♮)?',
      subPrompt: 'Spesso compare dopo un diesis o un bemolle nella stessa battuta o in chiave.',
      correct: 'Annulla un diesis o un bemolle e ripristina la nota naturale',
      distractors: [
        'Alza la nota di 2 semitoni',
        'Indica di suonare più piano',
        'Raddoppia l’alterazione precedente',
      ],
      explanation: 'Il bequadro (♮) cancella qualsiasi alterazione precedente (transitoria o in chiave) sulla stessa nota.',
    },
    {
      id: 'rule_bar_scope',
      prompt: 'Fino a quando resta valida un’alterazione transitoria (scritta accanto a una nota)?',
      subPrompt: 'Considera una nota come Fa♯ incontrata al 1° battito di una misura.',
      correct: 'Fino alla stanghetta di fine battuta (per quella stessa altezza)',
      distractors: [
        'Solo per quella singola nota e mai per la successiva',
        'Per tutto il resto del brano senza limiti',
        'Solo fino a metà della battuta',
      ],
      explanation: 'Un’alterazione transitoria vale per tutte le ripetizioni della stessa nota fino alla fine della battuta, poi la stanghetta la annulla.',
    },
  ];

  const ruleQuestions: FundamentalsChoiceQuestion[] = shuffleWithRng(rulesBank, rng)
    .slice(0, Math.max(0, count - staffQuestions.length))
    .map((r) => {
      const opts = shuffleWithRng([r.correct, ...r.distractors], rng);
      return {
        kind: 'choice',
        id: `alt_${r.id}_${Math.floor(rng() * 10000)}`,
        drillId: 'alterazioni',
        prompt: r.prompt,
        subPrompt: r.subPrompt,
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf(r.correct),
        explanation: r.explanation,
      };
    });

  return shuffleWithRng([...staffQuestions, ...ruleQuestions], rng).slice(0, count);
}

// ============================================================================
// F6 — CALLIGRAFIA, GAMBI (CON Si4/Re3!) E PAUSE SUL PENTAGRAMMA
// ============================================================================

function generateScritturaQuestions(seed: number, count: number): FundamentalsQuestion[] {
  const rng = createSeededRng(seed ^ 0x7e40aa);

  // 1. Treble clef write questions — explicitly INCLUDES Si4 (step 4, 3rd line!) & La5 (step 10)
  const treblePool = STAFF_POSITIONS;
  const bassLandmarks = BASS_STAFF_POSITIONS.filter((p) =>
    [0, 2, 4, 6, 8, 10].includes(p.stepFromE4), // Sol2, Si2, Re3 (3ª riga!), Fa3 (4ª riga!), La3, Do4
  );

  // Guarantee at least one 3rd-line rule test (Si4 or Re3) + 1-2 Bass clef write tests + 2 Rest-staff calligraphy questions
  const writeCount = Math.max(4, count - 2);
  const trebleWriteCount = Math.max(3, writeCount - 2);
  const bassWriteCount = writeCount - trebleWriteCount;

  const si4 = getStaffPositionByStep(4, 'treble');
  const otherTreble = shuffleWithRng(
    treblePool.filter((p) => p.stepFromE4 !== 4),
    rng,
  ).slice(0, trebleWriteCount - 1);
  const trebleTargets = shuffleWithRng([si4, ...otherTreble], rng);
  const bassTargets = shuffleWithRng(bassLandmarks, rng).slice(0, bassWriteCount);

  const figures: WritableFigureId[] = ['quarter', 'half', 'eighth', 'quarter', 'half', 'whole'];
  const writeQuestions: FundamentalsWriteQuestion[] = [
    ...trebleTargets.map((pos, idx) => ({ clef: 'treble' as StaffClef, pos, figIdx: idx })),
    ...bassTargets.map((pos, idx) => ({ clef: 'bass' as StaffClef, pos, figIdx: idx + trebleTargets.length })),
  ].map(({ clef, pos, figIdx }) => {
    // Ensure Si4 (step 4) ALWAYS gets a stemmed figure so the 3rd-line rule is tested!
    const figure: WritableFigureId =
      pos.stepFromE4 === 4
        ? figIdx % 2 === 0
          ? 'quarter'
          : 'half'
        : figures[figIdx % figures.length];
    const figSpec = NOTE_VALUE_MAP[figure];
    const targetStem = getExpectedStemDirection(pos.stepFromE4, figure);
    const clefLabel = clef === 'bass' ? 'in chiave di basso' : 'in chiave di violino';
    const stemRuleHint =
      figure === 'whole'
        ? 'La semibreve è una testa vuota senza gambo.'
        : pos.stepFromE4 === 4
          ? `Nota sulla 3ª riga (${pos.fullItalianName}): per regola standard il gambo scende verso il basso a sinistra.`
          : targetStem === 'up'
            ? 'Sotto la 3ª riga il gambo sale verso l’alto a destra.'
            : 'Dalla 3ª riga in su il gambo scende verso il basso a sinistra.';

    return {
      kind: 'write',
      id: `scr_${clef}_${pos.fullItalianName}_${figure}_${figIdx}_${Math.floor(rng() * 10000)}`,
      drillId: 'scrittura',
      clef,
      prompt: `Scrivi ${pos.fullItalianName} ${clefLabel} come ${figSpec.italianName} (${figSpec.beatsLabel})`,
      subPrompt: `1) Scegli la figura · 2) Imposta il gambo corretto · 3) Tocca la posizione esatta sul pentagramma.`,
      targetStepFromE4: pos.stepFromE4,
      targetMidi: pos.midi,
      targetFigure: figure,
      targetStemDirection: targetStem,
      requireStemChoice: figure !== 'whole',
      explanation: `${pos.fullItalianName} (${clefLabel}) va su: ${pos.slotLabel}. Figura: ${figSpec.italianName}. ${stemRuleHint}`,
    };
  });

  // 2. Rest-placement calligraphy questions (the classic whole-rest vs half-rest staff position rule)
  const restCalligraphyBank: {
    id: string;
    prompt: string;
    symbolToShow: NotationSymbolId;
    correct: string;
    distractors: string[];
    explanation: string;
  }[] = [
    {
      id: 'rest_pos_whole',
      prompt: 'Osserva la posizione sul pentagramma: qual è la regola grafica di questa pausa?',
      symbolToShow: 'rest-whole',
      correct: 'Pausa di semibreve: rettangolo appeso SOTTO la 4ª riga',
      distractors: [
        'Pausa di minima: rettangolo appoggiato SOPRA la 3ª riga',
        'Pausa di semiminima: al centro sulla 2ª riga',
        'Pausa di semibreve: rettangolo appoggiato SOPRA la 2ª riga',
      ],
      explanation: 'Trucco visivo: la pausa di semibreve (4 tempi, più «pesante») pende verso il basso appesa sotto la 4ª riga.',
    },
    {
      id: 'rest_pos_half',
      prompt: 'Osserva il rettangolo appoggiato sulla 3ª riga: quale pausa è e come si scrive?',
      symbolToShow: 'rest-half',
      correct: 'Pausa di minima: rettangolo appoggiato SOPRA la 3ª riga (a «cappello»)',
      distractors: [
        'Pausa di semibreve: rettangolo appeso SOTTO la 4ª riga',
        'Pausa di semiminima: segno verticale spezzato',
        'Pausa di minima: rettangolo appeso SOTTO la 2ª riga',
      ],
      explanation: 'La pausa di minima (2 tempi) poggia sopra la 3ª riga centrale come un piccolo cappello.',
    },
    {
      id: 'rest_pos_sixteenth',
      prompt: 'Come si distingue graficamente la pausa di semicroma da quella di croma?',
      symbolToShow: 'rest-sixteenth',
      correct: 'Ha 2 bandierine curve verso sinistra invece di 1',
      distractors: [
        'Ha un rettangolo pieno appoggiato sulla 3ª riga',
        'Ha 1 sola bandierina rivolta verso destra',
        'È identica alla pausa di semiminima ma più grande',
      ],
      explanation: 'Proprio come la semicroma ha 2 codette, la pausa di semicroma ha 2 bandierine sull’asta inclinata.',
    },
  ];

  const restQuestions: FundamentalsChoiceQuestion[] = shuffleWithRng(restCalligraphyBank, rng)
    .slice(0, Math.max(0, count - writeQuestions.length))
    .map((item) => {
      const opts = shuffleWithRng([item.correct, ...item.distractors], rng);
      return {
        kind: 'choice',
        id: `scr_${item.id}_${Math.floor(rng() * 10000)}`,
        drillId: 'scrittura',
        prompt: item.prompt,
        subPrompt: 'La posizione verticale sul rigo distingue pause visivamente simili.',
        symbolToShow: item.symbolToShow,
        options: opts.map((label) => ({ label })),
        correctIndex: opts.indexOf(item.correct),
        explanation: item.explanation,
      };
    });

  return shuffleWithRng<FundamentalsQuestion>([...writeQuestions, ...restQuestions], rng).slice(0, count);
}

// ============================================================================
// F7 — PROVA PONTE INTEGRATA (LETTURA + RITMO PRIMA DI R1 / M1)
// ============================================================================

function generatePonteQuestions(seed: number, count: number): FundamentalsChoiceQuestion[] {
  const rng = createSeededRng(seed ^ 0xa821f3);
  const questions: FundamentalsChoiceQuestion[] = [];

  // Part A: 3 Integrated Pitch + Accidental + Duration reading questions (Treble & Bass)
  const combinedSpecs: {
    clef: StaffClef;
    step: number;
    accidental: AccidentalType;
    figure: WritableFigureId;
  }[] = [
    { clef: 'treble', step: 2, accidental: 'none', figure: 'half' }, // Sol4 · Minima
    { clef: 'treble', step: 1, accidental: 'sharp', figure: 'quarter' }, // Fa♯4 · Semiminima
    { clef: 'treble', step: 4, accidental: 'flat', figure: 'eighth' }, // Si♭4 · Croma
    { clef: 'treble', step: 10, accidental: 'none', figure: 'whole' }, // La5 · Semibreve
    { clef: 'bass', step: 6, accidental: 'none', figure: 'half' }, // Fa3 · Minima
    { clef: 'bass', step: 2, accidental: 'flat', figure: 'quarter' }, // Si♭2 · Semiminima
    { clef: 'bass', step: 10, accidental: 'none', figure: 'whole' }, // Do4 · Semibreve
  ];

  for (const spec of shuffleWithRng(combinedSpecs, rng).slice(0, 3)) {
    const pos = getStaffPositionByStep(spec.step, spec.clef);
    const fmt = formatAccidentalNote(pos, spec.accidental);
    const figSpec = NOTE_VALUE_MAP[spec.figure];
    const clefLabel = spec.clef === 'bass' ? 'chiave di basso' : 'chiave di violino';

    const wrongFig = shuffleWithRng(
      (['whole', 'half', 'quarter', 'eighth'] as WritableFigureId[]).filter((f) => f !== spec.figure),
      rng,
    )[0];
    const neighbor = getStaffPositionByStep(
      spec.step < 8 ? spec.step + 2 : spec.step - 2,
      spec.clef,
    );
    const neighborFmt = formatAccidentalNote(neighbor, spec.accidental);

    const correctLabel = `${fmt.fullLabel} · ${figSpec.italianName} (${figSpec.beatsLabel})`;
    const distractors = [
      `${fmt.fullLabel} · ${NOTE_VALUE_MAP[wrongFig].italianName} (${NOTE_VALUE_MAP[wrongFig].beatsLabel})`,
      `${neighborFmt.fullLabel} · ${figSpec.italianName} (${figSpec.beatsLabel})`,
      `${neighborFmt.fullLabel} · ${NOTE_VALUE_MAP[wrongFig].italianName} (${NOTE_VALUE_MAP[wrongFig].beatsLabel})`,
    ];
    const opts = shuffleWithRng([correctLabel, ...distractors], rng);

    questions.push({
      kind: 'choice',
      id: `ponte_combo_${spec.clef}_${spec.step}_${spec.figure}_${Math.floor(rng() * 10000)}`,
      drillId: 'ponte',
      prompt: `Leggi insieme ALTEZZA e DURATA di questa nota (${clefLabel}):`,
      subPrompt: 'Nel solfeggio reale leggi chiave, nota, alterazione e figura in un colpo d’occhio.',
      staffClef: spec.clef,
      staffStepToShow: spec.step,
      staffFigureToShow: spec.figure,
      staffAccidentalToShow: spec.accidental,
      options: opts.map((label) => ({ label })),
      correctIndex: opts.indexOf(correctLabel),
      explanation: `In ${clefLabel} è ${fmt.fullLabel} (${pos.shortSlot}) scritta come ${figSpec.italianName} (${figSpec.beatsLabel}).`,
      playMidi: fmt.midi,
    });
  }

  // Part B: 3 Measure puzzles across simple & 6/8 meters
  const ponteMeasures = [
    ...shuffleWithRng(MEASURE_PUZZLE_BANK.filter((m) => m.denominator === 4), rng).slice(0, 2),
    ...shuffleWithRng(MEASURE_PUZZLE_BANK.filter((m) => m.denominator === 8), rng).slice(0, 1),
  ];
  for (const tpl of ponteMeasures) {
    const allIds = shuffleWithRng([tpl.missing, ...tpl.distractors], rng);
    questions.push({
      kind: 'choice',
      id: `ponte_bat_${tpl.id}_${Math.floor(rng() * 10000)}`,
      drillId: 'ponte',
      prompt: `Completa al volo questa misura in ${tpl.numerator}/${tpl.denominator}:`,
      subPrompt:
        tpl.denominator === 8
          ? 'Tempo composto 6/8: verifica i 2 movimenti ternari (6 crome).'
          : `Tempo semplice ${tpl.numerator}/4: verifica che la somma sia ${tpl.numerator} tempi.`,
      measureSpec: {
        numerator: tpl.numerator,
        denominator: tpl.denominator,
        itemsBefore: tpl.itemsBefore,
        itemsAfter: tpl.itemsAfter,
        missingSymbolId: tpl.missing,
      },
      options: allIds.map((id) => ({
        label: NOTE_VALUE_MAP[id].italianName,
        subLabel: NOTE_VALUE_MAP[id].beatsLabel,
        symbolId: id,
      })),
      correctIndex: allIds.indexOf(tpl.missing),
      explanation: tpl.explanation,
    });
  }

  // Part C: 2 Synthesis Checks (Do centrale bridge + Stem/Tie/Rest rule)
  const synthBank: {
    id: string;
    prompt: string;
    subPrompt: string;
    correct: string;
    distractors: string[];
    explanation: string;
  }[] = [
    {
      id: 'do_centrale_bridge',
      prompt: 'Come si scrive il Do centrale (Do4) nei due pentagrammi di Violino e Basso?',
      subPrompt: 'Il Do4 collega la mano destra (Violino) e la mano sinistra (Basso).',
      correct: '1° taglio sotto in Violino · 1° taglio sopra in Basso',
      distractors: [
        '1° taglio sopra in Violino · 1° taglio sotto in Basso',
        '2ª riga in Violino · 4ª riga in Basso',
        '3ª riga in entrambe le chiavi',
      ],
      explanation: 'Il Do4 è esattamente a metà tra i due pentagrammi: primo taglio addizionale sotto in chiave di violino e primo taglio sopra in chiave di basso.',
    },
    {
      id: 'stem_rule_both',
      prompt: 'Quale direzione prende il gambo per una nota posta esattamente sulla 3ª riga (Si4 in Violino o Re3 in Basso)?',
      subPrompt: 'Applica la regola standard di calligrafia musicale.',
      correct: 'Verso il basso (a sinistra della testa)',
      distractors: [
        'Verso l’alto (a destra della testa)',
        'Le note sulla 3ª riga non hanno mai il gambo',
        'Dipende solo dal tempo della battuta',
      ],
      explanation: 'Sotto la 3ª riga il gambo sale a destra; dalla 3ª riga inclusa in su il gambo scende a sinistra.',
    },
    {
      id: 'tie_vs_dot_synth',
      prompt: 'Quale coppia rappresenta esattamente la stessa durata di 1½ tempi?',
      subPrompt: 'Confronta punto di valore, legatura e suddivisione in crome.',
      correct: 'Semiminima col punto = semiminima legata a una croma',
      distractors: [
        'Minima col punto = minima legata a una croma',
        'Semiminima col punto = 2 crome',
        'Minima legata a una minima = 3 tempi',
      ],
      explanation: 'Semiminima (1) + punto (+½) = 1½ tempi, identico a semiminima (1) + croma (½) unite da legatura.',
    },
  ];

  for (const s of shuffleWithRng(synthBank, rng).slice(0, Math.max(0, count - questions.length))) {
    const opts = shuffleWithRng([s.correct, ...s.distractors], rng);
    questions.push({
      kind: 'choice',
      id: `ponte_${s.id}_${Math.floor(rng() * 10000)}`,
      drillId: 'ponte',
      prompt: s.prompt,
      subPrompt: s.subPrompt,
      options: opts.map((label) => ({ label })),
      correctIndex: opts.indexOf(s.correct),
      explanation: s.explanation,
    });
  }

  return shuffleWithRng(questions, rng).slice(0, count);
}

// ============================================================================
// PUBLIC SESSION GENERATOR & PROGRESS SUMMARY
// ============================================================================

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
      return generateClefReadingQuestions('treble', 'lettura', seed, count);
    case 'chiave_basso':
      return generateClefReadingQuestions('bass', 'chiave_basso', seed, count);
    case 'alterazioni':
      return generateAlterazioniQuestions(seed, count);
    case 'scrittura':
      return generateScritturaQuestions(seed, count);
    case 'ponte':
      return generatePonteQuestions(seed, count);
    default:
      return generateValoriQuestions(seed, count);
  }
}

export interface FundamentalsProgressSummary {
  totalCount: number;
  passedCount: number;
  completionPct: number;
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
    chiave_basso: masteryMap?.chiave_basso ?? null,
    alterazioni: masteryMap?.alterazioni ?? null,
    scrittura: masteryMap?.scrittura ?? null,
    ponte: masteryMap?.ponte ?? null,
  };
  const totalCount = FUNDAMENTALS_DRILLS.length;
  const passedCount = FUNDAMENTALS_DRILLS.filter((d) => Boolean(byDrill[d.id]?.passed)).length;
  const completionPct = Math.round((passedCount / totalCount) * 100);
  return {
    totalCount,
    passedCount,
    completionPct,
    completed: passedCount === totalCount,
    byDrill,
  };
}
