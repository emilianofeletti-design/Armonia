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

export interface ModeDefinition {
  id: string;
  degreeRoman: string;
  name: string;
  parentSystem: 'major' | 'melodic-minor' | 'harmonic-minor';
  semitones: number[];
  chordSymbolOnC: string;
  chordQualityLabel: string;
  characteristicNote: string;
  difficulty: 1 | 2 | 3;
}

export const MAJOR_MODES: ModeDefinition[] = [
  {
    id: 'ionico',
    degreeRoman: 'I',
    name: 'Ionico (Maggiore)',
    parentSystem: 'major',
    semitones: [0, 2, 4, 5, 7, 9, 11, 12],
    chordSymbolOnC: 'Cmaj7',
    chordQualityLabel: 'Maj7 (I)',
    characteristicNote: '4ª giusta e 7ª maggiore (tono di riposo)',
    difficulty: 1,
  },
  {
    id: 'dorico',
    degreeRoman: 'II',
    name: 'Dorico',
    parentSystem: 'major',
    semitones: [0, 2, 3, 5, 7, 9, 10, 12],
    chordSymbolOnC: 'Dm7',
    chordQualityLabel: 'm7 (II)',
    characteristicNote: '6ª maggiore (13) su triade minore (b3, 6M, b7)',
    difficulty: 1,
  },
  {
    id: 'frigio',
    degreeRoman: 'III',
    name: 'Frigio',
    parentSystem: 'major',
    semitones: [0, 1, 3, 5, 7, 8, 10, 12],
    chordSymbolOnC: 'Em7',
    chordQualityLabel: 'm7 (III)',
    characteristicNote: '2ª minore (b9) subito sopra la tonica',
    difficulty: 2,
  },
  {
    id: 'lidio',
    degreeRoman: 'IV',
    name: 'Lidio',
    parentSystem: 'major',
    semitones: [0, 2, 4, 6, 7, 9, 11, 12],
    chordSymbolOnC: 'Fmaj7',
    chordQualityLabel: 'Maj7 (#11) (IV)',
    characteristicNote: '4ª eccedente (#11 / #4) su base maggiore',
    difficulty: 1,
  },
  {
    id: 'misolidio',
    degreeRoman: 'V',
    name: 'Misolidio',
    parentSystem: 'major',
    semitones: [0, 2, 4, 5, 7, 9, 10, 12],
    chordSymbolOnC: 'G7',
    chordQualityLabel: '7 Dominante (V)',
    characteristicNote: '7ª minore (b7) con 3ª maggiore (suono blues/dominante)',
    difficulty: 1,
  },
  {
    id: 'eolio',
    degreeRoman: 'VI',
    name: 'Eolio (Minore Naturale)',
    parentSystem: 'major',
    semitones: [0, 2, 3, 5, 7, 8, 10, 12],
    chordSymbolOnC: 'Am7',
    chordQualityLabel: 'm7 (VI)',
    characteristicNote: '6ª minore (b6) insieme a b3 e b7',
    difficulty: 2,
  },
  {
    id: 'locrio',
    degreeRoman: 'VII',
    name: 'Locrio',
    parentSystem: 'major',
    semitones: [0, 1, 3, 5, 6, 8, 10, 12],
    chordSymbolOnC: 'Bm7b5',
    chordQualityLabel: 'm7b5 Semidiminuito (VII)',
    characteristicNote: '5ª diminuita (b5) e 2ª minore (b2)',
    difficulty: 3,
  },
];

export const MINOR_MODES: ModeDefinition[] = [
  {
    id: 'minore-melodico-i',
    degreeRoman: 'I (Mel)',
    name: 'Minore Melodico (Ipoionico)',
    parentSystem: 'melodic-minor',
    semitones: [0, 2, 3, 5, 7, 9, 11, 12],
    chordSymbolOnC: 'Cm(maj7)',
    chordQualityLabel: 'm(maj7) · Minore tonica',
    characteristicNote: '3ª minore con 6ª maggiore e 7ª maggiore',
    difficulty: 1,
  },
  {
    id: 'dorico-b2',
    degreeRoman: 'II (Mel)',
    name: 'Dorico b2 (Frigio #6)',
    parentSystem: 'melodic-minor',
    semitones: [0, 1, 3, 5, 7, 9, 10, 12],
    chordSymbolOnC: 'Dm7sus(b9)',
    chordQualityLabel: 'm7 / 7sus(b9)',
    characteristicNote: '2ª minore (b2) combinata con 6ª maggiore',
    difficulty: 3,
  },
  {
    id: 'lidio-aumentato',
    degreeRoman: 'III (Mel)',
    name: 'Lidio Aumentato (#5)',
    parentSystem: 'melodic-minor',
    semitones: [0, 2, 4, 6, 8, 9, 11, 12],
    chordSymbolOnC: 'Ebmaj7#5',
    chordQualityLabel: 'maj7#5',
    characteristicNote: '4ª eccedente (#4) e 5ª aumentata (#5)',
    difficulty: 2,
  },
  {
    id: 'lidio-dominante',
    degreeRoman: 'IV (Mel)',
    name: 'Lidio Dominante (Lidio b7)',
    parentSystem: 'melodic-minor',
    semitones: [0, 2, 4, 6, 7, 9, 10, 12],
    chordSymbolOnC: 'F7#11',
    chordQualityLabel: '7(#11) Dominante non risolutiva',
    characteristicNote: '4ª eccedente (#11) + 7ª minore (b7)',
    difficulty: 1,
  },
  {
    id: 'misolidio-b13',
    degreeRoman: 'V (Mel)',
    name: 'Misolidio b13 (Indù)',
    parentSystem: 'melodic-minor',
    semitones: [0, 2, 4, 5, 7, 8, 10, 12],
    chordSymbolOnC: 'G7(b13)',
    chordQualityLabel: '7(b13)',
    characteristicNote: '3ª maggiore, 6ª minore (b13) e 7ª minore',
    difficulty: 2,
  },
  {
    id: 'locrio-nat2',
    degreeRoman: 'VI (Mel)',
    name: 'Locrio #2 (Eolio b5)',
    parentSystem: 'melodic-minor',
    semitones: [0, 2, 3, 5, 6, 8, 10, 12],
    chordSymbolOnC: 'Am7b5(9)',
    chordQualityLabel: 'm7b5 (con 9ª naturale)',
    characteristicNote: '9ª naturale (#2) sul semidiminuito',
    difficulty: 2,
  },
  {
    id: 'superlocrio-alterata',
    degreeRoman: 'VII (Mel)',
    name: 'Superlocrio / Scala Alterata',
    parentSystem: 'melodic-minor',
    semitones: [0, 1, 3, 4, 6, 8, 10, 12],
    chordSymbolOnC: 'B7alt (G7alt)',
    chordQualityLabel: '7alt (b9, #9, #11, b13)',
    characteristicNote: 'Tutte le estensioni alterate sulla dominante V7alt',
    difficulty: 1,
  },
  {
    id: 'frigio-dominante',
    degreeRoman: 'V (Arm)',
    name: 'Frigio Dominante (Spagnola / V Arm)',
    parentSystem: 'harmonic-minor',
    semitones: [0, 1, 4, 5, 7, 8, 10, 12],
    chordSymbolOnC: 'E7(b9,b13)',
    chordQualityLabel: 'V7(b9) in minore',
    characteristicNote: 'Seconda aumentata tra b2 e 3ª maggiore su V7 di minore',
    difficulty: 1,
  },
];

export interface ChordProgressionDef {
  id: string;
  tonalityType: 'major' | 'minor';
  romans: string;
  displayName: string;
  functionPattern: string;
  exampleInCOrAm: string;
  chordOffsets: number[][]; // semitone offsets relative to tonic MIDI
  difficulty: 1 | 2 | 3;
}

export const CHORD_PROGRESSIONS: ChordProgressionDef[] = [
  {
    id: 'maj_1_4_5_1',
    tonalityType: 'major',
    romans: 'I – IV – V – I',
    displayName: 'Cadenza Completa Classica (I – IV – V – I)',
    functionPattern: 'Tonica → Sottodominante → Dominante → Tonica',
    exampleInCOrAm: 'C – F – G – C',
    chordOffsets: [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
      [0, 4, 7],
    ],
    difficulty: 1,
  },
  {
    id: 'maj_2_5_1',
    tonalityType: 'major',
    romans: 'IIm – V – I',
    displayName: 'Cadenza Jazz / Moderna (II – V – I)',
    functionPattern: 'Sottodominante (II) → Dominante (V) → Tonica (I)',
    exampleInCOrAm: 'Dm – G – C (o Dm7 – G7 – Cmaj7)',
    chordOffsets: [
      [2, 5, 9],
      [7, 11, 14],
      [0, 4, 7],
    ],
    difficulty: 1,
  },
  {
    id: 'maj_1_5_6_4',
    tonalityType: 'major',
    romans: 'I – V – VIm – IV',
    displayName: 'Giro Pop Universale (I – V – VIm – IV)',
    functionPattern: 'Tonica → Dominante → Relativa Minore → Sottodominante',
    exampleInCOrAm: 'C – G – Am – F',
    chordOffsets: [
      [0, 4, 7],
      [7, 11, 14],
      [9, 12, 16],
      [5, 9, 12],
    ],
    difficulty: 1,
  },
  {
    id: 'maj_1_6_4_5',
    tonalityType: 'major',
    romans: 'I – VIm – IV – V',
    displayName: 'Giro Armonico degli Anni ’50 (I – VIm – IV – V)',
    functionPattern: 'Tonica → VI → IV → Dominante V',
    exampleInCOrAm: 'C – Am – F – G',
    chordOffsets: [
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 14],
    ],
    difficulty: 2,
  },
  {
    id: 'min_1_4_5_1',
    tonalityType: 'minor',
    romans: 'i – iv – v – i',
    displayName: 'Giro Minore Naturale Base (i – iv – v – i)',
    functionPattern: 'Tonica minore → Sottodominante minore → Dominante naturale → Tonica',
    exampleInCOrAm: 'Am – Dm – Em – Am',
    chordOffsets: [
      [0, 3, 7],
      [5, 8, 12],
      [7, 10, 14],
      [0, 3, 7],
    ],
    difficulty: 1,
  },
  {
    id: 'min_1_6_7_1',
    tonalityType: 'minor',
    romans: 'i – VI – VII – i',
    displayName: 'Cadenza Eolica / Epica (i – VI – VII – i)',
    functionPattern: 'Tonica minore → bVI maggiore → bVII maggiore → Tonica',
    exampleInCOrAm: 'Am – F – G – Am',
    chordOffsets: [
      [0, 3, 7],
      [8, 12, 15],
      [10, 14, 17],
      [0, 3, 7],
    ],
    difficulty: 1,
  },
  {
    id: 'min_1_6_3_7',
    tonalityType: 'minor',
    romans: 'i – VI – III – VII',
    displayName: 'Progressione Minore Moderna (i – VI – III – VII)',
    functionPattern: 'Tonica → bVI → Relativa Maggiore III → bVII',
    exampleInCOrAm: 'Am – F – C – G',
    chordOffsets: [
      [0, 3, 7],
      [8, 12, 15],
      [3, 7, 10],
      [10, 14, 17],
    ],
    difficulty: 2,
  },
  {
    id: 'min_1_7_6_5',
    tonalityType: 'minor',
    romans: 'i – VII – VI – v',
    displayName: 'Cadenza Andalusa Discendente (i – VII – VI – v)',
    functionPattern: 'Basso diatonico discendente naturale (1 → b7 → b6 → 5)',
    exampleInCOrAm: 'Am – G – F – Em',
    chordOffsets: [
      [0, 3, 7],
      [10, 14, 17],
      [8, 12, 15],
      [7, 10, 14],
    ],
    difficulty: 3,
  },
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
  'scale-minori-arm-mel',
  'modi-maggiori',
  'modi-minori',
  'progressioni-armoniche',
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
  {
    id: 'scale-minori-arm-mel',
    order: 9,
    title: 'Scale Minori Armonica e Melodica',
    shortTitle: 'Min. Arm. & Mel.',
    subtitle: 'Sensibile al 7° grado nella minore armonica e innalzamento del 6° e 7° grado nella minore melodica.',
    estimatedMinutes: 10,
    accentHue: 'plum',
    summary:
      'Per creare una vera cadenza dominante V7 → i in tonalità minore, la scala minore armonica innalza il 7° grado (sensibile), mentre la scala minore melodica innalza anche il 6° grado per eliminare il salto di seconda aumentata.',
    earTrainingFocus: 'Distinguere a orecchio Minore Naturale (b6, b7), Minore Armonica (b6, 7M — suono esotico/classico) e Minore Melodica (6M, 7M — suono jazzistico fluido).',
    sections: [
      {
        heading: 'La Scala Minore Armonica (gradi: 1, 2, b3, 4, 5, b6, 7)',
        body: 'Nasce alzando di un semitono il 7° grado della minore naturale per ottenere un’autentica sensibile che risolve sulla tonica e rendere maggiore l’accordo sul V grado (V7). Tra il 6° grado (b6) e il 7° grado (7) si crea un salto caratteristico di 3 semitoni (2ª aumentata).',
        formula: 'Minore Armonica: T — S — T — T — S — 1T½ — S   (Semitoni: 0, 2, 3, 5, 7, 8, 11, 12)',
        interactiveExample: {
          label: 'Ascolta La Minore Armonica (A – B – C – D – E – F – G# – A)',
          caption: 'Nota la distanza drammatica di 3 semitoni tra F (b6) e G# (7ª maggiore)',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [57, 59, 60, 62, 64, 65, 68, 69],
            playbackStyle: 'melodic-up',
            tempoBpm: 112,
          },
          highlightMidi: [57, 59, 60, 62, 64, 65, 68],
        },
      },
      {
        heading: 'La Scala Minore Melodica (gradi: 1, 2, b3, 4, 5, 6, 7)',
        body: 'Innalzando anche il 6° grado si elimina la seconda aumentata: i primi cinque gradi restano minori (1–2–b3–4–5), mentre la parte alta diventa identica alla scala maggiore (5–6–7–8). Nella musica jazz e moderna si usa la stessa forma ascendente sia a salire sia a scendere.',
        formula: 'Minore Melodica (Jazz): T — S — T — T — T — T — S   (Semitoni: 0, 2, 3, 5, 7, 9, 11, 12)',
        keyPoints: [
          'Minore Naturale (1, 2, b3, 4, 5, b6, b7): nessuna sensibile, V grado minore.',
          'Minore Armonica (1, 2, b3, 4, 5, b6, 7): V7 dominante forte, accordo tonica m(maj7).',
          'Minore Melodica (1, 2, b3, 4, 5, 6, 7): IV grado dominante (IV7), nessuna seconda aumentata.',
        ],
      },
    ],
    quickReference: {
      headers: ['Scala Minore', 'Gradi caratteristici', 'Esempio in La (A)', 'Accordo sul V grado'],
      rows: [
        ['Naturale (Eolia)', '1 · 2 · b3 · 4 · 5 · b6 · b7', 'A B C D E F G', 'Em7 (v)'],
        ['Armonica', '1 · 2 · b3 · 4 · 5 · b6 · 7', 'A B C D E F G#', 'E7(b9) (V7)'],
        ['Melodica (asc.)', '1 · 2 · b3 · 4 · 5 · 6 · 7', 'A B C D E F# G#', 'E7 (V7)'],
        ['Confronto su C (Do)', 'Arm: Ab, B · Mel: A, B', 'Cm(Arm): C D Eb F G Ab B', 'G7(b9) / G7'],
      ],
    },
  },
  {
    id: 'modi-maggiori',
    order: 10,
    title: 'Modi della Scala Maggiore & Armonizzazione',
    shortTitle: 'Modi Maggiori',
    subtitle: 'I 7 modi diatonici (Ionico–Locrio), armonizzazione a 4 voci e relazione scala–accordo.',
    estimatedMinutes: 12,
    accentHue: 'indigo',
    summary:
      'Suonando le stesse note di una scala maggiore a partire da ciascuno dei 7 gradi si ottengono i 7 modi diatonici. Sovrapponendo terze sui gradi della scala nascono i 7 accordi armonizzati e la relativa scelta improvvisativa scala–accordo.',
    earTrainingFocus: 'Riconoscere all’ascolto la nota caratteristica dei modi principali: Ionico, Dorico (6M), Frigio (b2), Lidio (#4), Misolidio (b7) e Locrio (b5).',
    sections: [
      {
        heading: 'Armonizzazione della Scala Maggiore a quadriadi',
        body: 'Costruendo un accordo di settima su ogni grado della scala di Do Maggiore (solo note bianche) otteniamo la sequenza universale valida in ogni tonalità maggiore: Imaj7 – IIm7 – IIIm7 – IVmaj7 – V7 – VIm7 – VIIm7b5.',
        formula: 'I maj7 (Ionico) · II m7 (Dorico) · III m7 (Frigio) · IV maj7 (Lidio) · V 7 (Misolidio) · VI m7 (Eolio) · VII m7b5 (Locrio)',
        interactiveExample: {
          label: 'Ascolta il Modo Dorico su Re (D – E – F – G – A – B – C – D)',
          caption: 'Stesse note di Do Maggiore ma con centro tonale D (Dm7): nota la 6ª maggiore B',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [62, 64, 65, 67, 69, 71, 72, 74],
            playbackStyle: 'melodic-up',
            tempoBpm: 118,
          },
          highlightMidi: [62, 64, 65, 67, 69, 71, 72],
        },
      },
      {
        heading: 'Relazione Scala–Accordo e nota caratteristica',
        body: 'Ogni modo è definito rispetto alla scala maggiore o minore parallela dalla sua “nota caratteristica” (avoid/color note) che determina esattamente su quale accordo suona al meglio in improvvisazione e arrangiamento.',
        keyPoints: [
          'Modi di colore Maggiore: Ionico (naturale), Lidio (#4 → su IVmaj7), Misolidio (b7 → su V7).',
          'Modi di colore Minore: Dorico (6M → su IIm7), Frigio (b2 → su IIIm7), Eolio (b6 → su VIm7).',
          'Unico modo Semidiminuito: Locrio (b2, b5 → su VIIm7b5).',
        ],
      },
    ],
    quickReference: {
      headers: ['Grado & Modo', 'Accordo su C', 'Nota caratteristica', 'Formula semitoni'],
      rows: [
        ['I · Ionico', 'Cmaj7', '4G / 7M (stabile)', '0–2–4–5–7–9–11'],
        ['II · Dorico', 'Dm7 (D Dorico)', '6ª maggiore (13)', '0–2–3–5–7–9–10'],
        ['III · Frigio', 'Em7 (E Frigio)', '2ª minore (b9)', '0–1–3–5–7–8–10'],
        ['IV · Lidio', 'Fmaj7 (F Lidio)', '4ª eccedente (#11)', '0–2–4–6–7–9–11'],
        ['V · Misolidio', 'G7 (G Misolidio)', '7ª minore (b7)', '0–2–4–5–7–9–10'],
        ['VI · Eolio', 'Am7 (A Eolio)', '6ª minore (b6)', '0–2–3–5–7–8–10'],
        ['VII · Locrio', 'Bm7b5 (B Locrio)', '5ª diminuita (b5)', '0–1–3–5–6–8–10'],
      ],
    },
  },
  {
    id: 'modi-minori',
    order: 11,
    title: 'Modi delle Scale Minori & Armonizzazione',
    shortTitle: 'Modi Minori',
    subtitle: 'I modi della Minore Melodica e Armonica (Lidio Dominante, Alterata, Frigio Dominante, Locrio #2).',
    estimatedMinutes: 12,
    accentHue: 'plum',
    summary:
      'Armonizzando la scala Minore Melodica e la Minore Armonica nascono i modi essenziali del jazz moderno, del rock progressivo e del flamenco: Lidio Dominante, Superlocrio (Scala Alterata), Locrio #2 e Frigio Dominante.',
    earTrainingFocus: 'Riconoscere il colore di Minore Melodico (m/maj7), Lidio Dominante (7#11), Scala Alterata (7alt) e Frigio Dominante (V7b9 spagnolo).',
    sections: [
      {
        heading: 'Armonizzazione della Minore Melodica (Jazz Minor)',
        body: 'In Do Minore Melodica (C–D–Eb–F–G–A–B), ogni grado genera un accordo e un modo modernissimo: I m(maj7) (Minore Melodico), II m7sus(b9) (Dorico b2), III maj7#5 (Lidio Aumentato), IV 7#11 (Lidio Dominante), V 7b13 (Misolidio b13), VI m7b5 (Locrio #2) e VII 7alt (Superlocrio / Scala Alterata).',
        formula: 'Melodica: I m(maj7) · II m7(b9) · III maj7#5 · IV 7#11 · V 7b13 · VI m7b5(#2) · VII 7alt',
        interactiveExample: {
          label: 'Ascolta Lidio Dominante su C (C – D – E – F# – G – A – Bb – C)',
          caption: 'IV modo di G Minore Melodico: combina #4 (F#) e b7 (Bb) su accordi C7#11',
          audioPrompt: {
            kind: 'scale',
            midiNotes: [60, 62, 64, 66, 67, 69, 70, 72],
            playbackStyle: 'melodic-up',
            tempoBpm: 118,
          },
          highlightMidi: [60, 62, 64, 66, 67, 69, 70],
        },
      },
      {
        heading: 'Modi chiave della Minore Armonica e impiego armonico',
        body: 'Dalla Minore Armonica nasce il celebre V grado Frigio Dominante (1–b2–3–4–5–b6–b7), usato su accordi V7(b9) che risolvono in minore (es. E7b9 → Am), oltre all’accordo di tonica I m(maj7) e alla quadriade simmetrica VII°7 sul settimo grado.',
        keyPoints: [
          'Lidio Dominante (IV Melodica): su accordi di dominante sostitutivi o IV7 (#11).',
          'Superlocrio / Scala Alterata (VII Melodica): su V7alt con tensioni b9, #9, #11, b13.',
          'Locrio #2 (VI Melodica): miglior scelta su accordi semidiminuiti IIm7b5 grazie alla 9ª naturale.',
          'Frigio Dominante (V Armonica): V7(b9, b13) in cadenza verso accordo minore.',
        ],
      },
    ],
    quickReference: {
      headers: ['Modo', 'Scala madre', 'Accordo associato', 'Note caratteristiche'],
      rows: [
        ['Minore Melodico (I)', 'Minore Melodica', 'Cm(maj7)', 'b3, 6M, 7M'],
        ['Lidio Aumentato (III)', 'Minore Melodica', 'Ebmaj7#5', '#4, #5, 7M'],
        ['Lidio Dominante (IV)', 'Minore Melodica', 'F7#11 / C7#11', '3M, #4 (#11), b7'],
        ['Locrio #2 (VI)', 'Minore Melodica', 'Am7b5(9)', '2M (9), b3, b5, b7'],
        ['Superlocrio / Alterata (VII)', 'Minore Melodica', 'B7alt / G7alt', 'b9, #9, #11, b13'],
        ['Frigio Dominante (V)', 'Minore Armonica', 'E7(b9, b13)', 'b2, 3M, b6, b7'],
      ],
    },
  },
  {
    id: 'progressioni-armoniche',
    order: 12,
    title: 'Progressioni Armoniche (Maggiore & Minore Naturale)',
    shortTitle: 'Progressioni',
    subtitle: 'Funzioni tonali (T, S, D), cadenze classiche e giri moderni I–V–VIm–IV, II–V–I, i–VI–VII–i.',
    estimatedMinutes: 11,
    accentHue: 'indigo',
    summary:
      'Le progressioni armoniche uniscono gli accordi di una tonalità secondo tre funzioni: Tonica (riposo: I, VI), Sottodominante (movimento: IV, II) e Dominante (tensione verso casa: V, VII). Qui consolidi l’analisi romana e l’orecchio armonico su intere sequenze di accordi.',
    earTrainingFocus: 'Riconoscere a orecchio intere progressioni armoniche in Maggiore (I–IV–V–I, II–V–I, I–V–VIm–IV, I–VIm–IV–V) e in Minore Naturale (i–iv–v–i, i–VI–VII–i, i–VI–III–VII).',
    sections: [
      {
        heading: 'Le tre funzioni armoniche e le cadenze in Maggiore',
        body: 'In tonalità maggiore gli accordi I, IIIm e VIm svolgono funzione di Tonica (stabilità); IV e IIm preparano il moto (Sottodominante); V e VII° generano tensione risolutiva (Dominante). Combinandoli nascono cadenze come I–IV–V–I, II–V–I e i giri pop I–V–VIm–IV e I–VIm–IV–V.',
        formula: 'Tonica (I · VIm)  →  Sottodominante (IV · IIm)  →  Dominante (V · VII°)  →  Tonica (I)',
        interactiveExample: {
          label: 'Ascolta la progressione I – V – VIm – IV in Do (C – G – Am – F)',
          caption: 'Quattro accordi concatenati: ascolta l’alternanza tra stabilità, slancio e distensione',
          audioPrompt: {
            kind: 'chord',
            midiNotes: [60, 64, 67],
            chordSequence: [
              [60, 64, 67],
              [55, 59, 62],
              [57, 60, 64],
              [53, 57, 60],
            ],
            playbackStyle: 'harmonic',
            tempoBpm: 72,
          },
          highlightMidi: [60, 64, 67],
        },
      },
      {
        heading: 'Giri tipici nella Scala Minore Naturale (i – iv – v · i – VI – VII)',
        body: 'Nella scala minore naturale tutti gli accordi derivano dal modo Eolio senza alterare il VII grado: abbiamo quindi tonica i (Am), sottodominante iv (Dm), dominante naturale minore v (Em), oltre ai potentissimi gradi maggiori bIII (C), bVI (F) e bVII (G) tipici di pop, rock e colonne sonore.',
        keyPoints: [
          'i – iv – v – i (Am – Dm – Em – Am): cadenza naturale interamente con accordi minori.',
          'i – VI – VII – i (Am – F – G – Am): cadenza eolica energica verso la tonica minore.',
          'i – VI – III – VII (Am – F – C – G): uno dei giri minori più usati nella musica moderna.',
          'i – VII – VI – v (Am – G – F – Em): basso discendente diatonico (cadenza andalusa).',
        ],
      },
    ],
    quickReference: {
      headers: ['Progressione', 'Tonalità', 'Esempio (C / Am)', 'Funzione / Carattere'],
      rows: [
        ['I – IV – V – I', 'Maggiore', 'C – F – G – C', 'Cadenza completa T → S → D → T'],
        ['IIm – V – I', 'Maggiore', 'Dm – G – C', 'Cadenza jazz / pop risolutiva'],
        ['I – V – VIm – IV', 'Maggiore', 'C – G – Am – F', 'Giro pop a 4 accordi'],
        ['i – iv – v – i', 'Minore Naturale', 'Am – Dm – Em – Am', 'Giro minore naturale di base'],
        ['i – VI – VII – i', 'Minore Naturale', 'Am – F – G – Am', 'Cadenza eolica / rock epica'],
        ['i – VI – III – VII', 'Minore Naturale', 'Am – F – C – G', 'Progressione minore moderna'],
      ],
    },
  },
];

export function getLessonById(id: TopicId): TopicLesson {
  return CURRICULUM_LESSONS.find((l) => l.id === id) ?? CURRICULUM_LESSONS[0];
}
