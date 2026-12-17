import { createSeededRng } from './learningEngine';
import { CHROMATIC_NOTES } from './musicData';
import type { MasterySeal } from './types';
import type {
  BeatEvaluationStatus,
  CapturedPerformanceEvent,
  CapturedPitchFrame,
  EvaluatedBeatResult,
  ExpectedBeatEvent,
  MelodicSectionDef,
  MelodicSectionId,
  MelodicVoiceOctaveShift,
  SectionSkipExamQualification,
  SolfeggioCourseType,
  SolfeggioEvaluationResult,
  SolfeggioExercise,
  SolfeggioFigureDuration,
  SolfeggioInputMode,
  SolfeggioMasteryQualification,
  SolfeggioModuleDef,
  SolfeggioModuleId,
  SolfeggioModuleMastery,
  SolfeggioModuleProgression,
  SolfeggioSectionDef,
  SolfeggioSectionId,
  TimeSignatureSpec,
} from './solfeggioTypes';

export const TICKS_PER_QUARTER = 960;

export const SOLFEGGIO_MODULES: SolfeggioModuleDef[] = [
  // ── 01. PERCORSO RITMICO (14 Livelli in 5 Sezioni Didattiche) ─────────────
  // SEZIONE A — Pulsazione & Suddivisione Binaria (R1–R3)
  {
    id: 'ritmico-1',
    courseType: 'rhythmic',
    sectionId: 'A',
    order: 1,
    code: 'R1',
    title: 'Pulsazione & Valori Interi',
    subtitle: 'Semiminime, minime e semibrevi stabili in 4/4',
    description:
      'Interiorizza la pulsazione regolare in 4/4 su valori interi da 1, 2 e 4 tempi senza pause impreviste, costruendo un appoggio costante sul battere.',
    focusSummary: '4/4 · Semiminime, minime e semibrevi sul battere',
    didacticGoal: 'Stabilità della pulsazione regolare su valori interi (1, 2 e 4 tempi)',
    defaultBars: 4,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 108,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: null,
    unlockMinAccuracyPct: 0,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 999,
    unlockRequiredPasses: 0,
    unlockMinBpm: 64,
  },
  {
    id: 'ritmico-2',
    courseType: 'rhythmic',
    sectionId: 'A',
    order: 2,
    code: 'R2',
    title: 'Pause & Tempi Semplici',
    subtitle: 'Pause di semiminima e minima in 2/4, 3/4 e 4/4',
    description:
      'Gestisci il silenzio misurato con pause di quarto e di metà adattando gli accenti principali ai metri binari (2/4, 4/4) e ternario semplice (3/4).',
    focusSummary: '2/4, 3/4, 4/4 · Pause di quarto/metà e accenti metrici',
    didacticGoal: 'Controllo del silenzio misurato e cambio di accento tra 2/4, 3/4 e 4/4',
    defaultBars: 4,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 108,
    timeSignatures: [
      { numerator: 2, denominator: 4 },
      { numerator: 3, denominator: 4 },
      { numerator: 4, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-1',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 115,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'ritmico-3',
    courseType: 'rhythmic',
    sectionId: 'A',
    order: 3,
    code: 'R3',
    title: 'Suddivisione Binaria (Crome)',
    subtitle: 'Coppie regolari di ottavi sul battere in 2/4, 3/4 e 4/4',
    description:
      'Dividi ogni pulsazione in due crome perfettamente uguali (ta-ti) alternandole a semiminime, minime e pause di quarto senza accelerare.',
    focusSummary: '2/4, 3/4, 4/4 · Coppie di crome regolari in battere',
    didacticGoal: 'Precisione della suddivisione binaria (crome in battere) a tempo costante',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-2',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 115,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },

  // SEZIONE B — Contrattempo, Legature & Punto di Valore (R4–R6)
  {
    id: 'ritmico-4',
    courseType: 'rhythmic',
    sectionId: 'B',
    order: 4,
    code: 'R4',
    title: 'Contrattempo di Croma',
    subtitle: 'Pausa di croma sul battere e attacco preciso sul levare',
    description:
      'Allena l’attacco in levare (pausa di croma + croma) mantenendo saldo il battito interiore senza anticipare il colpo.',
    focusSummary: '2/4 & 4/4 · Pause di croma e attacchi in levare',
    didacticGoal: 'Stabilità dell’attacco in levare (contrattempo di croma)',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 110,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-3',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 110,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'ritmico-5',
    courseType: 'rhythmic',
    sectionId: 'B',
    order: 5,
    code: 'R5',
    title: 'Legature di Valore',
    subtitle: 'Legature interne alla misura e a cavallo di stanghetta',
    description:
      'Senti il battere senza ribatterlo: esercita legature tra tempi interni e legature a cavallo di battuta tra una misura e la successiva.',
    focusSummary: '3/4 & 4/4 · Legature interne e a cavallo di battuta',
    didacticGoal: 'Tenuta del suono sulle legature interne e oltre la stanghetta',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-4',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 108,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'ritmico-6',
    courseType: 'rhythmic',
    sectionId: 'B',
    order: 6,
    code: 'R6',
    title: 'Punto di Valore',
    subtitle: 'Minima puntata e cellula semiminima puntata + croma',
    description:
      'Domina il prolungamento del punto di valore, curando l’esatta collocazione della croma in levare dopo la semiminima puntata.',
    focusSummary: '3/4 & 4/4 · Minima puntata e semiminima puntata + croma',
    didacticGoal: 'Precisione della cellula semiminima puntata + croma in 3/4 e 4/4',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-5',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 105,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },

  // SEZIONE C — Suddivisione in Sedicesimi (R7–R9)
  {
    id: 'ritmico-7',
    courseType: 'rhythmic',
    sectionId: 'C',
    order: 7,
    code: 'R7',
    title: 'Semicrome: Quartine Regolari',
    subtitle: 'Quartine di 4 semicrome alternate a crome e quarti',
    description:
      'Sviluppa la suddivisione quaternaria regolare (ti-ri-ti-ri) passando con fluidità tra quarti, coppie di crome e quartine di semicrome.',
    focusSummary: '2/4 & 4/4 · Quartine regolari di semicrome',
    didacticGoal: 'Uniformità e controllo motorio della quartina di semicrome',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 68,
    minBpm: 48,
    maxBpm: 106,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-6',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 105,
    unlockRequiredPasses: 5,
    unlockMinBpm: 64,
  },
  {
    id: 'ritmico-8',
    courseType: 'rhythmic',
    sectionId: 'C',
    order: 8,
    code: 'R8',
    title: 'Cellule di Semicrome (Galoppi)',
    subtitle: 'Croma + 2 semicrome e 2 semicrome + croma',
    description:
      'Distingui con chiarezza il galoppo dritto (ottavo + due sedicesimi) dal galoppo inverso (due sedicesimi + ottavo) dentro la stessa frase.',
    focusSummary: '2/4 & 4/4 · Cellule 8+16+16 e 16+16+8 (galoppi)',
    didacticGoal: 'Articolazione netta delle figure croma+2 semicrome e 2 semicrome+croma',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 68,
    minBpm: 48,
    maxBpm: 106,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-7',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 100,
    unlockRequiredPasses: 5,
    unlockMinBpm: 64,
  },
  {
    id: 'ritmico-9',
    courseType: 'rhythmic',
    sectionId: 'C',
    order: 9,
    code: 'R9',
    title: 'Croma Puntata & Pause di 16°',
    subtitle: 'Ritmo puntato stretto (8. + 16) e pausa di semicroma',
    description:
      'Controlla lo scatto preciso della croma puntata seguita da semicroma senza trasformarla in terzina, insieme alla pausa di semicroma sul battere.',
    focusSummary: '2/4 & 4/4 · Croma puntata + semicroma e pause di 16°',
    didacticGoal: 'Esattezza del rapporto 3:1 (croma puntata + 16°) e pausa di semicroma',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 66,
    minBpm: 48,
    maxBpm: 104,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 2, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-8',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 100,
    unlockRequiredPasses: 5,
    unlockMinBpm: 64,
  },

  // SEZIONE D — Sincopi & Gruppi Irregolari (R10–R11)
  {
    id: 'ritmico-10',
    courseType: 'rhythmic',
    sectionId: 'D',
    order: 10,
    code: 'R10',
    title: 'Sincopi Regolari & Brevi',
    subtitle: 'Sincope breve (8–4–8), sincope larga (4–2–4) e legature',
    description:
      'Sposta l’accento sul tempo debole con sincopi brevi croma-semiminima-croma, sincopi larghe e legature sincopate sul levare.',
    focusSummary: '4/4 · Sincopi brevi (8-4-8), larghe (4-2-4) e legature',
    didacticGoal: 'Padronanza dello spostamento d’accento nelle sincopi brevi e larghe',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 114,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'ritmico-9',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 98,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'ritmico-11',
    courseType: 'rhythmic',
    sectionId: 'D',
    order: 11,
    code: 'R11',
    title: 'Terzine & Alternanza 2↔3',
    subtitle: 'Terzine di crome alternate direttamente a coppie di crome',
    description:
      'Passa senza esitazioni dalla suddivisione binaria (2 crome) a quella ternaria (terzina di crome) sullo stesso battito stabile.',
    focusSummary: '3/4 & 4/4 · Terzine di crome e cambio diretto binario↔ternario',
    didacticGoal: 'Cambio istantaneo tra suddivisione binaria e terzina a pulsazione fissa',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 52,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'ritmico-10',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 96,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },

  // SEZIONE E — Tempi Composti & Asimmetrici (R12–R14)
  {
    id: 'ritmico-12',
    courseType: 'rhythmic',
    sectionId: 'E',
    order: 12,
    code: 'R12',
    title: 'Tempo Composto 6/8',
    subtitle: 'Due movimenti ternari: terzine, quarto+croma e nera puntata',
    description:
      'Interiorizza la pulsazione ternaria del 6/8 (2 movimenti di semiminima puntata) alternando gruppi di 3 crome, quarto+croma, croma+quarto e pause.',
    focusSummary: '6/8 · 2 movimenti ternari, nera puntata, 4+8 e 8+4',
    didacticGoal: 'Fluenza metrica nel tempo composto binario (6/8)',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 76,
    minBpm: 54,
    maxBpm: 116,
    timeSignatures: [{ numerator: 6, denominator: 8 }],
    prerequisiteModuleId: 'ritmico-11',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 95,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },
  {
    id: 'ritmico-13',
    courseType: 'rhythmic',
    sectionId: 'E',
    order: 13,
    code: 'R13',
    title: 'Tempi Composti 9/8 & 12/8',
    subtitle: 'Tre e quattro movimenti ternari con semicrome nel composto',
    description:
      'Estendi la lettura composta ai metri ampi 9/8 (3 movimenti) e 12/8 (4 movimenti) introducendo suddivisioni in semicrome all’interno del movimento ternario.',
    focusSummary: '9/8 & 12/8 · 3/4 mov. ternari e suddivisioni in sedicesimi',
    didacticGoal: 'Lettura estesa in 9/8 e 12/8 con cellule di semicrome composte',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 72,
    minBpm: 52,
    maxBpm: 110,
    timeSignatures: [
      { numerator: 9, denominator: 8 },
      { numerator: 12, denominator: 8 },
    ],
    prerequisiteModuleId: 'ritmico-12',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 95,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'ritmico-14',
    courseType: 'rhythmic',
    sectionId: 'E',
    order: 14,
    code: 'R14',
    title: 'Tempi Dispari & Sintesi (5/4 · 7/8)',
    subtitle: 'Metri asimmetrici (3+2, 2+3, 2+2+3, 3+2+2) e sintesi finale',
    description:
      'Completa il percorso ritmico padroneggiando i metri dispari del repertorio moderno (5/4 e 7/8) con raggruppamenti dichiarati e tutte le figure studiate.',
    focusSummary: '5/4 (3+2/2+3) & 7/8 (2+2+3/3+2+2) · Sintesi ritmica completa',
    didacticGoal: 'Padronanza dei tempi asimmetrici 5/4 e 7/8 e sintesi ritmica avanzata',
    defaultBars: 6,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 54,
    maxBpm: 114,
    timeSignatures: [
      { numerator: 5, denominator: 4 },
      { numerator: 7, denominator: 8 },
    ],
    prerequisiteModuleId: 'ritmico-13',
    unlockMinAccuracyPct: 86,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 92,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },

  // ── 02. PERCORSO MELODICO (14 Livelli in 5 Sezioni Didattiche) ────────────
  // SEZIONE A — Intonazione Diatonica & Studio Sistematico degli Intervalli (M1–M7)
  {
    id: 'melodico-1',
    courseType: 'melodic',
    sectionId: 'A',
    order: 1,
    code: 'M1',
    title: 'Gradi Congiunti (Do4–Sol4)',
    subtitle: 'Solo seconde maggiori e minori nel pentacordo di Do',
    description:
      'Intona con sicurezza i primi cinque gradi in chiave di violino procedendo esclusivamente per gradi congiunti (nessun salto) e appoggio ogni battuta.',
    focusSummary: '4/4 · Do4–Sol4 · Solo gradi congiunti (0 salti)',
    didacticGoal: 'Stabilità su tonica e dominante, 2ª magg. e 2ª min. (Mi–Fa)',
    defaultBars: 4,
    defaultAnchorBars: 1,
    defaultBpm: 68,
    minBpm: 48,
    maxBpm: 100,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: null,
    unlockMinAccuracyPct: 0,
    unlockMinPitchAccuracyPct: 0,
    unlockMaxMeanDeltaMs: 999,
    unlockRequiredPasses: 0,
    unlockMinBpm: 62,
  },
  {
    id: 'melodico-2',
    courseType: 'melodic',
    sectionId: 'A',
    order: 2,
    code: 'M2',
    title: 'Salti di 3ª & Ottava (Do4–Do5)',
    subtitle: 'Terze maggiori e minori sull’intera ottava di Do',
    description:
      'Estendi la lettura su tutta l’ottava centrale esercitando l’intonazione dei salti di 3ª (triade di Do e terze diatoniche) alternati a gradi congiunti.',
    focusSummary: '4/4 · Do4–Do5 · ≥4 salti di 3ª · Ritmo semplice',
    didacticGoal: 'Riconoscere e intonare 3ª magg. e 3ª min. senza salti più ampi',
    defaultBars: 6,
    defaultAnchorBars: 2,
    defaultBpm: 70,
    minBpm: 50,
    maxBpm: 104,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-1',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 80,
    unlockMaxMeanDeltaMs: 145,
    unlockRequiredPasses: 5,
    unlockMinBpm: 64,
  },
  {
    id: 'melodico-3',
    courseType: 'melodic',
    sectionId: 'A',
    order: 3,
    code: 'M3',
    title: 'Salti di 4ª Giusta',
    subtitle: 'Quarte ascendenti e discendenti (Sol–Do, Do–Fa, Re–Sol)',
    description:
      'Consolida la 4ª giusta, intervallo cardine tra dominante e tonica, inserendola in frasi cantabili con gradi congiunti e terze.',
    focusSummary: '4/4 · Do4–Do5 · ≥3 salti di 4ª giusta',
    didacticGoal: 'Intonare con precisione la 4ª giusta in salita e in discesa',
    defaultBars: 6,
    defaultAnchorBars: 2,
    defaultBpm: 70,
    minBpm: 50,
    maxBpm: 104,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-2',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 80,
    unlockMaxMeanDeltaMs: 145,
    unlockRequiredPasses: 5,
    unlockMinBpm: 64,
  },
  {
    id: 'melodico-4',
    courseType: 'melodic',
    sectionId: 'A',
    order: 4,
    code: 'M4',
    title: 'Salti di 5ª Giusta',
    subtitle: 'Quinte giuste e arpeggi sui gradi primari I–IV–V',
    description:
      'Padroneggia l’ampiezza della 5ª giusta (Do–Sol, Fa–Do, Re–La, Sol–Re) ampliando l’estensione fino a Re5 con ritmo lineare.',
    focusSummary: '4/4 · Do4–Re5 · ≥3 salti di 5ª giusta',
    didacticGoal: 'Intonazione stabile della 5ª giusta e sostegno del fiato',
    defaultBars: 6,
    defaultAnchorBars: 2,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 106,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-3',
    unlockMinAccuracyPct: 80,
    unlockMinPitchAccuracyPct: 80,
    unlockMaxMeanDeltaMs: 140,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'melodico-5',
    courseType: 'melodic',
    sectionId: 'A',
    order: 5,
    code: 'M5',
    title: 'Salti di 6ª (Magg. e Min.)',
    subtitle: 'Seste espressive con ritorno per grado congiunto',
    description:
      'Esercita i salti melodici di 6ª (Do–La, Sol–Mi, Mi–Do, Re–Si) applicando la compensazione vocale per grado congiunto dopo il salto.',
    focusSummary: '4/4 · Do4–Re5 · ≥3 salti di 6ª · Appoggio ogni 4 batt.',
    didacticGoal: 'Controllo della 6ª maggiore/minore e compensazione melodica',
    defaultBars: 6,
    defaultAnchorBars: 4,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 106,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-4',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 140,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'melodico-6',
    courseType: 'melodic',
    sectionId: 'A',
    order: 6,
    code: 'M6',
    title: 'Salti di 7ª & Risoluzioni',
    subtitle: 'Settime maggiori e minori con risoluzione naturale',
    description:
      'Affronta l’intervallo di 7ª (Do–Si, Re–Do, Sol–Fa) appoggiandoti mentalmente all’ottava e risolvendo per grado congiunto.',
    focusSummary: '4/4 · Do4–Re5 · ≥2 salti di 7ª risolti',
    didacticGoal: 'Intonazione consapevole di 7ª maggiore/minore e tensione tonale',
    defaultBars: 6,
    defaultAnchorBars: 4,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 106,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-5',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 135,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },
  {
    id: 'melodico-7',
    courseType: 'melodic',
    sectionId: 'A',
    order: 7,
    code: 'M7',
    title: 'Salti di 8ª & Sintesi',
    subtitle: 'Ottava giusta e sintesi completa di tutti gli intervalli',
    description:
      'Chiudi la Sezione A dominando il salto d’ottava (Do4–Do5, Re4–Re5, Mi4–Mi5) combinato con tutti gli intervalli diatonici studiati.',
    focusSummary: '4/4 · Do4–Mi5 · ≥2 salti d’ottava + intervalli vari',
    didacticGoal: 'Sintesi intervallare 2ª→8ª su ritmo semplice in Do maggiore',
    defaultBars: 6,
    defaultAnchorBars: 4,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 108,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-6',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 135,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },

  // SEZIONE B — Modo Minore Dedicato (M8)
  {
    id: 'melodico-8',
    courseType: 'melodic',
    sectionId: 'B',
    order: 8,
    code: 'M8',
    title: 'La Minore Naturale & Armonica',
    subtitle: 'Modo minore dedicato e sensibile alterata Sol♯4',
    description:
      'Interiorizza il colore del modo minore (3ª minore La–Do, 6ª minore La–Fa) e la risoluzione cadenzale della sensibile Sol♯4 verso la tonica La4.',
    focusSummary: '4/4 · La minore · Sensibile Sol♯4 → La4',
    didacticGoal: 'Orecchio modale minore e intonazione della 7ª alterata (Sol♯)',
    defaultBars: 6,
    defaultAnchorBars: 2,
    defaultBpm: 72,
    minBpm: 50,
    maxBpm: 106,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-7',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 84,
    unlockMaxMeanDeltaMs: 130,
    unlockRequiredPasses: 5,
    unlockMinBpm: 66,
  },

  // SEZIONE C — Figurazioni Ritmiche Melodiche Complesse (M9–M10)
  {
    id: 'melodico-9',
    courseType: 'melodic',
    sectionId: 'C',
    order: 9,
    code: 'M9',
    title: 'Crome Melodiche, Levati & 3/4',
    subtitle: 'Suddivisioni in ottavi e fraseggio ternario in 3/4',
    description:
      'Unisci la padronanza degli intervalli alla lettura agile di coppie di crome, attacchi in levare e cadenza ternaria in 3/4 (Do magg. e La min.).',
    focusSummary: '4/4 & 3/4 · ≥6 crome melodiche, levati e pause',
    didacticGoal: 'Scorrevolezza ritmico-melodica su suddivisioni in crome e 3/4',
    defaultBars: 6,
    defaultAnchorBars: 4,
    defaultBpm: 74,
    minBpm: 52,
    maxBpm: 108,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'melodico-8',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 135,
    unlockRequiredPasses: 5,
    unlockMinBpm: 68,
  },
  {
    id: 'melodico-10',
    courseType: 'melodic',
    sectionId: 'C',
    order: 10,
    code: 'M10',
    title: 'Note Puntate, Sincopi, Terzine & 6/8',
    subtitle: 'Ritmo melodico avanzato in tempo semplice e composto',
    description:
      'Canta melodie complete con semiminime puntate, sincopi, terzine di crome e andamento composto 6/8 mantenendo l’intonazione dal solo riferimento iniziale.',
    focusSummary: '4/4 & 6/8 · Puntate, sincopi, terzine · Solo rif. iniziale',
    didacticGoal: 'Autonomia ritmica e melodica su figure composte e irregolari',
    defaultBars: 8,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 54,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 6, denominator: 8 },
    ],
    prerequisiteModuleId: 'melodico-9',
    unlockMinAccuracyPct: 82,
    unlockMinPitchAccuracyPct: 82,
    unlockMaxMeanDeltaMs: 130,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },

  // SEZIONE D — Cambio di Tonalità Vicine (Fino a 2 Alterazioni) (M11–M12)
  {
    id: 'melodico-11',
    courseType: 'melodic',
    sectionId: 'D',
    order: 11,
    code: 'M11',
    title: 'Tonalità a 1 Alterazione (1♯ / 1♭)',
    subtitle: 'Sol magg./Mi min. (Fa♯) e Fa magg./Re min. (Si♭)',
    description:
      'Leggi con armatura di chiave reale a 1 diesis o 1 bemolle, spostando il centro tonale su Sol, Mi minore, Fa e Re minore.',
    focusSummary: 'Armatura 1♯ / 1♭ · Sol, Mi min., Fa, Re min.',
    didacticGoal: 'Lettura stabile con Fa♯ o Si♭ fissi in chiave e cambio tonica',
    defaultBars: 8,
    defaultAnchorBars: 4,
    defaultBpm: 74,
    minBpm: 54,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'melodico-10',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 84,
    unlockMaxMeanDeltaMs: 125,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },
  {
    id: 'melodico-12',
    courseType: 'melodic',
    sectionId: 'D',
    order: 12,
    code: 'M12',
    title: 'Tonalità a 2 Alterazioni (2♯ / 2♭)',
    subtitle: 'Re magg./Si min. (Fa♯, Do♯) e Si♭ magg./Sol min. (Si♭, Mi♭)',
    description:
      'Consolida la lettura nelle tonalità vicine fino a 2 alterazioni in chiave con salti espressivi e senza appoggio intermedio.',
    focusSummary: 'Armatura 2♯ / 2♭ · Re, Si min., Si♭, Sol min.',
    didacticGoal: 'Gestione di Fa♯/Do♯ e Si♭/Mi♭ in chiave in autonomia tonale',
    defaultBars: 8,
    defaultAnchorBars: 0,
    defaultBpm: 76,
    minBpm: 54,
    maxBpm: 112,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'melodico-11',
    unlockMinAccuracyPct: 84,
    unlockMinPitchAccuracyPct: 84,
    unlockMaxMeanDeltaMs: 125,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },

  // SEZIONE E — Cromatismi & Sintesi Conservatoriale (M13–M14)
  {
    id: 'melodico-13',
    courseType: 'melodic',
    sectionId: 'E',
    order: 13,
    code: 'M13',
    title: 'Cromatismi di Passaggio & Note di Volta',
    subtitle: 'Semitoni cromatici preparati e bequadri di ritorno',
    description:
      'Intona con precisione alterazioni momentanee preparate e risolte per semitono (es. Do–Do♯–Re, Sol–Fa♯–Sol, La–Si♭–La) mantenendo stabile la tonalità.',
    focusSummary: '4/4 · ≥3 cromatismi di passaggio / volta · Solo rif. iniziale',
    didacticGoal: 'Controllo del semitono cromatico e ritorno sul grado naturale',
    defaultBars: 8,
    defaultAnchorBars: 0,
    defaultBpm: 74,
    minBpm: 54,
    maxBpm: 110,
    timeSignatures: [{ numerator: 4, denominator: 4 }],
    prerequisiteModuleId: 'melodico-12',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 85,
    unlockMaxMeanDeltaMs: 120,
    unlockRequiredPasses: 5,
    unlockMinBpm: 70,
  },
  {
    id: 'melodico-14',
    courseType: 'melodic',
    sectionId: 'E',
    order: 14,
    code: 'M14',
    title: 'Sensibili Secondarie & Sintesi Finale',
    subtitle: 'Cromatismi armonici, modulazioni passeggere e fraseggio libero',
    description:
      'Prova conclusiva del percorso melodico: sensibili secondarie verso V, IV e VI combinate con salti ampi e ritmo vario su 8 battute in piena autonomia.',
    focusSummary: '4/4 & 3/4 · Sensibili secondarie + salti + ritmo misto',
    didacticGoal: 'Lettura a prima vista completa con cromatismi funzionali',
    defaultBars: 8,
    defaultAnchorBars: 0,
    defaultBpm: 76,
    minBpm: 56,
    maxBpm: 114,
    timeSignatures: [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
    ],
    prerequisiteModuleId: 'melodico-13',
    unlockMinAccuracyPct: 85,
    unlockMinPitchAccuracyPct: 85,
    unlockMaxMeanDeltaMs: 120,
    unlockRequiredPasses: 5,
    unlockMinBpm: 72,
  },
];

export const MELODIC_SECTIONS: MelodicSectionDef[] = [
  {
    id: 'A',
    code: 'Sez. A',
    shortTitle: 'Intervalli',
    title: 'Sezione A · Intonazione Diatonica & Intervalli',
    subtitle: 'Gradi congiunti, poi 3ª, 4ª, 5ª, 6ª, 7ª e 8ª su ritmo semplice',
    objectiveSummary:
      'Ritmo lineare in Do maggiore per concentrare tutto lo studio sull’intonazione pura di ogni singolo intervallo.',
    prerequisiteSectionId: null,
    entryModuleId: 'melodico-1',
    skipExamModuleId: null,
    moduleIds: [
      'melodico-1',
      'melodico-2',
      'melodico-3',
      'melodico-4',
      'melodico-5',
      'melodico-6',
      'melodico-7',
    ],
  },
  {
    id: 'B',
    code: 'Sez. B',
    shortTitle: 'Modo Minore',
    title: 'Sezione B · Scala Minore Dedicata',
    subtitle: 'La minore naturale e armonica con sensibile Sol♯4',
    objectiveSummary:
      'Costruire l’orecchio modale minore (3ª/6ª minore e sensibile alterata) prima di passare a ritmi complessi.',
    prerequisiteSectionId: 'A',
    entryModuleId: 'melodico-8',
    skipExamModuleId: 'melodico-7',
    moduleIds: ['melodico-8'],
  },
  {
    id: 'C',
    code: 'Sez. C',
    shortTitle: 'Ritmo Melodico',
    title: 'Sezione C · Figurazioni Ritmiche Complesse',
    subtitle: 'Crome, levati, 3/4, note puntate, sincopi, terzine e 6/8',
    objectiveSummary:
      'Unire la padronanza degli intervalli e del modo minore a suddivisioni e tempi composti del repertorio.',
    prerequisiteSectionId: 'B',
    entryModuleId: 'melodico-9',
    skipExamModuleId: 'melodico-8',
    moduleIds: ['melodico-9', 'melodico-10'],
  },
  {
    id: 'D',
    code: 'Sez. D',
    shortTitle: 'Tonalità Vicine',
    title: 'Sezione D · Tonalità Vicine (Fino a 2 Alterazioni)',
    subtitle: 'Sol/Mi min., Fa/Re min. (1 alt.) e Re/Si min., Si♭/Sol min. (2 alt.)',
    objectiveSummary:
      'Leggere e intonare con armature di chiave reali fino a 2 diesis e 2 bemolli, spostando il centro tonale.',
    prerequisiteSectionId: 'C',
    entryModuleId: 'melodico-11',
    skipExamModuleId: 'melodico-10',
    moduleIds: ['melodico-11', 'melodico-12'],
  },
  {
    id: 'E',
    code: 'Sez. E',
    shortTitle: 'Cromatismi',
    title: 'Sezione E · Cromatismi & Sintesi Finale',
    subtitle: 'Note di volta, passaggi cromatici e sensibili secondarie',
    objectiveSummary:
      'Controllare semitoni cromatici, bequadri di ritorno e dominanti secondarie in piena autonomia tonale.',
    prerequisiteSectionId: 'D',
    entryModuleId: 'melodico-13',
    skipExamModuleId: 'melodico-12',
    moduleIds: ['melodico-13', 'melodico-14'],
  },
];

export const RHYTHMIC_SECTIONS: SolfeggioSectionDef[] = [
  {
    id: 'A',
    courseType: 'rhythmic',
    code: 'Sez. A',
    shortTitle: 'Pulsazione & Crome',
    title: 'Sezione A · Pulsazione, Pause & Crome',
    subtitle: 'Valori interi, pause misurate, 2/4, 3/4, 4/4 e coppie di crome',
    objectiveSummary:
      'Costruisci una pulsazione solida sui tempi semplici e padroneggia la suddivisione binaria regolare prima di introdurre il levare.',
    prerequisiteSectionId: null,
    entryModuleId: 'ritmico-1',
    skipExamModuleId: null,
    moduleIds: ['ritmico-1', 'ritmico-2', 'ritmico-3'],
  },
  {
    id: 'B',
    courseType: 'rhythmic',
    code: 'Sez. B',
    shortTitle: 'Punto & Legature',
    title: 'Sezione B · Contrattempo, Legature & Punto',
    subtitle: 'Attacchi in levare, legature a cavallo di battuta e punto di valore',
    objectiveSummary:
      'Supera la dipendenza dal battere padroneggiando il contrattempo di croma, le legature oltre la stanghetta e la semiminima puntata.',
    prerequisiteSectionId: 'A',
    entryModuleId: 'ritmico-4',
    skipExamModuleId: 'ritmico-3',
    moduleIds: ['ritmico-4', 'ritmico-5', 'ritmico-6'],
  },
  {
    id: 'C',
    courseType: 'rhythmic',
    code: 'Sez. C',
    shortTitle: 'Semicrome',
    title: 'Sezione C · Suddivisione in Sedicesimi',
    subtitle: 'Quartine regolari, galoppi (8+16+16 / 16+16+8) e croma puntata',
    objectiveSummary:
      'Isola una cellula di semicrome alla volta fino a controllare con precisione il rapporto 3:1 e le pause di sedicesimo.',
    prerequisiteSectionId: 'B',
    entryModuleId: 'ritmico-7',
    skipExamModuleId: 'ritmico-6',
    moduleIds: ['ritmico-7', 'ritmico-8', 'ritmico-9'],
  },
  {
    id: 'D',
    courseType: 'rhythmic',
    code: 'Sez. D',
    shortTitle: 'Sincopi & Terzine',
    title: 'Sezione D · Sincopi & Gruppi Irregolari',
    subtitle: 'Sincopi brevi e larghe, legature sincopate e alternanza 2↔3',
    objectiveSummary:
      'Gestisci lo spostamento dell’accento metrico nelle sincopi e passa istantaneamente tra suddivisione binaria e terzina di crome.',
    prerequisiteSectionId: 'C',
    entryModuleId: 'ritmico-10',
    skipExamModuleId: 'ritmico-9',
    moduleIds: ['ritmico-10', 'ritmico-11'],
  },
  {
    id: 'E',
    courseType: 'rhythmic',
    code: 'Sez. E',
    shortTitle: 'Tempi Composti',
    title: 'Sezione E · Tempi Composti & Dispari',
    subtitle: '6/8, 9/8, 12/8 con sedicesimi e metri asimmetrici 5/4 & 7/8',
    objectiveSummary:
      'Affronta il repertorio ritmico completo dai tempi composti ternari ai metri dispari con raggruppamenti asimmetrici.',
    prerequisiteSectionId: 'D',
    entryModuleId: 'ritmico-12',
    skipExamModuleId: 'ritmico-11',
    moduleIds: ['ritmico-12', 'ritmico-13', 'ritmico-14'],
  },
];

export const RHYTHMIC_SECTION_MAP: Record<SolfeggioSectionId, SolfeggioSectionDef> =
  RHYTHMIC_SECTIONS.reduce(
    (acc, sec) => {
      acc[sec.id] = sec;
      return acc;
    },
    {} as Record<SolfeggioSectionId, SolfeggioSectionDef>,
  );

export const MELODIC_SECTION_MAP: Record<MelodicSectionId, MelodicSectionDef> =
  MELODIC_SECTIONS.reduce(
    (acc, sec) => {
      acc[sec.id] = sec;
      return acc;
    },
    {} as Record<MelodicSectionId, MelodicSectionDef>,
  );

export const SOLFEGGIO_MODULE_MAP: Record<SolfeggioModuleId, SolfeggioModuleDef> =
  SOLFEGGIO_MODULES.reduce(
    (acc, mod) => {
      acc[mod.id] = mod;
      return acc;
    },
    {} as Record<SolfeggioModuleId, SolfeggioModuleDef>,
  );

export function getModulesByCourse(courseType: SolfeggioCourseType): SolfeggioModuleDef[] {
  return SOLFEGGIO_MODULES.filter((m) => m.courseType === courseType).sort((a, b) => a.order - b.order);
}

export function getMelodicModulesBySection(sectionId: MelodicSectionId): SolfeggioModuleDef[] {
  return MELODIC_SECTION_MAP[sectionId].moduleIds.map((id) => SOLFEGGIO_MODULE_MAP[id]);
}

export function getRhythmicModulesBySection(sectionId: SolfeggioSectionId): SolfeggioModuleDef[] {
  return RHYTHMIC_SECTION_MAP[sectionId].moduleIds.map((id) => SOLFEGGIO_MODULE_MAP[id]);
}

export function getSectionsForCourse(courseType: SolfeggioCourseType): SolfeggioSectionDef[] {
  return courseType === 'rhythmic' ? RHYTHMIC_SECTIONS : MELODIC_SECTIONS;
}

export function getModulesBySection(
  courseType: SolfeggioCourseType,
  sectionId: SolfeggioSectionId,
): SolfeggioModuleDef[] {
  return courseType === 'rhythmic'
    ? getRhythmicModulesBySection(sectionId)
    : getMelodicModulesBySection(sectionId);
}

export function getDefaultModuleForCourse(courseType: SolfeggioCourseType): SolfeggioModuleId {
  return courseType === 'rhythmic' ? 'ritmico-1' : 'melodico-1';
}

/** Pitch lookup tables for AlphaTex & Italian labels (MIDI 57 = A3 .. MIDI 77 = F5). */
interface PitchSpelling {
  alphaTex: string;
  italian: string;
}

const PITCH_SPELLING_SHARP: Record<number, PitchSpelling> = {
  57: { alphaTex: 'A3', italian: 'La3' },
  58: { alphaTex: 'Bb3', italian: 'Si♭3' },
  59: { alphaTex: 'B3', italian: 'Si3' },
  60: { alphaTex: 'C4', italian: 'Do4' },
  61: { alphaTex: 'C#4', italian: 'Do♯4' },
  62: { alphaTex: 'D4', italian: 'Re4' },
  63: { alphaTex: 'Eb4', italian: 'Mi♭4' },
  64: { alphaTex: 'E4', italian: 'Mi4' },
  65: { alphaTex: 'F4', italian: 'Fa4' },
  66: { alphaTex: 'F#4', italian: 'Fa♯4' },
  67: { alphaTex: 'G4', italian: 'Sol4' },
  68: { alphaTex: 'G#4', italian: 'Sol♯4' },
  69: { alphaTex: 'A4', italian: 'La4' },
  70: { alphaTex: 'Bb4', italian: 'Si♭4' },
  71: { alphaTex: 'B4', italian: 'Si4' },
  72: { alphaTex: 'C5', italian: 'Do5' },
  73: { alphaTex: 'C#5', italian: 'Do♯5' },
  74: { alphaTex: 'D5', italian: 'Re5' },
  75: { alphaTex: 'Eb5', italian: 'Mi♭5' },
  76: { alphaTex: 'E5', italian: 'Mi5' },
  77: { alphaTex: 'F5', italian: 'Fa5' },
};

const PITCH_SPELLING_FLAT: Record<number, PitchSpelling> = {
  ...PITCH_SPELLING_SHARP,
  61: { alphaTex: 'Db4', italian: 'Re♭4' },
  63: { alphaTex: 'Eb4', italian: 'Mi♭4' },
  66: { alphaTex: 'Gb4', italian: 'Sol♭4' },
  68: { alphaTex: 'Ab4', italian: 'La♭4' },
  70: { alphaTex: 'Bb4', italian: 'Si♭4' },
  73: { alphaTex: 'Db5', italian: 'Re♭5' },
  75: { alphaTex: 'Eb5', italian: 'Mi♭5' },
};

export function midiToItalianLabel(midi: number | null, preferFlats = false): string {
  if (midi === null || !Number.isFinite(midi)) return '—';
  const rounded = Math.round(midi);
  const table = preferFlats ? PITCH_SPELLING_FLAT : PITCH_SPELLING_SHARP;
  if (table[rounded]) {
    return table[rounded].italian;
  }
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${preferFlats ? CHROMATIC_NOTES[pc].italianFlat : CHROMATIC_NOTES[pc].italianSharp}${octave}`;
}

/** Returns the Italian note name without octave digit (e.g. "Do", "Sol", "Si♭") for child-friendly display. */
export function midiToItalianNoteNameOnly(midi: number | null, preferFlats = false): string {
  if (midi === null || !Number.isFinite(midi)) return '—';
  return midiToItalianLabel(midi, preferFlats).replace(/-?\d+$/, '');
}

function getPitchSpelling(midi: number, preferFlats = false): PitchSpelling {
  const rounded = Math.round(midi);
  const table = preferFlats ? PITCH_SPELLING_FLAT : PITCH_SPELLING_SHARP;
  if (table[rounded]) {
    return table[rounded];
  }
  const pc = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return {
    alphaTex: `${preferFlats ? CHROMATIC_NOTES[pc].flatName : CHROMATIC_NOTES[pc].sharpName}${octave}`,
    italian: `${preferFlats ? CHROMATIC_NOTES[pc].italianFlat : CHROMATIC_NOTES[pc].italianSharp}${octave}`,
  };
}

// ── Rhythmic Cell Library (Guaranteed Exact Bar/Beat Sums in 960 Ticks/Quarter) ──

interface RhythmicAtomSpec {
  figureDuration: SolfeggioFigureDuration;
  dots: 0 | 1;
  isRest: boolean;
  isTiedContinuation?: boolean;
  tupletNumerator?: number;
  tupletDenominator?: number;
}

function atomTicks(atom: RhythmicAtomSpec): number {
  const base = (4 / atom.figureDuration) * TICKS_PER_QUARTER;
  const dotted = atom.dots === 1 ? base * 1.5 : base;
  if (atom.tupletNumerator && atom.tupletDenominator) {
    return Math.round((dotted * atom.tupletDenominator) / atom.tupletNumerator);
  }
  return Math.round(dotted);
}

type RhythmicCell = RhythmicAtomSpec[];

const CELL_Q_NOTE: RhythmicCell = [{ figureDuration: 4, dots: 0, isRest: false }];
const CELL_Q_REST: RhythmicCell = [{ figureDuration: 4, dots: 0, isRest: true }];
const CELL_EIGHTH_PAIR: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_EIGHTH_OFFBEAT: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: true },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_HALF_NOTE: RhythmicCell = [{ figureDuration: 2, dots: 0, isRest: false }];
const CELL_HALF_REST: RhythmicCell = [{ figureDuration: 2, dots: 0, isRest: true }];
const CELL_WHOLE_NOTE: RhythmicCell = [{ figureDuration: 1, dots: 0, isRest: false }];
const CELL_DOTTED_HALF: RhythmicCell = [{ figureDuration: 2, dots: 1, isRest: false }];
const CELL_DOTTED_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 4, dots: 1, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_TIE_HALF_QUARTER: RhythmicCell = [
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false, isTiedContinuation: true },
];
const CELL_SYNC_EIGHTH_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_TRIPLET: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
  { figureDuration: 8, dots: 0, isRest: false, tupletNumerator: 3, tupletDenominator: 2 },
];
const CELL_SIXTEENTH_QUAD: RhythmicCell = [
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
];
const CELL_EIGHTH_TWO_16: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
];
const CELL_TWO_16_EIGHTH: RhythmicCell = [
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_DOTTED_8_16: RhythmicCell = [
  { figureDuration: 8, dots: 1, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
];
const CELL_REST16_THREE_16: RhythmicCell = [
  { figureDuration: 16, dots: 0, isRest: true },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
];
const CELL_SYNC_TIE_EIGHTH: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false, isTiedContinuation: true },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_SYNC_Q_HALF_Q: RhythmicCell = [
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 2, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false },
];

// Compound beat cells (each 1.5 quarter = 1440 ticks, used in 6/8, 9/8, 12/8 & ternary group of 7/8)
const CELL_68_THREE_EIGHTHS: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_68_Q_EIGHTH: RhythmicCell = [
  { figureDuration: 4, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_68_DOTTED_Q: RhythmicCell = [{ figureDuration: 4, dots: 1, isRest: false }];
const CELL_68_DOTTED_Q_REST: RhythmicCell = [{ figureDuration: 4, dots: 1, isRest: true }];
const CELL_68_EIGHTH_Q: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 4, dots: 0, isRest: false },
];
const CELL_68_EIGHTH_2_16_EIGHTH: RhythmicCell = [
  { figureDuration: 8, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];
const CELL_68_DOTTED8_16_EIGHTH: RhythmicCell = [
  { figureDuration: 8, dots: 1, isRest: false },
  { figureDuration: 16, dots: 0, isRest: false },
  { figureDuration: 8, dots: 0, isRest: false },
];

function buildRhythmicBarAtoms(
  moduleId: SolfeggioModuleId,
  ts: TimeSignatureSpec,
  barIndex: number,
  barsCount: number,
  rng: () => number,
  options?: { startsWithBarlineTie?: boolean; asymmetricVariant?: 0 | 1 },
): RhythmicAtomSpec[] {
  const isFinalBar = barIndex === barsCount - 1;
  const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);
  const asymmetricVariant = options?.asymmetricVariant ?? 0;

  // Compound ternary meters: 6/8 (2 groups), 9/8 (3 groups), 12/8 (4 groups)
  if (ts.denominator === 8 && (ts.numerator === 6 || ts.numerator === 9 || ts.numerator === 12)) {
    const groupCount = ts.numerator / 3;
    const isExtendedCompound = moduleId === 'ritmico-13';
    const pool: RhythmicCell[] = isExtendedCompound
      ? [
          CELL_68_THREE_EIGHTHS,
          CELL_68_Q_EIGHTH,
          CELL_68_DOTTED_Q,
          CELL_68_EIGHTH_Q,
          CELL_68_EIGHTH_2_16_EIGHTH,
          CELL_68_DOTTED8_16_EIGHTH,
        ]
      : [
          CELL_68_THREE_EIGHTHS,
          CELL_68_Q_EIGHTH,
          CELL_68_DOTTED_Q,
          CELL_68_EIGHTH_Q,
          CELL_68_DOTTED_Q_REST,
        ];

    const atoms: RhythmicAtomSpec[] = [];
    for (let g = 0; g < groupCount; g++) {
      if (isFinalBar && g === groupCount - 1) {
        atoms.push(...CELL_68_DOTTED_Q);
        continue;
      }
      if (g === 0) {
        // Avoid starting a bar with a full dotted-quarter rest
        const nonRestPool = pool.filter((c) => !c.every((a) => a.isRest));
        atoms.push(...nonRestPool[Math.floor(rng() * nonRestPool.length)]);
      } else {
        const chosen = pool[Math.floor(rng() * pool.length)];
        if (chosen === CELL_68_DOTTED_Q_REST && atoms.every((a) => a.isRest)) {
          atoms.push(...CELL_68_THREE_EIGHTHS);
        } else {
          atoms.push(...chosen);
        }
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Asymmetric 7/8 (grouped 2+2+3 when variant=0, or 3+2+2 when variant=1)
  if (ts.numerator === 7 && ts.denominator === 8) {
    const groupOrder: Array<2 | 3> = asymmetricVariant === 0 ? [2, 2, 3] : [3, 2, 2];
    const binaryPool: RhythmicCell[] = [
      CELL_EIGHTH_PAIR,
      CELL_Q_NOTE,
      CELL_EIGHTH_TWO_16,
      CELL_EIGHTH_PAIR,
    ];
    const ternaryPool: RhythmicCell[] = [
      CELL_68_THREE_EIGHTHS,
      CELL_68_Q_EIGHTH,
      CELL_68_EIGHTH_Q,
      CELL_68_DOTTED_Q,
    ];
    const atoms: RhythmicAtomSpec[] = [];
    for (let g = 0; g < groupOrder.length; g++) {
      const size = groupOrder[g];
      if (isFinalBar && g === groupOrder.length - 1) {
        atoms.push(...(size === 3 ? CELL_68_DOTTED_Q : CELL_Q_NOTE));
      } else if (size === 3) {
        atoms.push(...ternaryPool[Math.floor(rng() * ternaryPool.length)]);
      } else {
        atoms.push(...binaryPool[Math.floor(rng() * binaryPool.length)]);
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Asymmetric 5/4 (grouped 3+2 when variant=0, or 2+3 when variant=1)
  if (ts.numerator === 5 && ts.denominator === 4) {
    const atoms: RhythmicAtomSpec[] = [];
    const groupOrder: Array<2 | 3> = asymmetricVariant === 0 ? [3, 2] : [2, 3];
    for (let g = 0; g < groupOrder.length; g++) {
      let rem = groupOrder[g] * TICKS_PER_QUARTER;
      if (isFinalBar && g === groupOrder.length - 1) {
        if (rem === 1920) {
          atoms.push(...CELL_HALF_NOTE);
        } else {
          atoms.push(...CELL_Q_NOTE, ...CELL_HALF_NOTE);
        }
        continue;
      }
      while (rem > 0) {
        const r = rng();
        if (rem >= 1920 && r < 0.34) {
          atoms.push(...(r < 0.18 ? CELL_DOTTED_Q_EIGHTH : CELL_HALF_NOTE));
          rem -= 1920;
        } else if (r < 0.56) {
          atoms.push(...CELL_EIGHTH_PAIR);
          rem -= 960;
        } else if (r < 0.72) {
          atoms.push(...CELL_TRIPLET);
          rem -= 960;
        } else if (r < 0.84) {
          atoms.push(...CELL_EIGHTH_TWO_16);
          rem -= 960;
        } else {
          atoms.push(...CELL_Q_NOTE);
          rem -= 960;
        }
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Simple meters (2/4 -> 1920, 3/4 -> 2880, 4/4 -> 3840)
  let remaining = barTicks;
  const atoms: RhythmicAtomSpec[] = [];

  // R1: Pulsazione & Valori Interi (4/4: quarters, halves, whole — NO rests so beginners lock onto pure pulse)
  if (moduleId === 'ritmico-1') {
    if (isFinalBar) {
      return rng() > 0.5
        ? [...CELL_HALF_NOTE, ...CELL_HALF_NOTE]
        : [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    if (barIndex === 1 && rng() > 0.58) {
      return [...CELL_WHOLE_NOTE];
    }
    while (remaining > 0) {
      if (remaining >= 1920 && rng() > 0.55) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R2: Pause & Tempi Semplici (2/4, 3/4, 4/4: quarter/half notes + quarter/half rests, NO eighths yet)
  if (moduleId === 'ritmico-2') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_Q_NOTE, ...CELL_Q_NOTE]
        : ts.numerator === 3
          ? [...CELL_Q_NOTE, ...CELL_HALF_NOTE]
          : [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const hasNote = atoms.some((a) => !a.isRest);
      if (remaining >= 1920 && (ts.numerator > 2 ? rng() > 0.62 : rng() > 0.72)) {
        atoms.push(...(hasNote && rng() > 0.55 ? CELL_HALF_REST : CELL_HALF_NOTE));
        remaining -= 1920;
      } else {
        const allowQuarterRest = hasNote && (ts.numerator === 2 || remaining > 960);
        const useRest = allowQuarterRest && rng() > 0.48;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R3: Suddivisione Binaria (Crome in battere in 2/4, 3/4, 4/4 — NO offbeat rests yet)
  if (moduleId === 'ritmico-3') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE]
        : ts.numerator === 3
          ? [...CELL_EIGHTH_PAIR, ...CELL_HALF_NOTE]
          : [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const r = rng();
      if (remaining >= 1920 && r > 0.8) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else if (r < 0.48) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else if (r < 0.82 || atoms.every((a) => a.isRest)) {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      } else {
        atoms.push(...CELL_Q_REST);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R4: Contrattempo di Croma (2/4, 4/4: dedicated offbeat eighth-rest + eighth attacks)
  if (moduleId === 'ritmico-4') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_EIGHTH_OFFBEAT, ...CELL_Q_NOTE]
        : [...CELL_EIGHTH_OFFBEAT, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const r = rng();
      if (r < 0.36 && (atoms.length > 0 || barIndex > 0)) {
        atoms.push(...CELL_EIGHTH_OFFBEAT);
        remaining -= 960;
      } else if (r < 0.64) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else if (r < 0.88 || atoms.every((a) => a.isRest)) {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      } else {
        atoms.push(...CELL_Q_REST);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R5: Legature di Valore (3/4, 4/4: internal ties + genuine cross-barline ties)
  if (moduleId === 'ritmico-5') {
    if (options?.startsWithBarlineTie) {
      atoms.push({ figureDuration: 4, dots: 0, isRest: false, isTiedContinuation: true });
      remaining -= 960;
    }
    if (isFinalBar) {
      while (remaining > 0) {
        if (remaining >= 1920) {
          atoms.push(...CELL_HALF_NOTE);
          remaining -= 1920;
        } else {
          atoms.push(...CELL_Q_NOTE);
          remaining -= 960;
        }
      }
      return atoms;
    }
    while (remaining > 0) {
      // Reserve final quarter as a sounded note on even bars so next bar can tie across the barline
      if (remaining === 960 && barIndex % 2 === 0) {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
        continue;
      }
      const r = rng();
      if (remaining >= 1920 && r < 0.44) {
        atoms.push(...CELL_TIE_HALF_QUARTER);
        remaining -= 1920;
      } else if (r < 0.72) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R6: Punto di Valore (3/4, 4/4: dotted half & dotted quarter + eighth)
  if (moduleId === 'ritmico-6') {
    if (isFinalBar) {
      return ts.numerator === 3
        ? [...CELL_DOTTED_HALF]
        : [...CELL_DOTTED_Q_EIGHTH, ...CELL_HALF_NOTE];
    }
    if (ts.numerator === 3 && barIndex === 1 && rng() > 0.4) {
      return [...CELL_DOTTED_HALF];
    }
    while (remaining > 0) {
      const r = rng();
      if (remaining >= 1920 && r < 0.54) {
        atoms.push(...CELL_DOTTED_Q_EIGHTH);
        remaining -= 1920;
      } else if (r < 0.78) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else if (r < 0.92 || atoms.every((a) => a.isRest)) {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      } else {
        atoms.push(...CELL_Q_REST);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R7: Semicrome: Quartine Regolari (2/4, 4/4)
  if (moduleId === 'ritmico-7') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_SIXTEENTH_QUAD, ...CELL_Q_NOTE]
        : [...CELL_SIXTEENTH_QUAD, ...CELL_EIGHTH_PAIR, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const r = rng();
      if (r < 0.42) {
        atoms.push(...CELL_SIXTEENTH_QUAD);
      } else if (r < 0.72) {
        atoms.push(...CELL_EIGHTH_PAIR);
      } else if (r < 0.9 || atoms.every((a) => a.isRest)) {
        atoms.push(...CELL_Q_NOTE);
      } else {
        atoms.push(...CELL_Q_REST);
      }
      remaining -= 960;
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R8: Cellule di Semicrome — Galoppi (8+16+16 & 16+16+8)
  if (moduleId === 'ritmico-8') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_EIGHTH_TWO_16, ...CELL_Q_NOTE]
        : [...CELL_EIGHTH_TWO_16, ...CELL_TWO_16_EIGHTH, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const r = rng();
      if (r < 0.34) {
        atoms.push(...CELL_EIGHTH_TWO_16);
      } else if (r < 0.68) {
        atoms.push(...CELL_TWO_16_EIGHTH);
      } else if (r < 0.82) {
        atoms.push(...CELL_SIXTEENTH_QUAD);
      } else if (r < 0.93) {
        atoms.push(...CELL_EIGHTH_PAIR);
      } else {
        atoms.push(...CELL_Q_NOTE);
      }
      remaining -= 960;
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R9: Croma Puntata + Semicroma & Pause di 16° (2/4, 4/4)
  if (moduleId === 'ritmico-9') {
    if (isFinalBar) {
      return ts.numerator === 2
        ? [...CELL_DOTTED_8_16, ...CELL_Q_NOTE]
        : [...CELL_DOTTED_8_16, ...CELL_EIGHTH_PAIR, ...CELL_HALF_NOTE];
    }
    while (remaining > 0) {
      const r = rng();
      if (r < 0.38) {
        atoms.push(...CELL_DOTTED_8_16);
      } else if (r < 0.62 && (atoms.length > 0 || barIndex > 0)) {
        atoms.push(...CELL_REST16_THREE_16);
      } else if (r < 0.78) {
        atoms.push(...CELL_EIGHTH_TWO_16);
      } else if (r < 0.9) {
        atoms.push(...CELL_EIGHTH_PAIR);
      } else {
        atoms.push(...CELL_Q_NOTE);
      }
      remaining -= 960;
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R10: Sincopi Regolari & Brevi (4/4: 8-4-8, 4-2-4, tied syncopations)
  if (moduleId === 'ritmico-10') {
    if (isFinalBar) {
      return [...CELL_SYNC_EIGHTH_Q_EIGHTH, ...CELL_HALF_NOTE];
    }
    if (barIndex === 2 && rng() < 0.55) {
      return [...CELL_SYNC_Q_HALF_Q];
    }
    while (remaining > 0) {
      const r = rng();
      if (remaining >= 1920 && r < 0.48) {
        atoms.push(...CELL_SYNC_EIGHTH_Q_EIGHTH);
        remaining -= 1920;
      } else if (remaining >= 1920 && r < 0.72) {
        atoms.push(...CELL_SYNC_TIE_EIGHTH);
        remaining -= 1920;
      } else if (r < 0.86) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else {
        atoms.push(...CELL_Q_NOTE);
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // R11: Terzine di Crome & Alternanza Binario↔Ternario (3/4, 4/4)
  if (isFinalBar) {
    return ts.numerator === 3
      ? [...CELL_TRIPLET, ...CELL_HALF_NOTE]
      : [...CELL_TRIPLET, ...CELL_EIGHTH_PAIR, ...CELL_HALF_NOTE];
  }
  while (remaining > 0) {
    const r = rng();
    if (r < 0.44) {
      atoms.push(...CELL_TRIPLET);
    } else if (r < 0.76) {
      atoms.push(...CELL_EIGHTH_PAIR);
    } else if (r < 0.9 || atoms.every((a) => a.isRest)) {
      atoms.push(...CELL_Q_NOTE);
    } else {
      atoms.push(...CELL_Q_REST);
    }
    remaining -= 960;
  }
  return ensureAtLeastOneSoundedNote(atoms);
}

function buildMelodicBarAtoms(
  moduleId: SolfeggioModuleId,
  ts: TimeSignatureSpec,
  barIndex: number,
  barsCount: number,
  rng: () => number,
): RhythmicAtomSpec[] {
  const isFinalBar = barIndex === barsCount - 1;
  const barTicks = Math.round((ts.numerator * 4 * TICKS_PER_QUARTER) / ts.denominator);

  if (ts.numerator === 6 && ts.denominator === 8) {
    const g1 = rng() > 0.45 ? CELL_68_THREE_EIGHTHS : CELL_68_Q_EIGHTH;
    const g2 = isFinalBar
      ? CELL_68_DOTTED_Q
      : rng() > 0.35
        ? CELL_68_THREE_EIGHTHS
        : CELL_68_DOTTED_Q;
    return [...g1, ...g2];
  }

  // Sezione A (M1–M7) & Sezione B (M8): intentionally clean linear rhythms so cognitive focus is 100% on pure interval/minor intonation
  if (moduleId === 'melodico-1') {
    if (isFinalBar) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    const pattern = rng();
    if (pattern < 0.58) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_Q_NOTE];
    }
    if (pattern < 0.86) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    return [...CELL_HALF_NOTE, ...CELL_HALF_NOTE];
  }

  if (
    moduleId === 'melodico-2' ||
    moduleId === 'melodico-3' ||
    moduleId === 'melodico-4' ||
    moduleId === 'melodico-5' ||
    moduleId === 'melodico-6' ||
    moduleId === 'melodico-7' ||
    moduleId === 'melodico-8'
  ) {
    if (isFinalBar) {
      return [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    let remaining = barTicks;
    const atoms: RhythmicAtomSpec[] = [];
    while (remaining > 0) {
      if (remaining >= 1920 && rng() > 0.72) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else {
        const useRest =
          atoms.length > 0 &&
          !atoms[atoms.length - 1].isRest &&
          remaining > 960 &&
          rng() > 0.84;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Sezione C (M9): melodic eighth pairs, offbeat eighths, rests, 4/4 & 3/4
  if (moduleId === 'melodico-9') {
    if (isFinalBar) {
      return ts.numerator === 3
        ? [...CELL_Q_NOTE, ...CELL_HALF_NOTE]
        : [...CELL_EIGHTH_PAIR, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
    }
    let remaining = barTicks;
    const atoms: RhythmicAtomSpec[] = [];
    while (remaining > 0) {
      const r = rng();
      if (remaining >= 1920 && r > 0.8) {
        atoms.push(...CELL_HALF_NOTE);
        remaining -= 1920;
      } else if (r < 0.44) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else if (r < 0.56 && atoms.length > 0 && !atoms[atoms.length - 1].isRest) {
        atoms.push(...CELL_EIGHTH_OFFBEAT);
        remaining -= 960;
      } else {
        const useRest = atoms.length > 0 && remaining > 960 && r > 0.7;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Sezione C (M10): dotted quarter+eighth, syncopations, triplets (4/4) & 6/8
  if (moduleId === 'melodico-10') {
    if (isFinalBar) {
      return [...CELL_DOTTED_Q_EIGHTH, ...CELL_HALF_NOTE];
    }
    let remaining = barTicks;
    const atoms: RhythmicAtomSpec[] = [];
    while (remaining > 0) {
      const r = rng();
      if (remaining >= 1920 && r < 0.34) {
        atoms.push(...CELL_DOTTED_Q_EIGHTH);
        remaining -= 1920;
      } else if (remaining >= 1920 && r < 0.56) {
        atoms.push(...CELL_SYNC_EIGHTH_Q_EIGHTH);
        remaining -= 1920;
      } else if (r < 0.72) {
        atoms.push(...CELL_TRIPLET);
        remaining -= 960;
      } else if (r < 0.86) {
        atoms.push(...CELL_EIGHTH_PAIR);
        remaining -= 960;
      } else {
        const useRest = atoms.length > 0 && remaining > 960 && r > 0.94;
        atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
        remaining -= 960;
      }
    }
    return ensureAtLeastOneSoundedNote(atoms);
  }

  // Sezione D (M11–M12) & Sezione E (M13–M14): cantabile rhythms (quarters, halves, eighth pairs, dotted quarter+eighth in M12/M14)
  if (isFinalBar) {
    return ts.numerator === 3
      ? [...CELL_Q_NOTE, ...CELL_HALF_NOTE]
      : moduleId === 'melodico-12' || moduleId === 'melodico-14'
        ? [...CELL_DOTTED_Q_EIGHTH, ...CELL_HALF_NOTE]
        : [...CELL_Q_NOTE, ...CELL_Q_NOTE, ...CELL_HALF_NOTE];
  }
  let remaining = barTicks;
  const atoms: RhythmicAtomSpec[] = [];
  const allowDotted = moduleId === 'melodico-12' || moduleId === 'melodico-14';
  const eighthChance = moduleId === 'melodico-13' ? 0.24 : 0.36;
  while (remaining > 0) {
    const r = rng();
    if (allowDotted && remaining >= 1920 && r < 0.28) {
      atoms.push(...CELL_DOTTED_Q_EIGHTH);
      remaining -= 1920;
    } else if (remaining >= 1920 && r > 0.78) {
      atoms.push(...CELL_HALF_NOTE);
      remaining -= 1920;
    } else if (r < eighthChance) {
      atoms.push(...CELL_EIGHTH_PAIR);
      remaining -= 960;
    } else {
      const useRest = atoms.length > 0 && remaining > 960 && r > 0.88;
      atoms.push(...(useRest ? CELL_Q_REST : CELL_Q_NOTE));
      remaining -= 960;
    }
  }
  return ensureAtLeastOneSoundedNote(atoms);
}

function ensureAtLeastOneSoundedNote(atoms: RhythmicAtomSpec[]): RhythmicAtomSpec[] {
  if (atoms.some((a) => !a.isRest && !a.isTiedContinuation)) {
    return atoms;
  }
  return atoms.map((a, idx) => (idx === 0 ? { ...a, isRest: false, isTiedContinuation: false } : a));
}

interface MelodicKeySpec {
  pool: number[];
  tonic: number;
  tonicMode: 'major' | 'minor';
  keySignature: string; // AlphaTex \ks token
  keyLabel: string;
  preferFlats: boolean;
  requiredAlteredMidis?: number[];
  secondaryAlteredMidis?: number[];
  chromaticMotifs?: number[][];
}

function getMelodicKeySpec(moduleId: SolfeggioModuleId, variantIndex: number): MelodicKeySpec {
  const v = Math.abs(variantIndex);
  if (moduleId === 'melodico-1') {
    return {
      pool: [60, 62, 64, 65, 67],
      tonic: 60,
      tonicMode: 'major',
      keySignature: 'C',
      keyLabel: 'Do maggiore',
      preferFlats: false,
    };
  }
  if (moduleId === 'melodico-2' || moduleId === 'melodico-3') {
    return {
      pool: [60, 62, 64, 65, 67, 69, 71, 72],
      tonic: 60,
      tonicMode: 'major',
      keySignature: 'C',
      keyLabel: 'Do maggiore',
      preferFlats: false,
    };
  }
  if (moduleId === 'melodico-4' || moduleId === 'melodico-5' || moduleId === 'melodico-6') {
    return {
      pool: [60, 62, 64, 65, 67, 69, 71, 72, 74],
      tonic: 60,
      tonicMode: 'major',
      keySignature: 'C',
      keyLabel: 'Do maggiore',
      preferFlats: false,
    };
  }
  if (moduleId === 'melodico-7' || moduleId === 'melodico-10') {
    return {
      pool: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76],
      tonic: 60,
      tonicMode: 'major',
      keySignature: 'C',
      keyLabel: 'Do maggiore',
      preferFlats: false,
    };
  }
  if (moduleId === 'melodico-8') {
    // La minore naturale & armonica centered comfortably in Treble Clef (E4..E5 around tonic La4=69)
    return {
      pool: [64, 65, 67, 69, 71, 72, 74, 76],
      tonic: 69,
      tonicMode: 'minor',
      keySignature: 'Am',
      keyLabel: 'La minore (nat. & arm.)',
      preferFlats: false,
      requiredAlteredMidis: [68], // Sol#4 leading tone
      chromaticMotifs: [
        [69, 68, 69],
        [64, 68, 69],
        [71, 68, 69],
        [72, 71, 68, 69],
      ],
    };
  }
  if (moduleId === 'melodico-9') {
    if (v % 2 === 0) {
      return {
        pool: [60, 62, 64, 65, 67, 69, 71, 72, 74],
        tonic: 60,
        tonicMode: 'major',
        keySignature: 'C',
        keyLabel: 'Do maggiore',
        preferFlats: false,
      };
    }
    return {
      pool: [64, 65, 67, 69, 71, 72, 74, 76],
      tonic: 69,
      tonicMode: 'minor',
      keySignature: 'Am',
      keyLabel: 'La minore',
      preferFlats: false,
    };
  }
  if (moduleId === 'melodico-11') {
    // 1 alteration: Sol magg., Fa magg., Mi min., Re min.
    const slot = v % 4;
    if (slot === 0) {
      return {
        pool: [62, 64, 66, 67, 69, 71, 72, 74],
        tonic: 67,
        tonicMode: 'major',
        keySignature: 'G',
        keyLabel: 'Sol maggiore (1♯)',
        preferFlats: false,
        requiredAlteredMidis: [66],
      };
    }
    if (slot === 1) {
      return {
        pool: [60, 62, 64, 65, 67, 69, 70, 72, 74],
        tonic: 65,
        tonicMode: 'major',
        keySignature: 'F',
        keyLabel: 'Fa maggiore (1♭)',
        preferFlats: true,
        requiredAlteredMidis: [70],
      };
    }
    if (slot === 2) {
      return {
        pool: [64, 66, 67, 69, 71, 72, 74, 76],
        tonic: 64,
        tonicMode: 'minor',
        keySignature: 'Eminor',
        keyLabel: 'Mi minore (1♯)',
        preferFlats: false,
        requiredAlteredMidis: [66],
      };
    }
    return {
      pool: [62, 64, 65, 67, 69, 70, 72, 74],
      tonic: 62,
      tonicMode: 'minor',
      keySignature: 'Dminor',
      keyLabel: 'Re minore (1♭)',
      preferFlats: true,
      requiredAlteredMidis: [70],
    };
  }
  if (moduleId === 'melodico-12') {
    // 2 alterations: Re magg., Si♭ magg., Si min., Sol min.
    const slot = v % 4;
    if (slot === 0) {
      return {
        pool: [62, 64, 66, 67, 69, 71, 73, 74],
        tonic: 62,
        tonicMode: 'major',
        keySignature: 'D',
        keyLabel: 'Re maggiore (2♯)',
        preferFlats: false,
        requiredAlteredMidis: [66, 73],
        secondaryAlteredMidis: [73],
      };
    }
    if (slot === 1) {
      return {
        pool: [62, 63, 65, 67, 69, 70, 72, 74, 75],
        tonic: 70,
        tonicMode: 'major',
        keySignature: 'Bb',
        keyLabel: 'Si♭ maggiore (2♭)',
        preferFlats: true,
        requiredAlteredMidis: [63, 70, 75],
        secondaryAlteredMidis: [63, 75],
      };
    }
    if (slot === 2) {
      return {
        pool: [66, 67, 69, 71, 73, 74, 76],
        tonic: 71,
        tonicMode: 'minor',
        keySignature: 'Bminor',
        keyLabel: 'Si minore (2♯)',
        preferFlats: false,
        requiredAlteredMidis: [66, 73],
        secondaryAlteredMidis: [73],
      };
    }
    return {
      pool: [62, 63, 65, 67, 69, 70, 72, 74, 75],
      tonic: 67,
      tonicMode: 'minor',
      keySignature: 'Gminor',
      keyLabel: 'Sol minore (2♭)',
      preferFlats: true,
      requiredAlteredMidis: [63, 70, 75],
      secondaryAlteredMidis: [63, 75],
    };
  }
  if (moduleId === 'melodico-13') {
    // Passing & neighbor chromatics (prepared by semitone & resolved by semitone)
    const slot = v % 3;
    if (slot === 0) {
      return {
        pool: [60, 62, 64, 65, 67, 69, 71, 72, 74],
        tonic: 60,
        tonicMode: 'major',
        keySignature: 'C',
        keyLabel: 'Do maggiore · Cromatismi',
        preferFlats: false,
        requiredAlteredMidis: [61, 63, 66, 68, 70, 73],
        chromaticMotifs: [
          [60, 61, 62],
          [64, 63, 62],
          [65, 66, 67],
          [67, 66, 67],
          [69, 68, 69],
          [69, 70, 69],
          [72, 73, 74],
        ],
      };
    }
    if (slot === 1) {
      return {
        pool: [62, 64, 66, 67, 69, 71, 72, 74],
        tonic: 67,
        tonicMode: 'major',
        keySignature: 'G',
        keyLabel: 'Sol maggiore · Cromatismi',
        preferFlats: false,
        requiredAlteredMidis: [63, 65, 68, 70, 73],
        chromaticMotifs: [
          [67, 68, 69],
          [69, 68, 69],
          [71, 70, 69],
          [72, 73, 74],
          [64, 63, 64],
        ],
      };
    }
    return {
      pool: [60, 62, 64, 65, 67, 69, 70, 72, 74],
      tonic: 65,
      tonicMode: 'major',
      keySignature: 'F',
      keyLabel: 'Fa maggiore · Cromatismi',
      preferFlats: true,
      requiredAlteredMidis: [61, 63, 66, 68, 71, 73],
      chromaticMotifs: [
        [65, 66, 67],
        [67, 66, 67],
        [69, 68, 67],
        [70, 71, 72],
        [62, 61, 62],
      ],
    };
  }
  // melodico-14: Secondary leading tones & passing modulations in Do magg. (Do4–Mi5)
  return {
    pool: [60, 62, 64, 65, 67, 69, 71, 72, 74, 76],
    tonic: 60,
    tonicMode: 'major',
    keySignature: 'C',
    keyLabel: 'Do magg. · Sensibili secondarie',
    preferFlats: false,
    requiredAlteredMidis: [61, 63, 66, 68, 70, 73, 75],
    chromaticMotifs: [
      [67, 66, 67], // V/V leading tone
      [64, 66, 67], // tonicization of V
      [69, 68, 69], // V/vi leading tone
      [64, 68, 69], // E -> G# -> A
      [72, 70, 69], // V/IV b7 -> 3 of IV
      [62, 61, 62], // V/ii leading tone
      [72, 73, 74], // C5 -> C#5 -> D5
    ],
  };
}

function findPairsWithSemitoneRange(
  pool: number[],
  minSemi: number,
  maxSemi: number,
): [number, number][] {
  const pairs: [number, number][] = [];
  for (let i = 0; i < pool.length; i++) {
    for (let j = 0; j < pool.length; j++) {
      if (i === j) continue;
      const d = Math.abs(pool[j] - pool[i]);
      if (d >= minSemi && d <= maxSemi) {
        pairs.push([pool[i], pool[j]]);
      }
    }
  }
  return pairs;
}

/**
 * Constructive, conservatory-authentic melodic phrase builder that guarantees each
 * level's exact target interval, mode, key-signature alterations, or chromatic figures
 * appear musically with natural voice-leading and contrary-motion recovery.
 */
function buildMelodicPitchSequence(
  moduleId: SolfeggioModuleId,
  totalSounded: number,
  keySpec: MelodicKeySpec,
  rng: () => number,
): number[] {
  const { pool, tonic } = keySpec;
  if (totalSounded <= 0) return [];
  if (totalSounded === 1) return [tonic];

  const seq: number[] = [tonic];

  // Helper: pick next diatonic step from current note toward target or within maxIndexJump
  const stepToward = (fromMidi: number, targetMidi: number, maxStepIdx: number): number => {
    const fi = pool.indexOf(fromMidi);
    const ti = pool.indexOf(targetMidi);
    if (fi < 0 || ti < 0) return targetMidi;
    const diff = ti - fi;
    if (Math.abs(diff) <= maxStepIdx) return targetMidi;
    const step = Math.sign(diff) * Math.min(maxStepIdx, Math.abs(diff));
    return pool[Math.max(0, Math.min(pool.length - 1, fi + step))];
  };

  // M1: strictly stepwise inside Do4..Sol4 (max 1 scale degree = 2nd)
  if (moduleId === 'melodico-1') {
    for (let i = 1; i < totalSounded - 1; i++) {
      const curIdx = Math.max(0, pool.indexOf(seq[i - 1]));
      const choices = [-1, 1, -1, 1, 0].map((d) => Math.max(0, Math.min(pool.length - 1, curIdx + d)));
      seq.push(pool[choices[Math.floor(rng() * choices.length)]]);
    }
    // Smoothly approach tonic if >1 step away
    if (seq.length >= 2) {
      const lastIdx = pool.indexOf(seq[seq.length - 1]);
      if (lastIdx > 1) {
        seq[seq.length - 1] = pool[1]; // Re4 -> Do4
      }
    }
    seq.push(tonic);
    return seq;
  }

  // M2..M7: Focused interval study levels (3rd, 4th, 5th, 6th, 7th, 8th)
  const intervalConfig: Partial<
    Record<
      SolfeggioModuleId,
      {
        targetMinSemi: number;
        targetMaxSemi: number;
        maxAllowedSemi: number;
        desiredHits: number;
        maxFillerStepIdx: number;
      }
    >
  > = {
    'melodico-2': { targetMinSemi: 3, targetMaxSemi: 4, maxAllowedSemi: 4, desiredHits: 5, maxFillerStepIdx: 2 },
    'melodico-3': { targetMinSemi: 5, targetMaxSemi: 5, maxAllowedSemi: 5, desiredHits: 4, maxFillerStepIdx: 2 },
    'melodico-4': { targetMinSemi: 7, targetMaxSemi: 7, maxAllowedSemi: 7, desiredHits: 4, maxFillerStepIdx: 2 },
    'melodico-5': { targetMinSemi: 8, targetMaxSemi: 9, maxAllowedSemi: 9, desiredHits: 4, maxFillerStepIdx: 2 },
    'melodico-6': { targetMinSemi: 10, targetMaxSemi: 11, maxAllowedSemi: 11, desiredHits: 3, maxFillerStepIdx: 2 },
    'melodico-7': { targetMinSemi: 12, targetMaxSemi: 12, maxAllowedSemi: 12, desiredHits: 3, maxFillerStepIdx: 4 },
  };

  const cfg = intervalConfig[moduleId];
  if (cfg) {
    const targetPairs = findPairsWithSemitoneRange(pool, cfg.targetMinSemi, cfg.targetMaxSemi);
    // Spread planned target-interval slots cleanly through the phrase
    const hitSlots = new Set<number>();
    const usableSpan = Math.max(2, totalSounded - 3);
    for (let h = 0; h < cfg.desiredHits; h++) {
      const pos = Math.min(
        totalSounded - 3,
        Math.max(1, Math.round(1 + ((h + 0.35) * usableSpan) / cfg.desiredHits)),
      );
      hitSlots.add(pos);
    }

    let justLeapedDir = 0; // +1 went up, -1 went down -> trigger contrary stepwise compensation
    for (let i = 1; i < totalSounded - 1; i++) {
      const prev = seq[i - 1];
      const prevIdx = Math.max(0, pool.indexOf(prev));
      const remaining = totalSounded - 1 - i;

      if (hitSlots.has(i) && targetPairs.length > 0 && remaining >= 2) {
        // Prefer pairs starting from prev directly; otherwise any valid leap from prev within maxAllowedSemi
        const direct = targetPairs.filter(([a]) => a === prev);
        if (direct.length > 0) {
          const picked = direct[Math.floor(rng() * direct.length)];
          seq.push(picked[1]);
          justLeapedDir = Math.sign(picked[1] - prev);
          continue;
        }
        // Step onto the nearest anchor of a valid target pair, and schedule the leap on i+1
        const nearPairs = targetPairs.filter(([a]) => Math.abs(a - prev) <= cfg.maxAllowedSemi);
        if (nearPairs.length > 0 && remaining >= 3) {
          const chosen = nearPairs[Math.floor(rng() * nearPairs.length)];
          seq.push(chosen[0]);
          hitSlots.add(i + 1);
          justLeapedDir = 0;
          continue;
        }
      }

      // Legge di compensazione melodica: after wide leap (>=5 semitones), resolve by contrary step
      if (justLeapedDir !== 0 && cfg.targetMinSemi >= 5) {
        const compIdx = Math.max(0, Math.min(pool.length - 1, prevIdx - justLeapedDir));
        seq.push(pool[compIdx]);
        justLeapedDir = 0;
        continue;
      }
      justLeapedDir = 0;

      // In M2, bias upward in first half so upper octave (La4–Do5) is always explored musically
      const progress = i / Math.max(1, totalSounded - 1);
      let nextIdx = prevIdx;
      if (remaining === 1) {
        // Lead cadentially to tonic within maxAllowedSemi
        const candidates = pool
          .map((m, idx) => ({ m, idx }))
          .filter(
            ({ m }) =>
              m !== prev &&
              Math.abs(m - prev) <= cfg.maxAllowedSemi &&
              Math.abs(m - tonic) <= cfg.maxAllowedSemi &&
              m !== tonic,
          );
        if (candidates.length > 0) {
          const picked = candidates[Math.floor(rng() * candidates.length)];
          seq.push(picked.m);
          continue;
        }
      }

      const stepDeltas =
        progress < 0.55
          ? [1, 1, 2, -1, 2, 1].filter((d) => Math.abs(d) <= cfg.maxFillerStepIdx)
          : [-1, -1, -2, 1, -2, -1].filter((d) => Math.abs(d) <= cfg.maxFillerStepIdx);
      const d = stepDeltas[Math.floor(rng() * stepDeltas.length)] ?? 1;
      nextIdx = Math.max(0, Math.min(pool.length - 1, prevIdx + d));
      if (nextIdx === prevIdx) {
        nextIdx = prevIdx < pool.length - 1 ? prevIdx + 1 : prevIdx - 1;
      }
      // Enforce strict maxAllowedSemi cap
      if (Math.abs(pool[nextIdx] - prev) > cfg.maxAllowedSemi) {
        nextIdx = prevIdx + (nextIdx > prevIdx ? 1 : -1);
      }
      seq.push(pool[Math.max(0, Math.min(pool.length - 1, nextIdx))]);
    }

    // Ensure penultimate->tonic respects maxAllowedSemi cleanly
    const pen = seq[seq.length - 1];
    if (Math.abs(pen - tonic) > cfg.maxAllowedSemi) {
      seq[seq.length - 1] = stepToward(tonic, pen, 1);
    }
    seq.push(tonic);
    return seq;
  }

  // M8 (La minore armonica), M13 (Cromatismi di passaggio/volta), M14 (Sensibili secondarie):
  // Constructively weave authentic 3-note chromatic/leading-tone motifs into musical phrases
  if (
    (moduleId === 'melodico-8' || moduleId === 'melodico-13' || moduleId === 'melodico-14') &&
    keySpec.chromaticMotifs &&
    keySpec.chromaticMotifs.length > 0
  ) {
    const desiredMotifs = moduleId === 'melodico-8' ? 3 : 4;
    const motifs = keySpec.chromaticMotifs;
    let i = 1;
    let placedMotifs = 0;
    const motifSpacing = Math.max(3, Math.floor((totalSounded - 3) / desiredMotifs));

    while (i < totalSounded - 1) {
      const remaining = totalSounded - 1 - i;
      const shouldInject =
        placedMotifs < desiredMotifs &&
        remaining >= 3 &&
        (i >= 1 + placedMotifs * motifSpacing || remaining <= (desiredMotifs - placedMotifs) * 3 + 1);

      if (shouldInject) {
        const motif = motifs[Math.floor(rng() * motifs.length)];
        if (motif.length <= remaining) {
          for (const note of motif) {
            seq.push(note);
            i += 1;
          }
          placedMotifs += 1;
          continue;
        }
      }

      const prev = seq[seq.length - 1];
      let prevIdx = pool.indexOf(prev);
      if (prevIdx < 0) {
        // Find closest diatonic index after a chromatic tone
        prevIdx = pool.reduce(
          (best, val, idx) => (Math.abs(val - prev) < Math.abs(pool[best] - prev) ? idx : best),
          0,
        );
      }
      const deltaPool =
        moduleId === 'melodico-14'
          ? [-4, -3, -2, -1, 1, 2, 3, 4]
          : moduleId === 'melodico-8'
            ? [-3, -2, -1, 1, 2, 3]
            : [-2, -1, -1, 1, 1, 2];
      const d = deltaPool[Math.floor(rng() * deltaPool.length)];
      let nextIdx = Math.max(0, Math.min(pool.length - 1, prevIdx + d));
      if (nextIdx === prevIdx) {
        nextIdx = prevIdx < pool.length - 1 ? prevIdx + 1 : prevIdx - 1;
      }
      seq.push(pool[nextIdx]);
      i += 1;
    }

    // Authentic cadential close on tonic (for M8 prefer Sol#4 -> La4 at end when possible)
    if (moduleId === 'melodico-8' && seq.length >= 2) {
      seq[seq.length - 1] = 68; // Sol#4 -> La4 final cadence
    }
    seq.push(tonic);
    return seq;
  }

  // M9, M10, M11, M12: Expressive cantabile melodies with guaranteed visits to key-signature altered notes
  const requiredAltered = keySpec.requiredAlteredMidis ?? [];
  const secondaryAltered = keySpec.secondaryAlteredMidis ?? [];
  let alteredVisited = 0;
  let secondaryVisited = 0;

  for (let i = 1; i < totalSounded - 1; i++) {
    const prev = seq[i - 1];
    const prevIdx = Math.max(0, pool.indexOf(prev));
    const progress = i / Math.max(1, totalSounded - 1);

    // Gently attract melodic line to required key-signature accidentals so M11/M12 genuinely test them
    if (secondaryAltered.length > 0 && secondaryVisited < 2 && rng() < 0.36) {
      const target = secondaryAltered[Math.floor(rng() * secondaryAltered.length)];
      if (target !== prev && Math.abs(target - prev) <= 7) {
        seq.push(target);
        secondaryVisited += 1;
        alteredVisited += 1;
        continue;
      }
    }
    if (requiredAltered.length > 0 && alteredVisited < 4 && rng() < 0.42) {
      const candidates = requiredAltered.filter((m) => m !== prev && Math.abs(m - prev) <= 7);
      if (candidates.length > 0) {
        const target = candidates[Math.floor(rng() * candidates.length)];
        seq.push(target);
        alteredVisited += 1;
        if (secondaryAltered.includes(target)) secondaryVisited += 1;
        continue;
      }
    }

    const deltas =
      moduleId === 'melodico-10'
        ? progress < 0.52
          ? [-2, -1, 1, 2, 3, 4, 5, -3]
          : [-5, -4, -3, -2, -1, 1, 2, 3]
        : progress < 0.55
          ? [-2, -1, 1, 1, 2, 3, 4, -3]
          : [-4, -3, -2, -1, -1, 1, 2];
    const d = deltas[Math.floor(rng() * deltas.length)];
    let nextIdx = Math.max(0, Math.min(pool.length - 1, prevIdx + d));
    if (nextIdx === prevIdx) {
      nextIdx = prevIdx < pool.length - 1 ? prevIdx + 1 : prevIdx - 1;
    }
    const chosen = pool[nextIdx];
    if (requiredAltered.includes(chosen)) alteredVisited += 1;
    if (secondaryAltered.includes(chosen)) secondaryVisited += 1;
    seq.push(chosen);
  }

  seq.push(tonic);
  return seq;
}

/**
 * Guarantees every generated exercise strictly practices the target skills of its level
 * across all 4 Rhythmic and all 14 Melodic levels.
 */
function meetsModulePedagogicalCriteria(
  moduleId: SolfeggioModuleId,
  events: ExpectedBeatEvent[],
  ts: TimeSignatureSpec,
  keySpec?: MelodicKeySpec,
): boolean {
  const sounded = events.filter((e) => e.requiresOnset && e.expectedMidi !== null);
  const rests = events.filter((e) => e.isRest);
  const ties = events.filter((e) => e.isTiedContinuation);
  const eighths = sounded.filter((e) => e.figureDuration === 8 && !e.tupletNumerator);
  const dotted = events.filter((e) => e.dots === 1 && !e.isRest);
  const triplets = sounded.filter((e) => e.tupletNumerator === 3);
  const sixteenths = sounded.filter((e) => e.figureDuration === 16);

  if (sounded.length < 4) return false;

  if (moduleId === 'ritmico-1') {
    const distinctDurations = new Set(sounded.map((e) => e.figureDuration));
    return distinctDurations.size >= 2 && rests.length === 0 && eighths.length === 0;
  }

  if (moduleId === 'ritmico-2') {
    const distinctDurations = new Set(sounded.map((e) => e.figureDuration));
    return distinctDurations.size >= 2 && rests.length >= 2 && eighths.length === 0;
  }

  if (moduleId === 'ritmico-3') {
    const hasOffbeat = sounded.some((e) => Math.abs((e.beatInBar % 1) - 0.5) < 0.08 && e.figureDuration === 8 && events[e.index - 1]?.isRest);
    return eighths.length >= 6 && !hasOffbeat;
  }

  if (moduleId === 'ritmico-4') {
    const offbeatHits = events.filter(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        idx > 0 &&
        events[idx - 1].isRest &&
        events[idx - 1].figureDuration === 8 &&
        events[idx - 1].barIndex === e.barIndex,
    );
    return offbeatHits.length >= 3;
  }

  if (moduleId === 'ritmico-5') {
    const barlineTies = ties.filter((t) => Math.abs(t.beatInBar - 1) < 0.02 && t.barIndex > 0);
    return ties.length >= 3 && barlineTies.length >= 1;
  }

  if (moduleId === 'ritmico-6') {
    const dottedQuarters = events.filter((e) => !e.isRest && e.figureDuration === 4 && e.dots === 1);
    return dottedQuarters.length >= 3;
  }

  if (moduleId === 'ritmico-7') {
    // At least 3 full 16th-note quartets (>=12 sixteenth notes)
    return sixteenths.length >= 12;
  }

  if (moduleId === 'ritmico-8') {
    // Must contain BOTH gallop shapes: 8+16+16 and 16+16+8
    const hasForwardGallop = events.some(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        e.dots === 0 &&
        idx + 2 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 16 &&
        !events[idx + 2].isRest &&
        events[idx + 2].figureDuration === 16 &&
        events[idx + 2].barIndex === e.barIndex,
    );
    const hasReverseGallop = events.some(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 16 &&
        idx + 2 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 16 &&
        !events[idx + 2].isRest &&
        events[idx + 2].figureDuration === 8 &&
        events[idx + 2].barIndex === e.barIndex,
    );
    return hasForwardGallop && hasReverseGallop && sixteenths.length >= 8;
  }

  if (moduleId === 'ritmico-9') {
    const dottedEighths = events.filter((e) => !e.isRest && e.figureDuration === 8 && e.dots === 1);
    const rest16ths = events.filter((e) => e.isRest && e.figureDuration === 16);
    return dottedEighths.length >= 2 && rest16ths.length >= 1;
  }

  if (moduleId === 'ritmico-10') {
    const shortSyncCount = events.filter(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        idx + 2 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 4 &&
        !events[idx + 2].isRest &&
        events[idx + 2].figureDuration === 8 &&
        events[idx + 2].barIndex === e.barIndex,
    ).length;
    return shortSyncCount >= 2 && (shortSyncCount >= 3 || ties.length >= 1 || sounded.some((e) => e.figureDuration === 2 && Math.abs(e.beatInBar - 2) < 0.05));
  }

  if (moduleId === 'ritmico-11') {
    return triplets.length >= 9 && eighths.length >= 4;
  }

  if (moduleId === 'ritmico-12') {
    const hasEighthQuarter = events.some(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        idx + 1 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 4 &&
        events[idx + 1].barIndex === e.barIndex,
    );
    return ts.numerator === 6 && ts.denominator === 8 && eighths.length >= 6 && dotted.length >= 2 && hasEighthQuarter;
  }

  if (moduleId === 'ritmico-13') {
    return (
      (ts.numerator === 9 || ts.numerator === 12) &&
      ts.denominator === 8 &&
      sixteenths.length >= 2 &&
      eighths.length >= 8
    );
  }

  if (moduleId === 'ritmico-14') {
    if (ts.numerator === 5 && ts.denominator === 4) {
      return eighths.length >= 6 && (triplets.length >= 3 || dotted.length >= 1 || sixteenths.length >= 2);
    }
    return ts.numerator === 7 && ts.denominator === 8 && eighths.length >= 12;
  }

  // Melodic checks across M1..M14
  const midis = sounded.map((e) => e.expectedMidi as number);
  const minMidi = Math.min(...midis);
  const maxMidi = Math.max(...midis);
  const gaps: number[] = [];
  for (let i = 1; i < midis.length; i++) {
    gaps.push(Math.abs(midis[i] - midis[i - 1]));
  }
  const maxGap = gaps.length > 0 ? Math.max(...gaps) : 0;
  const countInRange = (lo: number, hi: number) => gaps.filter((g) => g >= lo && g <= hi).length;

  // Sezione A: Intervalli M1..M7
  if (moduleId === 'melodico-1') {
    const distinctPitches = new Set(midis);
    return distinctPitches.size >= 3 && maxMidi <= 67 && minMidi >= 60 && maxGap <= 2;
  }
  if (moduleId === 'melodico-2') {
    const upperOctaveNotes = midis.filter((m) => m >= 69).length;
    return upperOctaveNotes >= 2 && countInRange(3, 4) >= 4 && maxGap <= 4;
  }
  if (moduleId === 'melodico-3') {
    return countInRange(5, 5) >= 3 && maxGap <= 5;
  }
  if (moduleId === 'melodico-4') {
    return countInRange(7, 7) >= 3 && maxGap <= 7;
  }
  if (moduleId === 'melodico-5') {
    return countInRange(8, 9) >= 3 && maxGap <= 9;
  }
  if (moduleId === 'melodico-6') {
    return countInRange(10, 11) >= 2 && maxGap <= 11;
  }
  if (moduleId === 'melodico-7') {
    const distinctLeaps = new Set(gaps.filter((g) => g >= 3));
    return countInRange(12, 12) >= 2 && countInRange(3, 9) >= 3 && distinctLeaps.size >= 3;
  }

  // Sezione B: M8 La minore naturale & armonica
  if (moduleId === 'melodico-8') {
    let leadingResolutions = 0;
    for (let i = 0; i < midis.length - 1; i++) {
      if (midis[i] === 68 && midis[i + 1] === 69) leadingResolutions += 1;
    }
    return leadingResolutions >= 2 && midis[midis.length - 1] === 69;
  }

  // Sezione C: M9 (crome, levati, 3/4) & M10 (puntate, sincopi, terzine, 6/8)
  if (moduleId === 'melodico-9') {
    return eighths.length >= 6 && countInRange(3, 9) >= 2;
  }
  if (moduleId === 'melodico-10') {
    const hasSync = events.some(
      (e, idx) =>
        !e.isRest &&
        e.figureDuration === 8 &&
        idx + 2 < events.length &&
        !events[idx + 1].isRest &&
        events[idx + 1].figureDuration === 4 &&
        !events[idx + 2].isRest &&
        events[idx + 2].figureDuration === 8,
    );
    const rhythmOk =
      ts.numerator === 6 && ts.denominator === 8
        ? eighths.length >= 4 && dotted.length >= 2
        : dotted.length >= 2 || triplets.length >= 3 || hasSync;
    return maxMidi - minMidi >= 9 && rhythmOk;
  }

  // Sezione D: M11 (1 alteration) & M12 (2 alterations)
  if (moduleId === 'melodico-11') {
    const req = keySpec?.requiredAlteredMidis ?? [66, 70];
    const alteredHits = midis.filter((m) => req.includes(m)).length;
    return alteredHits >= 3 && eighths.length >= 2;
  }
  if (moduleId === 'melodico-12') {
    const req = keySpec?.requiredAlteredMidis ?? [66, 73, 63, 70, 75];
    const sec = keySpec?.secondaryAlteredMidis ?? [73, 63, 75];
    const alteredHits = midis.filter((m) => req.includes(m)).length;
    const secHits = midis.filter((m) => sec.includes(m)).length;
    return alteredHits >= 3 && secHits >= 1;
  }

  // Sezione E: M13 (prepared chromatic passing/neighbor) & M14 (secondary leading tones + leaps)
  if (moduleId === 'melodico-13') {
    const chromSet = new Set(keySpec?.requiredAlteredMidis ?? [61, 63, 66, 68, 70, 73]);
    let preparedChromatics = 0;
    for (let i = 1; i < midis.length - 1; i++) {
      if (
        chromSet.has(midis[i]) &&
        Math.abs(midis[i] - midis[i - 1]) === 1 &&
        Math.abs(midis[i + 1] - midis[i]) === 1
      ) {
        preparedChromatics += 1;
      }
    }
    return preparedChromatics >= 3;
  }

  // melodico-14: functional secondary leading tones + wide leaps
  const chromSet = new Set(keySpec?.requiredAlteredMidis ?? [61, 63, 66, 68, 70, 73, 75]);
  const chromHits = midis.filter((m) => chromSet.has(m)).length;
  return chromHits >= 3 && countInRange(5, 12) >= 2 && maxMidi - minMidi >= 10;
}

function formatAlphaTexAtom(
  atom: RhythmicAtomSpec,
  midi: number | null,
  prevDuration: SolfeggioFigureDuration | null,
  preferFlats = false,
): string {
  const durationPrefix = atom.figureDuration !== prevDuration ? `:${atom.figureDuration} ` : '';
  const mods: string[] = [];
  if (atom.dots === 1) mods.push('d');
  if (atom.tupletNumerator) mods.push(`tu ${atom.tupletNumerator}`);
  if (atom.isTiedContinuation) mods.push('-');
  const modStr = mods.length > 0 ? `{${mods.join(' ')}}` : '';

  if (atom.isRest || midi === null) {
    return `${durationPrefix}r${modStr}`;
  }
  const spelling = getPitchSpelling(midi, preferFlats);
  return `${durationPrefix}${spelling.alphaTex}${modStr}`;
}

export interface GenerateSolfeggioParams {
  moduleId: SolfeggioModuleId;
  seed: number;
  bpm?: number;
  barsCount?: number;
}

function buildSolfeggioCandidate(
  mod: SolfeggioModuleDef,
  baseSeed: number,
  attemptOffset: number,
  bpm: number,
  barsCount: number,
): { exercise: SolfeggioExercise; keySpec?: MelodicKeySpec } {
  const derivedSeed = (baseSeed + attemptOffset * 7919) >>> 0 || 101;
  const rng = createSeededRng(derivedSeed);

  // Rotate time signatures deterministically with baseSeed so consecutive "Nuovo spartito" runs vary meters
  const tsIndex = Math.abs(baseSeed) % mod.timeSignatures.length;
  const timeSignature = mod.timeSignatures[tsIndex] ?? mod.timeSignatures[0];

  const isEighthMeter = timeSignature.denominator === 8;
  const asymmetricVariant: 0 | 1 = ((Math.abs(baseSeed) + attemptOffset) % 2) as 0 | 1;
  const msPerQuarter = 60000 / bpm;
  const ticksToMs = (ticks: number): number => (ticks / TICKS_PER_QUARTER) * msPerQuarter;

  let meterGroupingLabel: string | undefined;
  let accentStepIndices: number[] = [0];
  let preCountBeats = timeSignature.numerator;
  let preCountBeatMs = msPerQuarter;

  if (timeSignature.numerator === 6 && timeSignature.denominator === 8) {
    meterGroupingLabel = '6/8 · 2 mov. ternari';
    accentStepIndices = [0, 3];
    preCountBeats = 6;
    preCountBeatMs = msPerQuarter * 0.5;
  } else if (timeSignature.numerator === 9 && timeSignature.denominator === 8) {
    meterGroupingLabel = '9/8 · 3 mov. ternari';
    accentStepIndices = [0, 3, 6];
    preCountBeats = 3;
    preCountBeatMs = msPerQuarter * 1.5;
  } else if (timeSignature.numerator === 12 && timeSignature.denominator === 8) {
    meterGroupingLabel = '12/8 · 4 mov. ternari';
    accentStepIndices = [0, 3, 6, 9];
    preCountBeats = 4;
    preCountBeatMs = msPerQuarter * 1.5;
  } else if (timeSignature.numerator === 7 && timeSignature.denominator === 8) {
    meterGroupingLabel = asymmetricVariant === 0 ? '7/8 (2+2+3)' : '7/8 (3+2+2)';
    accentStepIndices = asymmetricVariant === 0 ? [0, 2, 4] : [0, 3, 5];
    preCountBeats = 7;
    preCountBeatMs = msPerQuarter * 0.5;
  } else if (timeSignature.numerator === 5 && timeSignature.denominator === 4) {
    meterGroupingLabel = asymmetricVariant === 0 ? '5/4 (3+2)' : '5/4 (2+3)';
    accentStepIndices = asymmetricVariant === 0 ? [0, 3] : [0, 2];
    preCountBeats = 5;
    preCountBeatMs = msPerQuarter;
  } else if (isEighthMeter) {
    preCountBeats = timeSignature.numerator;
    preCountBeatMs = msPerQuarter * 0.5;
  }

  const keySpec =
    mod.courseType === 'melodic'
      ? getMelodicKeySpec(mod.id, Math.abs(baseSeed) + attemptOffset)
      : undefined;
  const tonic = keySpec?.tonic ?? 71;
  const preferFlats = keySpec?.preferFlats ?? false;

  // Build bars of atoms first
  const barsAtoms: RhythmicAtomSpec[][] = [];
  for (let b = 0; b < barsCount; b++) {
    const prevBar = b > 0 ? barsAtoms[b - 1] : null;
    const prevLastAtom = prevBar && prevBar.length > 0 ? prevBar[prevBar.length - 1] : null;
    const startsWithBarlineTie =
      mod.id === 'ritmico-5' &&
      b > 0 &&
      b % 2 === 1 &&
      Boolean(prevLastAtom && !prevLastAtom.isRest && !prevLastAtom.isTiedContinuation);

    const atoms =
      mod.courseType === 'rhythmic'
        ? buildRhythmicBarAtoms(mod.id, timeSignature, b, barsCount, rng, {
            startsWithBarlineTie,
            asymmetricVariant,
          })
        : buildMelodicBarAtoms(mod.id, timeSignature, b, barsCount, rng);
    barsAtoms.push(atoms);
  }

  // Count total sounded onset events so constructive phrase builder aligns start & cadence
  let totalSoundedIndices = 0;
  for (const bar of barsAtoms) {
    for (const atom of bar) {
      if (!atom.isRest && !atom.isTiedContinuation) {
        totalSoundedIndices += 1;
      }
    }
  }

  const melodicPitches =
    mod.courseType === 'melodic' && keySpec
      ? buildMelodicPitchSequence(mod.id, totalSoundedIndices, keySpec, rng)
      : [];

  const events: ExpectedBeatEvent[] = [];
  const barTexStrings: string[] = [];

  let cumulativeTick = 0;
  let prevMidi = tonic;
  let soundedCounter = 0;
  let globalIndex = 0;

  for (let b = 0; b < barsAtoms.length; b++) {
    const barAtoms = barsAtoms[b];
    const barStartTick = cumulativeTick;
    let prevDuration: SolfeggioFigureDuration | null = null;
    const atomTexParts: string[] = [];

    for (const atom of barAtoms) {
      const durTicks = atomTicks(atom);
      const startTick = cumulativeTick;
      const isTiedContinuation = Boolean(atom.isTiedContinuation);
      const requiresOnset = !atom.isRest && !isTiedContinuation;

      let midi: number | null = null;
      if (!atom.isRest) {
        if (mod.courseType === 'rhythmic') {
          midi = 71; // Neutral middle line B4
        } else if (isTiedContinuation) {
          midi = prevMidi;
        } else {
          midi = melodicPitches[soundedCounter] ?? tonic;
          prevMidi = midi;
          soundedCounter += 1;
        }
      }

      const expectedMs = ticksToMs(startTick);
      const durationMs = ticksToMs(durTicks);
      const beatInBar = 1 + (startTick - barStartTick) / TICKS_PER_QUARTER;

      // In chromatic levels (M13/M14) choose enharmonic spelling per-note (e.g. Bb4=70, Eb4=63, F#4=66, G#4=68, C#4=61)
      const notePreferFlats =
        mod.id === 'melodico-13' || mod.id === 'melodico-14'
          ? midi === 63 || midi === 70 || midi === 75
          : preferFlats;

      const spelling = midi !== null ? getPitchSpelling(midi, notePreferFlats) : null;
      const noteLabel = atom.isRest
        ? 'Pausa'
        : mod.courseType === 'rhythmic'
          ? isTiedContinuation
            ? 'Legatura'
            : 'Colpo'
          : (spelling?.italian ?? 'Nota');

      events.push({
        index: globalIndex,
        barIndex: b,
        beatInBar: Number(beatInBar.toFixed(2)),
        startTick,
        durationTicks: durTicks,
        expectedMs,
        endMs: expectedMs + durationMs,
        durationMs,
        figureDuration: atom.figureDuration,
        dots: atom.dots,
        tupletNumerator: atom.tupletNumerator,
        tupletDenominator: atom.tupletDenominator,
        isRest: atom.isRest,
        isTiedContinuation,
        requiresOnset,
        expectedMidi: midi,
        alphaTexPitch: spelling?.alphaTex ?? null,
        noteLabel,
      });

      atomTexParts.push(formatAlphaTexAtom(atom, midi, prevDuration, notePreferFlats));
      prevDuration = atom.figureDuration;
      cumulativeTick += durTicks;
      globalIndex += 1;
    }

    barTexStrings.push(atomTexParts.join(' '));
  }

  const clefDirective = mod.courseType === 'rhythmic' ? '\\clef N' : '\\clef G2';
  const ksDirective =
    mod.courseType === 'melodic' && keySpec?.keySignature && keySpec.keySignature !== 'C' && keySpec.keySignature !== 'Am'
      ? ` \\ks ${keySpec.keySignature}`
      : '';
  // Explicit \instrument piano sets alphaTab displayTranspositionPitch=0 so C4 renders as middle C (not guitar C5)
  const instrumentDirective = mod.courseType === 'melodic' ? ' \\instrument piano' : '';
  const header = `\\tempo ${bpm} . \\staff{score} ${clefDirective}${ksDirective} \\ts ${timeSignature.numerator} ${timeSignature.denominator} \\tuning piano${instrumentDirective}`;
  const alphaTex = `${header} ${barTexStrings.join(' | ')} |`;

  const firstOnset = events.find((e) => e.requiresOnset && e.expectedMidi !== null);

  return {
    keySpec,
    exercise: {
      id: `solf_${mod.id}_${baseSeed}_${bpm}`,
      moduleId: mod.id,
      courseType: mod.courseType,
      seed: baseSeed,
      bpm,
      barsCount,
      timeSignature,
      meterGroupingLabel,
      accentStepIndices,
      keySignature: keySpec?.keySignature,
      keyLabel: keySpec?.keyLabel,
      tonicMode: keySpec?.tonicMode,
      totalTicks: cumulativeTick,
      totalDurationMs: ticksToMs(cumulativeTick),
      preCountBeats,
      preCountBeatMs,
      tonicMidi: mod.courseType === 'melodic' ? tonic : null,
      firstNoteMidi: mod.courseType === 'melodic' ? (firstOnset?.expectedMidi ?? tonic) : null,
      alphaTex,
      events,
      soundedEventsCount: events.filter((e) => e.requiresOnset).length,
    },
  };
}

/**
 * Deterministically builds both a valid AlphaTex score string and the canonical
 * ExpectedBeatEvent[] millisecond timeline while enforcing strict level-authentic criteria
 * so higher modules never collapse into lower-level exercises.
 */
export function generateSolfeggioExercise(params: GenerateSolfeggioParams): SolfeggioExercise {
  const mod = SOLFEGGIO_MODULE_MAP[params.moduleId] ?? SOLFEGGIO_MODULES[0];
  const seed = Math.abs(Math.floor(params.seed)) || 101;
  const bpm = Math.max(mod.minBpm, Math.min(mod.maxBpm, Math.round(params.bpm ?? mod.defaultBpm)));
  const barsCount = Math.max(2, Math.min(8, Math.round(params.barsCount ?? mod.defaultBars)));

  let fallback: SolfeggioExercise | null = null;
  for (let attempt = 0; attempt < 64; attempt++) {
    const { exercise, keySpec } = buildSolfeggioCandidate(mod, seed, attempt, bpm, barsCount);
    if (!fallback) fallback = exercise;
    if (meetsModulePedagogicalCriteria(mod.id, exercise.events, exercise.timeSignature, keySpec)) {
      return exercise;
    }
  }
  return fallback!;
}

// ── Deterministic Matching & Evaluation Engine ────────────────────────────────

const BASE_PERFECT_MS = 60;
const BASE_GOOD_MS = 125;
const BASE_MAX_WINDOW_MS = 195;

export function computeSolfeggioSeal(
  overallAccuracyPct: number,
  meanAbsDeltaMs: number,
  attempts: number,
): MasterySeal {
  if (attempts <= 0 || overallAccuracyPct < 70) return 'none';
  if (overallAccuracyPct >= 90 && meanAbsDeltaMs <= 65) return 'gold';
  if (overallAccuracyPct >= 80 && meanAbsDeltaMs <= 95) return 'silver';
  return 'bronze';
}

const VOCAL_PERFECT_MS = 135;
const VOCAL_GOOD_MS = 245;
const VOCAL_PITCH_TOLERANCE_CENTS = 65;
const VOCAL_DRIFT_TOLERANCE_CENTS = 58;
const VOCAL_DRIFT_MAX_RAW_CENTS = 85;
const VOCAL_MAX_GLOBAL_BIAS_CENTS = 45;
const VOCAL_CLUSTER_RADIUS_CENTS = 68;

function computeMedian(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? Math.round((sorted[mid - 1] + sorted[mid]) / 2)
    : Math.round(sorted[mid]);
}

function pitchClassOf(midi: number): number {
  return ((Math.round(midi) % 12) + 12) % 12;
}

function frameMidiFloat(f: CapturedPitchFrame): number {
  if (Number.isFinite(f.frequencyHz) && f.frequencyHz > 20) {
    return 69 + 12 * Math.log2(f.frequencyHz / 440);
  }
  const cents = Number.isFinite(f.centsOff) ? f.centsOff : 0;
  return f.midi + cents / 100;
}

/** Signed distance in cents from expectedMidi (wrapped into (-600, +600] when octave-equivalent). */
function signedCentsDistance(
  sungMidiFloat: number,
  expectedMidi: number,
  allowOctaveEquivalent: boolean,
): number {
  let diffSemis = sungMidiFloat - expectedMidi;
  if (allowOctaveEquivalent) {
    diffSemis = ((((diffSemis + 6) % 12) + 12) % 12) - 6;
  }
  return diffSemis * 100;
}

interface WeightedVocalFrame extends CapturedPitchFrame {
  adjustedMs: number;
  midiFloat: number;
  weight: number;
}

interface VocalPitchCluster {
  centerMidiFloat: number;
  frames: WeightedVocalFrame[];
  totalWeight: number;
}

function computeClusterFromCenter(
  frames: WeightedVocalFrame[],
  seedMidiFloat: number,
  allowOctaveEquivalent: boolean,
  radiusCents: number,
): VocalPitchCluster {
  const members: WeightedVocalFrame[] = [];
  let weightSum = 0;
  let offsetWeightedSum = 0;
  let octaveWeightedSum = 0;

  for (const f of frames) {
    const distCents = signedCentsDistance(f.midiFloat, seedMidiFloat, allowOctaveEquivalent);
    if (Math.abs(distCents) <= radiusCents) {
      members.push(f);
      weightSum += f.weight;
      offsetWeightedSum += distCents * f.weight;
      // Track actual sung octave cleanly around the seed
      const octaveShift = allowOctaveEquivalent
        ? Math.round((f.midiFloat - seedMidiFloat) / 12) * 12
        : 0;
      octaveWeightedSum += octaveShift * f.weight;
    }
  }

  if (weightSum <= 0 || members.length === 0) {
    return { centerMidiFloat: seedMidiFloat, frames: [], totalWeight: 0 };
  }

  const refinedOffsetSemis = offsetWeightedSum / weightSum / 100;
  const meanOctaveShift = allowOctaveEquivalent
    ? Math.round(octaveWeightedSum / weightSum / 12) * 12
    : 0;

  return {
    centerMidiFloat: seedMidiFloat + refinedOffsetSemis + meanOctaveShift,
    frames: members,
    totalWeight: weightSum,
  };
}

function findDominantVocalCluster(
  frames: WeightedVocalFrame[],
  expectedMidi: number | null,
  prevExpectedMidi: number | null,
  nextExpectedMidi: number | null,
  allowOctaveEquivalent: boolean,
  durMs: number,
): VocalPitchCluster {
  let bestCluster: VocalPitchCluster = {
    centerMidiFloat: frames[0].midiFloat,
    frames: [frames[0]],
    totalWeight: frames[0].weight,
  };
  const totalWindowWeight = frames.reduce((acc, f) => acc + f.weight, 0);

  for (const seed of frames) {
    const cand = computeClusterFromCenter(
      frames,
      seed.midiFloat,
      allowOctaveEquivalent,
      VOCAL_CLUSTER_RADIUS_CENTS,
    );
    if (cand.totalWeight > bestCluster.totalWeight) {
      bestCluster = cand;
    }
  }

  // Legato transition / carry-over guard:
  // If the heaviest cluster is merely a carry-over from the previous note (or early glide to the next)
  // while the singer clearly settled onto the expected note for a meaningful portion of the window,
  // credit the target pitch cluster so timing reflects the transition instead of a false wrong-pitch.
  if (expectedMidi !== null && totalWindowWeight > 0) {
    const bestDistToTarget = Math.abs(
      signedCentsDistance(bestCluster.centerMidiFloat, expectedMidi, allowOctaveEquivalent),
    );
    if (bestDistToTarget > VOCAL_PITCH_TOLERANCE_CENTS) {
      const isPrevCarryOver =
        prevExpectedMidi !== null &&
        Math.abs(signedCentsDistance(prevExpectedMidi, expectedMidi, allowOctaveEquivalent)) >= 80 &&
        Math.abs(signedCentsDistance(bestCluster.centerMidiFloat, prevExpectedMidi, allowOctaveEquivalent)) <= 75;
      const isNextAnticipation =
        nextExpectedMidi !== null &&
        Math.abs(signedCentsDistance(nextExpectedMidi, expectedMidi, allowOctaveEquivalent)) >= 80 &&
        Math.abs(signedCentsDistance(bestCluster.centerMidiFloat, nextExpectedMidi, allowOctaveEquivalent)) <= 75;

      if (isPrevCarryOver || isNextAnticipation) {
        const targetCluster = computeClusterFromCenter(
          frames,
          expectedMidi,
          allowOctaveEquivalent,
          VOCAL_CLUSTER_RADIUS_CENTS,
        );
        const minTargetFrames = durMs <= 450 ? 1 : 2;
        if (
          targetCluster.frames.length >= minTargetFrames &&
          targetCluster.totalWeight >= totalWindowWeight * 0.35
        ) {
          return targetCluster;
        }
      }
    }
  }

  return bestCluster;
}

/**
 * Continuous two-pass pitch-contour evaluator for sung / acoustic melodic solfeggio via microphone.
 * Evaluates sustained vowel intonation using continuous cent clustering (immune to semitone-boundary
 * vibrato splitting, consonants, portamento glides, metronome transients, repeated notes, octave
 * shifts, and slight a-cappella global pitch-center drift).
 */
function evaluateVocalMelodicPerformance(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  pitchFrames: CapturedPitchFrame[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent: boolean;
    latencyOffsetMs: number;
  },
): SolfeggioEvaluationResult {
  const { allowOctaveEquivalent, latencyOffsetMs } = options;

  const adjustedFrames: WeightedVocalFrame[] = pitchFrames
    .filter((f) => Number.isFinite(f.timestampMs) && Number.isFinite(f.midi))
    .map((f) => ({
      ...f,
      adjustedMs: f.timestampMs - latencyOffsetMs,
      midiFloat: frameMidiFloat(f),
      weight: f.clarity * Math.max(0.25, Math.min(1.0, f.rms * 16)),
    }))
    .filter((f) => f.adjustedMs >= -300 && f.adjustedMs <= exercise.totalDurationMs + 380)
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const adjustedOnsets = capturedEvents
    .filter((c) => Number.isFinite(c.timestampMs))
    .map((c) => ({
      ...c,
      adjustedMs: c.timestampMs - latencyOffsetMs,
    }))
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const onsetExpected = exercise.events.filter((e) => e.requiresOnset);

  // Precompute next sounded expected MIDI for each event (for legato anticipation guard)
  const nextSoundedMidiByIndex = new Map<number, number | null>();
  let upcomingMidi: number | null = null;
  for (let i = exercise.events.length - 1; i >= 0; i--) {
    const ev = exercise.events[i];
    nextSoundedMidiByIndex.set(ev.index, upcomingMidi);
    if (ev.requiresOnset && ev.expectedMidi !== null) {
      upcomingMidi = ev.expectedMidi;
    } else if (ev.isRest) {
      upcomingMidi = null;
    }
  }

  // Pass 1: Extract sustained continuous pitch cluster per sounded note
  interface SoundedPass1 {
    event: ExpectedBeatEvent;
    prevSoundedExpectedMidi: number | null;
    prevWasRest: boolean;
    cluster: VocalPitchCluster | null;
    rawErrorCents: number | null;
    wrappedErrorCents: number | null;
  }

  const pass1ByIndex = new Map<number, SoundedPass1>();
  const nearErrorsForGlobalBias: number[] = [];
  let soundedWithFramesCount = 0;

  let prevSoundedExpectedMidi: number | null = null;
  let prevWasRest = true;

  for (const ev of exercise.events) {
    if (ev.isRest) {
      prevWasRest = true;
      continue;
    }
    if (ev.isTiedContinuation) {
      continue;
    }

    const dur = ev.durationMs;
    const coreLeadIn = Math.min(130, Math.round(dur * 0.2));
    const coreTailTrim = Math.min(70, Math.round(dur * 0.12));
    const coreStart = ev.expectedMs + coreLeadIn;
    const coreEnd = Math.max(coreStart + 80, ev.endMs - coreTailTrim);

    let noteFrames = adjustedFrames.filter(
      (f) => f.adjustedMs >= coreStart && f.adjustedMs <= coreEnd,
    );
    if (noteFrames.length < 2) {
      noteFrames = adjustedFrames.filter(
        (f) => f.adjustedMs >= ev.expectedMs - 90 && f.adjustedMs <= ev.endMs + 90,
      );
    }

    const hasSingleClearFrame = noteFrames.length === 1 && noteFrames[0].clarity >= 0.68;
    const minRequiredFrames = hasSingleClearFrame ? 1 : 2;

    if (noteFrames.length < minRequiredFrames) {
      pass1ByIndex.set(ev.index, {
        event: ev,
        prevSoundedExpectedMidi,
        prevWasRest,
        cluster: null,
        rawErrorCents: null,
        wrappedErrorCents: null,
      });
    } else {
      const nextMidi = nextSoundedMidiByIndex.get(ev.index) ?? null;
      const cluster = findDominantVocalCluster(
        noteFrames,
        ev.expectedMidi,
        prevWasRest ? null : prevSoundedExpectedMidi,
        nextMidi,
        allowOctaveEquivalent,
        dur,
      );
      const rawErrorCents =
        ev.expectedMidi !== null
          ? signedCentsDistance(cluster.centerMidiFloat, ev.expectedMidi, allowOctaveEquivalent)
          : 0;
      const wrappedErrorCents =
        ev.expectedMidi !== null
          ? signedCentsDistance(cluster.centerMidiFloat, ev.expectedMidi, true)
          : 0;

      soundedWithFramesCount += 1;
      if (Math.abs(rawErrorCents) <= VOCAL_DRIFT_MAX_RAW_CENTS) {
        nearErrorsForGlobalBias.push(rawErrorCents);
      }

      pass1ByIndex.set(ev.index, {
        event: ev,
        prevSoundedExpectedMidi,
        prevWasRest,
        cluster,
        rawErrorCents,
        wrappedErrorCents,
      });
    }

    prevSoundedExpectedMidi = ev.expectedMidi;
    prevWasRest = false;
  }

  // Estimate singer's global a-cappella tuning center (capped at ±45 cents so semitone errors never pass)
  let globalTuningBiasCents = 0;
  const minNearForBias = Math.min(3, Math.max(1, soundedWithFramesCount));
  if (
    soundedWithFramesCount > 0 &&
    nearErrorsForGlobalBias.length >= minNearForBias &&
    nearErrorsForGlobalBias.length >= soundedWithFramesCount * 0.5
  ) {
    globalTuningBiasCents = Math.max(
      -VOCAL_MAX_GLOBAL_BIAS_CENTS,
      Math.min(VOCAL_MAX_GLOBAL_BIAS_CENTS, computeMedian(nearErrorsForGlobalBias)),
    );
  }

  // Pass 2: Grade timing & intonation with continuous tolerance and global tuning-center adaptation
  const beatResults: EvaluatedBeatResult[] = [];
  let perfectCount = 0;
  let goodCount = 0;
  let earlyCount = 0;
  let lateCount = 0;
  let missedCount = 0;
  let wrongPitchCount = 0;
  let octaveMismatchCount = 0;
  let extraOnRestCount = 0;
  let matchedCount = 0;
  let timingScoreSum = 0;
  let pitchCorrectCount = 0;
  const matchedAbsDeltas: number[] = [];
  const matchedSignedDeltas: number[] = [];

  for (const ev of exercise.events) {
    if (ev.isRest) {
      const restCoreStart = ev.expectedMs + 145;
      const restCoreEnd = ev.endMs - 90;
      const voicedInRest =
        restCoreEnd > restCoreStart
          ? adjustedFrames.filter(
              (f) =>
                f.adjustedMs >= restCoreStart &&
                f.adjustedMs <= restCoreEnd &&
                f.clarity >= 0.78,
            )
          : [];
      const hasSingingInRest = voicedInRest.length >= 8;
      if (hasSingingInRest) {
        extraOnRestCount += 1;
      }
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: true,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: null,
        expectedLabel: 'Pausa',
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: hasSingingInRest ? 'extra-on-rest' : 'rest-ok',
        feedbackLabel: hasSingingInRest ? 'Voce su pausa' : 'Pausa rispettata',
        timingScore: hasSingingInRest ? 0 : 100,
        pitchCorrect: !hasSingingInRest,
      });
      continue;
    }

    if (ev.isTiedContinuation) {
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: false,
        isTiedContinuation: true,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'tie-hold',
        feedbackLabel: 'Tenuta su legatura',
        timingScore: 100,
        pitchCorrect: true,
      });
      continue;
    }

    const p1 = pass1ByIndex.get(ev.index);
    if (!p1 || !p1.cluster) {
      missedCount += 1;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: true,
        isRest: false,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'missed',
        feedbackLabel: 'Mancata',
        timingScore: 0,
        pitchCorrect: false,
      });
      continue;
    }

    const { cluster } = p1;
    const expectedMidi = ev.expectedMidi;
    const rawErrorCents = p1.rawErrorCents ?? 0;
    const wrappedErrorCents = p1.wrappedErrorCents ?? 0;
    const adjustedErrorCents = rawErrorCents - globalTuningBiasCents;

    const directPitchOk = Math.abs(rawErrorCents) <= VOCAL_PITCH_TOLERANCE_CENTS;
    const driftAdaptedPitchOk =
      Math.abs(globalTuningBiasCents) >= 10 &&
      Math.abs(rawErrorCents) <= VOCAL_DRIFT_MAX_RAW_CENTS &&
      Math.abs(adjustedErrorCents) <= VOCAL_DRIFT_TOLERANCE_CENTS;

    const pitchCorrect = expectedMidi === null ? true : directPitchOk || driftAdaptedPitchOk;
    const isOctaveOnlyMismatch =
      expectedMidi !== null &&
      !allowOctaveEquivalent &&
      !pitchCorrect &&
      Math.abs(wrappedErrorCents) <= VOCAL_PITCH_TOLERANCE_CENTS &&
      Math.abs(rawErrorCents) >= 600;

    if (isOctaveOnlyMismatch) {
      octaveMismatchCount += 1;
    }

    // Compute clean display MIDI: when pitch is accepted, display the matched pitch class in the
    // singer's sung octave so a +53c note isn't confusingly labeled as the neighboring semitone.
    const dominantMidi =
      pitchCorrect && expectedMidi !== null
        ? allowOctaveEquivalent
          ? expectedMidi + Math.round((cluster.centerMidiFloat - expectedMidi) / 12) * 12
          : expectedMidi
        : Math.round(cluster.centerMidiFloat);
    const displayCentsOff =
      expectedMidi !== null && pitchCorrect
        ? Math.round(rawErrorCents)
        : Math.round((cluster.centerMidiFloat - Math.round(cluster.centerMidiFloat)) * 100);

    // Estimate vocal attack / entry timing around ev.expectedMs
    const dur = ev.durationMs;
    const coreLeadIn = Math.min(130, Math.round(dur * 0.2));
    const coreTailTrim = Math.min(70, Math.round(dur * 0.12));
    const coreEnd = Math.max(ev.expectedMs + coreLeadIn + 80, ev.endMs - coreTailTrim);
    const isRepeatedPitch =
      !p1.prevWasRest &&
      p1.prevSoundedExpectedMidi !== null &&
      expectedMidi !== null &&
      pitchClassOf(p1.prevSoundedExpectedMidi) === pitchClassOf(expectedMidi);

    const entryLeadMs = Math.min(190, Math.round(dur * 0.42));
    const entryWindowStart = ev.expectedMs - entryLeadMs;
    const entryWindowEnd = Math.min(ev.endMs, ev.expectedMs + Math.max(280, Math.round(dur * 0.58)));
    const isInWinningCluster = (f: WeightedVocalFrame): boolean =>
      Math.abs(
        signedCentsDistance(f.midiFloat, cluster.centerMidiFloat, allowOctaveEquivalent),
      ) <= 75;

    let detectedEntryMs: number | null = null;

    if (isRepeatedPitch) {
      const nearestOnset = adjustedOnsets
        .filter((o) => o.adjustedMs >= entryWindowStart && o.adjustedMs <= entryWindowEnd)
        .sort((a, b) => Math.abs(a.adjustedMs - ev.expectedMs) - Math.abs(b.adjustedMs - ev.expectedMs))[0];
      if (nearestOnset) {
        detectedEntryMs = nearestOnset.adjustedMs;
      } else {
        const localFrames = adjustedFrames.filter(
          (f) => f.adjustedMs >= entryWindowStart && f.adjustedMs <= entryWindowEnd,
        );
        for (let i = 1; i < localFrames.length; i++) {
          if (localFrames[i].adjustedMs - localFrames[i - 1].adjustedMs >= 32) {
            detectedEntryMs = localFrames[i].adjustedMs;
            break;
          }
        }
        if (detectedEntryMs === null && localFrames.length >= 4) {
          let minRms = Infinity;
          let minIdx = -1;
          for (let i = 1; i < localFrames.length - 1; i++) {
            if (localFrames[i].rms < minRms) {
              minRms = localFrames[i].rms;
              minIdx = i;
            }
          }
          const peakRms = Math.max(...localFrames.map((f) => f.rms));
          if (minIdx > 0 && minRms < peakRms * 0.78) {
            detectedEntryMs = localFrames[minIdx + 1].adjustedMs;
          }
        }
        if (detectedEntryMs === null) {
          detectedEntryMs = ev.expectedMs;
        }
      }
    } else {
      const searchFrames = adjustedFrames.filter(
        (f) => f.adjustedMs >= entryWindowStart && f.adjustedMs <= entryWindowEnd,
      );
      for (let i = 0; i < searchFrames.length; i++) {
        const f = searchFrames[i];
        if (!isInWinningCluster(f)) continue;
        if (i === 0) {
          const earlierSame = adjustedFrames.some(
            (e) =>
              e.adjustedMs >= ev.expectedMs - 340 &&
              e.adjustedMs < entryWindowStart &&
              isInWinningCluster(e),
          );
          if (!earlierSame || ev.index === 0 || p1.prevWasRest) {
            detectedEntryMs = f.adjustedMs;
            break;
          }
        } else {
          const prevF = searchFrames[i - 1];
          const gapMs = f.adjustedMs - prevF.adjustedMs;
          if (gapMs >= 45 || !isInWinningCluster(prevF)) {
            detectedEntryMs = f.adjustedMs;
            break;
          }
        }
      }
      if (detectedEntryMs === null) {
        const earliestInNote = adjustedFrames.find(
          (f) =>
            f.adjustedMs >= entryWindowStart &&
            f.adjustedMs <= coreEnd &&
            isInWinningCluster(f),
        );
        detectedEntryMs = earliestInNote ? earliestInNote.adjustedMs : cluster.frames[0].adjustedMs;
      }

      // Credit preceding consonant attack ("Fa", "Sol", "Si", "Re") up to 130ms before vowel onset
      // when it lands closer to the beat than the stabilized vowel frame.
      if (detectedEntryMs > ev.expectedMs + 25) {
        const vowelEntryMs = detectedEntryMs;
        const consonantOnset = adjustedOnsets
          .filter(
            (o) =>
              o.adjustedMs >= Math.max(entryWindowStart, vowelEntryMs - 130) &&
              o.adjustedMs < vowelEntryMs,
          )
          .sort((a, b) => Math.abs(a.adjustedMs - ev.expectedMs) - Math.abs(b.adjustedMs - ev.expectedMs))[0];
        if (
          consonantOnset &&
          Math.abs(consonantOnset.adjustedMs - ev.expectedMs) < Math.abs(vowelEntryMs - ev.expectedMs)
        ) {
          detectedEntryMs = consonantOnset.adjustedMs;
        }
      }
    }

    const deltaMs = Math.round(detectedEntryMs - ev.expectedMs);
    const absDelta = Math.abs(deltaMs);
    matchedCount += 1;
    matchedAbsDeltas.push(absDelta);
    matchedSignedDeltas.push(deltaMs);

    let timingStatus: BeatEvaluationStatus;
    let timingScore: number;
    if (absDelta <= VOCAL_PERFECT_MS) {
      timingStatus = 'perfect';
      timingScore = 100;
      perfectCount += 1;
    } else if (absDelta <= VOCAL_GOOD_MS) {
      timingStatus = 'good';
      timingScore = 84;
      goodCount += 1;
    } else if (deltaMs < 0) {
      timingStatus = 'early';
      timingScore = 56;
      earlyCount += 1;
    } else {
      timingStatus = 'late';
      timingScore = 56;
      lateCount += 1;
    }

    if (pitchCorrect) {
      pitchCorrectCount += 1;
    } else {
      wrongPitchCount += 1;
    }

    const finalStatus: BeatEvaluationStatus = pitchCorrect ? timingStatus : 'wrong-pitch';
    const deltaSign = deltaMs >= 0 ? `+${deltaMs}ms` : `${deltaMs}ms`;
    const detectedLabel = midiToItalianLabel(dominantMidi);
    const octaveNoteSuffix =
      expectedMidi !== null && dominantMidi !== expectedMidi ? `${detectedLabel} · ` : '';

    let feedbackLabel: string;
    if (isOctaveOnlyMismatch) {
      feedbackLabel = `Ottava diversa: ${detectedLabel} (attesa ${ev.noteLabel})`;
    } else if (!pitchCorrect) {
      feedbackLabel = `Intonazione ${detectedLabel} (attesa ${ev.noteLabel}) · ${deltaSign}`;
    } else if (timingStatus === 'perfect') {
      feedbackLabel = `Perfetto (${octaveNoteSuffix}${deltaSign})`;
    } else if (timingStatus === 'good') {
      feedbackLabel = `A tempo (${octaveNoteSuffix}${deltaSign})`;
    } else if (timingStatus === 'early') {
      feedbackLabel = `Anticipo (${octaveNoteSuffix}${deltaSign})`;
    } else {
      feedbackLabel = `Ritardo (${octaveNoteSuffix}${deltaSign})`;
    }

    timingScoreSum += timingScore;

    beatResults.push({
      expectedIndex: ev.index,
      barIndex: ev.barIndex,
      requiresOnset: true,
      isRest: false,
      isTiedContinuation: false,
      expectedMs: ev.expectedMs,
      expectedMidi: ev.expectedMidi,
      expectedLabel: ev.noteLabel,
      matchedTimestampMs: Math.round(detectedEntryMs),
      deltaMs,
      detectedMidi: dominantMidi,
      detectedLabel,
      centsOff: displayCentsOff,
      status: finalStatus,
      feedbackLabel,
      timingScore,
      pitchCorrect,
    });
  }

  const soundedCount = Math.max(1, onsetExpected.length);
  const rawTimingPct = Math.round(timingScoreSum / soundedCount);
  const extraPenalty = extraOnRestCount * 6;
  const timingAccuracyPct = Math.max(0, Math.min(100, rawTimingPct - extraPenalty));
  const pitchAccuracyPct = Math.max(0, Math.min(100, Math.round((pitchCorrectCount / soundedCount) * 100)));
  const overallAccuracyPct = Math.round(timingAccuracyPct * 0.4 + pitchAccuracyPct * 0.6);

  const meanAbsDeltaMs =
    matchedAbsDeltas.length > 0
      ? Math.round(matchedAbsDeltas.reduce((acc, v) => acc + v, 0) / matchedAbsDeltas.length)
      : 0;

  const meanSignedDeltaMs =
    matchedSignedDeltas.length > 0
      ? Math.round(
          matchedSignedDeltas.reduce((acc, v) => acc + v, 0) / matchedSignedDeltas.length,
        )
      : 0;

  const deltaStdDevMs =
    matchedSignedDeltas.length > 1
      ? Math.round(
          Math.sqrt(
            matchedSignedDeltas.reduce(
              (acc, v) => acc + (v - meanSignedDeltaMs) ** 2,
              0,
            ) / matchedSignedDeltas.length,
          ),
        )
      : 0;

  const earnedSeal = computeSolfeggioSeal(overallAccuracyPct, meanAbsDeltaMs, 1);

  const tempoFactor = 0.85 + (exercise.bpm - 50) / 160;
  const baseXp =
    overallAccuracyPct < 40
      ? Math.max(10, Math.round(soundedCount * 1.5))
      : Math.max(
          20,
          Math.round(soundedCount * 9 * (overallAccuracyPct / 100) * tempoFactor * 1.2),
        );

  const qualifiesForStreak = soundedCount >= 5 && overallAccuracyPct >= 70;

  return {
    exerciseId: exercise.id,
    moduleId: exercise.moduleId,
    courseType: exercise.courseType,
    bpm: exercise.bpm,
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs,
    soundedCount,
    matchedCount,
    perfectCount,
    goodCount,
    earlyCount,
    lateCount,
    missedCount,
    wrongPitchCount,
    octaveMismatchCount,
    extraOnRestCount,
    unmatchedExtraHits: 0,
    timingAccuracyPct,
    pitchAccuracyPct,
    overallAccuracyPct,
    meanAbsDeltaMs,
    meanSignedDeltaMs,
    deltaStdDevMs,
    earnedSeal,
    baseXp,
    qualifiesForStreak,
    beatResults,
  };
}

/**
 * Automatically finds the best constant hardware/Bluetooth latency offset for a vocal
 * melodic recording. Because a constant shift cannot fix out-of-tune singing or erratic
 * rhythm, it strictly compensates real device round-trip audio latency on the very first try.
 */
export function findBestVocalLatencyEvaluation(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  pitchFrames: CapturedPitchFrame[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent?: boolean;
    currentOffsetMs: number;
  },
): { evaluation: SolfeggioEvaluationResult; adoptedOffsetMs: number | null } {
  const allowOctaveEquivalent = options.allowOctaveEquivalent ?? true;
  const baseOffset = Math.max(-150, Math.min(280, Math.round(options.currentOffsetMs)));
  const baseEval = evaluateSolfeggioPerformance(exercise, capturedEvents, {
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs: baseOffset,
    pitchFrames,
  });

  if (
    exercise.courseType !== 'melodic' ||
    options.inputMode !== 'mic' ||
    pitchFrames.length < 6 ||
    (baseEval.overallAccuracyPct >= 96 && baseEval.pitchAccuracyPct === 100)
  ) {
    return { evaluation: baseEval, adoptedOffsetMs: null };
  }

  const candidateOffsets = Array.from(
    new Set(
      [
        baseOffset,
        -60,
        0,
        50,
        100,
        150,
        200,
        250,
        280,
        Math.max(-150, Math.min(280, baseOffset + baseEval.meanSignedDeltaMs)),
      ].map((v) => Math.max(-150, Math.min(280, Math.round(v)))),
    ),
  );

  let bestEval = baseEval;
  let bestOffset = baseOffset;

  for (const offset of candidateOffsets) {
    if (offset === baseOffset) continue;
    const cand = evaluateSolfeggioPerformance(exercise, capturedEvents, {
      inputMode: options.inputMode,
      allowOctaveEquivalent,
      latencyOffsetMs: offset,
      pitchFrames,
    });
    const betterOverall = cand.overallAccuracyPct > bestEval.overallAccuracyPct;
    const tiedOverallBetterPitch =
      cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
      cand.pitchAccuracyPct > bestEval.pitchAccuracyPct;
    const tiedBothLowerDelta =
      cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
      cand.pitchAccuracyPct === bestEval.pitchAccuracyPct &&
      cand.meanAbsDeltaMs + 10 < bestEval.meanAbsDeltaMs;

    if (betterOverall || tiedOverallBetterPitch || tiedBothLowerDelta) {
      bestEval = cand;
      bestOffset = offset;
    }
  }

  // Refine finely around winning offset (±25ms) for tight hardware sync
  if (bestOffset !== baseOffset) {
    for (const fineDelta of [-25, 25]) {
      const fineOffset = Math.max(-150, Math.min(280, bestOffset + fineDelta));
      const cand = evaluateSolfeggioPerformance(exercise, capturedEvents, {
        inputMode: options.inputMode,
        allowOctaveEquivalent,
        latencyOffsetMs: fineOffset,
        pitchFrames,
      });
      if (
        cand.overallAccuracyPct > bestEval.overallAccuracyPct ||
        (cand.overallAccuracyPct === bestEval.overallAccuracyPct &&
          cand.meanAbsDeltaMs + 5 < bestEval.meanAbsDeltaMs)
      ) {
        bestEval = cand;
        bestOffset = fineOffset;
      }
    }
  }

  const significantImprovement =
    bestEval.pitchAccuracyPct >= 55 &&
    (bestEval.overallAccuracyPct >= baseEval.overallAccuracyPct + 5 ||
      (bestEval.pitchAccuracyPct >= baseEval.pitchAccuracyPct + 8 &&
        bestEval.overallAccuracyPct >= baseEval.overallAccuracyPct));

  if (significantImprovement && Math.abs(bestOffset - baseOffset) >= 20) {
    return { evaluation: bestEval, adoptedOffsetMs: bestOffset };
  }

  return { evaluation: baseEval, adoptedOffsetMs: null };
}

export function evaluateSolfeggioPerformance(
  exercise: SolfeggioExercise,
  capturedEvents: CapturedPerformanceEvent[],
  options: {
    inputMode: SolfeggioInputMode;
    allowOctaveEquivalent?: boolean;
    latencyOffsetMs?: number;
    pitchFrames?: CapturedPitchFrame[];
  },
): SolfeggioEvaluationResult {
  const allowOctaveEquivalent = options.allowOctaveEquivalent ?? true;
  const latencyOffsetMs = Number.isFinite(options.latencyOffsetMs)
    ? Math.max(-280, Math.min(320, Number(options.latencyOffsetMs)))
    : 0;

  // Use continuous pitch-contour evaluation for sung / acoustic melodic solfeggio via microphone
  if (
    exercise.courseType === 'melodic' &&
    options.inputMode === 'mic' &&
    options.pitchFrames &&
    options.pitchFrames.length > 0
  ) {
    return evaluateVocalMelodicPerformance(exercise, capturedEvents, options.pitchFrames, {
      inputMode: options.inputMode,
      allowOctaveEquivalent,
      latencyOffsetMs,
    });
  }

  // Normalize captured timestamps using calibrated latency offset
  const adjustedCaptured = capturedEvents
    .filter((c) => Number.isFinite(c.timestampMs))
    .map((c) => ({
      ...c,
      adjustedMs: c.timestampMs - latencyOffsetMs,
    }))
    .sort((a, b) => a.adjustedMs - b.adjustedMs);

  const onsetExpected = exercise.events.filter((e) => e.requiresOnset);

  // Build candidate (expectedIndex, capturedIndex, absDelta) pairs within max matching window
  interface MatchCandidate {
    expectedArrayIdx: number;
    capturedIdx: number;
    absDelta: number;
    deltaMs: number;
  }

  const candidates: MatchCandidate[] = [];
  for (let ei = 0; ei < onsetExpected.length; ei++) {
    const exp = onsetExpected[ei];
    const prevGap = ei > 0 ? exp.expectedMs - onsetExpected[ei - 1].expectedMs : 1000;
    const nextGap =
      ei < onsetExpected.length - 1 ? onsetExpected[ei + 1].expectedMs - exp.expectedMs : 1000;
    const minNeighborGap = Math.min(prevGap, nextGap);
    const dynamicMaxWindow = Math.min(
      BASE_MAX_WINDOW_MS,
      Math.max(105, Math.round(minNeighborGap * 0.62)),
    );

    for (let ci = 0; ci < adjustedCaptured.length; ci++) {
      const cap = adjustedCaptured[ci];
      const deltaMs = Math.round(cap.adjustedMs - exp.expectedMs);
      const absDelta = Math.abs(deltaMs);
      if (absDelta <= dynamicMaxWindow) {
        candidates.push({
          expectedArrayIdx: ei,
          capturedIdx: ci,
          absDelta,
          deltaMs,
        });
      }
    }
  }

  // Sort strictly by smallest timing error so optimal 1-to-1 matching avoids stealing adjacent beats
  candidates.sort((a, b) => a.absDelta - b.absDelta);

  const matchedExpected = new Map<number, (typeof adjustedCaptured)[number] & { deltaMs: number }>();
  const usedCapturedIndices = new Set<number>();

  for (const cand of candidates) {
    const exp = onsetExpected[cand.expectedArrayIdx];
    if (matchedExpected.has(exp.index) || usedCapturedIndices.has(cand.capturedIdx)) {
      continue;
    }
    const cap = adjustedCaptured[cand.capturedIdx];
    matchedExpected.set(exp.index, { ...cap, deltaMs: cand.deltaMs });
    usedCapturedIndices.add(cand.capturedIdx);
  }

  // Identify extra hits falling inside rest intervals (or anywhere outside matched notes)
  const restHitCountsByEventIndex = new Map<number, number>();
  let extraOnRestCount = 0;
  let unmatchedExtraHits = 0;

  for (let ci = 0; ci < adjustedCaptured.length; ci++) {
    if (usedCapturedIndices.has(ci)) continue;
    const cap = adjustedCaptured[ci];
    if (cap.adjustedMs < -180 || cap.adjustedMs > exercise.totalDurationMs + 220) {
      continue;
    }

    const hitRest = exercise.events.find(
      (e) =>
        e.isRest &&
        cap.adjustedMs >= e.expectedMs + 45 &&
        cap.adjustedMs <= e.endMs - 35,
    );
    if (hitRest) {
      extraOnRestCount += 1;
      restHitCountsByEventIndex.set(
        hitRest.index,
        (restHitCountsByEventIndex.get(hitRest.index) ?? 0) + 1,
      );
    } else {
      unmatchedExtraHits += 1;
    }
  }

  const beatResults: EvaluatedBeatResult[] = [];
  let perfectCount = 0;
  let goodCount = 0;
  let earlyCount = 0;
  let lateCount = 0;
  let missedCount = 0;
  let wrongPitchCount = 0;
  let octaveMismatchCount = 0;
  let timingScoreSum = 0;
  let pitchCorrectCount = 0;
  const matchedAbsDeltas: number[] = [];
  const matchedSignedDeltas: number[] = [];

  for (const ev of exercise.events) {
    if (ev.isRest) {
      const restHits = restHitCountsByEventIndex.get(ev.index) ?? 0;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: true,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: null,
        expectedLabel: 'Pausa',
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: restHits > 0 ? 'extra-on-rest' : 'rest-ok',
        feedbackLabel: restHits > 0 ? `Colpo su pausa (${restHits})` : 'Pausa rispettata',
        timingScore: restHits > 0 ? 0 : 100,
        pitchCorrect: restHits === 0,
      });
      continue;
    }

    if (ev.isTiedContinuation) {
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: false,
        isRest: false,
        isTiedContinuation: true,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'tie-hold',
        feedbackLabel: 'Tenuta su legatura',
        timingScore: 100,
        pitchCorrect: true,
      });
      continue;
    }

    const match = matchedExpected.get(ev.index);
    if (!match) {
      missedCount += 1;
      beatResults.push({
        expectedIndex: ev.index,
        barIndex: ev.barIndex,
        requiresOnset: true,
        isRest: false,
        isTiedContinuation: false,
        expectedMs: ev.expectedMs,
        expectedMidi: ev.expectedMidi,
        expectedLabel: ev.noteLabel,
        matchedTimestampMs: null,
        deltaMs: null,
        detectedMidi: null,
        detectedLabel: null,
        centsOff: null,
        status: 'missed',
        feedbackLabel: 'Mancata',
        timingScore: 0,
        pitchCorrect: false,
      });
      continue;
    }

    const absDelta = Math.abs(match.deltaMs);
    matchedAbsDeltas.push(absDelta);
    matchedSignedDeltas.push(match.deltaMs);

    let timingStatus: BeatEvaluationStatus;
    let timingScore: number;
    if (absDelta <= BASE_PERFECT_MS) {
      timingStatus = 'perfect';
      timingScore = 100;
      perfectCount += 1;
    } else if (absDelta <= BASE_GOOD_MS) {
      timingStatus = 'good';
      timingScore = 82;
      goodCount += 1;
    } else if (match.deltaMs < 0) {
      timingStatus = 'early';
      timingScore = 48;
      earlyCount += 1;
    } else {
      timingStatus = 'late';
      timingScore = 48;
      lateCount += 1;
    }

    // Melodic pitch check
    let pitchCorrect = true;
    let isOctaveOnlyMismatch = false;
    if (exercise.courseType === 'melodic' && ev.expectedMidi !== null) {
      if (match.detectedMidi === null || !Number.isFinite(match.detectedMidi)) {
        pitchCorrect = false;
      } else {
        const expectedPc = pitchClassOf(ev.expectedMidi);
        const detectedPc = pitchClassOf(match.detectedMidi);
        const isExactMidi = Math.round(match.detectedMidi) === ev.expectedMidi;
        const noteMatch = allowOctaveEquivalent ? expectedPc === detectedPc : isExactMidi;
        const centsOk =
          match.centsOff === null ||
          match.centsOff === undefined ||
          Math.abs(match.centsOff) <= 45;
        pitchCorrect = noteMatch && centsOk;
        isOctaveOnlyMismatch = !allowOctaveEquivalent && expectedPc === detectedPc && !isExactMidi && centsOk;
        if (isOctaveOnlyMismatch) {
          octaveMismatchCount += 1;
        }
      }
    }

    if (pitchCorrect) {
      pitchCorrectCount += 1;
    } else {
      wrongPitchCount += 1;
    }

    const finalStatus: BeatEvaluationStatus = pitchCorrect ? timingStatus : 'wrong-pitch';
    const deltaSign = match.deltaMs >= 0 ? `+${match.deltaMs}ms` : `${match.deltaMs}ms`;
    const detectedLabel =
      match.detectedMidi !== null ? midiToItalianLabel(match.detectedMidi) : null;

    let feedbackLabel: string;
    if (isOctaveOnlyMismatch && detectedLabel) {
      feedbackLabel = `Ottava diversa: ${detectedLabel} (attesa ${ev.noteLabel})`;
    } else if (!pitchCorrect) {
      feedbackLabel = detectedLabel
        ? `Intonazione ${detectedLabel} (attesa ${ev.noteLabel}) · ${deltaSign}`
        : `Altezza non rilevata (attesa ${ev.noteLabel})`;
    } else if (timingStatus === 'perfect') {
      feedbackLabel = `Perfetto (${deltaSign})`;
    } else if (timingStatus === 'good') {
      feedbackLabel = `A tempo (${deltaSign})`;
    } else if (timingStatus === 'early') {
      feedbackLabel = `Anticipo (${deltaSign})`;
    } else {
      feedbackLabel = `Ritardo (${deltaSign})`;
    }

    timingScoreSum += timingScore;
    beatResults.push({
      expectedIndex: ev.index,
      barIndex: ev.barIndex,
      requiresOnset: true,
      isRest: false,
      isTiedContinuation: false,
      expectedMs: ev.expectedMs,
      expectedMidi: ev.expectedMidi,
      expectedLabel: ev.noteLabel,
      matchedTimestampMs: Math.round(match.adjustedMs),
      deltaMs: match.deltaMs,
      detectedMidi: match.detectedMidi,
      detectedLabel,
      centsOff: match.centsOff ?? null,
      status: finalStatus,
      feedbackLabel,
      timingScore,
      pitchCorrect,
    });
  }

  const soundedCount = Math.max(1, onsetExpected.length);
  const rawTimingPct = Math.round(timingScoreSum / soundedCount);
  const extraPenalty = extraOnRestCount * 6 + Math.max(0, unmatchedExtraHits - 2) * 3;
  const timingAccuracyPct = Math.max(0, Math.min(100, rawTimingPct - extraPenalty));

  const pitchAccuracyPct =
    exercise.courseType === 'rhythmic'
      ? 100
      : Math.max(0, Math.min(100, Math.round((pitchCorrectCount / soundedCount) * 100)));

  const overallAccuracyPct =
    exercise.courseType === 'rhythmic'
      ? timingAccuracyPct
      : Math.round(timingAccuracyPct * 0.45 + pitchAccuracyPct * 0.55);

  const meanAbsDeltaMs =
    matchedAbsDeltas.length > 0
      ? Math.round(matchedAbsDeltas.reduce((acc, v) => acc + v, 0) / matchedAbsDeltas.length)
      : 0;

  const meanSignedDeltaMs =
    matchedSignedDeltas.length > 0
      ? Math.round(
          matchedSignedDeltas.reduce((acc, v) => acc + v, 0) / matchedSignedDeltas.length,
        )
      : 0;

  const deltaStdDevMs =
    matchedSignedDeltas.length > 1
      ? Math.round(
          Math.sqrt(
            matchedSignedDeltas.reduce(
              (acc, v) => acc + (v - meanSignedDeltaMs) ** 2,
              0,
            ) / matchedSignedDeltas.length,
          ),
        )
      : 0;

  const earnedSeal = computeSolfeggioSeal(overallAccuracyPct, meanAbsDeltaMs, 1);

  const tempoFactor = 0.85 + (exercise.bpm - 50) / 160;
  const courseFactor = exercise.courseType === 'melodic' ? 1.2 : 1.0;
  const baseXp =
    overallAccuracyPct < 40
      ? Math.max(10, Math.round(soundedCount * 1.5))
      : Math.max(
          20,
          Math.round(soundedCount * 9 * (overallAccuracyPct / 100) * tempoFactor * courseFactor),
        );

  const qualifiesForStreak = soundedCount >= 5 && overallAccuracyPct >= 70;

  return {
    exerciseId: exercise.id,
    moduleId: exercise.moduleId,
    courseType: exercise.courseType,
    bpm: exercise.bpm,
    inputMode: options.inputMode,
    allowOctaveEquivalent,
    latencyOffsetMs,
    soundedCount,
    matchedCount: matchedExpected.size,
    perfectCount,
    goodCount,
    earlyCount,
    lateCount,
    missedCount,
    wrongPitchCount,
    octaveMismatchCount,
    extraOnRestCount,
    unmatchedExtraHits,
    timingAccuracyPct,
    pitchAccuracyPct,
    overallAccuracyPct,
    meanAbsDeltaMs,
    meanSignedDeltaMs,
    deltaStdDevMs,
    earnedSeal,
    baseXp,
    qualifiesForStreak,
    beatResults,
  };
}

/**
 * Automatically detects whether the singer's natural register is in the lower octave
 * (e.g. male baritone/tenor/bass singing Do3–Sol3) or in the written/upper octave
 * (e.g. child/soprano/alto singing Do4–La5), so future reference cues adapt silently.
 */
export function inferVocalOctaveShift(
  pitchFrames: CapturedPitchFrame[],
  exercise: SolfeggioExercise,
): MelodicVoiceOctaveShift | null {
  if (exercise.courseType !== 'melodic') return null;
  const validFrames = pitchFrames.filter(
    (f) => Number.isFinite(f.midi) && f.clarity >= 0.65 && f.timestampMs >= -150,
  );
  if (validFrames.length < 8) return null;

  const expectedMidis = exercise.events
    .filter((e) => e.requiresOnset && e.expectedMidi !== null)
    .map((e) => e.expectedMidi as number);
  if (expectedMidis.length === 0) return null;

  const medianSung = computeMedian(validFrames.map((f) => f.midi));
  const medianScore = computeMedian(expectedMidis);
  const diff = medianSung - medianScore;

  if (diff <= -7) return -12;
  if (diff >= -4) return 0;
  return null;
}

/**
 * Detects a steady systematic hardware/Bluetooth latency offset (e.g., consistent +115ms
 * delay with low variance across >=3 notes) so the app can silently self-calibrate
 * without forcing children or students through manual calibration screens.
 */
export function computeAutoLatencyCompensation(
  evaluation: SolfeggioEvaluationResult,
  currentOffsetMs: number,
): number | null {
  const timedBeats = evaluation.beatResults.filter(
    (b) => b.deltaMs !== null && b.status !== 'extra-on-rest',
  );
  if (timedBeats.length < Math.max(3, Math.ceil(evaluation.soundedCount * 0.6))) return null;
  if (Math.abs(evaluation.meanSignedDeltaMs) < 55) return null;
  if (evaluation.deltaStdDevMs > 65) return null;

  const proposed = Math.max(
    -150,
    Math.min(280, Math.round(currentOffsetMs + evaluation.meanSignedDeltaMs)),
  );
  if (Math.abs(proposed - currentOffsetMs) < 20) return null;
  return proposed;
}

/**
 * Canonical score key ignoring tempo so changing BPM on the exact same sheet music
 * cannot double-count as a distinct sight-reading consolidation pass.
 */
export function getCanonicalScoreKey(exerciseId: string): string {
  const parts = exerciseId.split('_');
  if (parts.length >= 4 && parts[0] === 'solf') {
    return `${parts[1]}_${parts[2]}`;
  }
  return exerciseId;
}

/**
 * Returns the exact consolidation standard required inside `moduleId` to prove mastery
 * (matching the next module's unlock bar, or strict mastery standard on the final level).
 */
export function getModuleConsolidationTarget(moduleId: SolfeggioModuleId): {
  requiredAccuracyPct: number;
  requiredPitchAccuracyPct: number;
  maxMeanDeltaMs: number;
  requiredPasses: number;
  requiredMinBpm: number;
} {
  const mod = SOLFEGGIO_MODULE_MAP[moduleId];
  const nextMod = SOLFEGGIO_MODULES.find((m) => m.prerequisiteModuleId === moduleId);
  if (nextMod) {
    return {
      requiredAccuracyPct: nextMod.unlockMinAccuracyPct,
      requiredPitchAccuracyPct: nextMod.unlockMinPitchAccuracyPct,
      maxMeanDeltaMs: nextMod.unlockMaxMeanDeltaMs,
      requiredPasses: nextMod.unlockRequiredPasses,
      requiredMinBpm: mod.unlockMinBpm,
    };
  }
  // Final module (R4 / M14) consolidation benchmark
  return {
    requiredAccuracyPct: mod.id === 'melodico-14' || mod.id === 'ritmico-14' ? 86 : 85,
    requiredPitchAccuracyPct: mod.id === 'melodico-14' ? 86 : mod.courseType === 'melodic' ? 85 : 0,
    maxMeanDeltaMs: mod.id === 'melodico-14' ? 115 : mod.id === 'ritmico-14' ? 92 : mod.courseType === 'melodic' ? 120 : 95,
    requiredPasses: 5,
    requiredMinBpm: mod.unlockMinBpm,
  };
}

/**
 * Evaluates a 1-shot diagnostic Section Skip Exam for either Rhythmic or Melodic sections
 * (guide OFF, >=85% overall accuracy, >=85% pitch for melodic, <=115ms rhythmic / <=130ms melodic, target BPM).
 */
export function evaluateSectionSkipExam(
  targetSectionId: SolfeggioSectionId,
  evaluation: SolfeggioEvaluationResult,
  options: { guideEnabled: boolean; courseType?: SolfeggioCourseType },
): SectionSkipExamQualification {
  const courseType = options.courseType ?? evaluation.courseType;
  const sec =
    courseType === 'rhythmic'
      ? RHYTHMIC_SECTION_MAP[targetSectionId]
      : MELODIC_SECTION_MAP[targetSectionId];
  const examMod = sec?.skipExamModuleId ? SOLFEGGIO_MODULE_MAP[sec.skipExamModuleId] : null;
  const requiredAccuracyPct = 85;
  const requiredPitchAccuracyPct = courseType === 'melodic' ? 85 : 0;
  const maxMeanDeltaMs = courseType === 'melodic' ? 130 : 115;
  const requiredMinBpm = examMod?.unlockMinBpm ?? 66;

  const reasons: string[] = [];
  if (options.guideEnabled) {
    reasons.push('Nel Test di Salto Sezione la Guida continua deve essere spenta.');
  }
  if (evaluation.bpm < requiredMinBpm) {
    reasons.push(`Esegui la prova ad almeno ${requiredMinBpm} BPM (eseguito a ${evaluation.bpm} BPM).`);
  }
  if (evaluation.overallAccuracyPct < requiredAccuracyPct) {
    reasons.push(`Serve almeno l’${requiredAccuracyPct}% di punteggio totale (ottenuto ${evaluation.overallAccuracyPct}%).`);
  }
  if (courseType === 'melodic' && evaluation.pitchAccuracyPct < requiredPitchAccuracyPct) {
    reasons.push(`Serve almeno l’${requiredPitchAccuracyPct}% di intonazione (ottenuto ${evaluation.pitchAccuracyPct}%).`);
  }
  if (evaluation.meanAbsDeltaMs > maxMeanDeltaMs) {
    reasons.push(`Mantieni lo scarto medio entro ±${maxMeanDeltaMs}ms (ottenuto ±${evaluation.meanAbsDeltaMs}ms).`);
  }

  return {
    courseType,
    targetSectionId,
    passed: reasons.length === 0,
    reasons,
    requiredAccuracyPct,
    requiredPitchAccuracyPct,
    maxMeanDeltaMs,
    requiredMinBpm,
  };
}

/**
 * Single source of truth determining whether a completed Solfeggio performance genuinely
 * consolidates the current level (joint accuracy + timing + melodic pitch + target tempo +
 * continuous guide OFF + distinct sight-reading score).
 */
export function evaluateSolfeggioQualification(
  evaluation: SolfeggioEvaluationResult,
  options: {
    guideEnabled: boolean;
    existingQualifiedExerciseIds?: string[];
  },
): SolfeggioMasteryQualification {
  const target = getModuleConsolidationTarget(evaluation.moduleId);
  const scoreKey = getCanonicalScoreKey(evaluation.exerciseId);
  const existingKeys = new Set(
    (options.existingQualifiedExerciseIds ?? []).map((id) => getCanonicalScoreKey(id)),
  );
  const isNewDistinctScore = !existingKeys.has(scoreKey);

  const reasons: string[] = [];

  if (options.guideEnabled) {
    reasons.push('Disattiva la Guida continua per convalidare la prova in autonomia.');
  }
  if (evaluation.bpm < target.requiredMinBpm) {
    reasons.push(`Porta il tempo ad almeno ${target.requiredMinBpm} BPM (eseguito a ${evaluation.bpm} BPM).`);
  }
  if (evaluation.overallAccuracyPct < target.requiredAccuracyPct) {
    reasons.push(
      `Serve almeno il ${target.requiredAccuracyPct}% di punteggio totale (ottenuto ${evaluation.overallAccuracyPct}%).`,
    );
  }
  if (
    evaluation.courseType === 'melodic' &&
    evaluation.pitchAccuracyPct < target.requiredPitchAccuracyPct
  ) {
    reasons.push(
      `Serve almeno il ${target.requiredPitchAccuracyPct}% di intonazione (ottenuto ${evaluation.pitchAccuracyPct}%).`,
    );
  }
  if (evaluation.meanAbsDeltaMs > target.maxMeanDeltaMs) {
    reasons.push(
      `Mantieni lo scarto medio entro ±${target.maxMeanDeltaMs}ms (ottenuto ±${evaluation.meanAbsDeltaMs}ms).`,
    );
  }
  if (reasons.length === 0 && !isNewDistinctScore) {
    reasons.push('Questo spartito è già stato convalidato: premi «Nuovo spartito» per la prova successiva.');
  }

  return {
    qualified: reasons.length === 0 && isNewDistinctScore,
    isNewDistinctScore,
    reasons,
    requiredAccuracyPct: target.requiredAccuracyPct,
    requiredPitchAccuracyPct: target.requiredPitchAccuracyPct,
    maxMeanDeltaMs: target.maxMeanDeltaMs,
    requiredMinBpm: target.requiredMinBpm,
    requiredPasses: target.requiredPasses,
  };
}

/** Computes progressive module unlocks per course requiring real 5-score consolidation OR passed Section Skip Exam. */
export function computeSolfeggioProgression(
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>,
  unlockedMelodicSections: MelodicSectionId[] = [],
  unlockedRhythmicSections: SolfeggioSectionId[] = [],
): Record<SolfeggioModuleId, SolfeggioModuleProgression> {
  const result = {} as Record<SolfeggioModuleId, SolfeggioModuleProgression>;
  const skippedMelodicSet = new Set<SolfeggioSectionId>(unlockedMelodicSections);
  const skippedRhythmicSet = new Set<SolfeggioSectionId>(unlockedRhythmicSections);

  for (const mod of SOLFEGGIO_MODULES) {
    const mastery = masteryMap[mod.id] ?? null;
    const ownTarget = getModuleConsolidationTarget(mod.id);
    const ownQualifiedPasses = mastery?.qualifiedPasses ?? 0;

    if (!mod.prerequisiteModuleId) {
      result[mod.id] = {
        module: mod,
        unlocked: true,
        unlockedBySkip: false,
        lockReason: '',
        mastery,
        qualifiedPasses: ownQualifiedPasses,
        requiredPasses: ownTarget.requiredPasses,
        consolidated: ownQualifiedPasses >= ownTarget.requiredPasses,
        prereqQualifiedPasses: 0,
        prereqRequiredPasses: 0,
      };
      continue;
    }

    // Check if this module is the entry level of a section unlocked via Section Skip Exam
    const sectionDef = mod.sectionId
      ? mod.courseType === 'rhythmic'
        ? RHYTHMIC_SECTION_MAP[mod.sectionId]
        : MELODIC_SECTION_MAP[mod.sectionId]
      : null;
    const activeSkippedSet =
      mod.courseType === 'rhythmic' ? skippedRhythmicSet : skippedMelodicSet;
    const isSectionEntrySkipped = Boolean(
      sectionDef && sectionDef.entryModuleId === mod.id && activeSkippedSet.has(sectionDef.id),
    );

    const prereqDef = SOLFEGGIO_MODULE_MAP[mod.prerequisiteModuleId];
    const prereqMastery = masteryMap[mod.prerequisiteModuleId];
    const prereqQualifiedPasses = prereqMastery?.qualifiedPasses ?? 0;
    const prereqRequiredPasses = Math.max(1, mod.unlockRequiredPasses);

    const passesOk = prereqQualifiedPasses >= prereqRequiredPasses;
    const accOk = (prereqMastery?.bestAccuracyPct ?? 0) >= mod.unlockMinAccuracyPct;
    const pitchOk =
      mod.courseType === 'rhythmic' ||
      (prereqMastery?.bestPitchAccuracyPct ?? 0) >= mod.unlockMinPitchAccuracyPct;
    const deltaOk =
      Boolean(prereqMastery && prereqMastery.attempts > 0) &&
      prereqMastery!.bestMeanAbsDeltaMs <= mod.unlockMaxMeanDeltaMs;

    const unlockedNormally = passesOk && accOk && pitchOk && deltaOk;
    const unlocked = unlockedNormally || isSectionEntrySkipped;
    const remaining = Math.max(0, prereqRequiredPasses - prereqQualifiedPasses);
    const pitchPart =
      mod.courseType === 'melodic' ? `, intonazione ≥${mod.unlockMinPitchAccuracyPct}%` : '';
    const lockReason = unlocked
      ? ''
      : `Consolida "${prereqDef.code}": ${prereqQualifiedPasses}/${prereqRequiredPasses} spartiti diversi (ancora ${remaining} con ≥${mod.unlockMinAccuracyPct}%${pitchPart}, ±${mod.unlockMaxMeanDeltaMs}ms, senza guida).`;

    result[mod.id] = {
      module: mod,
      unlocked,
      unlockedBySkip: !unlockedNormally && isSectionEntrySkipped,
      lockReason,
      mastery,
      qualifiedPasses: ownQualifiedPasses,
      requiredPasses: ownTarget.requiredPasses,
      consolidated: ownQualifiedPasses >= ownTarget.requiredPasses,
      prereqQualifiedPasses,
      prereqRequiredPasses,
    };
  }

  return result;
}

export interface SolfeggioSectionProgress {
  section: SolfeggioSectionDef;
  unlocked: boolean;
  unlockedBySkip: boolean;
  completed: boolean;
  consolidatedCount: number;
  totalCount: number;
  canTakeSkipExam: boolean;
}

export type MelodicSectionProgress = SolfeggioSectionProgress;

export function computeCourseSectionProgression(
  courseType: SolfeggioCourseType,
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>,
  unlockedSections: SolfeggioSectionId[] = [],
): Record<SolfeggioSectionId, SolfeggioSectionProgress> {
  const modProg = computeSolfeggioProgression(
    masteryMap,
    courseType === 'melodic' ? unlockedSections : [],
    courseType === 'rhythmic' ? unlockedSections : [],
  );
  const res = {} as Record<SolfeggioSectionId, SolfeggioSectionProgress>;
  const sections = getSectionsForCourse(courseType);

  for (const section of sections) {
    const entryProg = modProg[section.entryModuleId];
    const consolidatedCount = section.moduleIds.filter((id) => modProg[id]?.consolidated).length;
    const unlocked = Boolean(entryProg?.unlocked);
    res[section.id] = {
      section,
      unlocked,
      unlockedBySkip: Boolean(entryProg?.unlockedBySkip),
      completed: consolidatedCount >= section.moduleIds.length,
      consolidatedCount,
      totalCount: section.moduleIds.length,
      canTakeSkipExam: !unlocked && Boolean(section.skipExamModuleId),
    };
  }

  return res;
}

export function computeMelodicSectionProgression(
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>,
  unlockedMelodicSections: MelodicSectionId[] = [],
): Record<MelodicSectionId, MelodicSectionProgress> {
  return computeCourseSectionProgression('melodic', masteryMap, unlockedMelodicSections);
}

export function computeRhythmicSectionProgression(
  masteryMap: Partial<Record<SolfeggioModuleId, SolfeggioModuleMastery>>,
  unlockedRhythmicSections: SolfeggioSectionId[] = [],
): Record<SolfeggioSectionId, SolfeggioSectionProgress> {
  return computeCourseSectionProgression('rhythmic', masteryMap, unlockedRhythmicSections);
}
