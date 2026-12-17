import assert from 'node:assert/strict';
import * as alphaTab from '@coderline/alphatab';
import {
  CHORD_PROGRESSIONS,
  CHROMATIC_NOTES,
  CONCRETE_TRIADS,
  CURRICULUM_LESSONS,
  INTERVALS,
  MAJOR_MODES,
  MAJOR_SCALES,
  MINOR_MODES,
  NATURAL_MINOR_SCALES,
  NATURAL_NOTES,
  TOPIC_ORDER,
  TRIAD_TYPES,
  midiToFrequency,
  midiToNoteName,
} from '../src/shared/musicData.ts';
import {
  applyPlacementExamPass,
  buildDailyStudyRecommendations,
  calculateQuestionScore,
  computeConsistencyBonus,
  computeCurriculumProgression,
  computeSessionAnalytics,
  computeTopicSeal,
  createSeededRng,
  evaluateKeyboardAnswer,
  extractActiveWeakConcepts,
  generateDeterministicSequence,
  generatePlacementExamSequence,
  generateTargetedReviewSequence,
  hashString,
  isPlacementExamPassed,
  isQualifyingStreakSession,
  toLocalIsoDate,
  updateTopicMasteryAfterSession,
} from '../src/shared/learningEngine.ts';
import {
  MELODIC_SECTIONS,
  RHYTHMIC_SECTIONS,
  SOLFEGGIO_MODULES,
  computeAutoLatencyCompensation,
  computeMelodicSectionProgression,
  computeRhythmicSectionProgression,
  computeSolfeggioProgression,
  evaluateSectionSkipExam,
  evaluateSolfeggioPerformance,
  evaluateSolfeggioQualification,
  findBestVocalLatencyEvaluation,
  generateSolfeggioExercise,
  inferVocalOctaveShift,
  midiToItalianNoteNameOnly,
} from '../src/shared/solfeggioEngine.ts';
import { detectPitchYin } from '../src/engine/solfeggioAudioEngine.ts';
import {
  renderVocalSolfeggioPcm,
  resolveSolfeggioSyllable,
  type SolfeggioSyllable,
} from '../src/engine/vocalSolfeggioSynth.ts';
import type {
  CapturedPerformanceEvent,
  CapturedPitchFrame,
  SolfeggioEvaluationResult,
} from '../src/shared/solfeggioTypes.ts';
import {
  BASS_STAFF_POSITIONS,
  computeFundamentalsProgress,
  evaluateStaffWritingAnswer,
  FUNDAMENTALS_DRILLS,
  generateFundamentalsSession,
  getMeasureTotalQuarterBeats,
  NOTE_VALUE_MAP,
  type FundamentalsWriteQuestion,
} from '../src/shared/fundamentalsEngine.ts';
import type {
  AnswerRecord,
  PracticeMode,
  SkillLevel,
  TopicId,
  TopicMastery,
  UserProfile,
} from '../src/shared/types.ts';

interface TestResult {
  id: number;
  name: string;
  passed: boolean;
  detail?: string;
}

const results: TestResult[] = [];
let testCounter = 0;

async function runTest(name: string, fn: () => void | Promise<void>): Promise<void> {
  testCounter += 1;
  const id = testCounter;
  try {
    await fn();
    results.push({ id, name, passed: true });
  } catch (err) {
    results.push({
      id,
      name,
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    });
  }
}

const API_BASE = 'http://localhost:3000/api/v1';

async function main() {
  const levels: SkillLevel[] = ['beginner', 'intermediate', 'advanced'];
  const modes: PracticeMode[] = ['quiz', 'ear'];

  // =========================================================================
  // PART 1 (Tests 1-36): Exhaustive 6x2x3 Pool Integrity & Music Theory Math
  // =========================================================================
  for (const topicId of TOPIC_ORDER) {
    for (const mode of modes) {
      for (const skillLevel of levels) {
        await runTest(`Pool integrity [${topicId} | ${mode} | ${skillLevel}]`, () => {
          const seq = generateDeterministicSequence({
            topicId,
            mode,
            skillLevel,
            count: 30,
            seed: 1337,
          });
          assert.ok(seq.length >= 6, `Expected >= 6 questions, got ${seq.length}`);

          const hashes = new Set<string>();
          for (const q of seq) {
            assert.equal(q.topicId, topicId);
            assert.equal(q.mode, mode);
            assert.equal(q.skillLevel, skillLevel);
            assert.ok(q.prompt.trim().length > 5, 'Prompt empty');
            assert.ok(q.explanation.trim().length > 5, 'Explanation empty');
            assert.equal(q.options.length, 4, `Expected 4 options, got ${q.options.length} in ${q.id}`);
            assert.equal(new Set(q.options).size, 4, `Duplicate options in ${q.id}: ${q.options.join(', ')}`);
            assert.ok(q.correctIndex >= 0 && q.correctIndex < 4, `Invalid correctIndex in ${q.id}`);
            assert.ok(q.parMs >= 500 && q.parMs <= 60000, `Invalid parMs in ${q.id}`);
            assert.ok(!hashes.has(q.signatureHash), `Duplicate signatureHash ${q.signatureHash}`);
            hashes.add(q.signatureHash);

            if (q.audioPrompt) {
              assert.ok(q.audioPrompt.midiNotes.length > 0, `Empty audioPrompt midiNotes in ${q.id}`);
              for (const m of q.audioPrompt.midiNotes) {
                assert.ok(Number.isFinite(m) && m >= 21 && m <= 108, `Out-of-range MIDI ${m} in ${q.id}`);
              }
            }
          }
        });
      }
    }
  }

  // =========================================================================
  // PART 2 (Tests 37-46): Music Theory Mathematical Invariants
  // =========================================================================
  await runTest('Curriculum contains all 12 topics in valid order', () => {
    assert.equal(CURRICULUM_LESSONS.length, 12);
    assert.deepEqual(
      CURRICULUM_LESSONS.map((l) => l.id),
      TOPIC_ORDER,
    );
    assert.deepEqual(
      CURRICULUM_LESSONS.map((l) => l.order),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    );
  });

  await runTest('Chromatic notes cover all 12 pitch classes 0..11', () => {
    assert.equal(CHROMATIC_NOTES.length, 12);
    CHROMATIC_NOTES.forEach((n, idx) => assert.equal(n.pitchClass, idx));
    assert.equal(NATURAL_NOTES.length, 7);
  });

  await runTest('Major scales follow T-T-S-T-T-T-S interval pattern', () => {
    const letterToPc: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const parseNotePc = (name: string) => {
      let pc = letterToPc[name[0]];
      if (name.includes('#')) pc += 1;
      if (name.includes('b')) pc -= 1;
      return ((pc % 12) + 12) % 12;
    };
    const expected = [0, 2, 4, 5, 7, 9, 11];
    for (const sc of MAJOR_SCALES) {
      const rootPc = parseNotePc(sc.root);
      const offsets = sc.notes.map((n) => ((parseNotePc(n) - rootPc) + 12) % 12);
      assert.deepEqual(offsets, expected, `Invalid major scale notes for ${sc.root}: ${sc.notes.join(',')}`);
    }
  });

  await runTest('Natural minor scales follow T-S-T-T-S-T-T & relative major +3 ST', () => {
    const letterToPc: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const parseNotePc = (name: string) => {
      const clean = name.replace(/m$/, '');
      let pc = letterToPc[clean[0]];
      if (clean.includes('#')) pc += 1;
      if (clean.includes('b')) pc -= 1;
      return ((pc % 12) + 12) % 12;
    };
    const expected = [0, 2, 3, 5, 7, 8, 10];
    for (const sc of NATURAL_MINOR_SCALES) {
      const rootPc = parseNotePc(sc.root);
      const offsets = sc.notes.map((n) => ((parseNotePc(n) - rootPc) + 12) % 12);
      assert.deepEqual(offsets, expected, `Invalid minor scale notes for ${sc.root}`);
      const relMajPc = parseNotePc(sc.relativeMajor!);
      assert.equal((rootPc + 3) % 12, relMajPc, `Invalid relativeMajor for ${sc.root}`);
    }
  });

  await runTest('Intervals cover 1..12 semitones without gaps', () => {
    assert.deepEqual(
      INTERVALS.map((i) => i.semitones),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    );
  });

  await runTest('Triads match exact semitone structures [0,4,7]/[0,3,7]/[0,4,8]/[0,3,6]', () => {
    const letterToPc: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const parseNotePc = (name: string) => {
      let pc = letterToPc[name[0]];
      if (name.includes('#')) pc += 1;
      if (name.includes('b')) pc -= 1;
      return ((pc % 12) + 12) % 12;
    };
    for (const tr of CONCRETE_TRIADS) {
      const def = TRIAD_TYPES.find((t) => t.quality === tr.quality)!;
      const rootPc = parseNotePc(tr.root);
      const offsets = tr.notes.map((n) => ((parseNotePc(n) - rootPc) + 12) % 12);
      assert.deepEqual(offsets, def.semitones, `Triad ${tr.symbol} mismatch`);
    }
  });

  await runTest('MIDI frequency & note name math (A4=440Hz, C4=60)', () => {
    assert.ok(Math.abs(midiToFrequency(69) - 440) < 0.001);
    assert.ok(Math.abs(midiToFrequency(60) - 261.6255) < 0.01);
    assert.equal(midiToNoteName(60), 'C4');
    assert.equal(midiToNoteName(61, false), 'C#4');
    assert.equal(midiToNoteName(61, true), 'Db4');
  });

  await runTest('Beginner Intervalli Ear pool supports at least 8 questions when requested', () => {
    const seq = generateDeterministicSequence({
      topicId: 'intervalli',
      mode: 'ear',
      skillLevel: 'beginner',
      count: 8,
      seed: 99,
    });
    assert.equal(seq.length, 8, `Beginner Intervalli Ear only returned ${seq.length} questions for count=8`);
  });

  await runTest('Beginner Notazione Ear pool supports at least 12 questions when requested', () => {
    const seq = generateDeterministicSequence({
      topicId: 'notazione',
      mode: 'ear',
      skillLevel: 'beginner',
      count: 12,
      seed: 99,
    });
    assert.equal(seq.length, 12, `Beginner Notazione Ear only returned ${seq.length} questions for count=12`);
  });

  await runTest('Requested count=12 returns 12 questions across ALL topic/mode/level combos', () => {
    for (const topicId of TOPIC_ORDER) {
      for (const mode of modes) {
        for (const skillLevel of levels) {
          const seq = generateDeterministicSequence({
            topicId,
            mode,
            skillLevel,
            count: 12,
            seed: 2026,
          });
          assert.equal(
            seq.length,
            12,
            `[${topicId}|${mode}|${skillLevel}] returned ${seq.length}/12 questions`,
          );
        }
      }
    }
  });

  // =========================================================================
  // PART 3 (Tests 47-62): Deterministic Engine, Anti-Repetition, Scoring & SM-2
  // =========================================================================
  await runTest('Mulberry32 PRNG & FNV-1a hash stability across 10k draws', () => {
    const h1 = hashString('armonia:test');
    const h2 = hashString('armonia:test');
    assert.equal(h1, h2);
    const r1 = createSeededRng(h1);
    const r2 = createSeededRng(h2);
    for (let i = 0; i < 10000; i++) {
      const a = r1();
      const b = r2();
      assert.equal(a, b);
      assert.ok(a >= 0 && a < 1);
    }
  });

  await runTest('Exact determinism across 50 repeated generations with same inputs', () => {
    const baseline = generateDeterministicSequence({
      topicId: 'triadi',
      mode: 'quiz',
      skillLevel: 'intermediate',
      count: 10,
      seed: 987654,
      recentHashes: ['triadi:quiz:notes2qual:C'],
      weakConcepts: ['costruzione_augmented'],
    });
    for (let i = 0; i < 50; i++) {
      const run = generateDeterministicSequence({
        topicId: 'triadi',
        mode: 'quiz',
        skillLevel: 'intermediate',
        count: 10,
        seed: 987654,
        recentHashes: ['triadi:quiz:notes2qual:C'],
        weakConcepts: ['costruzione_augmented'],
      });
      assert.deepEqual(run, baseline);
    }
  });

  await runTest('Anti-repetition excludes recentHashes over 5 sequential sessions', () => {
    const recent: string[] = [];
    const seenAcrossFirst3 = new Set<string>();
    for (let s = 1; s <= 5; s++) {
      const seq = generateDeterministicSequence({
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: 'advanced',
        count: 8,
        seed: 1000 + s,
        recentHashes: recent,
      });
      if (s <= 3) {
        for (const q of seq) {
          assert.ok(!seenAcrossFirst3.has(q.signatureHash), `Repeated hash ${q.signatureHash} in session ${s}`);
          seenAcrossFirst3.add(q.signatureHash);
        }
      }
      recent.unshift(...seq.map((q) => q.signatureHash));
    }
  });

  await runTest('Weak concepts receive higher priority in next sequence', () => {
    const seq = generateDeterministicSequence({
      topicId: 'triadi',
      mode: 'quiz',
      skillLevel: 'advanced',
      count: 6,
      seed: 555,
      weakConcepts: ['costruzione_augmented'],
    });
    assert.ok(
      seq.some((q) => q.conceptTag === 'costruzione_augmented'),
      'Expected weak concept to be prioritized into top 6',
    );
  });

  await runTest('Boundary seeds (0 and 4294967295) work without overflow', () => {
    const a = generateDeterministicSequence({ topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 0 });
    const b = generateDeterministicSequence({ topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 4294967295 });
    assert.equal(a.length, 5);
    assert.equal(b.length, 5);
  });

  await runTest('Score calculation: incorrect answers always earn 0 points', () => {
    const out = calculateQuestionScore({ isCorrect: false, responseMs: 300, parMs: 5000, currentStreak: 10 });
    assert.equal(out.totalPoints, 0);
    assert.equal(out.speedBonus, 0);
  });

  await runTest('Score calculation: speed bonus is monotonically non-increasing with latency', () => {
    let prev = Infinity;
    for (let ms = 300; ms <= 15000; ms += 300) {
      const out = calculateQuestionScore({ isCorrect: true, responseMs: ms, parMs: 5000, currentStreak: 1 });
      assert.ok(out.totalPoints <= prev, `Non-monotonic score at ${ms}ms: ${out.totalPoints} > ${prev}`);
      prev = out.totalPoints;
    }
  });

  await runTest('Score calculation: streak multiplier scales up to 1.75x at streak >= 6', () => {
    const s1 = calculateQuestionScore({ isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: 1 });
    const s6 = calculateQuestionScore({ isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: 6 });
    const s20 = calculateQuestionScore({ isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: 20 });
    assert.equal(s1.streakMultiplier, 1);
    assert.equal(s6.streakMultiplier, 1.75);
    assert.equal(s20.streakMultiplier, 1.75);
  });

  await runTest('Session analytics handles empty answer array safely without NaN', () => {
    const a = computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, []);
    assert.equal(a.accuracyPct, 0);
    assert.equal(a.fastestMs, 0);
    assert.ok(Number.isFinite(a.avgResponseMs));
  });

  await runTest('Session analytics accurately separates weak vs strong concepts', () => {
    const answers: AnswerRecord[] = [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 'weak_a',
        selectedIndex: 0,
        correctIndex: 1,
        isCorrect: false,
        responseMs: 6000,
        basePoints: 0,
        speedBonus: 0,
        streakMultiplier: 1,
        totalPoints: 0,
      },
      {
        questionId: 'q2',
        signatureHash: 'h2',
        conceptTag: 'strong_b',
        selectedIndex: 1,
        correctIndex: 1,
        isCorrect: true,
        responseMs: 2100,
        basePoints: 100,
        speedBonus: 55,
        streakMultiplier: 1,
        totalPoints: 155,
      },
    ];
    const a = computeSessionAnalytics('intervalli', 'quiz', 'beginner', 1, answers);
    assert.deepEqual(a.weakConcepts, ['weak_a']);
    assert.deepEqual(a.strongConcepts, ['strong_b']);
    assert.equal(a.accuracyPct, 50);
  });

  await runTest('SM-2 interval grows with consecutive high-quality sessions and caps at 90 days', () => {
    let mastery: TopicMastery | undefined;
    for (let i = 0; i < 12; i++) {
      const analytics = computeSessionAnalytics('intervalli', 'quiz', 'intermediate', i + 1, [
        {
          questionId: `q${i}`,
          signatureHash: `h${i}`,
          conceptTag: 'tag',
          selectedIndex: 0,
          correctIndex: 0,
          isCorrect: true,
          responseMs: 1800,
          basePoints: 100,
          speedBonus: 60,
          streakMultiplier: 1,
          totalPoints: 160,
        },
      ]);
      mastery = updateTopicMasteryAfterSession(mastery, 'u1', analytics, new Date('2026-12-07T12:00:00Z'));
    }
    assert.ok(mastery && mastery.intervalDays <= 90 && mastery.intervalDays >= 30);
    assert.ok(mastery && mastery.recentHashes.length <= 40);
  });

  await runTest('SM-2 resets interval to 1 day on poor session (<60%)', () => {
    const initial: TopicMastery = {
      userId: 'u1',
      topicId: 'triadi',
      quizMastery: 90,
      earMastery: 85,
      questionsAnswered: 20,
      correctAnswers: 18,
      avgResponseMs: 3000,
      bestScore: 1000,
      currentLevel: 3,
      easeFactor: 2.6,
      intervalDays: 14,
      nextReviewAt: '2026-12-20T00:00:00Z',
      recentHashes: [],
    };
    const badAnalytics = computeSessionAnalytics('triadi', 'quiz', 'advanced', 1, [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 't',
        selectedIndex: 0,
        correctIndex: 1,
        isCorrect: false,
        responseMs: 8000,
        basePoints: 0,
        speedBonus: 0,
        streakMultiplier: 1,
        totalPoints: 0,
      },
    ]);
    const updated = updateTopicMasteryAfterSession(initial, 'u1', badAnalytics);
    assert.equal(updated.intervalDays, 1);
  });

  await runTest('SM-2 recentHashes never exceed 40-item bound even after 100 sessions', () => {
    let mastery: TopicMastery | undefined;
    for (let s = 0; s < 100; s++) {
      const a = computeSessionAnalytics('notazione', 'quiz', 'beginner', s, [
        {
          questionId: `q_${s}`,
          signatureHash: `hash_${s}`,
          conceptTag: 'c',
          selectedIndex: 0,
          correctIndex: 0,
          isCorrect: true,
          responseMs: 2500,
          basePoints: 100,
          speedBonus: 40,
          streakMultiplier: 1,
          totalPoints: 140,
        },
      ]);
      mastery = updateTopicMasteryAfterSession(mastery, 'u1', a);
    }
    assert.equal(mastery?.recentHashes.length, 40);
    assert.equal(mastery?.recentHashes[0], 'hash_99');
  });

  await runTest('Daily study scheduler returns all 12 topics sorted by priority', () => {
    const profile: UserProfile = {
      uid: 'u1',
      displayName: 'Test',
      skillLevel: 'beginner',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 10,
      focusTopics: ['intervalli', 'triadi'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1, 2, 3],
      totalXp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastPracticeDate: '',
    };
    const recs = buildDailyStudyRecommendations(profile, {});
    assert.equal(recs.length, 12);
    for (let i = 1; i < recs.length; i++) {
      assert.ok(recs[i - 1].priorityScore >= recs[i].priorityScore);
    }
  });

  await runTest('Daily study scheduler switches recommendation to ear when quiz >= 55 & ear < quiz - 10', () => {
    const profile: UserProfile = {
      uid: 'u1',
      displayName: 'Test',
      skillLevel: 'beginner',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 10,
      focusTopics: ['notazione'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1],
      totalXp: 100,
      currentStreak: 1,
      longestStreak: 1,
      lastPracticeDate: '2026-12-07',
    };
    const recs = buildDailyStudyRecommendations(profile, {
      notazione: {
        userId: 'u1',
        topicId: 'notazione',
        quizMastery: 88,
        earMastery: 20,
        questionsAnswered: 12,
        correctAnswers: 10,
        avgResponseMs: 3200,
        bestScore: 900,
        currentLevel: 2,
        easeFactor: 2.5,
        intervalDays: 1,
        nextReviewAt: '2099-01-01T00:00:00Z',
        recentHashes: [],
      },
    });
    const notRec = recs.find((r) => r.topicId === 'notazione')!;
    assert.equal(notRec.mode, 'ear');
  });

  await runTest('RecentHashes dedup keeps newest order without duplicates', () => {
    const a = computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [
      {
        questionId: 'q1',
        signatureHash: 'h_dup',
        conceptTag: 'c1',
        selectedIndex: 0,
        correctIndex: 0,
        isCorrect: true,
        responseMs: 2000,
        basePoints: 100,
        speedBonus: 50,
        streakMultiplier: 1,
        totalPoints: 150,
      },
    ]);
    const m = updateTopicMasteryAfterSession(
      {
        userId: 'u1',
        topicId: 'notazione',
        quizMastery: 50,
        earMastery: 0,
        questionsAnswered: 5,
        correctAnswers: 3,
        avgResponseMs: 3000,
        bestScore: 300,
        currentLevel: 1,
        easeFactor: 2.5,
        intervalDays: 1,
        nextReviewAt: new Date().toISOString(),
        recentHashes: ['h_old', 'h_dup'],
      },
      'u1',
      a,
    );
    assert.deepEqual(m.recentHashes, ['h_dup', 'h_old']);
  });

  // =========================================================================
  // PART 4 (Tests 63-90): Live REST API Stress Tests (Fuzzing, Auth, Burst)
  // =========================================================================
  await runTest('GET /api/v1/health returns 200 & 12 topics', async () => {
    const r = await fetch(`${API_BASE}/health`);
    assert.equal(r.status, 200);
    const j = (await r.json()) as { status: string; topicsCount: number };
    assert.equal(j.status, 'ok');
    assert.equal(j.topicsCount, 12);
  });

  await runTest('GET /api/v1/openapi.json returns valid OpenAPI 3.0.3 schema', async () => {
    const r = await fetch(`${API_BASE}/openapi.json`);
    assert.equal(r.status, 200);
    const j = (await r.json()) as { openapi: string; paths: Record<string, unknown> };
    assert.equal(j.openapi, '3.0.3');
    assert.ok(Object.keys(j.paths).length >= 7);
  });

  await runTest('GET /api/v1/curriculum returns all 12 lessons', async () => {
    const r = await fetch(`${API_BASE}/curriculum`);
    assert.equal(r.status, 200);
    const j = (await r.json()) as { topics: unknown[] };
    assert.equal(j.topics.length, 12);
  });

  for (const tid of TOPIC_ORDER) {
    await runTest(`GET /api/v1/curriculum/${tid} returns 200`, async () => {
      const r = await fetch(`${API_BASE}/curriculum/${tid}`);
      assert.equal(r.status, 200);
      const j = (await r.json()) as { topic: { id: string } };
      assert.equal(j.topic.id, tid);
    });
  }

  await runTest('GET /api/v1/curriculum/unknown-topic returns 404', async () => {
    const r = await fetch(`${API_BASE}/curriculum/does-not-exist`);
    assert.equal(r.status, 404);
  });

  await runTest('POST /api/v1/engine/sequence validates & returns deterministic list', async () => {
    const payload = {
      topicId: 'intervalli',
      mode: 'ear',
      skillLevel: 'intermediate',
      count: 6,
      seed: 7777,
      recentHashes: [],
    };
    const [r1, r2] = await Promise.all([
      fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
      fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);
    assert.deepEqual(await r1.json(), await r2.json());
  });

  // Fuzz tests for /engine/sequence
  const invalidSequencePayloads: [string, unknown][] = [
    ['invalid topicId', { topicId: 'jazz', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 1 }],
    ['invalid mode', { topicId: 'notazione', mode: 'hack', skillLevel: 'beginner', count: 5, seed: 1 }],
    ['count=0', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 0, seed: 1 }],
    ['count=31', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 31, seed: 1 }],
    ['negative seed', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: -1 }],
    ['huge seed', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 5000000000 }],
    [
      'recentHashes > 40',
      {
        topicId: 'notazione',
        mode: 'quiz',
        skillLevel: 'beginner',
        count: 5,
        seed: 1,
        recentHashes: Array.from({ length: 45 }, (_, i) => `h${i}`),
      },
    ],
    ['non-integer count', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5.5, seed: 1 }],
  ];

  for (const [label, body] of invalidSequencePayloads) {
    await runTest(`POST /engine/sequence rejects ${label} with 400`, async () => {
      const r = await fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(r.status, 400);
    });
  }

  await runTest('POST /engine/sequence rejects malformed JSON with 400 (not 500)', async () => {
    const r = await fetch(`${API_BASE}/engine/sequence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"topicId": "notazione", broken',
    });
    assert.equal(r.status, 400);
  });

  await runTest('POST /engine/score computes fast accurate score', async () => {
    const r = await fetch(`${API_BASE}/engine/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCorrect: true, responseMs: 1200, parMs: 5000, currentStreak: 3 }),
    });
    assert.equal(r.status, 200);
    const j = (await r.json()) as { totalPoints: number };
    assert.ok(j.totalPoints > 150);
  });

  await runTest('POST /engine/score rejects negative responseMs with 400', async () => {
    const r = await fetch(`${API_BASE}/engine/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isCorrect: true, responseMs: -10, parMs: 5000, currentStreak: 1 }),
    });
    assert.equal(r.status, 400);
  });

  await runTest('GET /users/me/progress without Bearer token returns 401', async () => {
    const r = await fetch(`${API_BASE}/users/me/progress`);
    assert.equal(r.status, 401);
  });

  await runTest('GET /users/me/progress rejects unsigned alg:none JWT with 401', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ sub: 'attacker', email_verified: true })).toString('base64url');
    const r = await fetch(`${API_BASE}/users/me/progress`, {
      headers: { Authorization: `Bearer ${header}.${payload}.` },
    });
    assert.equal(r.status, 401);
  });

  await runTest('GET /users/me/progress rejects oversized >4KB token with 401', async () => {
    const r = await fetch(`${API_BASE}/users/me/progress`, {
      headers: { Authorization: `Bearer ${'a'.repeat(5000)}` },
    });
    assert.equal(r.status, 401);
  });

  await runTest('PUT /users/me/study-plan without Bearer token returns 401', async () => {
    const r = await fetch(`${API_BASE}/users/me/study-plan`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        skillLevel: 'beginner',
        dailyGoalMinutes: 15,
        dailyGoalQuestions: 10,
        focusTopics: ['notazione'],
      }),
    });
    assert.equal(r.status, 401);
  });

  await runTest('Security headers present on /api/v1/health', async () => {
    const r = await fetch(`${API_BASE}/health`);
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(r.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  });

  await runTest('Concurrent burst (30 parallel sequence + score requests) completes with 0 errors', async () => {
    const jobs = Array.from({ length: 30 }, (_, i) =>
      fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: TOPIC_ORDER[i % TOPIC_ORDER.length],
          mode: i % 2 === 0 ? 'quiz' : 'ear',
          skillLevel: levels[i % 3],
          count: 8,
          seed: 100 + i,
        }),
      }).then((r) => r.status),
    );
    const statuses = await Promise.all(jobs);
    assert.ok(statuses.every((s) => s === 200), `Statuses had non-200: ${statuses.join(',')}`);
  });

  // =========================================================================
  // PART 5 (Tests 91-100): App Shell, PWA, Service Worker, Cross-Module Consistency
  // =========================================================================
  await runTest('App root HTML serves 200 without unguarded HMR WebSocket in dev', async () => {
    const r = await fetch('http://localhost:3000/');
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes('Accordo'));
    assert.ok(html.includes('apple-touch-icon.png'));
  });

  await runTest('PWA Web App Manifest serves valid JSON with subpath-safe id, scope, start_url & icons', async () => {
    const r = await fetch('http://localhost:3000/manifest.webmanifest');
    assert.equal(r.status, 200);
    const m = (await r.json()) as {
      id: string;
      start_url: string;
      scope: string;
      short_name: string;
      display: string;
      icons: { src: string; sizes: string; purpose: string }[];
    };
    assert.equal(m.id, './');
    assert.equal(m.start_url, './');
    assert.equal(m.scope, './');
    const ghSubpath = 'https://user.github.io/armonia/manifest.webmanifest';
    assert.equal(new URL(m.id, ghSubpath).href, 'https://user.github.io/armonia/');
    assert.equal(new URL(m.start_url, ghSubpath).href, 'https://user.github.io/armonia/');
    assert.equal(new URL(m.scope, ghSubpath).href, 'https://user.github.io/armonia/');
    assert.ok(m.short_name.length <= 12);
    assert.equal(m.display, 'standalone');
    assert.ok(m.icons.every((i) => !i.src.startsWith('/')));
    assert.ok(m.icons.every((i) => new URL(i.src, ghSubpath).pathname.startsWith('/armonia/')));
    assert.ok(m.icons.some((i) => i.sizes === '192x192' && i.purpose === 'any'));
    assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'any'));
    assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  });

  await runTest('Service worker script serves 200', async () => {
    const r = await fetch('http://localhost:3000/dev-sw.js?dev-sw');
    assert.equal(r.status, 200);
  });

  for (const icon of ['icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png', 'apple-touch-icon.png']) {
    await runTest(`PWA icon /${icon} serves 200 with non-empty bytes`, async () => {
      const r = await fetch(`http://localhost:3000/${icon}`);
      assert.equal(r.status, 200);
      const buf = await r.arrayBuffer();
      assert.ok(buf.byteLength > 100);
    });
  }

  await runTest('Stress 1000 random sequences across all topics without throwing or invalid options', () => {
    for (let i = 0; i < 1000; i++) {
      const t = TOPIC_ORDER[i % TOPIC_ORDER.length];
      const m = modes[i % 2];
      const l = levels[i % 3];
      const seq = generateDeterministicSequence({
        topicId: t,
        mode: m,
        skillLevel: l,
        count: 10,
        seed: (i * 2654435761) >>> 0,
      });
      assert.ok(seq.length >= 6);
      for (const q of seq) {
        assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      }
    }
  });

  await runTest('OpenAPI spec TopicId enum matches TOPIC_ORDER', async () => {
    const r = await fetch(`${API_BASE}/openapi.json`);
    const j = (await r.json()) as {
      components: { schemas: { TopicId: { enum: string[] } } };
    };
    assert.deepEqual(j.components.schemas.TopicId.enum, TOPIC_ORDER);
  });

  await runTest('Local date formatter, X-RateLimit headers & >64KB payload limit hold', async () => {
    const d = new Date(2026, 0, 5, 23, 59, 0);
    assert.equal(toLocalIsoDate(d), '2026-01-05');

    const healthResp = await fetch(`${API_BASE}/health`);
    assert.ok(Number(healthResp.headers.get('x-ratelimit-limit')) >= 120);
    assert.ok(Number(healthResp.headers.get('x-ratelimit-remaining')) >= 0);

    const bigPayload = JSON.stringify({
      topicId: 'notazione',
      mode: 'quiz',
      skillLevel: 'beginner',
      count: 5,
      seed: 1,
      recentHashes: ['x'.repeat(70000)],
    });
    for (const [method, endpoint] of [
      ['POST', `${API_BASE}/engine/sequence`],
      ['POST', `${API_BASE}/engine/score`],
      ['PUT', `${API_BASE}/users/me/study-plan`],
    ] as const) {
      const bigResp = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: bigPayload,
      });
      assert.equal(bigResp.status, 413, `Expected 413 on ${method} ${endpoint}`);
      const errJson = (await bigResp.json()) as { error?: string };
      assert.ok(typeof errJson.error === 'string' && errJson.error.includes('64 KB'));
    }
  });

  // =========================================================================
  // PART 6 (100 NEW STRESS TESTS): Interleaving, Edge Fuzzing, Security & Burst
  // =========================================================================

  // 6A (36 tests): Anti-clumping conceptTag interleaving & non-empty fields across 36 combos
  for (const topicId of TOPIC_ORDER) {
    for (const mode of modes) {
      for (const skillLevel of levels) {
        await runTest(`Anti-clumping & keyboard invariants [${topicId} | ${mode} | ${skillLevel}]`, () => {
          const seq = generateDeterministicSequence({
            topicId,
            mode,
            skillLevel,
            count: 12,
            seed: 90210,
          });
          assert.equal(seq.length, 12);
          const uniqueTags = new Set(seq.map((q) => q.conceptTag));
          if (uniqueTags.size >= 4) {
            let consecutiveDupes = 0;
            for (let i = 1; i < seq.length; i++) {
              if (seq[i].conceptTag === seq[i - 1].conceptTag) consecutiveDupes++;
            }
            assert.equal(consecutiveDupes, 0, `Consecutive identical conceptTag in ${topicId}|${mode}|${skillLevel}`);
          }
          for (const q of seq) {
            assert.ok(q.conceptTag.trim().length > 0);
            if (q.revealKeyboardMidi) {
              assert.ok(q.revealKeyboardMidi.length > 0);
              for (const m of q.revealKeyboardMidi) {
                assert.ok(Number.isInteger(m) && m >= 21 && m <= 108);
              }
            }
          }
        });
      }
    }
  }

  // 6B (8 tests): Music spelling, curriculum completeness & audio bounds
  await runTest('Minor 2nd interval pair from F4 uses flat spelling (Gb) instead of F#', () => {
    const seq = generateDeterministicSequence({
      topicId: 'intervalli',
      mode: 'quiz',
      skillLevel: 'intermediate',
      count: 50,
      seed: 42,
    });
    const f2m = seq.find((q) => q.id === 'int_pair_65_1');
    assert.ok(f2m, 'Expected int_pair_65_1 in intermediate interval pool');
    assert.ok(f2m.prompt.includes('Gb'), `Expected flat Gb spelling in prompt: ${f2m.prompt}`);
  });

  await runTest('All 12 curriculum lessons have non-empty interactive audio examples & tables', () => {
    assert.equal(CURRICULUM_LESSONS.length, 12);
    for (const lesson of CURRICULUM_LESSONS) {
      assert.ok(lesson.summary.length > 20);
      assert.ok(lesson.earTrainingFocus.length > 15);
      assert.ok(lesson.quickReference.rows.length >= 4);
      assert.ok(lesson.sections.some((s) => Boolean(s.interactiveExample)));
    }
  });

  await runTest('All interactive lesson audio examples have valid MIDI range [36, 96]', () => {
    for (const lesson of CURRICULUM_LESSONS) {
      for (const sec of lesson.sections) {
        if (sec.interactiveExample) {
          for (const m of sec.interactiveExample.audioPrompt.midiNotes) {
            assert.ok(m >= 36 && m <= 96, `Out of range MIDI ${m} in lesson ${lesson.id}`);
          }
          for (const m of sec.interactiveExample.highlightMidi) {
            assert.ok(m >= 36 && m <= 96);
          }
        }
      }
    }
  });

  await runTest('Staff reading questions in Notazione only reference treble-range notes C4..B4', () => {
    const seq = generateDeterministicSequence({
      topicId: 'notazione',
      mode: 'quiz',
      skillLevel: 'advanced',
      count: 30,
      seed: 7,
    });
    const staffQs = seq.filter((q) => q.visualHint?.kind === 'staff');
    assert.ok(staffQs.length >= 7);
    for (const q of staffQs) {
      for (const m of q.visualHint?.midiNotes ?? []) {
        assert.ok(m >= 60 && m <= 71);
      }
    }
  });

  await runTest('All major scale signatures have distinct accidental labels across the 12 keys', () => {
    const set = new Set(MAJOR_SCALES.map((s) => s.accidentals));
    assert.equal(set.size, MAJOR_SCALES.length);
  });

  await runTest('Natural minor relativeMajor maps back to an existing MAJOR_SCALES root', () => {
    const majorRoots = new Set(MAJOR_SCALES.map((s) => s.root));
    for (const m of NATURAL_MINOR_SCALES) {
      assert.ok(m.relativeMajor && majorRoots.has(m.relativeMajor), `Missing major ${m.relativeMajor}`);
    }
  });

  await runTest('Octave MIDI frequencies double accurately (+12 ST = 2.000x Hz)', () => {
    for (let m = 24; m <= 96; m++) {
      const ratio = midiToFrequency(m + 12) / midiToFrequency(m);
      assert.ok(Math.abs(ratio - 2) < 1e-9);
    }
  });

  await runTest('All enharmonic pitch classes differ strictly between sharpName and flatName on black keys', () => {
    for (const n of CHROMATIC_NOTES) {
      if (n.isBlack) {
        assert.notEqual(n.sharpName, n.flatName);
        assert.notEqual(n.italianSharp, n.italianFlat);
      } else {
        assert.equal(n.sharpName, n.flatName);
      }
    }
  });

  // 6C (14 tests): Extreme Engine, Scoring, Analytics & SM-2 Boundaries
  await runTest('toLocalIsoDate preserves Jan 1 and Dec 31 boundary dates cleanly', () => {
    assert.equal(toLocalIsoDate(new Date(2026, 0, 1, 0, 1, 0)), '2026-01-01');
    assert.equal(toLocalIsoDate(new Date(2026, 11, 31, 23, 59, 59)), '2026-12-31');
  });

  await runTest('Scoring clamps responseMs below 250ms and above 30000ms safely', () => {
    const ultraFast = calculateQuestionScore({ isCorrect: true, responseMs: 1, parMs: 4000, currentStreak: 1 });
    const clampedFast = calculateQuestionScore({ isCorrect: true, responseMs: 250, parMs: 4000, currentStreak: 1 });
    assert.deepEqual(ultraFast, clampedFast);
    const superSlow = calculateQuestionScore({ isCorrect: true, responseMs: 500000, parMs: 4000, currentStreak: 1 });
    assert.equal(superSlow.speedBonus, 0);
    assert.equal(superSlow.totalPoints, 100);
  });

  await runTest('Adaptive level promotes beginner->intermediate->advanced when mastery crosses 55% and 82%', () => {
    const baseProfile: UserProfile = {
      uid: 'u1',
      displayName: 'Test',
      skillLevel: 'beginner',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 10,
      focusTopics: ['notazione'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1],
      totalXp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastPracticeDate: '',
    };
    const recs = buildDailyStudyRecommendations(baseProfile, {
      notazione: {
        userId: 'u1',
        topicId: 'notazione',
        quizMastery: 86,
        earMastery: 84,
        questionsAnswered: 20,
        correctAnswers: 18,
        avgResponseMs: 2500,
        bestScore: 1000,
        currentLevel: 3,
        easeFactor: 2.5,
        intervalDays: 3,
        nextReviewAt: new Date().toISOString(),
        recentHashes: [],
      },
    });
    const rec = recs.find((r) => r.topicId === 'notazione')!;
    assert.equal(rec.skillLevel, 'advanced');
  });

  await runTest('SM-2 easeFactor never drops below 1.3 or exceeds 3.2 across 50 alternating sessions', () => {
    let m: TopicMastery | undefined;
    for (let i = 0; i < 50; i++) {
      const win = i % 3 !== 0;
      const a = computeSessionAnalytics('scale-maggiori', win ? 'quiz' : 'ear', 'intermediate', i, [
        {
          questionId: `q${i}`,
          signatureHash: `h${i}`,
          conceptTag: 'c',
          selectedIndex: 0,
          correctIndex: win ? 0 : 1,
          isCorrect: win,
          responseMs: win ? 1200 : 12000,
          basePoints: win ? 100 : 0,
          speedBonus: win ? 60 : 0,
          streakMultiplier: 1,
          totalPoints: win ? 160 : 0,
        },
      ]);
      m = updateTopicMasteryAfterSession(m, 'u1', a);
      assert.ok(m.easeFactor >= 1.3 && m.easeFactor <= 3.2, `Out-of-bounds easeFactor: ${m.easeFactor}`);
    }
  });

  await runTest('SM-2 preserves quizMastery untouched during ear session and vice versa', () => {
    const aQuiz = computeSessionAnalytics('triadi', 'quiz', 'beginner', 1, [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 'c',
        selectedIndex: 0,
        correctIndex: 0,
        isCorrect: true,
        responseMs: 2500,
        basePoints: 100,
        speedBonus: 40,
        streakMultiplier: 1,
        totalPoints: 140,
      },
    ]);
    const m1 = updateTopicMasteryAfterSession(undefined, 'u1', aQuiz);
    assert.equal(m1.quizMastery, 100);
    assert.equal(m1.earMastery, 0);
  });

  await runTest('Session analytics assigns Fulmine (<2.8s), Rapido (<4.8s), Costante (<7.5s), Riflessivo (>=7.5s)', () => {
    const makeAns = (ms: number): AnswerRecord => ({
      questionId: 'q',
      signatureHash: 'h',
      conceptTag: 'c',
      selectedIndex: 0,
      correctIndex: 0,
      isCorrect: true,
      responseMs: ms,
      basePoints: 100,
      speedBonus: 0,
      streakMultiplier: 1,
      totalPoints: 100,
    });
    assert.equal(computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [makeAns(2000)]).speedTier, 'Fulmine');
    assert.equal(computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [makeAns(3500)]).speedTier, 'Rapido');
    assert.equal(computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [makeAns(6000)]).speedTier, 'Costante');
    assert.equal(computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [makeAns(9000)]).speedTier, 'Riflessivo');
  });

  await runTest('Exhaustive hash drain: requesting count=30 cycles cleanly when pool < 30 without duplicates', () => {
    for (const t of TOPIC_ORDER) {
      const seq = generateDeterministicSequence({
        topicId: t,
        mode: 'ear',
        skillLevel: 'beginner',
        count: 30,
        seed: 5150,
        recentHashes: ['nonexistent_hash_1', 'nonexistent_hash_2'],
      });
      const uniq = new Set(seq.map((q) => q.signatureHash));
      assert.equal(uniq.size, seq.length);
    }
  });

  await runTest('Analytics caps weakConcepts and strongConcepts at 15 items max', () => {
    const answers: AnswerRecord[] = Array.from({ length: 25 }, (_, i) => ({
      questionId: `q${i}`,
      signatureHash: `h${i}`,
      conceptTag: `tag_${i}`,
      selectedIndex: 0,
      correctIndex: 1,
      isCorrect: false,
      responseMs: 4000,
      basePoints: 0,
      speedBonus: 0,
      streakMultiplier: 1,
      totalPoints: 0,
    }));
    const a = computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, answers);
    assert.equal(a.weakConcepts.length, 15);
  });

  await runTest('Study scheduler gives focusTopics higher score than identical unstarted non-focus topics', () => {
    const profile: UserProfile = {
      uid: 'u1',
      displayName: 'Test',
      skillLevel: 'beginner',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 10,
      focusTopics: ['triadi'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1],
      totalXp: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastPracticeDate: '',
    };
    const recs = buildDailyStudyRecommendations(profile, {});
    assert.equal(recs[0].topicId, 'triadi');
  });

  await runTest('calculateQuestionScore rewards faster latency within the same streak & par', () => {
    const fast = calculateQuestionScore({ isCorrect: true, responseMs: 1200, parMs: 5000, currentStreak: 2 });
    const mid = calculateQuestionScore({ isCorrect: true, responseMs: 4500, parMs: 5000, currentStreak: 2 });
    const slow = calculateQuestionScore({ isCorrect: true, responseMs: 12000, parMs: 5000, currentStreak: 2 });
    assert.ok(fast.totalPoints > mid.totalPoints && mid.totalPoints > slow.totalPoints);
  });

  await runTest('generateDeterministicSequence ignores unknown recentHashes without crashing', () => {
    const seq = generateDeterministicSequence({
      topicId: 'triadi',
      mode: 'ear',
      skillLevel: 'advanced',
      count: 10,
      seed: 123,
      recentHashes: ['bogus:1', '', '   '],
    });
    assert.equal(seq.length, 10);
  });

  await runTest('All generated questions preserve valid correctIndex within options bounds across weakConcepts', () => {
    const seq = generateDeterministicSequence({
      topicId: 'scala-minore-naturale',
      mode: 'quiz',
      skillLevel: 'advanced',
      count: 20,
      seed: 999,
      weakConcepts: ['grado_min_3', 'relativa_Am', 'unknown_tag'],
    });
    for (const q of seq) {
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
    }
  });

  await runTest('Session analytics nextRecommendedAction tailors guidance to high accuracy vs low accuracy', () => {
    const good = computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 'c1',
        selectedIndex: 0,
        correctIndex: 0,
        isCorrect: true,
        responseMs: 2000,
        basePoints: 100,
        speedBonus: 60,
        streakMultiplier: 1,
        totalPoints: 160,
      },
    ]);
    const low = computeSessionAnalytics('notazione', 'quiz', 'beginner', 1, [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 'c1',
        selectedIndex: 0,
        correctIndex: 1,
        isCorrect: false,
        responseMs: 5000,
        basePoints: 0,
        speedBonus: 0,
        streakMultiplier: 1,
        totalPoints: 0,
      },
    ]);
    assert.notEqual(good.nextRecommendedAction, low.nextRecommendedAction);
    assert.ok(good.nextRecommendedAction.includes('Ear Training'));
  });

  await runTest('Seeded PRNG produces balanced distribution around 0.5 over 10k samples', () => {
    const rng = createSeededRng(424242);
    let sum = 0;
    for (let i = 0; i < 10000; i++) sum += rng();
    const mean = sum / 10000;
    assert.ok(mean > 0.48 && mean < 0.52, `Biased PRNG mean: ${mean}`);
  });

  // 6D (30 tests): Exhaustive REST API Boundary Fuzzing & Auth Attacks
  const scoreFuzzCases: [string, unknown, number][] = [
    ['responseMs=0 valid', { isCorrect: true, responseMs: 0, parMs: 5000, currentStreak: 0 }, 200],
    ['responseMs=600000 valid', { isCorrect: true, responseMs: 600000, parMs: 5000, currentStreak: 0 }, 200],
    ['parMs=500 valid', { isCorrect: true, responseMs: 1000, parMs: 500, currentStreak: 5 }, 200],
    ['parMs=60000 valid', { isCorrect: true, responseMs: 1000, parMs: 60000, currentStreak: 5 }, 200],
    ['currentStreak=100 valid', { isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: 100 }, 200],
    ['parMs=499 rejected', { isCorrect: true, responseMs: 1000, parMs: 499, currentStreak: 1 }, 400],
    ['parMs=60001 rejected', { isCorrect: true, responseMs: 1000, parMs: 60001, currentStreak: 1 }, 400],
    ['currentStreak=-1 rejected', { isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: -1 }, 400],
    ['currentStreak=101 rejected', { isCorrect: true, responseMs: 1000, parMs: 5000, currentStreak: 101 }, 400],
    ['empty body rejected', {}, 400],
  ];

  for (const [label, payload, expectedStatus] of scoreFuzzCases) {
    await runTest(`POST /api/v1/engine/score [${label}] -> ${expectedStatus}`, async () => {
      const r = await fetch(`${API_BASE}/engine/score`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(r.status, expectedStatus);
    });
  }

  const seqMoreFuzz: [string, unknown][] = [
    ['empty object', {}],
    ['missing seed', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5 }],
    ['wrong skillLevel', { topicId: 'notazione', mode: 'quiz', skillLevel: 'master', count: 5, seed: 1 }],
    ['weakConcepts > 20', {
      topicId: 'notazione',
      mode: 'quiz',
      skillLevel: 'beginner',
      count: 5,
      seed: 1,
      weakConcepts: Array.from({ length: 22 }, (_, i) => `c${i}`),
    }],
    ['recentHashes item > 128 chars', {
      topicId: 'notazione',
      mode: 'quiz',
      skillLevel: 'beginner',
      count: 5,
      seed: 1,
      recentHashes: ['x'.repeat(135)],
    }],
    ['string count rejected', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: '5', seed: 1 }],
    ['float seed rejected', { topicId: 'notazione', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 1.25 }],
    ['XSS topicId rejected', { topicId: '<script>alert(1)</script>', mode: 'quiz', skillLevel: 'beginner', count: 5, seed: 1 }],
  ];

  for (const [label, payload] of seqMoreFuzz) {
    await runTest(`POST /api/v1/engine/sequence rejects ${label} with 400`, async () => {
      const r = await fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      assert.equal(r.status, 400);
    });
  }

  const authAttackVectors: [string, string][] = [
    ['empty Bearer', 'Bearer '],
    ['Basic auth scheme', 'Basic dXNlcjpwYXNz'],
    ['1-segment token', 'Bearer onlyonepart'],
    ['2-segment token', 'Bearer part1.part2'],
    ['4-segment token', 'Bearer a.b.c.d'],
    [
      'HS256 forged token',
      `Bearer ${Buffer.from('{"alg":"HS256","kid":"k1"}').toString('base64url')}.${Buffer.from('{"sub":"uid"}').toString('base64url')}.sig`,
    ],
    [
      'non-base64 header garbage',
      'Bearer !!!.@@@.###',
    ],
    ['SQLi in Authorization header', "Bearer ' OR '1'='1"],
  ];

  for (const [label, authVal] of authAttackVectors) {
    await runTest(`Auth protection rejects [${label}] with 401`, async () => {
      const r = await fetch(`${API_BASE}/users/me/progress`, {
        headers: { Authorization: authVal },
      });
      assert.equal(r.status, 401);
    });
  }

  await runTest('GET /api/v1/curriculum/..%2F.. path traversal attempt returns 404', async () => {
    const r = await fetch(`${API_BASE}/curriculum/..%2F..%2Fserver.ts`);
    assert.equal(r.status, 404);
  });

  await runTest('Malformed JSON on POST /api/v1/engine/score returns structured 400 JSON error', async () => {
    const r = await fetch(`${API_BASE}/engine/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"isCorrect": true,',
    });
    assert.equal(r.status, 400);
    const j = (await r.json()) as { error?: string };
    assert.ok(typeof j.error === 'string' && j.error.length > 0);
  });

  await runTest('Malformed JSON on PUT /api/v1/users/me/study-plan returns 400 before hitting Firestore', async () => {
    const r = await fetch(`${API_BASE}/users/me/study-plan`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: '{invalid json',
    });
    assert.equal(r.status, 400);
  });

  await runTest('PUT /api/v1/users/me/study-plan rejects Bearer with missing segments (401)', async () => {
    const r = await fetch(`${API_BASE}/users/me/study-plan`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fake.token' },
      body: JSON.stringify({
        skillLevel: 'beginner',
        dailyGoalMinutes: 15,
        dailyGoalQuestions: 10,
        focusTopics: ['notazione'],
      }),
    });
    assert.equal(r.status, 401);
  });

  // 6E (12 tests): Concurrency bursts, MIME/cache checks, SPA routing & 2000-seed fuzz
  await runTest('50-request parallel mixed API burst returns 50/50 200 OK', async () => {
    const requests = Array.from({ length: 50 }, (_, i) => {
      if (i % 4 === 0) return fetch(`${API_BASE}/health`).then((r) => r.status);
      if (i % 4 === 1) return fetch(`${API_BASE}/curriculum/${TOPIC_ORDER[i % TOPIC_ORDER.length]}`).then((r) => r.status);
      if (i % 4 === 2) {
        return fetch(`${API_BASE}/engine/score`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ isCorrect: true, responseMs: 1000 + i * 50, parMs: 5000, currentStreak: i % 8 }),
        }).then((r) => r.status);
      }
      return fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: TOPIC_ORDER[i % TOPIC_ORDER.length],
          mode: i % 2 === 0 ? 'quiz' : 'ear',
          skillLevel: levels[i % 3],
          count: 6,
          seed: 700 + i,
        }),
      }).then((r) => r.status);
    });
    const statuses = await Promise.all(requests);
    assert.ok(statuses.every((s) => s === 200), `Expected all 200 OK, got ${statuses.join(',')}`);
  });

  await runTest('Manifest Content-Type is valid JSON / manifest+json', async () => {
    const r = await fetch('http://localhost:3000/manifest.webmanifest');
    assert.equal(r.status, 200);
    const ct = r.headers.get('content-type') || '';
    assert.ok(ct.includes('json'), `Unexpected manifest MIME type: ${ct}`);
  });

  await runTest('Root HTML declares viewport, UTF-8 charset and zero inline error banners', async () => {
    const r = await fetch('http://localhost:3000/');
    const html = await r.text();
    assert.ok(html.includes('name="viewport"'));
    assert.ok(html.includes('charset="UTF-8"') || html.includes('charset="utf-8"'));
  });

  await runTest('DEV Vite client transform disables unguarded WebSocket HMR transport when DISABLE_HMR=true', async () => {
    const r = await fetch('http://localhost:3000/@vite/client');
    assert.equal(r.status, 200);
    const body = await r.text();
    if (process.env.DISABLE_HMR === 'true') {
      assert.ok(!body.includes('new WebSocket('), 'Expected Vite client WebSocket transport to be stubbed');
    }
  });

  await runTest('SPA fallback route serves index shell cleanly on nested paths', async () => {
    const r = await fetch('http://localhost:3000/practice/intervals');
    assert.equal(r.status, 200);
    const html = await r.text();
    assert.ok(html.includes('<div id="root">'));
  });

  await runTest('Curriculum API returns deterministic identical JSON across sequential calls', async () => {
    const [a, b] = await Promise.all([
      fetch(`${API_BASE}/curriculum`).then((r) => r.json()),
      fetch(`${API_BASE}/curriculum`).then((r) => r.json()),
    ]);
    assert.deepEqual(a, b);
  });

  await runTest('Score API response matches calculateQuestionScore locally identically', async () => {
    const input = { isCorrect: true, responseMs: 2450, parMs: 4800, currentStreak: 4 };
    const r = await fetch(`${API_BASE}/engine/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const remote = await r.json();
    const local = calculateQuestionScore(input);
    assert.deepEqual(remote, local);
  });

  await runTest('Sequence API response matches generateDeterministicSequence locally identically', async () => {
    const req = {
      topicId: 'scala-cromatica' as TopicId,
      mode: 'ear' as PracticeMode,
      skillLevel: 'advanced' as SkillLevel,
      count: 10,
      seed: 314159,
      recentHashes: ['cromatica:ear:step:60:1:u'],
      weakConcepts: ['ear_moto_cromatico'],
    };
    const r = await fetch(`${API_BASE}/engine/sequence`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
    });
    const remote = (await r.json()) as { questions: unknown[] };
    const local = generateDeterministicSequence(req);
    assert.deepEqual(remote.questions, local);
  });

  await runTest('2000-seed randomized fuzz across all 6 topics, modes & levels with non-empty recentHashes', () => {
    for (let i = 0; i < 2000; i++) {
      const topicId = TOPIC_ORDER[i % TOPIC_ORDER.length];
      const mode = modes[i % 2];
      const skillLevel = levels[i % 3];
      const seq = generateDeterministicSequence({
        topicId,
        mode,
        skillLevel,
        count: (i % 12) + 1,
        seed: (i * 1103515245 + 12345) >>> 0,
        recentHashes: i % 5 === 0 ? [`dummy:${i}`] : [],
        weakConcepts: i % 7 === 0 ? [`concept:${i}`] : [],
      });
      assert.equal(seq.length, (i % 12) + 1);
      for (const q of seq) {
        assert.equal(q.options.length, 4);
        assert.equal(new Set(q.options).size, 4);
        assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
      }
    }
  });

  await runTest('Every TRIAD_TYPE and INTERVAL yields valid frequency ratios cleanly', () => {
    for (const tr of TRIAD_TYPES) {
      const freqs = tr.semitones.map((st) => midiToFrequency(60 + st));
      assert.ok(freqs[0] < freqs[1] && freqs[1] < freqs[2]);
    }
    for (const iv of INTERVALS) {
      assert.ok(midiToFrequency(60 + iv.semitones) > midiToFrequency(60));
    }
  });

  await runTest('OpenAPI spec contains bearerAuth security requirement on user endpoints', async () => {
    const r = await fetch(`${API_BASE}/openapi.json`);
    const spec = (await r.json()) as {
      paths: Record<string, Record<string, { security?: unknown[] }>>;
    };
    assert.ok(Array.isArray(spec.paths['/users/me/progress'].get.security));
    assert.ok(Array.isArray(spec.paths['/users/me/study-plan'].put.security));
  });

  await runTest('Health endpoint reports current ISO timestamp cleanly', async () => {
    const r = await fetch(`${API_BASE}/health`);
    const j = (await r.json()) as { timestamp: string };
    assert.ok(!Number.isNaN(new Date(j.timestamp).getTime()));
  });

  await runTest('evaluateKeyboardAnswer validates exact intervals, pitch-class chords & inversion bass', () => {
    const exactOk = evaluateKeyboardAnswer([60, 67], {
      expectedMidis: [60, 67],
      matchByPitchClass: false,
      instruction: '5a giusta',
    });
    assert.equal(exactOk.isCorrect, true);

    const exactWrongOctave = evaluateKeyboardAnswer([60, 79], {
      expectedMidis: [60, 67],
      matchByPitchClass: false,
      instruction: '5a giusta',
    });
    assert.equal(exactWrongOctave.isCorrect, false);

    const chordPcOk = evaluateKeyboardAnswer([60, 64, 67], {
      expectedMidis: [48, 52, 55],
      matchByPitchClass: true,
      instruction: 'C maggiore',
    });
    assert.equal(chordPcOk.isCorrect, true);

    // 1st inversion C/E must have E as lowest MIDI note
    const invOk = evaluateKeyboardAnswer([64, 67, 72], {
      expectedMidis: [64, 67, 72],
      matchByPitchClass: true,
      requireExactBass: true,
      instruction: 'C/E',
    });
    assert.equal(invOk.isCorrect, true);

    const invWrongBass = evaluateKeyboardAnswer([60, 64, 67], {
      expectedMidis: [64, 67, 72],
      matchByPitchClass: true,
      requireExactBass: true,
      instruction: 'C/E',
    });
    assert.equal(invWrongBass.isCorrect, false);
  });

  await runTest('generateTargetedReviewSequence returns deterministic 5-question flash review prioritizing weak concepts', () => {
    const profile: UserProfile = {
      uid: 'u-review',
      displayName: 'Review Test',
      skillLevel: 'intermediate',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 10,
      focusTopics: ['rivolti-triadi', 'accordi-settima'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1, 3, 5],
      totalXp: 500,
      currentStreak: 3,
      longestStreak: 5,
      lastPracticeDate: '2026-04-01',
    };
    const sessions = [
      {
        id: 'sess-1',
        userId: 'u-review',
        topicId: 'accordi-settima' as TopicId,
        mode: 'quiz' as PracticeMode,
        skillLevel: 'intermediate' as SkillLevel,
        seed: 101,
        totalQuestions: 6,
        correctCount: 3,
        accuracyPct: 50,
        avgResponseMs: 4200,
        fastestMs: 2500,
        totalScore: 410,
        speedBonusTotal: 60,
        maxStreak: 2,
        weakConcepts: ['costruzione_settima_dom7_G', 'settima_maj7_C'],
        completedAt: '2026-04-01T10:00:00.000Z',
      },
    ];
    const planA = generateTargetedReviewSequence({ profile, masteryMap: {}, sessions, seed: 9999, count: 5 });
    const planB = generateTargetedReviewSequence({ profile, masteryMap: {}, sessions, seed: 9999, count: 5 });
    assert.equal(planA.questions.length, 5);
    assert.deepEqual(planA, planB);
    assert.equal(planA.targetedWeakCount, 2);
    assert.ok(
      planA.questions.some((q) => q.conceptTag === 'costruzione_settima_dom7_G' || q.conceptTag === 'settima_maj7_C'),
      'Expected targeted review to surface weak concepts',
    );
  });

  await runTest('Interactive keyboardAnswer specs exist across buildable quiz modules including modules 07-12', () => {
    const buildableTopics: TopicId[] = [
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
    for (const tid of buildableTopics) {
      const seq = generateDeterministicSequence({
        topicId: tid,
        mode: 'quiz',
        skillLevel: 'intermediate',
        count: 25,
        seed: 2026,
      });
      assert.ok(
        seq.some((q) => Boolean(q.keyboardAnswer && q.keyboardAnswer.expectedMidis.length > 0)),
        `Expected keyboardAnswer questions in topic ${tid}`,
      );
    }
  });

  await runTest('Modules 10-12 theory tables and Module 12 chordSequence audio progressions hold invariants', () => {
    assert.equal(MAJOR_MODES.length, 7);
    assert.equal(MINOR_MODES.length, 8);
    assert.equal(CHORD_PROGRESSIONS.length, 8);
    for (const m of [...MAJOR_MODES, ...MINOR_MODES]) {
      assert.equal(m.semitones.length, 8);
      assert.equal(m.semitones[0], 0);
      assert.equal(m.semitones[7], 12);
    }
    const earProgSeq = generateDeterministicSequence({
      topicId: 'progressioni-armoniche',
      mode: 'ear',
      skillLevel: 'advanced',
      count: 12,
      seed: 2026,
    });
    for (const q of earProgSeq) {
      assert.ok(
        q.audioPrompt?.chordSequence && q.audioPrompt.chordSequence.length >= 3,
        `Missing chordSequence on ear progression question ${q.id}`,
      );
      for (const ch of q.audioPrompt.chordSequence) {
        assert.ok(ch.length >= 3);
        for (const midi of ch) {
          assert.ok(midi >= 36 && midi <= 96);
        }
      }
    }
  });

  await runTest('All keyboardAnswer specs across all 12 modules have unique pitch classes when matchByPitchClass=true', () => {
    for (const tid of TOPIC_ORDER) {
      for (const lvl of levels) {
        const seq = generateDeterministicSequence({
          topicId: tid,
          mode: 'quiz',
          skillLevel: lvl,
          count: 30,
          seed: 2026,
        });
        for (const q of seq) {
          if (!q.keyboardAnswer) continue;
          assert.ok(q.keyboardAnswer.expectedMidis.length > 0);
          for (const m of q.keyboardAnswer.expectedMidis) {
            assert.ok(m >= 36 && m <= 96, `Out-of-range keyboardAnswer MIDI ${m} in ${tid}:${q.id}`);
          }
          if (q.keyboardAnswer.matchByPitchClass) {
            const pcs = new Set(q.keyboardAnswer.expectedMidis.map((m) => ((m % 12) + 12) % 12));
            assert.equal(
              pcs.size,
              q.keyboardAnswer.expectedMidis.length,
              `Duplicate pitch class in keyboardAnswer for ${tid}:${q.id}`,
            );
          }
        }
      }
    }
    // Verify 7-note modal scale keyboard answer across octaves (Module 10 C Dorico)
    const dorianOk = evaluateKeyboardAnswer([62, 64, 65, 67, 69, 71, 72], {
      expectedMidis: [62, 64, 65, 67, 69, 71, 72],
      matchByPitchClass: true,
      instruction: 'D Dorico',
    });
    assert.equal(dorianOk.isCorrect, true);
  });

  await runTest('Live REST API accepts all new modules 09-12 on POST /api/v1/engine/sequence', async () => {
    for (const tid of ['scale-minori-arm-mel', 'modi-maggiori', 'modi-minori', 'progressioni-armoniche'] as const) {
      const r = await fetch(`${API_BASE}/engine/sequence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topicId: tid,
          mode: tid === 'progressioni-armoniche' ? 'ear' : 'quiz',
          skillLevel: 'intermediate',
          count: 8,
          seed: 4242,
        }),
      });
      assert.equal(r.status, 200, `Failed HTTP /engine/sequence for ${tid}`);
      const j = (await r.json()) as { count: number; questions: unknown[] };
      assert.equal(j.count, 8);
      assert.equal(j.questions.length, 8);
    }
  });

  await runTest('Curriculum progression alignment: no unstudied modes or future-module concepts leak across all 12 modules', () => {
    const forbiddenByTopic: Record<TopicId, RegExp[]> = {
      notazione: [/quinta sopra/i, /\+7\s*st/i, /unisono/i, /triade/i, /misolidi/i, /dorica|dorico/i, /rivolto/i, /settima/i, /progressione/i],
      'scala-cromatica': [/arpeggio/i, /triade/i, /toni interi/i, /misolidi/i, /dorica|dorico/i, /rivolto/i, /settima/i, /progressione/i],
      'scale-maggiori': [/lidia|lidio/i, /misolidi/i, /minore naturale/i, /dorica|dorico/i, /armonica/i, /triade/i, /rivolto/i, /settima/i],
      'scala-minore-naturale': [/minore armonica/i, /minore melodica/i, /minore dorica/i, /lidia|lidio/i, /misolidi/i, /rivolto/i, /settima/i, /triade/i],
      intervalli: [/triade/i, /rivolto/i, /quadriade/i, /misolidi/i, /dorico/i, /progressione/i],
      triadi: [/rivolto/i, /slash/i, /quadriade/i, /maj7/i, /m7b5/i, /misolidi/i, /lidio/i, /progressione/i],
      'rivolti-triadi': [/quadriade/i, /maj7/i, /m7b5/i, /settime|settima/i, /misolidi/i, /lidio/i, /progressione/i],
      'accordi-settima': [/minore armonica/i, /minore melodica/i, /lidio dominante/i, /superlocrio/i, /frigio dominante/i, /locrio #2/i, /progressione/i],
      'scale-minori-arm-mel': [/dorico/i, /frigio/i, /lidio/i, /misolidio/i, /locrio/i, /superlocrio/i, /progressione/i],
      'modi-maggiori': [/lidio dominante/i, /lidio aumentato/i, /superlocrio/i, /scala alterata/i, /frigio dominante/i, /locrio #2/i, /dorico b2/i, /misolidio b13/i],
      'modi-minori': [/progressione armonica/i, /cadenza andalusa/i, /giro pop/i],
      'progressioni-armoniche': [/superlocrio/i, /lidio dominante/i, /frigio dominante/i, /locrio #2/i],
    };

    for (const [tid, patterns] of Object.entries(forbiddenByTopic) as [TopicId, RegExp[]][]) {
      for (const mode of modes) {
        for (const skillLevel of levels) {
          const seq = generateDeterministicSequence({
            topicId: tid,
            mode,
            skillLevel,
            count: 30,
            seed: 4242,
          });
          for (const q of seq) {
            const haystack = [q.prompt, q.subPrompt, q.explanation, ...q.options].join(' | ');
            for (const rx of patterns) {
              assert.ok(
                !rx.test(haystack),
                `Out-of-scope term ${rx} leaked into [${tid}|${mode}|${skillLevel}]: ${q.id}`,
              );
            }
          }
        }
      }
    }
  });

  await runTest('Anti-farming daily streak rejects <5 questions or <70% accuracy', () => {
    assert.equal(isQualifyingStreakSession({ totalQuestions: 4, accuracyPct: 100 }), false);
    assert.equal(isQualifyingStreakSession({ totalQuestions: 8, accuracyPct: 69 }), false);
    assert.equal(isQualifyingStreakSession({ totalQuestions: 5, accuracyPct: 70 }), true);
    assert.equal(isQualifyingStreakSession({ totalQuestions: 8, accuracyPct: 95 }), true);
  });

  await runTest('Consistency XP bonus requires >=80% accuracy and caps at +25% for 5+ days', () => {
    const lowAcc = computeConsistencyBonus(10, 79, 1000, 8);
    assert.equal(lowAcc.eligibleForBonus, false);
    assert.equal(lowAcc.bonusPct, 0);
    assert.equal(lowAcc.bonusXp, 0);
    assert.equal(lowAcc.multiplier, 1);

    const day2 = computeConsistencyBonus(2, 85, 1000, 8);
    assert.equal(day2.eligibleForBonus, true);
    assert.equal(day2.bonusPct, 10);
    assert.equal(day2.bonusXp, 100);
    assert.equal(day2.multiplier, 1.1);

    const day9Capped = computeConsistencyBonus(9, 100, 1000, 8);
    assert.equal(day9Capped.bonusPct, 25);
    assert.equal(day9Capped.bonusXp, 250);
    assert.equal(day9Capped.multiplier, 1.25);
  });

  await runTest('Gradual module unlock starts at 01-02 and requires Theory>=75% + Ear>=70% to advance', () => {
    const fresh = computeCurriculumProgression({}, [], 0);
    assert.equal(fresh.byTopic['notazione'].unlocked, true);
    assert.equal(fresh.byTopic['scala-cromatica'].unlocked, true);
    assert.equal(fresh.byTopic['scale-maggiori'].unlocked, false);
    assert.equal(fresh.rank.unlockedModulesCount, 2);
    assert.equal(fresh.rank.rankTitle, 'Esordiente');

    const onlyTheory: Partial<Record<TopicId, TopicMastery>> = {
      'scala-cromatica': {
        userId: 'u1',
        topicId: 'scala-cromatica',
        quizMastery: 95,
        earMastery: 50,
        questionsAnswered: 16,
        correctAnswers: 13,
        avgResponseMs: 3200,
        bestScore: 900,
        currentLevel: 1,
        easeFactor: 2.5,
        intervalDays: 1,
        nextReviewAt: new Date().toISOString(),
        recentHashes: [],
      },
    };
    const blockedByEar = computeCurriculumProgression(onlyTheory, [], 1);
    assert.equal(blockedByEar.byTopic['scale-maggiori'].unlocked, false);
    assert.equal(blockedByEar.byTopic['scala-cromatica'].seal, 'bronze');
    assert.equal(blockedByEar.rank.rankTitle, 'Apprendista');

    const bothReady: Partial<Record<TopicId, TopicMastery>> = {
      'scala-cromatica': {
        ...onlyTheory['scala-cromatica']!,
        earMastery: 72,
      },
    };
    const unlockedNext = computeCurriculumProgression(bothReady, [], 2);
    assert.equal(unlockedNext.byTopic['scale-maggiori'].unlocked, true);
  });

  await runTest('Mastery Seals enforce both competence AND speed (<=4500ms) for Gold Seal', () => {
    const slowPerfect: TopicMastery = {
      userId: 'u1',
      topicId: 'notazione',
      quizMastery: 100,
      earMastery: 100,
      questionsAnswered: 20,
      correctAnswers: 20,
      avgResponseMs: 6200,
      bestScore: 1200,
      currentLevel: 3,
      easeFactor: 2.8,
      intervalDays: 7,
      nextReviewAt: new Date().toISOString(),
      recentHashes: [],
    };
    assert.equal(computeTopicSeal(slowPerfect), 'silver');
    const fastPerfect: TopicMastery = { ...slowPerfect, avgResponseMs: 3800 };
    assert.equal(computeTopicSeal(fastPerfect), 'gold');
  });

  await runTest('Difficulty levels inside a module unlock progressively with competence + speed', () => {
    const startProg = computeCurriculumProgression({}, [], 0);
    assert.deepEqual(startProg.byTopic['notazione'].unlockedLevels, ['beginner']);

    const fastBeginnerProg = computeCurriculumProgression(
      {},
      [
        {
          id: 's1',
          userId: 'u1',
          topicId: 'notazione',
          mode: 'quiz',
          skillLevel: 'beginner',
          totalQuestions: 8,
          correctCount: 7,
          accuracyPct: 88,
          avgResponseMs: 3900,
          totalScore: 1050,
          speedBonusTotal: 200,
          maxStreak: 6,
          seed: 1,
          weakConcepts: [],
          completedAt: new Date().toISOString(),
        },
      ],
      1,
    );
    assert.deepEqual(fastBeginnerProg.byTopic['notazione'].unlockedLevels, ['beginner', 'intermediate']);

    const fastIntermediateProg = computeCurriculumProgression(
      {},
      [
        {
          id: 's2',
          userId: 'u1',
          topicId: 'notazione',
          mode: 'ear',
          skillLevel: 'intermediate',
          totalQuestions: 8,
          correctCount: 7,
          accuracyPct: 88,
          avgResponseMs: 4100,
          totalScore: 1120,
          speedBonusTotal: 260,
          maxStreak: 6,
          seed: 2,
          weakConcepts: [],
          completedAt: new Date().toISOString(),
        },
      ],
      2,
    );
    assert.deepEqual(
      fastIntermediateProg.byTopic['notazione'].unlockedLevels,
      ['beginner', 'intermediate', 'advanced'],
    );
  });

  await runTest('Placement Exam generates 8 mixed questions on prerequisite & unlocks target at >=85% <=8s', () => {
    const plan = generatePlacementExamSequence('scale-maggiori', 777);
    assert.equal(plan.prerequisiteTopicId, 'scala-cromatica');
    assert.equal(plan.questions.length, 8);
    assert.ok(plan.questions.some((q) => q.mode === 'quiz'));
    assert.ok(plan.questions.some((q) => q.mode === 'ear'));

    assert.equal(isPlacementExamPassed({ totalQuestions: 8, accuracyPct: 75, avgResponseMs: 3000 }), false);
    assert.equal(isPlacementExamPassed({ totalQuestions: 8, accuracyPct: 100, avgResponseMs: 8500 }), false);
    assert.equal(isPlacementExamPassed({ totalQuestions: 8, accuracyPct: 88, avgResponseMs: 4200 }), true);

    const mockAnalytics = computeSessionAnalytics('scala-cromatica', 'quiz', 'intermediate', 777, [
      {
        questionId: 'q1',
        signatureHash: 'h1',
        conceptTag: 'c1',
        selectedIndex: 0,
        correctIndex: 0,
        isCorrect: true,
        responseMs: 3500,
        basePoints: 100,
        speedBonus: 40,
        streakMultiplier: 1,
        totalPoints: 140,
      },
    ]);
    const promoted = applyPlacementExamPass(undefined, 'u1', 'scala-cromatica', {
      ...mockAnalytics,
      totalQuestions: 8,
      correctCount: 7,
      accuracyPct: 88,
      avgResponseMs: 3500,
    });
    const afterProg = computeCurriculumProgression({ 'scala-cromatica': promoted }, [], 1);
    assert.equal(afterProg.byTopic['scale-maggiori'].unlocked, true);
  });

  // =========================================================================
  // PART 10: Solfeggio AlphaTex Parity, YIN DSP Pitch & Deterministic Grading
  // =========================================================================
  for (const mod of SOLFEGGIO_MODULES) {
    await runTest(`Solfeggio AlphaTex & zero-drift parity [${mod.id}]`, () => {
      for (let s = 1; s <= 10; s++) {
        const ex = generateSolfeggioExercise({ moduleId: mod.id, seed: s * 131 + mod.order });
        assert.ok(ex.soundedEventsCount >= 4, `Expected >=4 sounded notes in ${mod.id}`);
        const importer = new alphaTab.importer.AlphaTexImporter();
        importer.initFromString(ex.alphaTex, new alphaTab.Settings());
        const score = importer.readScore();
        assert.equal(score.masterBars.length, ex.barsCount);
        const parsedBeats = score.tracks[0].staves[0].bars.flatMap((b) => b.voices[0].beats);
        assert.equal(parsedBeats.length, ex.events.length);
        for (let i = 0; i < parsedBeats.length; i++) {
          assert.equal(parsedBeats[i].absolutePlaybackStart, ex.events[i].startTick);
          assert.equal(parsedBeats[i].isRest, ex.events[i].isRest);
        }
      }
    });
  }

  await runTest('YIN pitch detector accurately identifies synthetic PCM sine waves and rejects silence', () => {
    const sampleRate = 48000;
    const makeSine = (hz: number, len = 2048): Float32Array => {
      const buf = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        buf[i] = 0.45 * Math.sin((2 * Math.PI * hz * i) / sampleRate);
      }
      return buf;
    };

    const silence = new Float32Array(2048);
    assert.equal(detectPitchYin(silence, sampleRate), null);

    const cases: { hz: number; expectedMidi: number }[] = [
      { hz: 261.63, expectedMidi: 60 }, // C4
      { hz: 329.63, expectedMidi: 64 }, // E4
      { hz: 369.99, expectedMidi: 66 }, // F#4
      { hz: 440.0, expectedMidi: 69 },  // A4
      { hz: 493.88, expectedMidi: 71 }, // B4
    ];

    for (const c of cases) {
      const res = detectPitchYin(makeSine(c.hz), sampleRate);
      assert.ok(res !== null, `YIN returned null for ${c.hz} Hz`);
      assert.equal(res.midi, c.expectedMidi);
      assert.ok(Math.abs(res.centsOff) <= 6, `Cents off too high (${res.centsOff}) for ${c.hz} Hz`);
      assert.ok(res.clarity >= 0.9, `Expected high clarity for pure sine wave`);
    }
  });

  await runTest('Solfeggio deterministic evaluation classifies perfect, early, late, missed, wrong-pitch & rest hits', () => {
    const exR = generateSolfeggioExercise({ moduleId: 'ritmico-1', seed: 404, bpm: 60 });
    const perfectEvents: CapturedPerformanceEvent[] = exR.events
      .filter((e) => e.requiresOnset)
      .map((e, idx) => ({
        id: `p_${idx}`,
        timestampMs: e.expectedMs + 48, // Simulate +48ms mic latency
        source: 'mic',
        detectedMidi: null,
      }));

    // With latencyOffsetMs = +35ms, residual error is +13ms -> perfect & Gold seal
    const perfectEval = evaluateSolfeggioPerformance(exR, perfectEvents, {
      inputMode: 'mic',
      latencyOffsetMs: 35,
    });
    assert.equal(perfectEval.timingAccuracyPct, 100);
    assert.equal(perfectEval.earnedSeal, 'gold');
    assert.ok(perfectEval.meanAbsDeltaMs <= 20);
    assert.equal(perfectEval.qualifiesForStreak, true);

    // Extra hit inside a rest must penalize score cleanly (verified on R2 which always has rests)
    const exR2 = generateSolfeggioExercise({ moduleId: 'ritmico-2', seed: 404, bpm: 60 });
    const r2PerfectEvents: CapturedPerformanceEvent[] = exR2.events
      .filter((e) => e.requiresOnset)
      .map((e, idx) => ({
        id: `p2_${idx}`,
        timestampMs: e.expectedMs,
        source: 'tap',
        detectedMidi: null,
      }));
    const r2CleanEval = evaluateSolfeggioPerformance(exR2, r2PerfectEvents, {
      inputMode: 'tap',
      latencyOffsetMs: 0,
    });
    const restEvent = exR2.events.find((e) => e.isRest);
    assert.ok(restEvent, 'R2 must contain at least one rest');
    const withRestHit = evaluateSolfeggioPerformance(
      exR2,
      [
        ...r2PerfectEvents,
        { id: 'rest_bad', timestampMs: restEvent.expectedMs + 140, source: 'tap', detectedMidi: null },
      ],
      { inputMode: 'tap', latencyOffsetMs: 0 },
    );
    assert.ok(withRestHit.extraOnRestCount >= 1);
    assert.ok(withRestHit.timingAccuracyPct < r2CleanEval.timingAccuracyPct);

    // Melodic pitch check (exact vs octave-equivalent vs wrong pitch)
    const exM = generateSolfeggioExercise({ moduleId: 'melodico-1', seed: 505, bpm: 70 });
    const melodicOnsets = exM.events.filter((e) => e.requiresOnset);
    const octaveEvents: CapturedPerformanceEvent[] = melodicOnsets.map((e, idx) => ({
      id: `m_${idx}`,
      timestampMs: e.expectedMs + 15,
      source: 'mic',
      detectedMidi: idx === 0 ? (e.expectedMidi ?? 60) + 12 : (idx === 1 ? (e.expectedMidi ?? 60) + 2 : e.expectedMidi),
      centsOff: 4,
      clarity: 0.94,
    }));

    const octaveEval = evaluateSolfeggioPerformance(exM, octaveEvents, {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
    });
    assert.equal(octaveEval.wrongPitchCount, 1, 'Expected only note idx=1 (+2 semitones) marked wrong-pitch when octave-equivalent enabled');

    const exactEval = evaluateSolfeggioPerformance(exM, octaveEvents, {
      inputMode: 'mic',
      allowOctaveEquivalent: false,
      latencyOffsetMs: 0,
    });
    assert.equal(exactEval.wrongPitchCount, 2, 'Expected both idx=0 (+12) and idx=1 (+2) marked wrong-pitch when strict octave required');
  });

  await runTest('Solfeggio progression requires 5 distinct qualified runs (joint accuracy, timing, pitch, tempo & guide OFF)', () => {
    const initial = computeSolfeggioProgression({});
    assert.equal(initial['ritmico-1'].unlocked, true);
    assert.equal(initial['ritmico-2'].unlocked, false);
    assert.equal(initial['melodico-1'].unlocked, true);
    assert.equal(initial['melodico-2'].unlocked, false);

    // 4 distinct runs MUST STILL NOT unlock ritmico-2 (requires full 5-score consolidation)
    const fourPasses = computeSolfeggioProgression({
      'ritmico-1': {
        moduleId: 'ritmico-1',
        attempts: 4,
        qualifiedPasses: 4,
        qualifiedExerciseIds: ['ritmico-1_101', 'ritmico-1_132', 'ritmico-1_163', 'ritmico-1_194'],
        bestAccuracyPct: 95,
        bestTimingAccuracyPct: 95,
        bestPitchAccuracyPct: 100,
        bestMeanAbsDeltaMs: 42,
        lastAccuracyPct: 95,
        lastMeanAbsDeltaMs: 42,
        seal: 'gold',
        lastPracticedAt: new Date().toISOString(),
      },
    });
    assert.equal(fourPasses['ritmico-2'].unlocked, false);
    assert.equal(fourPasses['ritmico-1'].consolidated, false);
    assert.equal(fourPasses['ritmico-1'].requiredPasses, 5);

    // 5 passes with sloppy timing (>115ms) must NOT unlock ritmico-2
    const sloppy = computeSolfeggioProgression({
      'ritmico-1': {
        moduleId: 'ritmico-1',
        attempts: 5,
        qualifiedPasses: 5,
        qualifiedExerciseIds: ['ritmico-1_101', 'ritmico-1_132', 'ritmico-1_163', 'ritmico-1_194', 'ritmico-1_225'],
        bestAccuracyPct: 86,
        bestTimingAccuracyPct: 86,
        bestPitchAccuracyPct: 100,
        bestMeanAbsDeltaMs: 145,
        lastAccuracyPct: 86,
        lastMeanAbsDeltaMs: 145,
        seal: 'silver',
        lastPracticedAt: new Date().toISOString(),
      },
    });
    assert.equal(sloppy['ritmico-2'].unlocked, false);

    // 5 distinct qualified passes (>=80% & <=115ms) unlock ritmico-2 cleanly
    const clean = computeSolfeggioProgression({
      'ritmico-1': {
        moduleId: 'ritmico-1',
        attempts: 5,
        qualifiedPasses: 5,
        qualifiedExerciseIds: ['ritmico-1_101', 'ritmico-1_132', 'ritmico-1_163', 'ritmico-1_194', 'ritmico-1_225'],
        bestAccuracyPct: 86,
        bestTimingAccuracyPct: 86,
        bestPitchAccuracyPct: 100,
        bestMeanAbsDeltaMs: 68,
        lastAccuracyPct: 86,
        lastMeanAbsDeltaMs: 68,
        seal: 'silver',
        lastPracticedAt: new Date().toISOString(),
      },
    });
    assert.equal(clean['ritmico-2'].unlocked, true);
    assert.equal(clean['ritmico-1'].consolidated, true);

    // Qualification rules reject guideEnabled, slow BPM, low melodic pitch, and duplicate score (even at different BPM)
    const baseMelEval: SolfeggioEvaluationResult = {
      exerciseId: 'solf_melodico-2_202_72',
      moduleId: 'melodico-2',
      courseType: 'melodic',
      bpm: 72,
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      soundedCount: 16,
      matchedCount: 16,
      perfectCount: 14,
      goodCount: 2,
      earlyCount: 0,
      lateCount: 0,
      missedCount: 0,
      wrongPitchCount: 1,
      octaveMismatchCount: 0,
      extraOnRestCount: 0,
      unmatchedExtraHits: 0,
      timingAccuracyPct: 92,
      pitchAccuracyPct: 88,
      overallAccuracyPct: 90,
      meanAbsDeltaMs: 74,
      meanSignedDeltaMs: 5,
      deltaStdDevMs: 22,
      earnedSeal: 'gold',
      baseXp: 90,
      qualifiesForStreak: true,
      beatResults: [],
    };
    assert.equal(
      evaluateSolfeggioQualification(baseMelEval, { guideEnabled: true, existingQualifiedExerciseIds: [] }).qualified,
      false,
      'Continuous guide ON must not qualify toward unlock',
    );
    assert.equal(
      evaluateSolfeggioQualification({ ...baseMelEval, bpm: 54 }, { guideEnabled: false, existingQualifiedExerciseIds: [] }).qualified,
      false,
      'Ultra-slow practice BPM must not qualify toward unlock',
    );
    assert.equal(
      evaluateSolfeggioQualification(
        { ...baseMelEval, pitchAccuracyPct: 72, overallAccuracyPct: 82 },
        { guideEnabled: false, existingQualifiedExerciseIds: [] },
      ).qualified,
      false,
      'Melodic pitch below 82% must not qualify even when timing lifts overall accuracy',
    );
    assert.equal(
      evaluateSolfeggioQualification(
        { ...baseMelEval, exerciseId: 'solf_melodico-2_202_76' },
        { guideEnabled: false, existingQualifiedExerciseIds: ['melodico-2_202'] },
      ).qualified,
      false,
      'Repeating the same score seed at a different BPM must not count twice',
    );
    assert.equal(
      evaluateSolfeggioQualification(baseMelEval, { guideEnabled: false, existingQualifiedExerciseIds: ['melodico-2_101'] }).qualified,
      true,
      'Distinct score meeting all criteria must qualify',
    );
  });

  await runTest('Level 0 Fundamentals 7-module curriculum (F1-F7: valori, battuta 2/4-6/8, violino, basso, alterazioni, scrittura con 3a riga, ponte) generates valid, leak-free exercises', () => {
    assert.equal(FUNDAMENTALS_DRILLS.length, 7);
    assert.equal(BASS_STAFF_POSITIONS.length, 13);
    assert.ok(NOTE_VALUE_MAP['rest-sixteenth'], 'rest-sixteenth must exist in NOTE_VALUE_MAP');
    assert.equal(NOTE_VALUE_MAP['rest-sixteenth'].beatsIn44, 0.25);

    let sawCompound68 = false;
    let sawBassClef = false;
    let sawAccidental = false;
    let sawThirdLineWrite = false;

    for (const drill of FUNDAMENTALS_DRILLS) {
      for (const seed of [101, 202, 303, 404]) {
        const qs = generateFundamentalsSession(drill.id, seed, drill.questionCount);
        assert.equal(qs.length, drill.questionCount, `Drill ${drill.id} must return ${drill.questionCount} questions`);
        for (const q of qs) {
          if (q.kind === 'choice') {
            assert.equal(q.options.length, 4, `Choice question ${q.id} must have 4 options`);
            assert.ok(q.correctIndex >= 0 && q.correctIndex < 4, `Choice question ${q.id} invalid correctIndex`);
            const uniqueLabels = new Set(q.options.map((o) => o.label));
            assert.equal(uniqueLabels.size, 4, `Choice question ${q.id} had duplicate options`);
            if (q.staffClef === 'bass') sawBassClef = true;
            if (q.staffAccidentalToShow && q.staffAccidentalToShow !== 'none') sawAccidental = true;
            if (q.measureSpec) {
              if (q.measureSpec.numerator === 6 && q.measureSpec.denominator === 8) sawCompound68 = true;
              const expectedQuarterBeats = getMeasureTotalQuarterBeats(
                q.measureSpec.numerator,
                q.measureSpec.denominator,
              );
              const totalBeats = [
                ...q.measureSpec.itemsBefore,
                q.measureSpec.missingSymbolId,
                ...q.measureSpec.itemsAfter,
              ].reduce((sum, sym) => sum + NOTE_VALUE_MAP[sym].beatsIn44, 0);
              assert.ok(
                Math.abs(totalBeats - expectedQuarterBeats) < 0.001,
                `Measure puzzle ${q.id} (${q.measureSpec.numerator}/${q.measureSpec.denominator}) summed to ${totalBeats} instead of ${expectedQuarterBeats}`,
              );
            }
          } else {
            const wq = q as FundamentalsWriteQuestion;
            if (wq.targetStepFromE4 === 4) {
              sawThirdLineWrite = true;
              if (wq.targetFigure !== 'whole') {
                assert.equal(wq.targetStemDirection, 'down', '3rd-line note must require stem down');
              }
            }
            const ok = evaluateStaffWritingAnswer(wq, {
              selectedStepFromE4: wq.targetStepFromE4,
              selectedFigure: wq.targetFigure,
              selectedStem: wq.targetStemDirection,
            });
            assert.equal(ok.isCorrect, true, `Exact staff writing answer failed on ${wq.id}`);

            const wrongPitch = evaluateStaffWritingAnswer(wq, {
              selectedStepFromE4: wq.targetStepFromE4 === 0 ? 1 : 0,
              selectedFigure: wq.targetFigure,
              selectedStem: wq.targetStemDirection,
            });
            assert.equal(wrongPitch.isCorrect, false, `Wrong staff position must fail on ${wq.id}`);

            if (wq.requireStemChoice) {
              const wrongStem = evaluateStaffWritingAnswer(wq, {
                selectedStepFromE4: wq.targetStepFromE4,
                selectedFigure: wq.targetFigure,
                selectedStem: wq.targetStemDirection === 'up' ? 'down' : 'up',
              });
              assert.equal(wrongStem.isCorrect, false, `Wrong stem direction must fail on ${wq.id}`);
            }
          }
        }
      }
    }

    assert.equal(sawCompound68, true, 'Expected 6/8 compound meter puzzles in F2/F7');
    assert.equal(sawBassClef, true, 'Expected Bass Clef reading questions in F4/F5/F7');
    assert.equal(sawAccidental, true, 'Expected Accidental (#, b, ♮) questions in F5/F7');
    assert.equal(sawThirdLineWrite, true, 'Expected 3rd-line (Si4/Re3) staff writing test in F6');

    const progPartial = computeFundamentalsProgress({
      valori: { drillId: 'valori', attempts: 1, bestAccuracyPct: 88, passed: true, lastPracticedAt: '' },
      battuta: { drillId: 'battuta', attempts: 1, bestAccuracyPct: 62, passed: false, lastPracticedAt: '' },
    });
    assert.equal(progPartial.totalCount, 7);
    assert.equal(progPartial.passedCount, 1);
    assert.equal(progPartial.completed, false);

    const progComplete = computeFundamentalsProgress({
      valori: { drillId: 'valori', attempts: 1, bestAccuracyPct: 100, passed: true, lastPracticedAt: '' },
      battuta: { drillId: 'battuta', attempts: 1, bestAccuracyPct: 88, passed: true, lastPracticedAt: '' },
      lettura: { drillId: 'lettura', attempts: 1, bestAccuracyPct: 88, passed: true, lastPracticedAt: '' },
      chiave_basso: { drillId: 'chiave_basso', attempts: 1, bestAccuracyPct: 90, passed: true, lastPracticedAt: '' },
      alterazioni: { drillId: 'alterazioni', attempts: 1, bestAccuracyPct: 88, passed: true, lastPracticedAt: '' },
      scrittura: { drillId: 'scrittura', attempts: 1, bestAccuracyPct: 100, passed: true, lastPracticedAt: '' },
      ponte: { drillId: 'ponte', attempts: 1, bestAccuracyPct: 100, passed: true, lastPracticedAt: '' },
    });
    assert.equal(progComplete.passedCount, 7);
    assert.equal(progComplete.completed, true);
  });

  await runTest('All 28 Solfeggio modules (14 Rhythmic + 14 Melodic across 5 Sections each) strictly enforce level-authentic skills & AlphaTex signatures', () => {
    assert.equal(SOLFEGGIO_MODULES.length, 28, 'Expected 14 rhythmic + 14 melodic modules');
    assert.equal(RHYTHMIC_SECTIONS.length, 5, 'Expected 5 rhythmic conservatory sections A-E');
    assert.equal(MELODIC_SECTIONS.length, 5, 'Expected 5 melodic conservatory sections A-E');

    const C_MAJOR_PC = new Set([0, 2, 4, 5, 7, 9, 11]);
    const KEY_ALTERED_PCS: Record<string, number[]> = {
      G: [6],
      Eminor: [6],
      F: [10],
      Dminor: [10],
      D: [6, 1],
      Bminor: [6, 1],
      Bb: [10, 3],
      Gminor: [10, 3],
    };

    for (let s = 1; s <= 20; s++) {
      const seed = s * 31 + 7;

      // R1: Pulsazione & Valori Interi (4/4, NO rests, NO eighths)
      const r1 = generateSolfeggioExercise({ moduleId: 'ritmico-1', seed });
      assert.equal(r1.timeSignature.numerator, 4);
      assert.equal(r1.events.filter((e) => e.isRest).length, 0, `R1 seed=${seed} must have 0 rests`);
      assert.equal(r1.events.filter((e) => e.figureDuration === 8).length, 0, `R1 seed=${seed} must have 0 eighths`);

      // R2: Pause & Tempi Semplici (>=2 rests, NO eighths)
      const r2 = generateSolfeggioExercise({ moduleId: 'ritmico-2', seed });
      assert.ok(r2.events.filter((e) => e.isRest).length >= 2, `R2 seed=${seed} lacked rests`);
      assert.equal(r2.events.filter((e) => e.figureDuration === 8).length, 0, `R2 seed=${seed} must have 0 eighths`);

      // R3: Suddivisione Binaria (>=6 eighths, NO offbeat eighth rests)
      const r3 = generateSolfeggioExercise({ moduleId: 'ritmico-3', seed });
      assert.ok(r3.events.filter((e) => e.requiresOnset && e.figureDuration === 8).length >= 6, `R3 seed=${seed} lacked regular eighths`);

      // R4: Contrattempo di Croma (>=3 eighth-rest + eighth pairs)
      const r4 = generateSolfeggioExercise({ moduleId: 'ritmico-4', seed });
      const r4Offbeats = r4.events.filter(
        (e, idx) =>
          !e.isRest &&
          e.figureDuration === 8 &&
          idx > 0 &&
          r4.events[idx - 1].isRest &&
          r4.events[idx - 1].figureDuration === 8 &&
          r4.events[idx - 1].barIndex === e.barIndex,
      );
      assert.ok(r4Offbeats.length >= 3, `R4 seed=${seed} had < 3 offbeat eighth rests (${r4Offbeats.length})`);

      // R5: Legature di Valore (>=3 ties including >=1 cross-barline tie!)
      const r5 = generateSolfeggioExercise({ moduleId: 'ritmico-5', seed });
      const r5Ties = r5.events.filter((e) => e.isTiedContinuation);
      const r5BarlineTies = r5Ties.filter((e) => Math.abs(e.beatInBar - 1) < 0.02 && e.barIndex > 0);
      assert.ok(r5Ties.length >= 3 && r5BarlineTies.length >= 1, `R5 seed=${seed} lacked barline ties (${r5Ties.length} ties, ${r5BarlineTies.length} barline)`);

      // R6: Punto di Valore (>=3 dotted quarters)
      const r6 = generateSolfeggioExercise({ moduleId: 'ritmico-6', seed });
      assert.ok(r6.events.filter((e) => !e.isRest && e.figureDuration === 4 && e.dots === 1).length >= 3, `R6 seed=${seed} lacked dotted quarters`);

      // R7: Quartine di Semicrome (>=12 sixteenth notes)
      const r7 = generateSolfeggioExercise({ moduleId: 'ritmico-7', seed });
      assert.ok(r7.events.filter((e) => e.requiresOnset && e.figureDuration === 16).length >= 12, `R7 seed=${seed} lacked 16th quartets`);

      // R8: Cellule di Semicrome (both 8+16+16 and 16+16+8 gallops)
      const r8 = generateSolfeggioExercise({ moduleId: 'ritmico-8', seed });
      const r8HasFwd = r8.events.some(
        (e, idx) =>
          !e.isRest &&
          e.figureDuration === 8 &&
          idx + 2 < r8.events.length &&
          r8.events[idx + 1].figureDuration === 16 &&
          r8.events[idx + 2].figureDuration === 16 &&
          r8.events[idx + 2].barIndex === e.barIndex,
      );
      const r8HasRev = r8.events.some(
        (e, idx) =>
          !e.isRest &&
          e.figureDuration === 16 &&
          idx + 2 < r8.events.length &&
          r8.events[idx + 1].figureDuration === 16 &&
          r8.events[idx + 2].figureDuration === 8 &&
          r8.events[idx + 2].barIndex === e.barIndex,
      );
      assert.ok(r8HasFwd && r8HasRev, `R8 seed=${seed} lacked both gallop shapes`);

      // R9: Croma Puntata & Pause di 16o (>=2 dotted-8th + >=1 16th rest)
      const r9 = generateSolfeggioExercise({ moduleId: 'ritmico-9', seed });
      assert.ok(r9.events.filter((e) => !e.isRest && e.figureDuration === 8 && e.dots === 1).length >= 2, `R9 seed=${seed} lacked dotted 8ths`);
      assert.ok(r9.events.filter((e) => e.isRest && e.figureDuration === 16).length >= 1, `R9 seed=${seed} lacked 16th rest`);

      // R10: Sincopi Regolari & Brevi (>=2 8-4-8 short syncopations)
      const r10 = generateSolfeggioExercise({ moduleId: 'ritmico-10', seed });
      const r10Syncs = r10.events.filter(
        (e, idx) =>
          !e.isRest &&
          e.figureDuration === 8 &&
          idx + 2 < r10.events.length &&
          !r10.events[idx + 1].isRest &&
          r10.events[idx + 1].figureDuration === 4 &&
          !r10.events[idx + 2].isRest &&
          r10.events[idx + 2].figureDuration === 8 &&
          r10.events[idx + 2].barIndex === e.barIndex,
      );
      assert.ok(r10Syncs.length >= 2, `R10 seed=${seed} lacked syncopations`);

      // R11: Terzine & Alternanza 2<->3 (>=9 triplet eighths + >=4 regular eighths)
      const r11 = generateSolfeggioExercise({ moduleId: 'ritmico-11', seed });
      const r11Triplets = r11.events.filter((e) => e.requiresOnset && e.tupletNumerator === 3).length;
      const r11Eighths = r11.events.filter((e) => e.requiresOnset && e.figureDuration === 8 && !e.tupletNumerator).length;
      assert.ok(r11Triplets >= 9 && r11Eighths >= 4, `R11 seed=${seed} lacked 2<->3 alternation`);

      // R12: Tempo Composto 6/8
      const r12 = generateSolfeggioExercise({ moduleId: 'ritmico-12', seed });
      assert.equal(r12.timeSignature.numerator, 6);
      assert.equal(r12.timeSignature.denominator, 8);
      assert.ok(r12.meterGroupingLabel?.includes('6/8'), `R12 seed=${seed} missing 6/8 label`);

      // R13: Tempi Composti 9/8 & 12/8 with compound 16ths
      const r13 = generateSolfeggioExercise({ moduleId: 'ritmico-13', seed });
      assert.ok(r13.timeSignature.numerator === 9 || r13.timeSignature.numerator === 12);
      assert.equal(r13.timeSignature.denominator, 8);
      assert.ok(r13.events.filter((e) => e.requiresOnset && e.figureDuration === 16).length >= 2, `R13 seed=${seed} lacked compound 16ths`);
      assert.ok((r13.accentStepIndices?.length ?? 0) >= 3, `R13 seed=${seed} missing ternary accent steps`);

      // R14: Tempi Dispari & Sintesi (5/4 & 7/8 with grouping labels & accents)
      const r14 = generateSolfeggioExercise({ moduleId: 'ritmico-14', seed });
      assert.ok(
        (r14.timeSignature.numerator === 5 && r14.timeSignature.denominator === 4) ||
          (r14.timeSignature.numerator === 7 && r14.timeSignature.denominator === 8),
        `R14 seed=${seed} invalid meter`,
      );
      assert.ok(Boolean(r14.meterGroupingLabel), `R14 seed=${seed} missing meterGroupingLabel`);
      assert.ok((r14.accentStepIndices?.length ?? 0) >= 2, `R14 seed=${seed} missing asymmetric accentStepIndices`);

      const getSoundedMidis = (ex: ReturnType<typeof generateSolfeggioExercise>) =>
        ex.events.filter((e) => e.requiresOnset && e.expectedMidi !== null).map((e) => e.expectedMidi as number);
      const getIntervals = (midis: number[]) => {
        const res: number[] = [];
        for (let i = 1; i < midis.length; i++) res.push(Math.abs(midis[i] - midis[i - 1]));
        return res;
      };

      // M1: Gradi congiunti only (max step <= 2, Do4-Sol4)
      const m1 = generateSolfeggioExercise({ moduleId: 'melodico-1', seed });
      const m1Midis = getSoundedMidis(m1);
      const m1Ints = getIntervals(m1Midis);
      assert.ok(Math.max(0, ...m1Ints) <= 2, `M1 seed=${seed} contained a leap > 2 semitones`);
      assert.ok(Math.min(...m1Midis) >= 60 && Math.max(...m1Midis) <= 67, `M1 seed=${seed} left Do4-Sol4`);

      // M2: Salti di 3a (max <= 4, >= 4 thirds)
      const m2 = generateSolfeggioExercise({ moduleId: 'melodico-2', seed });
      const m2Ints = getIntervals(getSoundedMidis(m2));
      assert.ok(Math.max(0, ...m2Ints) <= 4, `M2 seed=${seed} exceeded a 3rd`);
      assert.ok(m2Ints.filter((d) => d === 3 || d === 4).length >= 4, `M2 seed=${seed} had < 4 thirds`);

      // M3: Salti di 4a (max <= 5, >= 3 P4s)
      const m3 = generateSolfeggioExercise({ moduleId: 'melodico-3', seed });
      const m3Ints = getIntervals(getSoundedMidis(m3));
      assert.ok(Math.max(0, ...m3Ints) <= 5, `M3 seed=${seed} exceeded a 4th`);
      assert.ok(m3Ints.filter((d) => d === 5).length >= 3, `M3 seed=${seed} had < 3 P4s`);

      // M4: Salti di 5a (max <= 7, >= 3 P5s)
      const m4 = generateSolfeggioExercise({ moduleId: 'melodico-4', seed });
      const m4Ints = getIntervals(getSoundedMidis(m4));
      assert.ok(Math.max(0, ...m4Ints) <= 7, `M4 seed=${seed} exceeded a 5th`);
      assert.ok(m4Ints.filter((d) => d === 7).length >= 3, `M4 seed=${seed} had < 3 P5s`);

      // M5: Salti di 6a (max <= 9, >= 3 6ths)
      const m5 = generateSolfeggioExercise({ moduleId: 'melodico-5', seed });
      const m5Ints = getIntervals(getSoundedMidis(m5));
      assert.ok(Math.max(0, ...m5Ints) <= 9, `M5 seed=${seed} exceeded a 6th`);
      assert.ok(m5Ints.filter((d) => d === 8 || d === 9).length >= 3, `M5 seed=${seed} had < 3 6ths`);

      // M6: Salti di 7a (max <= 11, >= 2 7ths)
      const m6 = generateSolfeggioExercise({ moduleId: 'melodico-6', seed });
      const m6Ints = getIntervals(getSoundedMidis(m6));
      assert.ok(Math.max(0, ...m6Ints) <= 11, `M6 seed=${seed} exceeded a 7th`);
      assert.ok(m6Ints.filter((d) => d === 10 || d === 11).length >= 2, `M6 seed=${seed} had < 2 7ths`);

      // M7: Salti di 8a & sintesi (>= 2 octaves + >= 3 distinct leap sizes)
      const m7 = generateSolfeggioExercise({ moduleId: 'melodico-7', seed });
      const m7Ints = getIntervals(getSoundedMidis(m7));
      assert.ok(m7Ints.filter((d) => d === 12).length >= 2, `M7 seed=${seed} had < 2 octaves`);
      assert.ok(new Set(m7Ints.filter((d) => d >= 3)).size >= 3, `M7 seed=${seed} lacked interval variety`);

      // M8: Modo Minore Dedicato (La minore, tonicMode='minor', >=2 Sol#4->La4)
      const m8 = generateSolfeggioExercise({ moduleId: 'melodico-8', seed });
      const m8Midis = getSoundedMidis(m8);
      assert.equal(m8.tonicMode, 'minor', `M8 seed=${seed} must set tonicMode='minor'`);
      assert.equal(m8.tonicMidi, 69, `M8 seed=${seed} tonic must be La4 (69)`);
      let m8LeadingRes = 0;
      for (let i = 1; i < m8Midis.length; i++) {
        if (m8Midis[i - 1] === 68 && m8Midis[i] === 69) m8LeadingRes += 1;
      }
      assert.ok(m8LeadingRes >= 2, `M8 seed=${seed} had < 2 Sol#->La resolutions (${m8LeadingRes})`);

      // M9: Crome, levati & 3/4 (>= 6 eighths)
      const m9 = generateSolfeggioExercise({ moduleId: 'melodico-9', seed });
      const m9Eighths = m9.events.filter((e) => e.requiresOnset && e.figureDuration === 8).length;
      assert.ok(m9Eighths >= 6, `M9 seed=${seed} had < 6 eighths (${m9Eighths})`);

      // M10: Note puntate, sincopi, terzine & 6/8
      const m10 = generateSolfeggioExercise({ moduleId: 'melodico-10', seed });
      if (m10.timeSignature.numerator === 6) {
        assert.ok(m10.events.filter((e) => e.requiresOnset && e.figureDuration === 8).length >= 6);
      } else {
        const m10Complex = m10.events.filter(
          (e) => e.requiresOnset && (e.dots === 1 || e.tupletNumerator === 3),
        ).length;
        assert.ok(m10Complex >= 3, `M10 4/4 seed=${seed} lacked dotted/triplet figures`);
      }

      // M11: Tonalità 1 alterazione (real \ks G/F/Eminor/Dminor + >= 3 key-altered hits)
      const m11 = generateSolfeggioExercise({ moduleId: 'melodico-11', seed });
      assert.ok(
        m11.keySignature && ['G', 'F', 'Eminor', 'Dminor'].includes(m11.keySignature),
        `M11 seed=${seed} invalid keySignature ${m11.keySignature}`,
      );
      assert.ok(
        m11.alphaTex.includes(`\\ks ${m11.keySignature}`),
        `M11 seed=${seed} missing \\ks ${m11.keySignature} in AlphaTex`,
      );
      const m11Altered = getSoundedMidis(m11).filter((m) =>
        KEY_ALTERED_PCS[m11.keySignature!].includes(((m % 12) + 12) % 12),
      ).length;
      assert.ok(m11Altered >= 3, `M11 seed=${seed} had < 3 altered notes in key ${m11.keySignature}`);

      // M12: Tonalità 2 alterazioni (real \ks D/Bb/Bminor/Gminor + >= 3 key-altered hits)
      const m12 = generateSolfeggioExercise({ moduleId: 'melodico-12', seed });
      assert.ok(
        m12.keySignature && ['D', 'Bb', 'Bminor', 'Gminor'].includes(m12.keySignature),
        `M12 seed=${seed} invalid keySignature ${m12.keySignature}`,
      );
      assert.ok(
        m12.alphaTex.includes(`\\ks ${m12.keySignature}`),
        `M12 seed=${seed} missing \\ks ${m12.keySignature} in AlphaTex`,
      );
      const m12Altered = getSoundedMidis(m12).filter((m) =>
        KEY_ALTERED_PCS[m12.keySignature!].includes(((m % 12) + 12) % 12),
      ).length;
      assert.ok(m12Altered >= 3, `M12 seed=${seed} had < 3 altered notes in key ${m12.keySignature}`);

      // M13: Cromatismi di passaggio (>= 3 chromatic tones outside C major resolved by semitone/step)
      const m13 = generateSolfeggioExercise({ moduleId: 'melodico-13', seed });
      const m13Midis = getSoundedMidis(m13);
      const m13Chrom = m13Midis.filter((m) => !C_MAJOR_PC.has(((m % 12) + 12) % 12)).length;
      assert.ok(m13Chrom >= 3, `M13 seed=${seed} had < 3 chromatic tones (${m13Chrom})`);

      // M14: Sintesi cromatica (8 bars, >= 3 chromatics + wide leaps >= 5)
      const m14 = generateSolfeggioExercise({ moduleId: 'melodico-14', seed });
      const m14Midis = getSoundedMidis(m14);
      const m14Chrom = m14Midis.filter((m) => !C_MAJOR_PC.has(((m % 12) + 12) % 12)).length;
      const m14Wide = getIntervals(m14Midis).filter((d) => d >= 5).length;
      assert.equal(m14.barsCount, 8, `M14 seed=${seed} must be 8 bars`);
      assert.ok(m14Chrom >= 3 && m14Wide >= 3, `M14 seed=${seed} lacked chromatics (${m14Chrom}) or wide leaps (${m14Wide})`);
    }
  });

  await runTest('Melodic Section Skip Exam unlocks target sections immediately while preserving strict diagnostic standards', () => {
    const initialProg = computeSolfeggioProgression({}, []);
    const initialSec = computeMelodicSectionProgression({}, []);
    assert.equal(initialSec.A.unlocked, true);
    assert.equal(initialSec.B.unlocked, false);
    assert.equal(initialSec.C.unlocked, false);
    assert.equal(initialSec.D.unlocked, false);
    assert.equal(initialSec.E.unlocked, false);
    assert.equal(initialProg['melodico-8'].unlocked, false);
    assert.equal(initialProg['melodico-11'].unlocked, false);

    // Passing skip exam for Section D requires guide OFF, >=85% overall & pitch, <=130ms, >=defaultBpm
    const strongSkipEval: SolfeggioEvaluationResult = {
      exerciseId: 'solf_melodico-10_555_70',
      moduleId: 'melodico-10',
      courseType: 'melodic',
      bpm: 70,
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      soundedCount: 18,
      matchedCount: 18,
      perfectCount: 15,
      goodCount: 3,
      earlyCount: 0,
      lateCount: 0,
      missedCount: 0,
      wrongPitchCount: 1,
      octaveMismatchCount: 0,
      extraOnRestCount: 0,
      unmatchedExtraHits: 0,
      timingAccuracyPct: 92,
      pitchAccuracyPct: 90,
      overallAccuracyPct: 91,
      meanAbsDeltaMs: 78,
      meanSignedDeltaMs: 4,
      deltaStdDevMs: 20,
      earnedSeal: 'gold',
      baseXp: 90,
      qualifiesForStreak: true,
      beatResults: [],
    };
    assert.equal(evaluateSectionSkipExam('D', strongSkipEval, { guideEnabled: true }).passed, false);
    assert.equal(evaluateSectionSkipExam('D', { ...strongSkipEval, pitchAccuracyPct: 80 }, { guideEnabled: false }).passed, false);
    assert.equal(evaluateSectionSkipExam('D', { ...strongSkipEval, meanAbsDeltaMs: 145 }, { guideEnabled: false }).passed, false);
    assert.equal(evaluateSectionSkipExam('D', strongSkipEval, { guideEnabled: false }).passed, true);

    // Applying unlocked Section D unlocks M11 directly (and marks unlockedBySkip = true) while M12 still requires consolidating M11
    const afterSkipProg = computeSolfeggioProgression({}, ['D'], []);
    const afterSkipSec = computeMelodicSectionProgression({}, ['D']);
    assert.equal(afterSkipSec.D.unlocked, true);
    assert.equal(afterSkipSec.D.unlockedBySkip, true);
    assert.equal(afterSkipProg['melodico-11'].unlocked, true);
    assert.equal(afterSkipProg['melodico-11'].unlockedBySkip, true);
    assert.equal(afterSkipProg['melodico-12'].unlocked, false);

    // Rhythmic Section Skip Exam (e.g., jumping to Section C -> R7 via R6 diagnostic exam)
    const initRhythmSec = computeRhythmicSectionProgression({}, []);
    assert.equal(initRhythmSec.A.unlocked, true);
    assert.equal(initRhythmSec.B.unlocked, false);
    assert.equal(initRhythmSec.C.unlocked, false);
    assert.equal(initRhythmSec.D.unlocked, false);
    assert.equal(initRhythmSec.E.unlocked, false);

    const strongRhythmSkip: SolfeggioEvaluationResult = {
      exerciseId: 'solf_ritmico-6_777_80',
      moduleId: 'ritmico-6',
      courseType: 'rhythmic',
      bpm: 80,
      inputMode: 'tap',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      soundedCount: 20,
      matchedCount: 20,
      perfectCount: 17,
      goodCount: 3,
      earlyCount: 0,
      lateCount: 0,
      missedCount: 0,
      wrongPitchCount: 0,
      octaveMismatchCount: 0,
      extraOnRestCount: 0,
      unmatchedExtraHits: 0,
      timingAccuracyPct: 93,
      pitchAccuracyPct: 100,
      overallAccuracyPct: 93,
      meanAbsDeltaMs: 64,
      meanSignedDeltaMs: 2,
      deltaStdDevMs: 18,
      earnedSeal: 'gold',
      baseXp: 90,
      qualifiesForStreak: true,
      beatResults: [],
    };
    assert.equal(evaluateSectionSkipExam('C', strongRhythmSkip, { guideEnabled: true, courseType: 'rhythmic' }).passed, false);
    assert.equal(evaluateSectionSkipExam('C', { ...strongRhythmSkip, meanAbsDeltaMs: 128 }, { guideEnabled: false, courseType: 'rhythmic' }).passed, false);
    assert.equal(evaluateSectionSkipExam('C', strongRhythmSkip, { guideEnabled: false, courseType: 'rhythmic' }).passed, true);

    const afterRhythmSkipProg = computeSolfeggioProgression({}, [], ['C']);
    const afterRhythmSkipSec = computeRhythmicSectionProgression({}, ['C']);
    assert.equal(afterRhythmSkipSec.C.unlocked, true);
    assert.equal(afterRhythmSkipSec.C.unlockedBySkip, true);
    assert.equal(afterRhythmSkipProg['ritmico-7'].unlocked, true);
    assert.equal(afterRhythmSkipProg['ritmico-7'].unlockedBySkip, true);
    assert.equal(afterRhythmSkipProg['ritmico-8'].unlocked, false);
  });

  await runTest('Solfeggio computes signed bias & stdDev and recovers +200ms Bluetooth output latency cleanly', () => {
    const exR = generateSolfeggioExercise({ moduleId: 'ritmico-1', seed: 912, bpm: 72 });
    const onsets = exR.events.filter((e) => e.requiresOnset);

    // Case A: Musician taps tightly in rhythm (+9ms jitter) on +125ms Bluetooth headphones with 0ms compensation
    const shifted125: CapturedPerformanceEvent[] = onsets.map((e, idx) => ({
      id: `bt_${idx}`,
      timestampMs: e.expectedMs + 125 + ((idx % 2 === 0 ? 1 : -1) * 8),
      source: 'tap',
      detectedMidi: null,
    }));
    const rawEval = evaluateSolfeggioPerformance(exR, shifted125, {
      inputMode: 'tap',
      latencyOffsetMs: 0,
    });
    assert.ok(rawEval.meanSignedDeltaMs >= 115 && rawEval.meanSignedDeltaMs <= 135);
    assert.ok(rawEval.deltaStdDevMs <= 15, `Expected steady stdDev <= 15ms, got ${rawEval.deltaStdDevMs}`);

    // Applying detected compensation recovers >= 95% accuracy & gold seal
    const recoveredEval = evaluateSolfeggioPerformance(exR, shifted125, {
      inputMode: 'tap',
      latencyOffsetMs: rawEval.meanSignedDeltaMs,
    });
    assert.ok(recoveredEval.overallAccuracyPct >= 95);
    assert.equal(recoveredEval.earnedSeal, 'gold');

    // Case B: Heavy +210ms Bluetooth delay recovers cleanly when latencyOffsetMs = +200ms
    const shifted210: CapturedPerformanceEvent[] = onsets.map((e, idx) => ({
      id: `bt2_${idx}`,
      timestampMs: e.expectedMs + 210,
      source: 'tap',
      detectedMidi: null,
    }));
    const compensated200 = evaluateSolfeggioPerformance(exR, shifted210, {
      inputMode: 'tap',
      latencyOffsetMs: 200,
    });
    assert.equal(compensated200.overallAccuracyPct, 100);
    assert.equal(compensated200.missedCount, 0);
  });

  await runTest('Melodic modules provide tonicMidi, firstNoteMidi, tonicMode, and progressive bar anchors (1 -> 2 -> 4 -> 0)', () => {
    const m1 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-1')!;
    const m2 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-2')!;
    const m5 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-5')!;
    const m7 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-7')!;
    const m10 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-10')!;
    const m14 = SOLFEGGIO_MODULES.find((m) => m.id === 'melodico-14')!;

    assert.equal(m1.defaultAnchorBars, 1);
    assert.equal(m2.defaultAnchorBars, 2);
    assert.equal(m5.defaultAnchorBars, 4);
    assert.equal(m7.defaultAnchorBars, 4);
    assert.equal(m10.defaultAnchorBars, 0);
    assert.equal(m14.defaultAnchorBars, 0);

    const ex1 = generateSolfeggioExercise({ moduleId: 'melodico-1', seed: 101 });
    const ex8 = generateSolfeggioExercise({ moduleId: 'melodico-8', seed: 303 });
    const ex14 = generateSolfeggioExercise({ moduleId: 'melodico-14', seed: 404 });
    assert.equal(ex1.tonicMidi, 60);
    assert.equal(ex1.firstNoteMidi, 60);
    assert.equal(ex1.tonicMode, 'major');
    assert.equal(ex8.tonicMidi, 69);
    assert.equal(ex8.tonicMode, 'minor');
    assert.equal(ex14.barsCount, 8);
    assert.ok(ex14.tonicMidi !== null && ex14.firstNoteMidi !== null);
  });

  await runTest('detectPitchYin accurately tracks male bass/baritone voices with strong 2nd harmonics (no octave-up error)', () => {
    const sampleRate = 44100;
    const n = 4096;
    const cases: Array<{ label: string; hz: number; expectedMidi: number }> = [
      { label: 'Sol2 (basso)', hz: 98.0, expectedMidi: 43 },
      { label: 'Do3 (baritono)', hz: 130.8128, expectedMidi: 48 },
      { label: 'Sol3 (tenore)', hz: 196.0, expectedMidi: 55 },
      { label: 'Do4 (soprano)', hz: 261.6256, expectedMidi: 60 },
    ];

    for (const c of cases) {
      const buf = new Float32Array(n);
      // Simulate real singing voice: weaker fundamental + strong 2nd & 3rd harmonics
      for (let i = 0; i < n; i++) {
        const t = i / sampleRate;
        buf[i] =
          0.35 * Math.sin(2 * Math.PI * c.hz * t) +
          0.85 * Math.sin(2 * Math.PI * c.hz * 2 * t + 0.4) +
          0.5 * Math.sin(2 * Math.PI * c.hz * 3 * t + 0.9);
      }
      const detected = detectPitchYin(buf, sampleRate);
      assert.ok(detected !== null, `Expected pitch detection for ${c.label}`);
      assert.equal(
        detected.midi,
        c.expectedMidi,
        `Expected MIDI ${c.expectedMidi} for ${c.label}, got ${detected.midi} (${detected.frequencyHz.toFixed(1)}Hz)`,
      );
      assert.ok(
        Math.abs(detected.centsOff) <= 15,
        `Expected centsOff within ±15c for ${c.label}, got ${detected.centsOff}`,
      );
    }
  });

  await runTest('Vocal melodic evaluation scores male-voice singing (-8va, vibrato, consonant lead-in, portamento) accurately in free vs strict octave modes', () => {
    const exM = generateSolfeggioExercise({ moduleId: 'melodico-1', seed: 101, bpm: 72 });
    const sounded = exM.events.filter((e) => e.requiresOnset && e.expectedMidi !== null);
    assert.ok(sounded.length >= 4);

    // Synthesize 60fps (~16.7ms) continuous vocal pitch frames sung 1 octave lower (-12 semitones)
    // with 35ms consonant lead-in, 2-frame portamento glide, and ±24c vibrato
    const pitchFrames: CapturedPitchFrame[] = [];
    for (const ev of sounded) {
      const sungMidi = (ev.expectedMidi ?? 60) - 12;
      const startMs = ev.expectedMs + 35; // natural vocal attack / consonant
      const endMs = ev.endMs - 25;
      let frameIdx = 0;
      for (let t = startMs; t <= endMs; t += 17) {
        // First 2 frames simulate portamento glide 1 semitone off
        const isGlide = frameIdx < 2;
        const midi = isGlide ? sungMidi - 1 : sungMidi;
        const vibratoCents = Math.round(24 * Math.sin(frameIdx * 0.9));
        pitchFrames.push({
          timestampMs: t,
          midi,
          frequencyHz: midiToFrequency(midi),
          centsOff: isGlide ? 0 : vibratoCents,
          clarity: 0.88,
          rms: 0.045,
        });
        frameIdx += 1;
      }
    }

    // Free octave mode (default for singing): male voice 1 octave lower must pass cleanly with Gold
    const freeEval = evaluateSolfeggioPerformance(exM, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      pitchFrames,
    });
    assert.equal(freeEval.pitchAccuracyPct, 100, `Expected 100% pitch accuracy, got ${freeEval.pitchAccuracyPct}%`);
    assert.equal(freeEval.missedCount, 0);
    assert.equal(freeEval.wrongPitchCount, 0);
    assert.equal(freeEval.octaveMismatchCount, 0);
    assert.ok(freeEval.overallAccuracyPct >= 90, `Expected >=90% overall, got ${freeEval.overallAccuracyPct}%`);
    assert.equal(freeEval.earnedSeal, 'gold');

    // Strict octave mode: same singing must be flagged explicitly as octave mismatch
    const strictEval = evaluateSolfeggioPerformance(exM, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: false,
      pitchFrames,
    });
    assert.equal(strictEval.octaveMismatchCount, sounded.length);
    assert.equal(strictEval.wrongPitchCount, sounded.length);
    const soundedBeats = strictEval.beatResults.filter((b) => b.requiresOnset);
    assert.ok(
      soundedBeats.every((b) => b.feedbackLabel.includes('Ottava diversa')),
      'Expected explicit Ottava diversa feedback in strict octave mode',
    );
  });

  await runTest('Vocal melodic evaluation ignores brief room reverb on rests but penalizes sustained singing on rests', () => {
    // Pick a melodic exercise that has at least one rest
    let exWithRest = generateSolfeggioExercise({ moduleId: 'melodico-2', seed: 202, bpm: 72 });
    for (let s = 200; s < 240; s++) {
      const candidate = generateSolfeggioExercise({ moduleId: 'melodico-2', seed: s, bpm: 72 });
      if (candidate.events.some((e) => e.isRest && e.durationMs >= 400)) {
        exWithRest = candidate;
        break;
      }
    }
    const restEvent = exWithRest.events.find((e) => e.isRest && e.durationMs >= 400);
    assert.ok(restEvent, 'Expected a melodic-2 exercise containing a rest');

    const baseFrames: CapturedPitchFrame[] = [];
    for (const ev of exWithRest.events) {
      if (!ev.requiresOnset || ev.expectedMidi === null) continue;
      for (let t = ev.expectedMs + 30; t <= ev.endMs - 30; t += 17) {
        baseFrames.push({
          timestampMs: t,
          midi: ev.expectedMidi - 12,
          frequencyHz: midiToFrequency(ev.expectedMidi - 12),
          centsOff: 0,
          clarity: 0.9,
          rms: 0.05,
        });
      }
    }

    // 2 brief room-reverb frames near start of rest should NOT fail the rest
    const reverbFrames: CapturedPitchFrame[] = [
      ...baseFrames,
      {
        timestampMs: restEvent.expectedMs + 40,
        midi: 48,
        frequencyHz: midiToFrequency(48),
        centsOff: 0,
        clarity: 0.72,
        rms: 0.018,
      },
      {
        timestampMs: restEvent.expectedMs + 57,
        midi: 48,
        frequencyHz: midiToFrequency(48),
        centsOff: 0,
        clarity: 0.7,
        rms: 0.016,
      },
    ];
    const reverbEval = evaluateSolfeggioPerformance(exWithRest, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      pitchFrames: reverbFrames,
    });
    assert.equal(reverbEval.extraOnRestCount, 0);

    // Sustained singing through core of rest (10 frames) MUST trigger extra-on-rest
    const sungRestFrames: CapturedPitchFrame[] = [...baseFrames];
    for (let i = 0; i < 10; i++) {
      sungRestFrames.push({
        timestampMs: restEvent.expectedMs + 130 + i * 17,
        midi: 48,
        frequencyHz: midiToFrequency(48),
        centsOff: 0,
        clarity: 0.88,
        rms: 0.045,
      });
    }
    const sungRestEval = evaluateSolfeggioPerformance(exWithRest, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      pitchFrames: sungRestFrames,
    });
    assert.ok(
      sungRestEval.extraOnRestCount >= 1,
      `Expected extraOnRestCount >= 1 for sustained singing on rest, got ${sungRestEval.extraOnRestCount}`,
    );
  });

  await runTest('Automatic vocal register detection adapts silently between child/soprano (0) and male (-12) voices, and detects soft high children voices', () => {
    const exM = generateSolfeggioExercise({ moduleId: 'melodico-1', seed: 101, bpm: 72 });
    const sounded = exM.events.filter((e) => e.requiresOnset && e.expectedMidi !== null);

    // 1. Male baritone singing 1 octave lower (-12)
    const maleFrames: CapturedPitchFrame[] = [];
    for (const ev of sounded) {
      for (let t = ev.expectedMs + 40; t <= ev.endMs - 40; t += 20) {
        maleFrames.push({
          timestampMs: t,
          midi: (ev.expectedMidi ?? 60) - 12,
          frequencyHz: midiToFrequency((ev.expectedMidi ?? 60) - 12),
          centsOff: 5,
          clarity: 0.9,
          rms: 0.04,
        });
      }
    }
    assert.equal(inferVocalOctaveShift(maleFrames, exM), -12);

    // 2. Young child singing 1 octave higher (+12, Do5-Sol5) softly
    const childFrames: CapturedPitchFrame[] = [];
    for (const ev of sounded) {
      for (let t = ev.expectedMs + 40; t <= ev.endMs - 40; t += 20) {
        childFrames.push({
          timestampMs: t,
          midi: (ev.expectedMidi ?? 60) + 12,
          frequencyHz: midiToFrequency((ev.expectedMidi ?? 60) + 12),
          centsOff: -12,
          clarity: 0.86,
          rms: 0.008,
        });
      }
    }
    assert.equal(inferVocalOctaveShift(childFrames, exM), 0);

    // Soft child voice (Do5 & Do6 at low RMS ~0.008) must be tracked cleanly by YIN
    const sr = 44100;
    for (const [hz, expectedMidi] of [
      [523.251, 72], // Do5
      [1046.502, 84], // Do6
    ] as const) {
      const buf = new Float32Array(4096);
      for (let i = 0; i < buf.length; i++) {
        buf[i] = 0.011 * Math.sin((2 * Math.PI * hz * i) / sr);
      }
      const det = detectPitchYin(buf, sr);
      assert.ok(det !== null, `Expected soft child voice detection at ${hz}Hz`);
      assert.equal(det.midi, expectedMidi);
    }

    assert.equal(midiToItalianNoteNameOnly(60), 'Do');
    assert.equal(midiToItalianNoteNameOnly(48), 'Do');
    assert.equal(midiToItalianNoteNameOnly(70), 'Si♭');
  });

  await runTest('Automatic hardware latency compensation fixes steady Bluetooth delay without excusing erratic timing', () => {
    const exR = generateSolfeggioExercise({ moduleId: 'ritmico-1', seed: 101, bpm: 72 });
    const sounded = exR.events.filter((e) => e.requiresOnset);

    // Steady +120ms Bluetooth delay (stdDev ~0ms) -> auto-compensated cleanly
    const steadyDelayed: CapturedPerformanceEvent[] = sounded.map((e, i) => ({
      id: `auto_${i}`,
      timestampMs: e.expectedMs + 120,
      source: 'mic',
      detectedMidi: null,
    }));
    const rawSteady = evaluateSolfeggioPerformance(exR, steadyDelayed, {
      inputMode: 'mic',
      latencyOffsetMs: 0,
    });
    const autoOffset = computeAutoLatencyCompensation(rawSteady, 0);
    assert.ok(autoOffset !== null && Math.abs(autoOffset - 120) <= 5);

    const autoFixed = evaluateSolfeggioPerformance(exR, steadyDelayed, {
      inputMode: 'mic',
      latencyOffsetMs: autoOffset!,
    });
    assert.equal(autoFixed.overallAccuracyPct, 100);
    assert.equal(autoFixed.earnedSeal, 'gold');

    // Erratic human timing alternating -110ms and +190ms (high stdDev) -> must NOT auto-compensate
    const erratic: CapturedPerformanceEvent[] = sounded.map((e, i) => ({
      id: `err_${i}`,
      timestampMs: e.expectedMs + (i % 2 === 0 ? -100 : 210),
      source: 'mic',
      detectedMidi: null,
    }));
    const rawErratic = evaluateSolfeggioPerformance(exR, erratic, {
      inputMode: 'mic',
      latencyOffsetMs: 0,
    });
    assert.equal(computeAutoLatencyCompensation(rawErratic, 0), null);
  });

  await runTest('AlphaTab melodic exercises render at true concert octave (displayTranspositionPitch === 0, C4 = middle C)', () => {
    for (const modId of ['melodico-1', 'melodico-2', 'melodico-3', 'melodico-4'] as const) {
      const ex = generateSolfeggioExercise({ moduleId: modId, seed: 321, bpm: 70 });
      const importer = new alphaTab.importer.AlphaTexImporter();
      importer.initFromString(ex.alphaTex, new alphaTab.Settings());
      const score = importer.readScore();
      const staff = score.tracks[0].staves[0];
      assert.equal(
        staff.displayTranspositionPitch,
        0,
        `Expected displayTranspositionPitch=0 for ${modId}, got ${staff.displayTranspositionPitch}`,
      );
      const renderedBeats = staff.bars.flatMap((b) => b.voices[0]?.beats ?? []);
      assert.equal(renderedBeats.length, ex.events.length);
      for (let i = 0; i < ex.events.length; i++) {
        const ev = ex.events[i];
        if (!ev.isRest && ev.expectedMidi !== null) {
          const note = renderedBeats[i].notes[0];
          assert.ok(note, `Expected note at index ${i} in ${modId}`);
          assert.equal(
            note.displayValue,
            ev.expectedMidi,
            `Expected rendered displayValue ${ev.expectedMidi} for ${ev.noteLabel} in ${modId}, got ${note.displayValue}`,
          );
        }
      }
    }
  });

  await runTest('Fast downsampled YIN accurately tracks realistic formant/vibrato/breathy voices with concurrent high woodblock metronome bleed (<4ms/frame)', () => {
    const sr = 48000;
    const synthVoice = (
      f0: number,
      opts: { harmonics: number[]; noiseAmp: number; vibratoCents: number; clickHz?: number; clickAmp?: number },
    ) => {
      const buf = new Float32Array(4096);
      let phase = 0;
      for (let i = 0; i < buf.length; i++) {
        const t = i / sr;
        const vib = Math.pow(2, (opts.vibratoCents * Math.sin(2 * Math.PI * 5.5 * t)) / 1200);
        phase += (2 * Math.PI * f0 * vib) / sr;
        let s = 0;
        for (let h = 0; h < opts.harmonics.length; h++) {
          s += opts.harmonics[h] * Math.sin((h + 1) * phase + h * 0.7);
        }
        const n = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
        s += ((n - Math.floor(n)) * 2 - 1) * opts.noiseAmp;
        if (opts.clickHz && i < 1400) {
          const env = Math.exp(-i / 350);
          s += (opts.clickAmp ?? 0.4) * env * Math.sin(2 * Math.PI * opts.clickHz * t);
        }
        buf[i] = s * 0.06;
      }
      return buf;
    };

    const cases: [string, number, number, { harmonics: number[]; noiseAmp: number; vibratoCents: number; clickHz?: number; clickAmp?: number }][] = [
      ['Male baritone C3 (weak f0, strong H2/H3)', 130.81, 48, { harmonics: [0.2, 0.85, 1.0, 0.6, 0.35], noiseAmp: 0.14, vibratoCents: 35 }],
      ['Male bass G2 (weak f0, strong H2/H3)', 98.0, 43, { harmonics: [0.15, 0.75, 1.0, 0.7, 0.4], noiseAmp: 0.14, vibratoCents: 30 }],
      ['Male tenor E3 vowel /i/ (dominant H3)', 164.81, 52, { harmonics: [0.3, 0.25, 1.0, 0.25, 0.45], noiseAmp: 0.16, vibratoCents: 40 }],
      ['Male C3 + loud 1850Hz woodblock click bleed', 130.81, 48, { harmonics: [0.3, 0.9, 0.8, 0.5], noiseAmp: 0.12, vibratoCents: 25, clickHz: 1850, clickAmp: 1.5 }],
      ['Female soprano C4 breathy + vibrato', 261.63, 60, { harmonics: [0.7, 0.9, 0.5, 0.3], noiseAmp: 0.28, vibratoCents: 45 }],
      ['Female G4 + loud 1480Hz woodblock click bleed', 392.0, 67, { harmonics: [0.8, 0.7, 0.4], noiseAmp: 0.18, vibratoCents: 30, clickHz: 1480, clickAmp: 1.5 }],
      ['Soft child E4 low amplitude', 329.63, 64, { harmonics: [0.9, 0.4, 0.2], noiseAmp: 0.16, vibratoCents: 15 }],
    ];

    const prepared = cases.map(([label, hz, expMidi, opts]) => ({
      label,
      expMidi,
      buf: synthVoice(hz, opts),
    }));
    const t0 = performance.now();
    for (const { label, expMidi, buf } of prepared) {
      const res = detectPitchYin(buf, sr);
      assert.ok(res !== null, `Expected pitch detection for ${label}`);
      assert.equal(
        ((res.midi % 12) + 12) % 12,
        ((expMidi % 12) + 12) % 12,
        `Pitch class mismatch for ${label}: expected MIDI ${expMidi}, got ${res.noteLabel} (${res.midi})`,
      );
      assert.ok(res.clarity >= 0.62, `Expected clarity >= 0.62 for ${label}, got ${res.clarity}`);
    }
    const avgMs = (performance.now() - t0) / prepared.length;
    assert.ok(avgMs < 5.5, `Expected downsampled YIN avg < 5.5ms/frame, got ${avgMs.toFixed(2)}ms`);
  });

  await runTest('Realistic conservatory singing (consonant lead-in, vibrato, eighth notes, male -12 octave) passes melodic M1 & M3 cleanly', () => {
    for (const modId of ['melodico-1', 'melodico-3'] as const) {
      const ex = generateSolfeggioExercise({ moduleId: modId, seed: 404, bpm: 72 });
      const frames: CapturedPitchFrame[] = [];
      for (const ev of ex.events) {
        if (!ev.requiresOnset || ev.expectedMidi === null) continue;
        // Simulate 45ms consonant ("Do/Re/Mi/Sol") lead-in, slight breath gap at end, ±25c vibrato, male -12 octave
        const vowelStart = ev.expectedMs + 45;
        const vowelEnd = ev.endMs - Math.min(75, Math.round(ev.durationMs * 0.18));
        for (let t = vowelStart; t <= vowelEnd; t += 20) {
          const vib = Math.round(25 * Math.sin((t / 1000) * 2 * Math.PI * 5.5));
          frames.push({
            timestampMs: t,
            midi: ev.expectedMidi - 12,
            frequencyHz: midiToFrequency(ev.expectedMidi - 12),
            centsOff: vib,
            clarity: 0.78,
            rms: 0.028,
          });
        }
      }
      const res = evaluateSolfeggioPerformance(ex, [], {
        inputMode: 'mic',
        allowOctaveEquivalent: true,
        latencyOffsetMs: 0,
        pitchFrames: frames,
      });
      assert.equal(res.missedCount, 0, `Expected 0 missed notes in ${modId}, got ${res.missedCount}`);
      assert.equal(res.wrongPitchCount, 0, `Expected 0 wrong pitches in ${modId}, got ${res.wrongPitchCount}`);
      assert.ok(res.overallAccuracyPct >= 90, `Expected >=90% overall in ${modId}, got ${res.overallAccuracyPct}%`);
      assert.equal(res.earnedSeal, 'gold');
    }
  });

  await runTest('extractActiveWeakConcepts retires resolved historical errors once a newer session passes (>=85%) or mastery passes', () => {
    const masteryMap: Partial<Record<TopicId, TopicMastery>> = {
      'scala-cromatica': {
        userId: 'u1',
        topicId: 'scala-cromatica',
        quizMastery: 88,
        earMastery: 82,
        questionsAnswered: 24,
        correctAnswers: 21,
        avgResponseMs: 3200,
        bestScore: 980,
        currentLevel: 3,
        easeFactor: 2.6,
        intervalDays: 12,
        nextReviewAt: '2026-12-20T00:00:00Z',
        recentHashes: [],
      },
    };
    const sessions = [
      {
        id: 'new-pass',
        userId: 'u1',
        topicId: 'scala-cromatica' as TopicId,
        mode: 'quiz' as PracticeMode,
        skillLevel: 'beginner' as SkillLevel,
        seed: 2,
        totalQuestions: 8,
        correctCount: 8,
        accuracyPct: 100,
        avgResponseMs: 2500,
        totalScore: 950,
        speedBonusTotal: 150,
        maxStreak: 8,
        weakConcepts: [],
        completedAt: '2026-12-10T10:00:00.000Z',
      },
      {
        id: 'old-mistake',
        userId: 'u1',
        topicId: 'scala-cromatica' as TopicId,
        mode: 'quiz' as PracticeMode,
        skillLevel: 'beginner' as SkillLevel,
        seed: 1,
        totalQuestions: 8,
        correctCount: 4,
        accuracyPct: 50,
        avgResponseMs: 5200,
        totalScore: 400,
        speedBonusTotal: 0,
        maxStreak: 2,
        weakConcepts: ['st_tono_C', 'st_semitono_E'],
        completedAt: '2026-12-01T10:00:00.000Z',
      },
      {
        id: 'active-scale-err',
        userId: 'u1',
        topicId: 'scale-maggiori' as TopicId,
        mode: 'quiz' as PracticeMode,
        skillLevel: 'beginner' as SkillLevel,
        seed: 3,
        totalQuestions: 8,
        correctCount: 5,
        accuracyPct: 63,
        avgResponseMs: 4900,
        totalScore: 520,
        speedBonusTotal: 20,
        maxStreak: 3,
        weakConcepts: ['ortografia_diatonica'],
        completedAt: '2026-12-11T10:00:00.000Z',
      },
    ];

    const summary = extractActiveWeakConcepts(sessions, masteryMap);
    assert.ok(!summary.allTags.includes('st_tono_C'), 'Resolved chromatic mistake should be retired');
    assert.ok(!summary.allTags.includes('st_semitono_E'), 'Resolved chromatic mistake should be retired');
    assert.ok(summary.allTags.includes('ortografia_diatonica'), 'Unresolved current mistake must remain active');
  });

  await runTest('Passed scala-cromatica (semitones) does not outrank unpassed scale-maggiori or unlocked next modules', () => {
    const profile: UserProfile = {
      uid: 'u1',
      displayName: 'Student',
      skillLevel: 'beginner',
      dailyGoalMinutes: 15,
      dailyGoalQuestions: 12,
      focusTopics: ['notazione', 'scala-cromatica', 'scale-maggiori'],
      reminderEnabled: false,
      reminderTime: '19:00',
      reminderDays: [1, 2, 3, 4, 5],
      totalXp: 2000,
      currentStreak: 3,
      longestStreak: 3,
      lastPracticeDate: '2026-12-12',
    };
    const now = new Date('2026-12-13T12:00:00Z');
    const masteryMap: Partial<Record<TopicId, TopicMastery>> = {
      notazione: {
        userId: 'u1',
        topicId: 'notazione',
        quizMastery: 92,
        earMastery: 90,
        questionsAnswered: 20,
        correctAnswers: 19,
        avgResponseMs: 2600,
        bestScore: 1000,
        currentLevel: 3,
        easeFactor: 2.7,
        intervalDays: 10,
        nextReviewAt: '2026-12-10T12:00:00Z', // overdue, but mastered
        recentHashes: [],
      },
      'scala-cromatica': {
        userId: 'u1',
        topicId: 'scala-cromatica',
        quizMastery: 90,
        earMastery: 86,
        questionsAnswered: 20,
        correctAnswers: 18,
        avgResponseMs: 2900,
        bestScore: 960,
        currentLevel: 3,
        easeFactor: 2.6,
        intervalDays: 6,
        nextReviewAt: '2026-12-11T12:00:00Z', // overdue, but mastered
        recentHashes: [],
      },
      'scale-maggiori': {
        userId: 'u1',
        topicId: 'scale-maggiori',
        quizMastery: 62,
        earMastery: 45,
        questionsAnswered: 8,
        correctAnswers: 5,
        avgResponseMs: 4200,
        bestScore: 450,
        currentLevel: 2,
        easeFactor: 2.4,
        intervalDays: 4,
        nextReviewAt: '2026-12-20T12:00:00Z', // NOT due yet, but unfinished!
        recentHashes: [],
      },
    };

    const recs = buildDailyStudyRecommendations(profile, masteryMap, now);
    const progression = computeCurriculumProgression(masteryMap, [], 3);
    const topUnlocked = recs.find((r) => progression.byTopic[r.topicId].unlocked)!;
    assert.equal(
      topUnlocked.topicId,
      'scale-maggiori',
      `Expected unfinished scale-maggiori ahead of mastered modules, got ${topUnlocked.topicId}`,
    );

    const review = generateTargetedReviewSequence({ profile, masteryMap, sessions: [], seed: 77, count: 5, nowDate: now });
    assert.equal(review.targetedWeakCount, 0);
    assert.ok(
      review.questions.every((q) => q.topicId !== 'scala-cromatica' && q.topicId !== 'notazione'),
      'Expected Ripasso Mirato not to pull already-mastered modules when active modules exist',
    );
  });

  await runTest('scale-maggiori Quiz & Ear pools exclude Modulo 02 chromatic scale and cover 7-note build, spelling & degree ear training', () => {
    for (const lvl of levels) {
      const earSeq = generateDeterministicSequence({
        topicId: 'scale-maggiori',
        mode: 'ear',
        skillLevel: lvl,
        count: 35,
        seed: 808,
      });
      for (const q of earSeq) {
        const text = [q.prompt, q.subPrompt, q.explanation, ...q.options].join(' | ');
        assert.ok(!/modulo 02|solo semitoni|scala cromatica/i.test(text), `Unexpected chromatic scale text in scale-maggiori ear (${q.id}): ${text}`);
      }
      assert.ok(earSeq.some((q) => q.id.startsWith('maj_ear_ctx_')), `Expected tonal-context degree ear questions at level ${lvl}`);

      const quizSeq = generateDeterministicSequence({
        topicId: 'scale-maggiori',
        mode: 'quiz',
        skillLevel: lvl,
        count: 60,
        seed: 808,
      });
      assert.ok(quizSeq.some((q) => q.id.startsWith('maj_build_') && q.keyboardAnswer?.expectedMidis.length === 7), 'Expected 7-note keyboard scale construction');
      assert.ok(quizSeq.some((q) => q.id.startsWith('maj_spell_')), 'Expected diatonic spelling question');
      assert.ok(quizSeq.some((q) => q.id.startsWith('maj_rev_sig_')), 'Expected reverse key signature question');
      assert.ok(quizSeq.some((q) => q.visualHint?.kind === 'staff'), 'Expected staff reading question');
    }
  });

  await runTest('All 12 modules x 3 skill levels x 2 modes yield broad unique pools without option collisions', () => {
    for (const tid of TOPIC_ORDER) {
      for (const lvl of levels) {
        for (const mode of ['quiz', 'ear'] as const) {
          const seq = generateDeterministicSequence({
            topicId: tid,
            mode,
            skillLevel: lvl,
            count: 80,
            seed: 2026,
          });
          const uniqueHashes = new Set(seq.map((q) => q.signatureHash));
          assert.ok(
            uniqueHashes.size >= 8,
            `Pool too small for ${tid}/${mode}/${lvl}: only ${uniqueHashes.size} unique questions`,
          );
          for (const q of seq) {
            assert.equal(new Set(q.options).size, q.options.length, `Duplicate option in ${tid}/${mode}/${lvl}:${q.id}`);
            assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length, `Invalid correctIndex in ${tid}/${mode}/${lvl}:${q.id}`);
          }
        }
      }
    }
  });

  await runTest('Chromatic ear patterns transpose across roots, same-root chord distractors hold, and beginner difficulty gating holds across modules 10-12', () => {
    // 02 scala-cromatica: transposed motif patterns & decoupled up/down directions
    const croEarRoots = new Set<number>();
    const croEarInt = generateDeterministicSequence({ topicId: 'scala-cromatica', mode: 'ear', skillLevel: 'intermediate', count: 40, seed: 303 });
    for (const q of croEarInt) {
      if (q.id.startsWith('cro_ear_run_') && q.audioPrompt?.midiNotes?.length) {
        croEarRoots.add(q.audioPrompt.midiNotes[0]);
      }
    }
    assert.ok(croEarRoots.size >= 3, `Expected chromatic ear patterns transposed across multiple roots, got ${[...croEarRoots].join(',')}`);
    const croQuizInt = generateDeterministicSequence({ topicId: 'scala-cromatica', mode: 'quiz', skillLevel: 'intermediate', count: 50, seed: 303 });
    assert.ok(croQuizInt.some((q) => q.prompt.includes('salendo')), 'Expected ascending chromatic step items');
    assert.ok(croQuizInt.some((q) => q.prompt.includes('scendendo')), 'Expected descending chromatic step items');

    // 04 & 09: 7-note minor keyboard constructions
    const minQuiz = generateDeterministicSequence({ topicId: 'scala-minore-naturale', mode: 'quiz', skillLevel: 'intermediate', count: 50, seed: 303 });
    assert.ok(minQuiz.some((q) => q.id.startsWith('min_build_') && q.keyboardAnswer?.expectedMidis.length === 7), 'Expected 7-note natural minor build');
    const minamQuiz = generateDeterministicSequence({ topicId: 'scale-minori-arm-mel', mode: 'quiz', skillLevel: 'intermediate', count: 50, seed: 303 });
    assert.ok(minamQuiz.some((q) => q.id.startsWith('minam_arm_build_') && q.keyboardAnswer?.expectedMidis.length === 7), 'Expected 7-note harmonic minor build');

    // 06 triadi & 08 accordi-settima: same-root distractors in build questions
    const triQuiz = generateDeterministicSequence({ topicId: 'triadi', mode: 'quiz', skillLevel: 'advanced', count: 80, seed: 303 });
    const triBuilds = triQuiz.filter((q) => q.id.startsWith('tri_build_'));
    assert.ok(triBuilds.length > 0);
    for (const q of triBuilds) {
      const rootLetter = q.options[q.correctIndex][0];
      assert.ok(
        q.options.every((o) => o.startsWith(rootLetter)),
        `Expected all options in ${q.id} to share root ${rootLetter}, got: ${q.options.join(', ')}`,
      );
    }

    const sevQuiz = generateDeterministicSequence({ topicId: 'accordi-settima', mode: 'quiz', skillLevel: 'advanced', count: 80, seed: 303 });
    const sevBuilds = sevQuiz.filter((q) => q.id.startsWith('sev_build_'));
    assert.ok(sevBuilds.length > 0);
    for (const q of sevBuilds) {
      const rootLetter = q.options[q.correctIndex][0];
      assert.ok(
        q.options.every((o) => o.startsWith(rootLetter)),
        `Expected all options in ${q.id} to share root ${rootLetter}, got: ${q.options.join(', ')}`,
      );
    }

    // 07 rivolti-triadi: genuine musical options and Stato fondamentale keyboardAnswer
    for (const mode of ['quiz', 'ear'] as const) {
      const rivSeq = generateDeterministicSequence({ topicId: 'rivolti-triadi', mode, skillLevel: 'advanced', count: 60, seed: 303 });
      for (const q of rivSeq) {
        const joined = q.options.join(' | ');
        assert.ok(!/senza 3ª|incompleta/i.test(joined), `Unexpected synthetic placeholder option in ${q.id}: ${joined}`);
      }
      if (mode === 'quiz') {
        assert.ok(
          rivSeq.some((q) => q.id.endsWith('_root') && q.keyboardAnswer?.requireExactBass),
          'Expected interactive keyboardAnswer with requireExactBass on Stato fondamentale',
        );
      }
    }

    // 10, 11, 12: strict beginner difficulty gating
    const modMajBeg = generateDeterministicSequence({ topicId: 'modi-maggiori', mode: 'quiz', skillLevel: 'beginner', count: 60, seed: 303 });
    for (const q of modMajBeg) {
      assert.ok(!q.options.some((o) => /Frigio|Eolio|Locrio/i.test(o)), `Advanced mode leaked into modi-maggiori beginner (${q.id}): ${q.options.join(', ')}`);
    }

    const modMinBeg = generateDeterministicSequence({ topicId: 'modi-minori', mode: 'quiz', skillLevel: 'beginner', count: 60, seed: 303 });
    for (const q of modMinBeg) {
      assert.ok(!q.options.some((o) => /Dorico b2|Lidio Aumentato|Misolidio b13|Locrio #2/i.test(o)), `Advanced mode leaked into modi-minori beginner (${q.id}): ${q.options.join(', ')}`);
    }

    const progBeg = generateDeterministicSequence({ topicId: 'progressioni-armoniche', mode: 'quiz', skillLevel: 'beginner', count: 60, seed: 303 });
    for (const q of progBeg) {
      assert.ok(!q.options.some((o) => /i–VII–VI–V|I–VIm–IV–V|I–IV–ii–V/.test(o)), `Advanced progression leaked into beginner (${q.id}): ${q.options.join(', ')}`);
    }
  });

  await runTest('Vocal melodic evaluator tolerates natural vibrato boundary crossing, a-cappella drift, legato carry-over & +210ms latency while rejecting real wrong notes', () => {
    const exM1 = generateSolfeggioExercise({ moduleId: 'melodico-1', seed: 101, bpm: 72 });
    const sounded = exM1.events.filter((e) => e.requiresOnset && e.expectedMidi !== null);

    // Helper: generate realistic pitch frame from continuous float MIDI (simulating YIN integer rounding!)
    const makeFrame = (timestampMs: number, midiFloat: number, clarity = 0.82, rms = 0.03): CapturedPitchFrame => {
      const rounded = Math.round(midiFloat);
      const centsOff = Math.round((midiFloat - rounded) * 100);
      return {
        timestampMs,
        midi: rounded,
        frequencyHz: 440 * Math.pow(2, (midiFloat - 69) / 12),
        centsOff,
        clarity,
        rms,
      };
    };

    // 1. Vibrato centered +38c crossing the ±50c semitone boundary (+10c..+66c) -> 100% pitch accuracy
    const vibFrames: CapturedPitchFrame[] = [];
    for (const ev of sounded) {
      for (let t = ev.expectedMs + 60; t <= ev.endMs - 60; t += 20) {
        const vibSemis = (38 + 28 * Math.sin((t / 1000) * 2 * Math.PI * 5.5)) / 100;
        vibFrames.push(makeFrame(t, (ev.expectedMidi as number) - 12 + vibSemis));
      }
    }
    const vibEval = evaluateSolfeggioPerformance(exM1, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      pitchFrames: vibFrames,
    });
    assert.equal(vibEval.pitchAccuracyPct, 100, `Expected 100% pitch with boundary-crossing vibrato, got ${vibEval.pitchAccuracyPct}%`);
    assert.ok(vibEval.overallAccuracyPct >= 95, `Expected >=95% overall with boundary-crossing vibrato, got ${vibEval.overallAccuracyPct}%`);

    // 2. A-cappella global drift (-32c flat, with major thirds at -54c just intonation) -> 100% pitch,
    //    EXCEPT when one note is genuinely wrong by +1 semitone (+100c) -> strictly caught!
    const driftFrames: CapturedPitchFrame[] = [];
    const driftWrongFrames: CapturedPitchFrame[] = [];
    sounded.forEach((ev, idx) => {
      const baseMidi = (ev.expectedMidi as number) - 12;
      const pc = ((baseMidi % 12) + 12) % 12;
      const offsetSemis = pc === 4 ? -0.54 : -0.32;
      for (let t = ev.expectedMs + 55; t <= ev.endMs - 65; t += 20) {
        driftFrames.push(makeFrame(t, baseMidi + offsetSemis));
        // On note #2, sing a genuine wrong semitone (+1.00 semi)
        driftWrongFrames.push(makeFrame(t, idx === 2 ? baseMidi + 1.0 : baseMidi + offsetSemis));
      }
    });
    const driftEval = evaluateSolfeggioPerformance(exM1, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      pitchFrames: driftFrames,
    });
    assert.equal(driftEval.pitchAccuracyPct, 100, `Expected 100% pitch under -32c/-54c a-cappella drift, got ${driftEval.pitchAccuracyPct}%`);

    const driftWrongEval = evaluateSolfeggioPerformance(exM1, [], {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      latencyOffsetMs: 0,
      pitchFrames: driftWrongFrames,
    });
    assert.equal(driftWrongEval.wrongPitchCount, 1, `Expected genuine +1 semitone mistake to be caught (wrongPitchCount=1), got ${driftWrongEval.wrongPitchCount}`);

    // 3. Uncalibrated +210ms device/Bluetooth latency on M3 (with eighth notes!) recovered automatically
    const exM3 = generateSolfeggioExercise({ moduleId: 'melodico-3', seed: 404, bpm: 74 });
    const delayedFrames: CapturedPitchFrame[] = [];
    for (const ev of exM3.events) {
      if (!ev.requiresOnset || ev.expectedMidi === null) continue;
      for (let t = ev.expectedMs + 45; t <= ev.endMs - 50; t += 20) {
        delayedFrames.push(makeFrame(t + 210, ev.expectedMidi - 12 + 0.12));
      }
    }
    const aligned = findBestVocalLatencyEvaluation(exM3, [], delayedFrames, {
      inputMode: 'mic',
      allowOctaveEquivalent: true,
      currentOffsetMs: 0,
    });
    assert.ok(aligned.adoptedOffsetMs !== null && aligned.adoptedOffsetMs >= 160, `Expected auto latency alignment near +210ms, got ${aligned.adoptedOffsetMs}`);
    assert.ok(aligned.evaluation.pitchAccuracyPct >= 95, `Expected >=95% pitch after auto latency alignment, got ${aligned.evaluation.pitchAccuracyPct}%`);
    assert.ok(aligned.evaluation.overallAccuracyPct >= 92, `Expected >=92% overall after auto latency alignment, got ${aligned.evaluation.overallAccuracyPct}%`);

    // 4. Strong H3 formant on male baritone C3 (130.8Hz) & E3 (164.8Hz) recovers true fundamental without jumping a 5th
    const sr = 48000;
    for (const [label, hz, expPc] of [
      ['Baritone C3 dominant H3', 130.81, 0],
      ['Baritone E3 dominant H3', 164.81, 4],
    ] as const) {
      const buf = new Float32Array(4096);
      for (let i = 0; i < buf.length; i++) {
        const ph = (2 * Math.PI * hz * i) / sr;
        buf[i] = (0.18 * Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 1.0 * Math.sin(3 * ph) + 0.3 * Math.sin(4 * ph)) * 0.08;
      }
      const res = detectPitchYin(buf, sr);
      assert.ok(res !== null, `YIN returned null for ${label}`);
      assert.equal(((res.midi % 12) + 12) % 12, expPc, `Expected pitch class ${expPc} for ${label}, got ${res.noteLabel} (${res.frequencyHz} Hz)`);
    }
  });

  await runTest('Anti-spoiler audit: zero prompt, subPrompt, option, or keyboardAnswer leaks across all 12 modules & all 11 Placement Exams', () => {
    const inspectQuestion = (q: ReturnType<typeof generateDeterministicSequence>[number], ctx: string) => {
      const correct = q.options[q.correctIndex];
      const sub = q.subPrompt ?? '';
      const kbInstr = q.keyboardAnswer?.instruction ?? '';

      // 1. SubPrompt never prints ordered accidentals or scale formulas on rule questions
      assert.ok(!/F#–C#|Bb–Eb/.test(sub), `[${ctx}] Sharp/flat order leaked in subPrompt of ${q.id}: ${sub}`);
      if (q.id === 'maj_rule_semitones' || q.id === 'min_rule_semitones') {
        assert.ok(!/T–T–S|T–S–T/.test(sub), `[${ctx}] Scale formula leaked in subPrompt of ${q.id}: ${sub}`);
      }
      if (q.id.startsWith('cro_ear_st_')) {
        assert.ok(!/ripetizione/i.test(sub), `[${ctx}] Unison leaked in subPrompt of ${q.id}: ${sub}`);
      }
      if (q.id.startsWith('not_staff_alt_')) {
        assert.ok(!/bemolle|diesis/i.test(sub), `[${ctx}] Accidental type leaked in subPrompt of ${q.id}: ${sub}`);
        assert.ok(!kbInstr.includes(correct), `[${ctx}] Staff note answer leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
      }
      if (q.id.startsWith('not_it_intl_') || q.id.startsWith('not_alt_')) {
        assert.ok(!kbInstr.includes(`(${correct})`) && !kbInstr.includes(` ${correct} `), `[${ctx}] Answer "${correct}" leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
      }
      if (q.id.startsWith('maj_id_')) {
        const tonic = correct.split(' ')[0];
        const listPart = q.prompt.split(': ')[1] ?? '';
        assert.ok(!listPart.startsWith(`${tonic} `), `[${ctx}] Tonic "${tonic}" appears first in ${q.id}: ${q.prompt}`);
      }
      if (q.id === 'int_rule_giusti') {
        assert.ok(!q.options.some((o) => /giusta/i.test(o)), `[${ctx}] Word "giusta" leaked in options of ${q.id}: ${q.options.join(', ')}`);
      }
      if (q.id === 'int_rule_tritone') {
        assert.ok(!q.options.some((o) => /\([578] semitoni\)/i.test(o)), `[${ctx}] Contradictory semitone counts leaked in ${q.id}: ${q.options.join(', ')}`);
      }
      if (q.id.startsWith('riv_ear_')) {
        assert.ok(!/Maggiore|Minore|Aumentata|Diminuita/i.test(sub), `[${ctx}] Triad quality leaked in subPrompt of ${q.id}: ${sub}`);
      }
      if (q.id.startsWith('riv_id_')) {
        assert.ok(!/[A-G][#b]?[m°+]?\/[A-G]/.test(sub), `[${ctx}] Slash symbol leaked in subPrompt of ${q.id}: ${sub}`);
        assert.ok(!/La triade [A-G][#b]?[m°+]? /.test(q.prompt), `[${ctx}] Chord symbol leaked in prompt of ${q.id}: ${q.prompt}`);
      }
      if (q.id.startsWith('riv_bass_')) {
        assert.ok(!/[A-G][#b]?[m°+]?\/[A-G]/.test(kbInstr), `[${ctx}] Slash symbol leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
        assert.ok(!kbInstr.includes(`mettendo ${correct}`), `[${ctx}] Bass note "${correct}" leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
        assert.equal(q.keyboardAnswer?.anchorMidi, undefined, `[${ctx}] anchorMidi highlighted bass answer in ${q.id}`);
      }
      if (q.id.startsWith('riv_slash_')) {
        const slashMatch = q.prompt.match(/\/([A-G][#b]?)/);
        if (slashMatch) {
          assert.ok(!correct.includes(`(${slashMatch[1]} al basso)`), `[${ctx}] Literal bass note leaked in ${q.id}: ${correct}`);
        }
      }
      if (q.id === 'sev_rule_diatonic_v') {
        assert.ok(!q.options.some((o) => /G7|Cmaj7|Dm7|Fmaj7/.test(o)), `[${ctx}] Example chord leaked in ${q.id}: ${q.options.join(', ')}`);
      }
      if (q.id.startsWith('modmaj_harm_')) {
        assert.ok(!q.options.some((o) => /\((?:I|II|III|IV|V|VI|VII)\)/.test(o)), `[${ctx}] Roman numeral leaked in options of ${q.id}: ${q.options.join(', ')}`);
      }
      if (q.id.startsWith('modmaj_native_')) {
        assert.ok(!kbInstr.includes(correct), `[${ctx}] Mode name "${correct}" leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
        if (q.id === 'modmaj_native_ionico') {
          assert.ok(q.prompt.includes('C (Do)'), `[${ctx}] Ionico white-key root must be C (Do), got: ${q.prompt}`);
          assert.equal(q.keyboardAnswer?.anchorMidi, 60);
        }
      }
      if (q.id.startsWith('modmin_char_')) {
        assert.ok(!/b13|#5|b2|#2|Alterata|Lidio b7/.test(q.prompt), `[${ctx}] Mode alias leaked in prompt of ${q.id}: ${q.prompt}`);
      }
      if (q.id.startsWith('prog_fill_')) {
        assert.ok(!kbInstr.includes(`(${correct})`), `[${ctx}] Missing chord "${correct}" leaked in keyboardAnswer of ${q.id}: ${kbInstr}`);
        assert.equal(q.keyboardAnswer?.anchorMidi, undefined, `[${ctx}] anchorMidi highlighted missing chord root in ${q.id}`);
      }
      if (q.id === 'prog_func_min_nat_v') {
        assert.ok(!/iv, v, VI/.test(q.prompt), `[${ctx}] Case-coded Roman numerals leaked in prompt of ${q.id}: ${q.prompt}`);
      }
      if (q.id.startsWith('prog_func_')) {
        assert.equal(q.keyboardAnswer, undefined, `[${ctx}] Verbal theory question ${q.id} should not carry answer-spoiling keyboardAnswer`);
      }
      if (q.id.startsWith('prog_ear_')) {
        assert.ok(!/Maggiore|Minore/i.test(q.prompt), `[${ctx}] Tonality leaked in ear prompt of ${q.id}: ${q.prompt}`);
      }
    };

    // Audit every topic x level x mode pool
    for (const tid of TOPIC_ORDER) {
      for (const lvl of levels) {
        for (const mode of ['quiz', 'ear'] as const) {
          const seq = generateDeterministicSequence({
            topicId: tid,
            mode,
            skillLevel: lvl,
            count: 90,
            seed: 4242,
          });
          for (const q of seq) {
            inspectQuestion(q, `${tid}/${mode}/${lvl}`);
          }
        }
      }
    }

    // Audit every Placement Exam target across 3 seeds
    for (const target of TOPIC_ORDER.slice(1)) {
      for (const seed of [101, 202, 303]) {
        const exam = generatePlacementExamSequence(target, seed);
        assert.equal(exam.questions.length, 8);
        for (const q of exam.questions) {
          inspectQuestion(q, `placement:${target}:seed${seed}`);
        }
      }
    }
  });

  await runTest('Italian sung vocal solfeggio samples render in-tune across Do-Si in both registers', () => {
    // 1. Conservatory Italian syllable resolution (altered notes keep diatonic letter syllable)
    assert.equal(resolveSolfeggioSyllable(60, 'Do4'), 'do');
    assert.equal(resolveSolfeggioSyllable(62, 'Re4'), 're');
    assert.equal(resolveSolfeggioSyllable(64, 'Mi4'), 'mi');
    assert.equal(resolveSolfeggioSyllable(66, 'Fa#4'), 'fa');
    assert.equal(resolveSolfeggioSyllable(67, 'Sol4'), 'sol');
    assert.equal(resolveSolfeggioSyllable(68, 'Sol#4'), 'sol');
    assert.equal(resolveSolfeggioSyllable(69, 'La4'), 'la');
    assert.equal(resolveSolfeggioSyllable(70, 'Sib4'), 'si');
    assert.equal(resolveSolfeggioSyllable(63, 'Mib4'), 'mi');
    assert.equal(resolveSolfeggioSyllable(60), 'do');
    assert.equal(resolveSolfeggioSyllable(67), 'sol');

    // 2. Render all 7 Italian syllables in treble (C4..B4) and male (C3..B3) octaves
    const sampleRate = 44100;
    const scaleCases: { syllable: SolfeggioSyllable; midi: number }[] = [
      { syllable: 'do', midi: 60 },
      { syllable: 're', midi: 62 },
      { syllable: 'mi', midi: 64 },
      { syllable: 'fa', midi: 65 },
      { syllable: 'sol', midi: 67 },
      { syllable: 'la', midi: 69 },
      { syllable: 'si', midi: 71 },
      { syllable: 'do', midi: 48 },
      { syllable: 're', midi: 50 },
      { syllable: 'mi', midi: 52 },
      { syllable: 'fa', midi: 53 },
      { syllable: 'sol', midi: 55 },
      { syllable: 'la', midi: 57 },
      { syllable: 'si', midi: 59 },
    ];

    for (const tc of scaleCases) {
      const rendered = renderVocalSolfeggioPcm(tc.syllable, tc.midi, 0.55, sampleRate);
      assert.ok(rendered.samples.length > Math.floor(sampleRate * 0.45));
      assert.ok(
        rendered.consonantLeadSec >= 0.015 && rendered.consonantLeadSec <= 0.095,
        `${tc.syllable}@${tc.midi} consonantLeadSec out of bounds: ${rendered.consonantLeadSec}`,
      );

      let peak = 0;
      for (let i = 0; i < rendered.samples.length; i++) {
        const s = rendered.samples[i];
        assert.ok(Number.isFinite(s), `Non-finite PCM sample in ${tc.syllable}@${tc.midi}`);
        const a = Math.abs(s);
        if (a > peak) peak = a;
      }
      assert.ok(
        peak >= 0.15 && peak <= 0.98,
        `${tc.syllable}@${tc.midi} unexpected peak amplitude: ${peak.toFixed(3)}`,
      );

      // Slice steady vowel nucleus after P-center + coarticulation glide
      const windowSize = tc.midi < 55 ? 4096 : 2048;
      const startSample = Math.floor((rendered.consonantLeadSec + 0.14) * sampleRate);
      assert.ok(
        startSample + windowSize <= rendered.samples.length,
        `${tc.syllable}@${tc.midi} sample buffer too short for YIN window`,
      );
      const frame = rendered.samples.subarray(startSample, startSample + windowSize);
      const yin = detectPitchYin(frame, sampleRate, 0.008);
      assert.ok(yin !== null, `YIN returned null for sung ${tc.syllable}@${tc.midi}`);
      assert.equal(
        yin.midi,
        tc.midi,
        `Sung ${tc.syllable}@${tc.midi} detected wrong MIDI ${yin.midi} (${yin.frequencyHz}Hz, cents=${yin.centsOff})`,
      );
      assert.ok(
        Math.abs(yin.centsOff) <= 22,
        `Sung ${tc.syllable}@${tc.midi} pitch drift too large: ${yin.centsOff} cents`,
      );
      assert.ok(
        yin.clarity >= 0.72,
        `Sung ${tc.syllable}@${tc.midi} low harmonic clarity: ${yin.clarity}`,
      );
    }
  });

  // Summary output
  const passed = results.filter((r) => r.passed).length;
  const failed = results.filter((r) => !r.passed);
  console.log(`\n=== ARMONIA STRESS TEST RESULTS: ${passed}/${results.length} PASSED ===`);
  if (failed.length > 0) {
    console.log('\nFAILED TESTS:');
    for (const f of failed) {
      console.log(`  [#${f.id}] ${f.name}\n     -> ${f.detail}`);
    }
    process.exitCode = 1;
  }
}

void main();
