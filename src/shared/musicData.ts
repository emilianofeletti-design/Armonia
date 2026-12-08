import type { NoteInfo, TopicId, TopicLesson } from './types';

export const CHROMATIC_NOTES: NoteInfo[] = [
  { pitchClass: 0, sharpName: 'C', flatName: 'C', italianSharp: 'Do', italianFlat: 'Do', isBlack: false },
  { pitchClass: 1, sharpName: 'C#', flatName: 'Db', italianSharp: 'Do#', italianFlat: 'Reb', isBlack: true },
  { pitchClass: 2, sharpName: 'D', flatName: 'D', italianSharp: 'Re', italianFlat: 'Re', isBlack: false },
  { pitchClass: 3, sharpName: 'D#', flatName: 'Eb', italianSharp: 'Re#', italianFlat: 'Mib', isBlack: true },
  { pitchClass: 4, sharpName: 'E', flatName: 'E', italianSharp: 'Mi', italianFlat: 'Mi', isBlack: false },
  { pitchClass: 5, sharpName: 'F', flatName: 'F', italianSharp: 'Fa', italianFlat: 'Fa', isBlack: false },
  { pitchClass: 6, sharpName: 'F#', flatName: 'Gb', italianSharp: 'Fa#', italianFlat: 'Solb', isBlack: true },
  { pitchClass: 7, sharpName: 'G', flatName: 'G', italianSharp: 'Sol', italianFlat: 'Sol', isBlack: false },
  { pitchClass: 8, sharpName: 'G#', flatName: 'Ab', italianSharp: 'Sol#', italianFlat: 'Lab', isBlack: true },
  { pitchClass: 9, sharpName: 'A', flatName: 'A', italianSharp: 'La', italianFlat: 'La', isBlack: false },
  { pitchClass: 10, sharpName: 'A#', flatName: 'Bb', italianSharp: 'La#', italianFlat: 'Sib', isBlack: true },
  { pitchClass: 11, sharpName: 'B', flatName: 'B', italianSharp: 'Si', italianFlat: 'Si', isBlack: false },
];

export const NATURAL_NOTES = [
  { pitchClass: 0, intl: 'C', it: 'Do', midi4: 60 },
  { pitchClass: 2, intl: 'D', it: 'Re', midi4: 62 },
  { pitchClass: 4, intl: 'E', it: 'Mi', midi4: 64 },
  { pitchClass: 5, intl: 'F', it: 'Fa', midi4: 65 },
  { pitchClass: 7, intl: 'G', it: 'Sol', midi4: 67 },
  { pitchClass: 9, intl: 'A', it: 'La', midi4: 69 },
  { pitchClass: 11, intl: 'B', it: 'Si', midi4: 71 },
] as const;

export interface ScaleDefinition {
  root: string;
  italianRoot: string;
  rootMidi: number;
  notes: string[];
  accidentals: string;
  relativeMinor?: string;
  relativeMajor?: string;
  difficulty: 1 | 2 | 3;
}

export const MAJOR_SCALES: ScaleDefinition[] = [
  { root: 'C', italianRoot: 'Do', rootMidi: 60, notes: ['C', 'D', 'E', 'F', 'G', 'A', 'B'], accidentals: 'Nessuna alterazione', relativeMinor: 'Am', difficulty: 1 },
  { root: 'G', italianRoot: 'Sol', rootMidi: 67, notes: ['G', 'A', 'B', 'C', 'D', 'E', 'F#'], accidentals: '1 diesis (F#)', relativeMinor: 'Em', difficulty: 1 },
  { root: 'F', italianRoot: 'Fa', rootMidi: 65, notes: ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'], accidentals: '1 bemolle (Bb)', relativeMinor: 'Dm', difficulty: 1 },
  { root: 'D', italianRoot: 'Re', rootMidi: 62, notes: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'], accidentals: '2 diesis (F#, C#)', relativeMinor: 'Bm', difficulty: 1 },
  { root: 'Bb', italianRoot: 'Sib', rootMidi: 58, notes: ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'], accidentals: '2 bemolli (Bb, Eb)', relativeMinor: 'Gm', difficulty: 2 },
  { root: 'A', italianRoot: 'La', rootMidi: 57, notes: ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'], accidentals: '3 diesis (F#, C#, G#)', relativeMinor: 'F#m', difficulty: 2 },
  { root: 'Eb', italianRoot: 'Mib', rootMidi: 63, notes: ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'], accidentals: '3 bemolli (Bb, Eb, Ab)', relativeMinor: 'Cm', difficulty: 2 },
  { root: 'E', italianRoot: 'Mi', rootMidi: 64, notes: ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'], accidentals: '4 diesis (F#, C#, G#, D#)', relativeMinor: 'C#m', difficulty: 2 },
  { root: 'Ab', italianRoot: 'Lab', rootMidi: 56, notes: ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'], accidentals: '4 bemolli (Bb, Eb, Ab, Db)', relativeMinor: 'Fm', difficulty: 3 },
  { root: 'B', italianRoot: 'Si', rootMidi: 59, notes: ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#'], accidentals: '5 diesis', relativeMinor: 'G#m', difficulty: 3 },
  { root: 'Db', italianRoot: 'Reb', rootMidi: 61, notes: ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C'], accidentals: '5 bemolli', relativeMinor: 'Bbm', difficulty: 3 },
  { root: 'F#', italianRoot: 'Fa#', rootMidi: 66, notes: ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'], accidentals: '6 diesis', relativeMinor: 'D#m', difficulty: 3 },
];

export const NATURAL_MINOR_SCALES: ScaleDefinition[] = [
  { root: 'Am', italianRoot: 'La minore', rootMidi: 57, notes: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], accidentals: 'Nessuna alterazione', relativeMajor: 'C', difficulty: 1 },
  { root: 'Em', italianRoot: 'Mi minore', rootMidi: 64, notes: ['E', 'F#', 'G', 'A', 'B', 'C', 'D'], accidentals: '1 diesis (F#)', relativeMajor: 'G', difficulty: 1 },
  { root: 'Dm', italianRoot: 'Re minore', rootMidi: 62, notes: ['D', 'E', 'F', 'G', 'A', 'Bb', 'C'], accidentals: '1 bemolle (Bb)', relativeMajor: 'F', difficulty: 1 },
  { root: 'Bm', italianRoot: 'Si minore', rootMidi: 59, notes: ['B', 'C#', 'D', 'E', 'F#', 'G', 'A'], accidentals: '2 diesis (F#, C#)', relativeMajor: 'D', difficulty: 2 },
  { root: 'Gm', italianRoot: 'Sol minore', rootMidi: 67, notes: ['G', 'A', 'Bb', 'C', 'D', 'Eb', 'F'], accidentals: '2 bemolli (Bb, Eb)', relativeMajor: 'Bb', difficulty: 2 },
  { root: 'Cm', italianRoot: 'Do minore', rootMidi: 60, notes: ['C', 'D', 'Eb', 'F', 'G', 'Ab', 'Bb'], accidentals: '3 bemolli (Bb, Eb, Ab)', relativeMajor: 'Eb', difficulty: 2 },
  { root: 'F#m', italianRoot: 'Fa# minore', rootMidi: 66, notes: ['F#', 'G#', 'A', 'B', 'C#', 'D', 'E'], accidentals: '3 diesis (F#, C#, G#)', relativeMajor: 'A', difficulty: 2 },
  { root: 'C#m', italianRoot: 'Do# minore', rootMidi: 61, notes: ['C#', 'D#', 'E', 'F#', 'G#', 'A', 'B'], accidentals: '4 diesis (F#, C#, G#, D#)', relativeMajor: 'E', difficulty: 3 },
  { root: 'Fm', italianRoot: 'Fa minore', rootMidi: 65, notes: ['F', 'G', 'Ab', 'Bb', 'C', 'Db', 'Eb'], accidentals: '4 bemolli (Bb, Eb, Ab, Db)', relativeMajor: 'Ab', difficulty: 3 },
  { root: 'G#m', italianRoot: 'Sol# minore', rootMidi: 68, notes: ['G#', 'A#', 'B', 'C#', 'D#', 'E', 'F#'], accidentals: '5 diesis', relativeMajor: 'B', difficulty: 3 },
  { root: 'Bbm', italianRoot: 'Sib minore', rootMidi: 58, notes: ['Bb', 'C', 'Db', 'Eb', 'F', 'Gb', 'Ab'], accidentals: '5 bemolli', relativeMajor: 'Db', difficulty: 3 },
];

export interface IntervalDefinition {
  semitones: number;
  shortName: string;
  italianName: string;
  quality: string;
  difficulty: 1 | 2 | 3;
  referenceHint: string;
}

export const INTERVALS: IntervalDefinition[] = [
  { semitones: 1, shortName: '2m', italianName: '2ª minore', quality: 'dissonante', difficulty: 2, referenceHint: '1 semitono (tema Lo Squalo)' },
  { semitones: 2, shortName: '2M', italianName: '2ª maggiore', quality: 'diatonico', difficulty: 1, referenceHint: '2 semitoni / 1 tono (Tanti Auguri)' },
  { semitones: 3, shortName: '3m', italianName: '3ª minore', quality: 'consonante imperfetto', difficulty: 1, referenceHint: '3 semitoni (Greensleeves)' },
  { semitones: 4, shortName: '3M', italianName: '3ª maggiore', quality: 'consonante imperfetto', difficulty: 1, referenceHint: '4 semitoni (Oh When the Saints)' },
  { semitones: 5, shortName: '4G', italianName: '4ª giusta', quality: 'consonante perfetto', difficulty: 1, referenceHint: '5 semitoni (Marcia Nuziale)' },
  { semitones: 6, shortName: '4A/5d', italianName: 'Tritono (4ª aum / 5ª dim)', quality: 'tensione massima', difficulty: 3, referenceHint: '6 semitoni (Maria - West Side Story)' },
  { semitones: 7, shortName: '5G', italianName: '5ª giusta', quality: 'consonante perfetto', difficulty: 1, referenceHint: '7 semitoni (Star Wars)' },
  { semitones: 8, shortName: '6m', italianName: '6ª minore', quality: 'consonante imperfetto', difficulty: 2, referenceHint: '8 semitoni (Love Story)' },
  { semitones: 9, shortName: '6M', italianName: '6ª maggiore', quality: 'consonante imperfetto', difficulty: 2, referenceHint: '9 semitoni (My Bonnie)' },
  { semitones: 10, shortName: '7m', italianName: '7ª minore', quality: 'dissonante', difficulty: 3, referenceHint: '10 semitoni (Star Trek)' },
  { semitones: 11, shortName: '7M', italianName: '7ª maggiore', quality: 'dissonante', difficulty: 3, referenceHint: '11 semitoni (Take On Me)' },
  { semitones: 12, shortName: '8G', italianName: '8ª giusta (Ottava)', quality: 'consonante perfetto', difficulty: 1, referenceHint: '12 semitoni (Over the Rainbow)' },
];

export type TriadQuality = 'major' | 'minor' | 'augmented' | 'diminished';

export interface TriadDefinition {
  quality: TriadQuality;
  italianName: string;
  symbolSuffix: string;
  semitones: [number, number, number];
  structureLabel: string;
  character: string;
}

export const TRIAD_TYPES: TriadDefinition[] = [
  {
    quality: 'major',
    italianName: 'Triade Maggiore',
    symbolSuffix: '',
    semitones: [0, 4, 7],
    structureLabel: '3ª maggiore + 3ª minore (0 - 4 - 7)',
    character: 'Solare, stabile e aperta',
  },
  {
    quality: 'minor',
    italianName: 'Triade Minore',
    symbolSuffix: 'm',
    semitones: [0, 3, 7],
    structureLabel: '3ª minore + 3ª maggiore (0 - 3 - 7)',
    character: 'Intima, malinconica e raccolta',
  },
  {
    quality: 'augmented',
    italianName: 'Triade Aumentata',
    symbolSuffix: '+',
    semitones: [0, 4, 8],
    structureLabel: '3ª maggiore + 3ª maggiore (0 - 4 - 8)',
    character: 'Sospesa, onirica e simmetrica',
  },
  {
    quality: 'diminished',
    italianName: 'Triade Diminuita',
    symbolSuffix: '°',
    semitones: [0, 3, 6],
    structureLabel: '3ª minore + 3ª minore (0 - 3 - 6)',
    character: 'Tesa, instabile e drammatica',
  },
];

export interface ConcreteTriad {
  root: string;
  rootMidi: number;
  quality: TriadQuality;
  symbol: string;
  notes: [string, string, string];
  difficulty: 1 | 2 | 3;
}

export const CONCRETE_TRIADS: ConcreteTriad[] = [
  // C
  { root: 'C', rootMidi: 60, quality: 'major', symbol: 'C', notes: ['C', 'E', 'G'], difficulty: 1 },
  { root: 'C', rootMidi: 60, quality: 'minor', symbol: 'Cm', notes: ['C', 'Eb', 'G'], difficulty: 1 },
  { root: 'C', rootMidi: 60, quality: 'augmented', symbol: 'C+', notes: ['C', 'E', 'G#'], difficulty: 2 },
  { root: 'C', rootMidi: 60, quality: 'diminished', symbol: 'C°', notes: ['C', 'Eb', 'Gb'], difficulty: 2 },
  // D
  { root: 'D', rootMidi: 62, quality: 'major', symbol: 'D', notes: ['D', 'F#', 'A'], difficulty: 1 },
  { root: 'D', rootMidi: 62, quality: 'minor', symbol: 'Dm', notes: ['D', 'F', 'A'], difficulty: 1 },
  { root: 'D', rootMidi: 62, quality: 'augmented', symbol: 'D+', notes: ['D', 'F#', 'A#'], difficulty: 3 },
  { root: 'D', rootMidi: 62, quality: 'diminished', symbol: 'D°', notes: ['D', 'F', 'Ab'], difficulty: 2 },
  // E
  { root: 'E', rootMidi: 64, quality: 'major', symbol: 'E', notes: ['E', 'G#', 'B'], difficulty: 1 },
  { root: 'E', rootMidi: 64, quality: 'minor', symbol: 'Em', notes: ['E', 'G', 'B'], difficulty: 1 },
  { root: 'E', rootMidi: 64, quality: 'augmented', symbol: 'E+', notes: ['E', 'G#', 'B#'], difficulty: 3 },
  { root: 'E', rootMidi: 64, quality: 'diminished', symbol: 'E°', notes: ['E', 'G', 'Bb'], difficulty: 2 },
  // F
  { root: 'F', rootMidi: 65, quality: 'major', symbol: 'F', notes: ['F', 'A', 'C'], difficulty: 1 },
  { root: 'F', rootMidi: 65, quality: 'minor', symbol: 'Fm', notes: ['F', 'Ab', 'C'], difficulty: 1 },
  { root: 'F', rootMidi: 65, quality: 'augmented', symbol: 'F+', notes: ['F', 'A', 'C#'], difficulty: 2 },
  { root: 'F', rootMidi: 65, quality: 'diminished', symbol: 'F°', notes: ['F', 'Ab', 'Cb'], difficulty: 3 },
  // G
  { root: 'G', rootMidi: 67, quality: 'major', symbol: 'G', notes: ['G', 'B', 'D'], difficulty: 1 },
  { root: 'G', rootMidi: 67, quality: 'minor', symbol: 'Gm', notes: ['G', 'Bb', 'D'], difficulty: 1 },
  { root: 'G', rootMidi: 67, quality: 'augmented', symbol: 'G+', notes: ['G', 'B', 'D#'], difficulty: 2 },
  { root: 'G', rootMidi: 67, quality: 'diminished', symbol: 'G°', notes: ['G', 'Bb', 'Db'], difficulty: 2 },
  // A
  { root: 'A', rootMidi: 57, quality: 'major', symbol: 'A', notes: ['A', 'C#', 'E'], difficulty: 1 },
  { root: 'A', rootMidi: 57, quality: 'minor', symbol: 'Am', notes: ['A', 'C', 'E'], difficulty: 1 },
  { root: 'A', rootMidi: 57, quality: 'augmented', symbol: 'A+', notes: ['A', 'C#', 'E#'], difficulty: 3 },
  { root: 'A', rootMidi: 57, quality: 'diminished', symbol: 'A°', notes: ['A', 'C', 'Eb'], difficulty: 2 },
  // B
  { root: 'B', rootMidi: 59, quality: 'major', symbol: 'B', notes: ['B', 'D#', 'F#'], difficulty: 2 },
  { root: 'B', rootMidi: 59, quality: 'minor', symbol: 'Bm', notes: ['B', 'D', 'F#'], difficulty: 2 },
  { root: 'B', rootMidi: 59, quality: 'diminished', symbol: 'B°', notes: ['B', 'D', 'F'], difficulty: 1 },
  // Bb & Eb
  { root: 'Bb', rootMidi: 58, quality: 'major', symbol: 'Bb', notes: ['Bb', 'D', 'F'], difficulty: 2 },
  { root: 'Bb', rootMidi: 58, quality: 'minor', symbol: 'Bbm', notes: ['Bb', 'Db', 'F'], difficulty: 3 },
  { root: 'Eb', rootMidi: 63, quality: 'major', symbol: 'Eb', notes: ['Eb', 'G', 'Bb'], difficulty: 2 },
  { root: 'Eb', rootMidi: 63, quality: 'minor', symbol: 'Ebm', notes: ['Eb', 'Gb', 'Bb'], difficulty: 3 },
];

export type SeventhQuality = 'maj7' | 'dom7' | 'min7' | 'halfDim7' | 'dim7';

export interface SeventhChordDefinition {
  quality: SeventhQuality;
  italianName: string;
  symbolSuffix: string;
  semitones: [number, number, number, number];
  structureLabel: string;
  character: string;
  difficulty: 1 | 2 | 3;
}

export const SEVENTH_TYPES: SeventhChordDefinition[] = [
  {
    quality: 'maj7',
    italianName: 'Settima Maggiore (Maj7)',
    symbolSuffix: 'maj7',
    semitones: [0, 4, 7, 11],
    structureLabel: 'Triade Maggiore + 7ª maggiore (0 - 4 - 7 - 11)',
    character: 'Luminoso, sofisticato e disteso',
    difficulty: 1,
  },
  {
    quality: 'dom7',
    italianName: 'Settima di Dominante (7)',
    symbolSuffix: '7',
    semitones: [0, 4, 7, 10],
    structureLabel: 'Triade Maggiore + 7ª minore (0 - 4 - 7 - 10)',
    character: 'Energico, bluesy e fortemente risolutivo',
    difficulty: 1,
  },
  {
    quality: 'min7',
    italianName: 'Minore Settima (m7)',
    symbolSuffix: 'm7',
    semitones: [0, 3, 7, 10],
    structureLabel: 'Triade Minore + 7ª minore (0 - 3 - 7 - 10)',
    character: 'Morbido, caldo e jazzistico',
    difficulty: 1,
  },
  {
    quality: 'halfDim7',
    italianName: 'Semidiminuito (m7b5)',
    symbolSuffix: 'm7b5',
    semitones: [0, 3, 6, 10],
    structureLabel: 'Triade Diminuita + 7ª minore (0 - 3 - 6 - 10)',
    character: 'Sospeso, malinconico e di passaggio (II grado minore)',
    difficulty: 2,
  },
  {
    quality: 'dim7',
    italianName: 'Settima Diminuita (°7)',
    symbolSuffix: '°7',
    semitones: [0, 3, 6, 9],
    structureLabel: 'Tre 3ª minori sovrapposte (0 - 3 - 6 - 9)',
    character: 'Simmetrico, drammatico e ad alta tensione',
    difficulty: 3,
  },
];

export interface ConcreteSeventhChord {
  root: string;
  rootMidi: number;
  quality: SeventhQuality;
  symbol: string;
  notes: [string, string, string, string];
  difficulty: 1 | 2 | 3;
}

export const CONCRETE_SEVENTHS: ConcreteSeventhChord[] = [
  { root: 'C', rootMidi: 60, quality: 'maj7', symbol: 'Cmaj7', notes: ['C', 'E', 'G', 'B'], difficulty: 1 },
  { root: 'C', rootMidi: 60, quality: 'dom7', symbol: 'C7', notes: ['C', 'E', 'G', 'Bb'], difficulty: 1 },
  { root: 'C', rootMidi: 60, quality: 'min7', symbol: 'Cm7', notes: ['C', 'Eb', 'G', 'Bb'], difficulty: 1 },
  { root: 'C', rootMidi: 60, quality: 'halfDim7', symbol: 'Cm7b5', notes: ['C', 'Eb', 'Gb', 'Bb'], difficulty: 2 },
  { root: 'C', rootMidi: 60, quality: 'dim7', symbol: 'C°7', notes: ['C', 'Eb', 'Gb', 'Bbb'], difficulty: 3 },
  { root: 'G', rootMidi: 55, quality: 'maj7', symbol: 'Gmaj7', notes: ['G', 'B', 'D', 'F#'], difficulty: 1 },
  { root: 'G', rootMidi: 55, quality: 'dom7', symbol: 'G7', notes: ['G', 'B', 'D', 'F'], difficulty: 1 },
  { root: 'G', rootMidi: 55, quality: 'min7', symbol: 'Gm7', notes: ['G', 'Bb', 'D', 'F'], difficulty: 1 },
  { root: 'D', rootMidi: 62, quality: 'maj7', symbol: 'Dmaj7', notes: ['D', 'F#', 'A', 'C#'], difficulty: 2 },
  { root: 'D', rootMidi: 62, quality: 'dom7', symbol: 'D7', notes: ['D', 'F#', 'A', 'C'], difficulty: 1 },
  { root: 'D', rootMidi: 62, quality: 'min7', symbol: 'Dm7', notes: ['D', 'F', 'A', 'C'], difficulty: 1 },
  { root: 'D', rootMidi: 62, quality: 'halfDim7', symbol: 'Dm7b5', notes: ['D', 'F', 'Ab', 'C'], difficulty: 2 },
  { root: 'F', rootMidi: 53, quality: 'maj7', symbol: 'Fmaj7', notes: ['F', 'A', 'C', 'E'], difficulty: 1 },
  { root: 'F', rootMidi: 53, quality: 'dom7', symbol: 'F7', notes: ['F', 'A', 'C', 'Eb'], difficulty: 1 },
  { root: 'F', rootMidi: 53, quality: 'min7', symbol: 'Fm7', notes: ['F', 'Ab', 'C', 'Eb'], difficulty: 2 },
  { root: 'A', rootMidi: 57, quality: 'dom7', symbol: 'A7', notes: ['A', 'C#', 'E', 'G'], difficulty: 1 },
  { root: 'A', rootMidi: 57, quality: 'min7', symbol: 'Am7', notes: ['A', 'C', 'E', 'G'], difficulty: 1 },
  { root: 'A', rootMidi: 57, quality: 'halfDim7', symbol: 'Am7b5', notes: ['A', 'C', 'Eb', 'G'], difficulty: 2 },
  { root: 'B', rootMidi: 59, quality: 'halfDim7', symbol: 'Bm7b5', notes: ['B', 'D', 'F', 'A'], difficulty: 2 },
  { root: 'B', rootMidi: 59, quality: 'dim7', symbol: 'B°7', notes: ['B', 'D', 'F', 'Ab'], difficulty: 3 },
  { root: 'E', rootMidi: 64, quality: 'min7', symbol: 'Em7', notes: ['E', 'G', 'B', 'D'], difficulty: 1 },
  { root: 'E', rootMidi: 64, quality: 'dom7', symbol: 'E7', notes: ['E', 'G#', 'B', 'D'], difficulty: 2 },
  { root: 'Bb', rootMidi: 58, quality: 'maj7', symbol: 'Bbmaj7', notes: ['Bb', 'D', 'F', 'A'], difficulty: 3 },
  { root: 'Eb', rootMidi: 63, quality: 'maj7', symbol: 'Ebmaj7', notes: ['Eb', 'G', 'Bb', 'D'], difficulty: 3 },
];

export interface CircleOfFifthsEntry {
  major: string;
  minor: string;
  fifthsStep: number;
  accidentalsLabel: string;
  dominantOf: string;
  difficulty: 1 | 2 | 3;
}

export const CIRCLE_OF_FIFTHS: CircleOfFifthsEntry[] = [
  { major: 'C', minor: 'Am', fifthsStep: 0, accidentalsLabel: '0 alterazioni', dominantOf: 'F', difficulty: 1 },
  { major: 'G', minor: 'Em', fifthsStep: 1, accidentalsLabel: '1# (F#)', dominantOf: 'C', difficulty: 1 },
  { major: 'D', minor: 'Bm', fifthsStep: 2, accidentalsLabel: '2# (F#, C#)', dominantOf: 'G', difficulty: 1 },
  { major: 'A', minor: 'F#m', fifthsStep: 3, accidentalsLabel: '3# (F#, C#, G#)', dominantOf: 'D', difficulty: 2 },
  { major: 'E', minor: 'C#m', fifthsStep: 4, accidentalsLabel: '4# (F#, C#, G#, D#)', dominantOf: 'A', difficulty: 2 },
  { major: 'B', minor: 'G#m', fifthsStep: 5, accidentalsLabel: '5#', dominantOf: 'E', difficulty: 3 },
  { major: 'F', minor: 'Dm', fifthsStep: -1, accidentalsLabel: '1b (Bb)', dominantOf: 'Bb', difficulty: 1 },
  { major: 'Bb', minor: 'Gm', fifthsStep: -2, accidentalsLabel: '2b (Bb, Eb)', dominantOf: 'Eb', difficulty: 2 },
  { major: 'Eb', minor: 'Cm', fifthsStep: -3, accidentalsLabel: '3b (Bb, Eb, Ab)', dominantOf: 'Ab', difficulty: 2 },
  { major: 'Ab', minor: 'Fm', fifthsStep: -4, accidentalsLabel: '4b (Bb, Eb, Ab, Db)', dominantOf: 'Db', difficulty: 3 },
];

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToNoteName(midi: number, preferFlats = false): string {
  const pc = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const info = CHROMATIC_NOTES[pc];
  return `${preferFlats ? info.flatName : info.sharpName}${octave}`;
}

export const TOPIC_ORDER: TopicId[] = [
  'notazione',
  'scala-cromatica',
  'scale-maggiori',
  'scala-minore-naturale',
  'intervalli',
  'triadi',
  'rivolti-triadi',
  'accordi-settima',
];

export const CURRICULUM_LESSONS: TopicLesson[] = [
  {
    id: 'notazione',
    order: 1,
    title: 'Notazione Internazionale',
    shortTitle: 'Notazione',
    subtitle: 'Corrispondenza tra sistema latino (Do–Si) e anglosassone (C–B), ottave e alterazioni.',
    estimatedMinutes: 6,
    accentHue: 'plum',
    summary:
      'La notazione alfabetica internazionale usa le lettere dalla A alla G per identificare le 7 note naturali ed è lo standard universale in spartiti moderni, accordi e software musicali.',
    earTrainingFocus: 'Altezza assoluta di riferimento (A4 = 440 Hz, C4 = Do centrale) e riconoscimento relativo di note naturali.',
    sections: [
      {
        heading: 'Dalla scala latina alle lettere A–G',
        body: 'Il sistema anglosassone assegna la lettera A al La, punto di riferimento storico per l’accordatura (440 Hz). Da lì l’alfabeto procede in ordine fino a G (Sol): A=La, B=Si, C=Do, D=Re, E=Mi, F=Fa, G=Sol.',
        formula: 'Do = C · Re = D · Mi = E · Fa = F · Sol = G · La = A · Si = B',
        interactiveExample: {
          label: 'Ascolta le 7 note naturali (C4 – B4)',
          caption: 'Scala di Do maggiore nella quarta ottava (C4 = Do centrale)',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [60, 62, 64, 65, 67, 69, 71, 72],
            playbackStyle: 'melodic-up',
            tempoBpm: 112,
          },
          highlightMidi: [60, 62, 64, 65, 67, 69, 71],
        },
      },
      {
        heading: 'Alterazioni e Notazione Scientifica delle Ottave',
        body: 'Il diesis (#) innalza la nota di un semitono, il bemolle (b) la abbassa di un semitono. Aggiungendo un numero dopo la lettera si indica l’ottava esatta: C4 è il Do centrale del pianoforte e A4 è il La diapason a 440 Hz.',
        keyPoints: [
          'C4 (MIDI 60) corrisponde al Do centrale situato sul primo taglio addizionale sotto il pentagramma in chiave di violino.',
          'Il numero di ottava cambia sempre sul Do (C): dopo B3 viene C4.',
          'Le alterazioni si scrivono dopo la lettera: F# (Fa diesis), Bb (Si bemolle).',
        ],
      },
    ],
    quickReference: {
      headers: ['Italiano', 'Internazionale', 'Ottava Centrale', 'Frequenza (Hz)'],
      rows: [
        ['Do', 'C', 'C4', '261.6 Hz'],
        ['Re', 'D', 'D4', '293.7 Hz'],
        ['Mi', 'E', 'E4', '329.6 Hz'],
        ['Fa', 'F', 'F4', '349.2 Hz'],
        ['Sol', 'G', 'G4', '392.0 Hz'],
        ['La', 'A', 'A4 (Diapason)', '440.0 Hz'],
        ['Si', 'B', 'B4', '493.9 Hz'],
      ],
    },
  },
  {
    id: 'scala-cromatica',
    order: 2,
    title: 'La Scala Cromatica',
    shortTitle: 'Cromatica',
    subtitle: 'I 12 semitoni del sistema temperato equabile, enarmonia e calcolo delle distanze.',
    estimatedMinutes: 7,
    accentHue: 'indigo',
    summary:
      'La scala cromatica contiene tutte e 12 le altezze equidistanti di un’ottava, separate ciascuna esattamente da un semitono — la distanza minima tra due tasti adiacenti del pianoforte.',
    earTrainingFocus: 'Distinguere all’ascolto semitono (1 ST) vs tono intero (2 ST) e riconoscere moto cromatico ascendente o discendente.',
    sections: [
      {
        heading: 'Dodici semitoni e due coppie senza tasto nero',
        body: 'Tra quasi tutte le note naturali esiste un tono intero (2 semitoni), quindi un tasto nero intermedio. Fanno eccezione solo due coppie naturali già distanti un semitono: E–F (Mi–Fa) e B–C (Si–Do).',
        formula: 'Ascendente: C · C# · D · D# · E · F · F# · G · G# · A · A# · B · C',
        interactiveExample: {
          label: 'Ascolta la Scala Cromatica completa',
          caption: 'Tutti i 12 semitoni da C4 a C5',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72],
            playbackStyle: 'melodic-up',
            tempoBpm: 165,
          },
          highlightMidi: [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71],
        },
      },
      {
        heading: 'Enarmonia: due nomi per lo stesso suono',
        body: 'Nel sistema temperato, una stessa altezza può avere due nomi diversi a seconda del contesto armonico: per convenzione si usano i diesis salendo e i bemolli scendendo.',
        keyPoints: [
          'Le 5 coppie enarmoniche principali: C#/Db, D#/Eb, F#/Gb, G#/Ab, A#/Bb.',
          'Due semitoni formano un tono intero (1 T = 2 ST).',
          '12 semitoni riportano alla stessa nota all’ottava superiore.',
        ],
      },
    ],
    quickReference: {
      headers: ['Semitono', 'Ascendente (#)', 'Discendente (b)', 'Tasto'],
      rows: [
        ['0 / 12', 'C', 'C', 'Bianco'],
        ['1', 'C#', 'Db', 'Nero'],
        ['2', 'D', 'D', 'Bianco'],
        ['3', 'D#', 'Eb', 'Nero'],
        ['4', 'E', 'E', 'Bianco'],
        ['5', 'F', 'F', 'Bianco'],
        ['6', 'F#', 'Gb', 'Nero'],
        ['7', 'G', 'G', 'Bianco'],
        ['8', 'G#', 'Ab', 'Nero'],
        ['9', 'A', 'A', 'Bianco'],
        ['10', 'A#', 'Bb', 'Nero'],
        ['11', 'B', 'B', 'Bianco'],
      ],
    },
  },
  {
    id: 'scale-maggiori',
    order: 3,
    title: 'Le Scale Maggiori',
    shortTitle: 'Scale Maggiori',
    subtitle: 'Costruzione tramite formula T–T–S–T–T–T–S, gradi diatonici e ordine di diesis e bemolli.',
    estimatedMinutes: 8,
    accentHue: 'plum',
    summary:
      'Ogni scala maggiore segue un’unica sequenza invariabile di toni (T) e semitoni (S) a partire dalla tonica, generando un carattere luminoso e risolutivo.',
    earTrainingFocus: 'Riconoscere la Scala Maggiore corretta (T–T–S–T–T–T–S) da eventuali gradi alterati e individuare dove si ferma la scala (3°, 5°, 7° sensibile o ottava).',
    sections: [
      {
        heading: 'La formula universale T–T–S–T–T–T–S',
        body: 'La scala maggiore è composta da due tetracordi identici (T–T–S) uniti da un tono centrale. I due semitoni cadono sempre tra il 3°–4° grado e tra il 7°–8° grado (la sensibile che risolve sulla tonica).',
        formula: 'T — T — S — T — T — T — S   (Semitoni: 0, 2, 4, 5, 7, 9, 11, 12)',
        interactiveExample: {
          label: 'Ascolta la Scala di Sol Maggiore (G)',
          caption: 'G · A · B · C · D · E · F# · G — 1 diesis in chiave',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [67, 69, 71, 72, 74, 76, 78, 79],
            playbackStyle: 'melodic-up',
            tempoBpm: 118,
          },
          highlightMidi: [67, 69, 71, 72, 74, 76, 78],
        },
      },
      {
        heading: 'Regola d’oro dello spelling diatonico',
        body: 'In ogni scala maggiore devono comparire tutte e 7 le lettere da A a G esattamente una volta, senza ripetizioni né omissioni. Per questo in Fa maggiore scriviamo Bb e non A#.',
        keyPoints: [
          'Ordine dei diesis: F# – C# – G# – D# – A# – E# – B#.',
          'Ordine dei bemolli: Bb – Eb – Ab – Db – Gb – Cb – Fb.',
          'Salendo di quinta giusta (C → G → D → A → E) si aggiunge un diesis alla volta.',
        ],
      },
    ],
    quickReference: {
      headers: ['Tonalità', 'Armatura', 'Note della Scala'],
      rows: [
        ['C Maggiore', '0 alterazioni', 'C D E F G A B'],
        ['G Maggiore', '1# (F#)', 'G A B C D E F#'],
        ['D Maggiore', '2# (F#, C#)', 'D E F# G A B C#'],
        ['A Maggiore', '3# (F#, C#, G#)', 'A B C# D E F# G#'],
        ['F Maggiore', '1b (Bb)', 'F G A Bb C D E'],
        ['Bb Maggiore', '2b (Bb, Eb)', 'Bb C D Eb F G A'],
        ['Eb Maggiore', '3b (Bb, Eb, Ab)', 'Eb F G Ab Bb C D'],
      ],
    },
  },
  {
    id: 'scala-minore-naturale',
    order: 4,
    title: 'La Scala Naturale Minore',
    shortTitle: 'Minore Naturale',
    subtitle: 'Formula T–S–T–T–S–T–T, tonalità relativa maggiore e gradi caratteristici (b3, b6, b7).',
    estimatedMinutes: 8,
    accentHue: 'indigo',
    summary:
      'La scala minore naturale (modo Eolio) condivide esattamente le stesse note della sua relativa maggiore, ma inizia sul 6° grado, creando un’atmosfera più introspettiva e malinconica.',
    earTrainingFocus: 'Distinguere a orecchio Scala Minore Naturale e Scala Maggiore (ascendenti e discendenti) e riconoscere i gradi caratteristici b3, b6 e b7.',
    sections: [
      {
        heading: 'Formula T–S–T–T–S–T–T e gradi abbassati',
        body: 'Confrontata con la scala maggiore dalla stessa tonica (parallela), la minore naturale abbassa di un semitono il 3°, il 6° e il 7° grado. I semitoni cadono tra 2°–3° e tra 5°–6° grado.',
        formula: 'T — S — T — T — S — T — T   (Gradi: 1, 2, b3, 4, 5, b6, b7)',
        interactiveExample: {
          label: 'Ascolta la Scala di La Minore Naturale (Am)',
          caption: 'A · B · C · D · E · F · G · A — relativa di Do Maggiore',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [57, 59, 60, 62, 64, 65, 67, 69],
            playbackStyle: 'melodic-up',
            tempoBpm: 112,
          },
          highlightMidi: [57, 59, 60, 62, 64, 65, 67],
        },
      },
      {
        heading: 'Trovare la Relativa Minore in 2 secondi',
        body: 'Per trovare la relativa minore di qualsiasi tonalità maggiore, scendi di 3 semitoni (una 3ª minore) dalla tonica maggiore. Viceversa, sali di 3 semitoni dalla minore per ottenere la relativa maggiore.',
        keyPoints: [
          'C Maggiore ↔ A Minore (nessuna alterazione).',
          'G Maggiore ↔ E Minore (1 diesis: F#).',
          'F Maggiore ↔ D Minore (1 bemolle: Bb).',
          'Eb Maggiore ↔ C Minore (3 bemolli: Bb, Eb, Ab).',
        ],
      },
    ],
    quickReference: {
      headers: ['Minore Naturale', 'Relativa Maggiore', 'Note della Scala'],
      rows: [
        ['A minore', 'C Maggiore', 'A B C D E F G'],
        ['E minore', 'G Maggiore', 'E F# G A B C D'],
        ['D minore', 'F Maggiore', 'D E F G A Bb C'],
        ['B minore', 'D Maggiore', 'B C# D E F# G A'],
        ['G minore', 'Bb Maggiore', 'G A Bb C D Eb F'],
        ['C minore', 'Eb Maggiore', 'C D Eb F G Ab Bb'],
      ],
    },
  },
  {
    id: 'intervalli',
    order: 5,
    title: 'Gli Intervalli Musicali',
    shortTitle: 'Intervalli',
    subtitle: 'Distanze tra due altezze dall’unisono all’ottava, qualità e riconoscimento melodico/armonico.',
    estimatedMinutes: 10,
    accentHue: 'plum',
    summary:
      'L’intervallo misura la distanza tra due note sia per numero di gradi (2ª, 3ª, 4ª…) sia per qualità (giusto, maggiore, minore, aumentato, diminuito). È il mattone fondamentale di melodia e armonia.',
    earTrainingFocus: 'Riconoscimento uditivo di tutti gli intervalli (2m → 8G) in forma melodica ascendente, discendente e armonica simultanea.',
    sections: [
      {
        heading: 'Due famiglie: Giusti vs Maggiori/Minori',
        body: 'Gli intervalli di 4ª, 5ª e 8ª (più l’unisono) si definiscono Giusti (G); allargati di un semitono diventano Aumentati, ristretti diventano Diminuiti. Gli intervalli di 2ª, 3ª, 6ª e 7ª esistono invece in forma Maggiore (M) e Minore (m).',
        formula: 'Giusti: 1G (0) · 4G (5) · 5G (7) · 8G (12)  |  Tritono: 6 semitoni',
        interactiveExample: {
          label: 'Ascolta una 5ª Giusta (C4 → G4)',
          caption: '7 semitoni — consonanza perfetta e aperta',
          audioPrompt: {
            kind: 'interval',
            midiNotes: [60, 67],
            playbackStyle: 'melodic-up',
          },
          highlightMidi: [60, 67],
        },
      },
      {
        heading: 'Melodici vs Armonici e Rivolti',
        body: 'Un intervallo è melodico se le due note suonano in sequenza (ascendente o discendente), armonico se suonano insieme. Il rivolto di un intervallo completa l’ottava: la somma dei semitoni fa sempre 12 (es. 3M = 4 ST ↔ 6m = 8 ST).',
        keyPoints: [
          '3ª minore (3 ST) e 3ª maggiore (4 ST) definiscono il carattere degli accordi.',
          'Il tritono (6 ST) divide esattamente a metà l’ottava.',
          'Associare ogni intervallo a un incipit melodico accelera il riconoscimento a orecchio.',
        ],
      },
    ],
    quickReference: {
      headers: ['Semitoni', 'Sigla', 'Nome', 'Riferimento'],
      rows: [
        ['1', '2m', '2ª minore', 'Lo Squalo'],
        ['2', '2M', '2ª maggiore', 'Tanti Auguri'],
        ['3', '3m', '3ª minore', 'Greensleeves'],
        ['4', '3M', '3ª maggiore', 'Oh When the Saints'],
        ['5', '4G', '4ª giusta', 'Marcia Nuziale'],
        ['6', '4A/5d', 'Tritono', 'Maria (West Side Story)'],
        ['7', '5G', '5ª giusta', 'Star Wars'],
        ['8', '6m', '6ª minore', 'Love Story'],
        ['9', '6M', '6ª maggiore', 'My Bonnie'],
        ['10', '7m', '7ª minore', 'Star Trek'],
        ['11', '7M', '7ª maggiore', 'Take On Me'],
        ['12', '8G', '8ª giusta', 'Over the Rainbow'],
      ],
    },
  },
  {
    id: 'triadi',
    order: 6,
    title: 'Le Triadi',
    shortTitle: 'Triadi',
    subtitle: 'Accordi a tre suoni (Fondamentale, 3ª, 5ª): Maggiori, Minori, Aumentate e Diminuite.',
    estimatedMinutes: 9,
    accentHue: 'indigo',
    summary:
      'La triade è l’accordo fondamentale dell’armonia tonale, costruito sovrapponendo due intervalli di terza sopra una nota fondamentale. Combinando terze maggiori e minori nascono esattamente 4 qualità di triade.',
    earTrainingFocus: 'Distinguere a orecchio triadi Maggiori, Minori, Aumentate e Diminuite sia arpeggiate sia in blocco armonico.',
    sections: [
      {
        heading: 'Le quattro architetture della triade',
        body: 'La terza determina se l’accordo suona maggiore o minore, mentre la quinta stabilisce stabilità (5ª giusta) oppure tensione (5ª aumentata o diminuita).',
        formula: 'Mag: 0-4-7 · Min: 0-3-7 · Aum: 0-4-8 · Dim: 0-3-6',
        interactiveExample: {
          label: 'Ascolta la Triade di Do Maggiore (C – E – G)',
          caption: 'Fondamentale C4 + 3ª maggiore E4 + 5ª giusta G4',
          audioPrompt: {
            kind: 'chord',
            midiNotes: [60, 64, 67],
            playbackStyle: 'arpeggio',
          },
          highlightMidi: [60, 64, 67],
        },
      },
      {
        heading: 'Riconoscimento rapido su tastiera e spartito',
        body: 'Parti sempre dalla triade maggiore (4 + 3 semitoni): abbassa la 3ª di un semitono per avere la Minore; abbassa anche la 5ª per la Diminuita; alza invece la 5ª della Maggiore per ottenere l’Aumentata.',
        keyPoints: [
          'Maggiore (C): 3M + 3m → C, E, G.',
          'Minore (Cm): 3m + 3M → C, Eb, G.',
          'Aumentata (C+): 3M + 3M → C, E, G# (divide l’ottava in 3 parti uguali).',
          'Diminuita (C°): 3m + 3m → C, Eb, Gb (contiene un tritono tra fondamentale e 5ª).',
        ],
      },
    ],
    quickReference: {
      headers: ['Qualità', 'Sigla', 'Semitoni', 'Esempio su C'],
      rows: [
        ['Maggiore', 'C', '0 – 4 – 7', 'C – E – G'],
        ['Minore', 'Cm', '0 – 3 – 7', 'C – Eb – G'],
        ['Aumentata', 'C+', '0 – 4 – 8', 'C – E – G#'],
        ['Diminuita', 'C°', '0 – 3 – 6', 'C – Eb – Gb'],
      ],
    },
  },
  {
    id: 'rivolti-triadi',
    order: 7,
    title: 'Rivolti delle Triadi',
    shortTitle: 'Rivolti',
    subtitle: 'Stato fondamentale, 1° rivolto (3ª al basso) e 2° rivolto (5ª al basso) per collegamenti fluidi.',
    estimatedMinutes: 8,
    accentHue: 'plum',
    summary:
      'Rivolgere una triade significa cambiare la nota più grave (il basso) mantenendo le stesse tre note dell’accordo. I rivolti permettono una condotta delle voci lineare e sigle slash come C/E e C/G.',
    earTrainingFocus: 'Distinguere all’ascolto la stabilità dello stato fondamentale rispetto al 1° rivolto (più morbido) e al 2° rivolto (più sospeso).',
    sections: [
      {
        heading: 'Stato fondamentale, 1° rivolto e 2° rivolto',
        body: 'In una triade a 3 suoni esistono 3 posizioni: stato fondamentale (Fondamentale al basso), 1° rivolto o accordo di sesta (3ª al basso, es. C/E = E–G–C) e 2° rivolto o quarta e sesta (5ª al basso, es. C/G = G–C–E).',
        formula: 'Fondamentale: 1-3-5 · 1° Rivolto (6): 3-5-1 · 2° Rivolto (6/4): 5-1-3',
        interactiveExample: {
          label: 'Ascolta C Maggiore in 1° rivolto (E4 – G4 – C5)',
          caption: 'Stesse note di Do maggiore ma con la 3ª (Mi) al basso: C/E',
          audioPrompt: {
            kind: 'chord',
            midiNotes: [64, 67, 72],
            playbackStyle: 'arpeggio',
          },
          highlightMidi: [64, 67, 72],
        },
      },
      {
        heading: 'Come riconoscere subito il rivolto sulla tastiera',
        body: 'Osserva dove si trova l’intervallo di 4ª giusta (5 semitoni): in stato fondamentale non c’è nessuna 4ª tra note adiacenti; nel 1° rivolto la 4ª è in alto (tra 5ª e tonica); nel 2° rivolto la 4ª è in basso (tra 5ª e tonica).',
        keyPoints: [
          'La nota al basso determina sempre il rivolto (non l’ordine delle voci superiori).',
          'Notazione moderna "slash": C/E = C in 1° rivolto, C/G = C in 2° rivolto.',
          'Il 2° rivolto crea tensione cadenzale che spesso risolve sulla dominante.',
        ],
      },
    ],
    quickReference: {
      headers: ['Posizione', 'Nota al basso', 'Sigla su C', 'Note dal basso'],
      rows: [
        ['Stato fondamentale', 'Fondamentale (1ª)', 'C', 'C – E – G'],
        ['1° Rivolto (6)', 'Terza (3ª)', 'C/E', 'E – G – C'],
        ['2° Rivolto (6/4)', 'Quinta (5ª)', 'C/G', 'G – C – E'],
        ['1° Rivolto minore (6)', 'Terza minore (b3)', 'Am/C', 'C – E – A'],
        ['2° Rivolto minore (6/4)', 'Quinta (5ª)', 'Am/E', 'E – A – C'],
      ],
    },
  },
  {
    id: 'accordi-settima',
    order: 8,
    title: 'Accordi di Settima e Circolo delle Quinte',
    shortTitle: 'Settime & Quinte',
    subtitle: 'Quadriadi Maj7, 7, m7, m7b5 e °7, tensione armonica e orientamento nel Circolo delle Quinte.',
    estimatedMinutes: 10,
    accentHue: 'indigo',
    summary:
      'Aggiungendo un’ulteriore terza sopra la quinta di una triade nascono gli accordi di settima (quadriadi), essenziali nel jazz, pop e musica classica. Il Circolo delle Quinte organizza tutte le tonalità e le cadenze V7 → I.',
    earTrainingFocus: 'Riconoscere il colore timbrico di Maj7, Dominante 7, Minore 7, Semidiminuito e Diminuito 7 in arpeggio e blocco armonico.',
    sections: [
      {
        heading: 'Le cinque famiglie di accordi di settima',
        body: 'Combinando la qualità della triade (Maggiore, Minore, Diminuita) con il tipo di settima (Maggiore = 11 ST, Minore = 10 ST, Diminuita = 9 ST) si ottengono le 5 quadriadi fondamentali.',
        formula: 'Maj7: 0-4-7-11 · 7: 0-4-7-10 · m7: 0-3-7-10 · m7b5: 0-3-6-10 · °7: 0-3-6-9',
        interactiveExample: {
          label: 'Ascolta Do Settima Maggiore (Cmaj7: C–E–G–B)',
          caption: 'Triade di Do maggiore + 7ª maggiore Si (11 semitoni dalla tonica)',
          audioPrompt: {
            kind: 'chord',
            midiNotes: [60, 64, 67, 71],
            playbackStyle: 'arpeggio',
          },
          highlightMidi: [60, 64, 67, 71],
        },
      },
      {
        heading: 'Circolo delle Quinte e cadenza V7 → I',
        body: 'Muovendosi in senso orario sul Circolo delle Quinte (C → G → D → A → E → B) si sale di quinta giusta aggiungendo un diesis; in senso antiorario (C → F → Bb → Eb → Ab) si scende di quinta (o sale di quarta) aggiungendo un bemolle. L’accordo di settima di dominante (V7) contiene un tritono interno tra 3ª e 7ª che spinge naturalmente a risolvere sulla tonica (I).',
        keyPoints: [
          'G7 (G–B–D–F) risolve naturalmente su C (o Cmaj7): B sale a C, F scende a E.',
          'Il tritono tra 3ª e b7 rende l’accordo di dominante il motore dell’armonia tonale.',
          'In una scala maggiore gli accordi di settima diatonici sono: Imaj7, IIm7, IIIm7, IVmaj7, V7, VIm7, VIIm7b5.',
        ],
      },
    ],
    quickReference: {
      headers: ['Accordo', 'Sigla', 'Formula semitoni', 'Esempio su C'],
      rows: [
        ['Settima Maggiore', 'Cmaj7', '0 – 4 – 7 – 11', 'C – E – G – B'],
        ['Settima di Dominante', 'C7', '0 – 4 – 7 – 10', 'C – E – G – Bb'],
        ['Minore Settima', 'Cm7', '0 – 3 – 7 – 10', 'C – Eb – G – Bb'],
        ['Semidiminuito', 'Cm7b5', '0 – 3 – 6 – 10', 'C – Eb – Gb – Bb'],
        ['Settima Diminuita', 'C°7', '0 – 3 – 6 – 9', 'C – Eb – Gb – Bbb'],
      ],
    },
  },
];

export function getLessonById(id: TopicId): TopicLesson {
  return CURRICULUM_LESSONS.find((l) => l.id === id) ?? CURRICULUM_LESSONS[0];
}
