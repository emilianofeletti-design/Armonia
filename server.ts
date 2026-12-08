import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { CURRICULUM_LESSONS, TOPIC_ORDER } from './src/shared/musicData.ts';
import { calculateQuestionScore, generateDeterministicSequence } from './src/shared/learningEngine.ts';
import { OPENAPI_SPEC } from './src/shared/openapiSpec.ts';
import type { TopicId } from './src/shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
    }
  } catch {
    // Fallback to environment variables below
  }
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const firestoreDatabaseId = process.env.FIRESTORE_DATABASE_ID?.trim() || '(default)';
  return projectId ? { projectId, firestoreDatabaseId } : null;
}

const firebaseConfig = loadFirebaseConfig();

// Cache Google public x509 certificates for RS256 Firebase ID Token verification
let cachedCerts: Record<string, string> = {};
let certsExpireAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpireAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase public verification keys');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpireAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  emailVerified: boolean;
  rawToken: string;
}

interface AuthenticatedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<VerifiedFirebaseUser> {
  if (!firebaseConfig?.projectId) {
    throw new Error('Firebase project is not configured');
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf-8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported token algorithm');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const isSignatureValid = verifier.verify(certPem, base64UrlDecode(signatureB64));
  if (!isSignatureValid) {
    throw new Error('Invalid token signature');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${firebaseConfig.projectId}`;
  if (
    payload.aud !== firebaseConfig.projectId ||
    payload.iss !== expectedIssuer ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec
  ) {
    throw new Error('Token claims validation failed');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    emailVerified: Boolean(payload.email_verified),
    rawToken: token,
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Token di autenticazione Bearer mancante.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'Token di autenticazione non valido.' });
    return;
  }

  try {
    const verified = await verifyFirebaseIdToken(token);
    if (!verified.emailVerified) {
      res.status(403).json({ error: 'Account email non verificato.' });
      return;
    }
    req.firebaseUser = verified;
    next();
  } catch {
    res.status(401).json({ error: 'Token Firebase scaduto o non valido.' });
  }
}

// Lightweight sliding-window rate limiter per IP on /api/v1/*
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 300;
const RATE_LIMIT_WINDOW_MS = 60_000;

function pruneExpiredRateBuckets(now: number): void {
  if (rateBuckets.size <= 5000) return;
  for (const [k, bucket] of rateBuckets.entries()) {
    if (now > bucket.resetAt) {
      rateBuckets.delete(k);
    }
  }
}

function apiRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  pruneExpiredRateBuckets(now);

  const entry = rateBuckets.get(key);
  if (!entry || now > entry.resetAt) {
    const resetAt = now + RATE_LIMIT_WINDOW_MS;
    rateBuckets.set(key, { count: 1, resetAt });
    res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
    res.setHeader('X-RateLimit-Remaining', String(RATE_LIMIT_MAX - 1));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetAt / 1000)));
    next();
    return;
  }

  if (entry.count >= RATE_LIMIT_MAX) {
    res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
    res.setHeader('X-RateLimit-Remaining', '0');
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
    res.status(429).json({ error: 'Troppe richieste. Riprova tra un minuto.' });
    return;
  }

  entry.count += 1;
  res.setHeader('X-RateLimit-Limit', String(RATE_LIMIT_MAX));
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, RATE_LIMIT_MAX - entry.count)));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));
  next();
}

// Validation schemas synchronized with firebase-blueprint.json
const topicIdEnum = z.enum([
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
]);

const sequenceBodySchema = z.object({
  topicId: topicIdEnum,
  mode: z.enum(['quiz', 'ear']),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced']),
  count: z.number().int().min(1).max(30),
  seed: z.number().int().min(0).max(4294967295),
  recentHashes: z.array(z.string().max(128)).max(40).optional().default([]),
  weakConcepts: z.array(z.string().max(80)).max(20).optional().default([]),
});

const scoreBodySchema = z.object({
  isCorrect: z.boolean(),
  responseMs: z.number().min(0).max(600000),
  parMs: z.number().min(500).max(60000),
  currentStreak: z.number().int().min(0).max(100),
});

const studyPlanBodySchema = z.object({
  displayName: z.string().min(1).max(80).optional(),
  skillLevel: z.enum(['beginner', 'intermediate', 'advanced']),
  dailyGoalMinutes: z.number().int().min(5).max(120),
  dailyGoalQuestions: z.number().int().min(5).max(100),
  focusTopics: z.array(topicIdEnum).max(12),
  reminderEnabled: z.boolean().optional(),
  reminderTime: z
    .string()
    .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
    .optional(),
  reminderDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
});

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const api = express.Router();
  api.use(apiRateLimiter);
  api.use(express.json({ limit: '64kb' }));
  api.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    const bodyErr = err as { type?: string; status?: number; statusCode?: number };
    if (
      bodyErr?.type === 'entity.too.large' ||
      bodyErr?.status === 413 ||
      bodyErr?.statusCode === 413
    ) {
      res.status(413).json({ error: 'Payload troppo grande (limite massimo 64 KB).' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Payload JSON non valido.' });
      return;
    }
    next(err);
  });

  api.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'armonia-api',
      version: '1.0.0',
      topicsCount: CURRICULUM_LESSONS.length,
      timestamp: new Date().toISOString(),
    });
  });

  api.get('/openapi.json', (_req, res) => {
    res.json(OPENAPI_SPEC);
  });

  api.get('/curriculum', (_req, res) => {
    res.json({
      version: '1.0.0',
      topics: CURRICULUM_LESSONS,
    });
  });

  api.get('/curriculum/:topicId', (req, res) => {
    const parsed = topicIdEnum.safeParse(req.params.topicId);
    if (!parsed.success) {
      res.status(404).json({ error: 'Argomento non trovato.', availableTopics: TOPIC_ORDER });
      return;
    }
    const lesson = CURRICULUM_LESSONS.find((l) => l.id === parsed.data);
    if (!lesson) {
      res.status(404).json({ error: 'Argomento non trovato.' });
      return;
    }
    res.json({ topic: lesson });
  });

  api.post('/engine/sequence', (req, res) => {
    const parsed = sequenceBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Parametri della sequenza non validi.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const questions = generateDeterministicSequence({
      topicId: parsed.data.topicId as TopicId,
      mode: parsed.data.mode,
      skillLevel: parsed.data.skillLevel,
      count: parsed.data.count,
      seed: parsed.data.seed,
      recentHashes: parsed.data.recentHashes,
      weakConcepts: parsed.data.weakConcepts,
    });

    res.json({
      deterministic: true,
      seed: parsed.data.seed,
      count: questions.length,
      questions,
    });
  });

  api.post('/engine/score', (req, res) => {
    const parsed = scoreBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Parametri di punteggio non validi.' });
      return;
    }
    const result = calculateQuestionScore(parsed.data);
    res.json(result);
  });

  api.get('/users/me/progress', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!firebaseConfig || !req.firebaseUser) {
      res.status(503).json({ error: 'Database Firestore non configurato.' });
      return;
    }

    const uid = encodeURIComponent(req.firebaseUser.uid);
    const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId,
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;

    try {
      const [profileResp, masteryResp] = await Promise.all([
        fetch(`${baseUrl}/users/${uid}`, {
          headers: { Authorization: `Bearer ${req.firebaseUser.rawToken}` },
        }),
        fetch(`${baseUrl}/users/${uid}/topicMastery?pageSize=20`, {
          headers: { Authorization: `Bearer ${req.firebaseUser.rawToken}` },
        }),
      ]);

      const profileDoc = profileResp.ok ? await profileResp.json() : null;
      const masteryDocs = masteryResp.ok ? await masteryResp.json() : { documents: [] };

      res.json({
        uid: req.firebaseUser.uid,
        synced: true,
        profileDocument: profileDoc,
        masteryDocuments: masteryDocs.documents ?? [],
      });
    } catch {
      res.status(502).json({ error: 'Errore di comunicazione con Firestore.' });
    }
  });

  api.put('/users/me/study-plan', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!firebaseConfig || !req.firebaseUser) {
      res.status(503).json({ error: 'Database Firestore non configurato.' });
      return;
    }

    const parsed = studyPlanBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Piano di studio non valido.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
      return;
    }

    const plan = parsed.data;
    const fields: Record<string, unknown> = {
      skillLevel: { stringValue: plan.skillLevel },
      dailyGoalMinutes: { integerValue: String(plan.dailyGoalMinutes) },
      dailyGoalQuestions: { integerValue: String(plan.dailyGoalQuestions) },
      focusTopics: {
        arrayValue: {
          values: Array.from(new Set(plan.focusTopics)).map((t) => ({ stringValue: t })),
        },
      },
    };
    const fieldPaths = ['skillLevel', 'dailyGoalMinutes', 'dailyGoalQuestions', 'focusTopics'];

    if (plan.displayName !== undefined) {
      fields.displayName = { stringValue: plan.displayName.trim() || 'Studente' };
      fieldPaths.push('displayName');
    }
    if (plan.reminderEnabled !== undefined) {
      fields.reminderEnabled = { booleanValue: plan.reminderEnabled };
      fieldPaths.push('reminderEnabled');
    }
    if (plan.reminderTime !== undefined) {
      fields.reminderTime = { stringValue: plan.reminderTime };
      fieldPaths.push('reminderTime');
    }
    if (plan.reminderDays !== undefined) {
      fields.reminderDays = {
        arrayValue: {
          values: Array.from(new Set(plan.reminderDays)).map((d) => ({ integerValue: String(d) })),
        },
      };
      fieldPaths.push('reminderDays');
    }

    const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/users/${req.firebaseUser.uid}`;
    const commitUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId,
    )}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents:commit`;

    try {
      const commitResp = await fetch(commitUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${req.firebaseUser.rawToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          writes: [
            {
              update: { name: docName, fields },
              updateMask: { fieldPaths },
              updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
              currentDocument: { exists: true },
            },
          ],
        }),
      });

      if (!commitResp.ok) {
        const errBody = await commitResp.text();
        res.status(commitResp.status === 404 ? 404 : 502).json({
          error:
            commitResp.status === 404
              ? 'Profilo utente non ancora inizializzato su Firestore.'
              : 'Impossibile aggiornare il piano su Firestore.',
          detail: errBody.slice(0, 200),
        });
        return;
      }

      res.json({
        accepted: true,
        synced: true,
        uid: req.firebaseUser.uid,
        validatedPlan: plan,
      });
    } catch {
      res.status(502).json({ error: 'Errore di comunicazione con Firestore.' });
    }
  });

  api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status =
      typeof (err as { status?: unknown })?.status === 'number'
        ? (err as { status: number }).status
        : 500;
    res.status(status >= 400 && status < 600 ? status : 500).json({
      error: status === 413 ? 'Payload troppo grande (limite massimo 64 KB).' : 'Errore interno del servizio API.',
    });
  });

  app.use('/api/v1', api);

  const httpServer = http.createServer(app);

  // Serve Vite dev middleware in development, or compiled dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      plugins: hmrDisabled
        ? [
            {
              name: 'armonia-disable-hmr-client',
              transform(code, id) {
                if (id.includes('vite/dist/client/client.mjs')) {
                  return code.replace(
                    /const createWebSocketModuleRunnerTransport = \(options\) => \{[\s\S]*?\n\};/,
                    'const createWebSocketModuleRunnerTransport = () => ({ async connect() {}, disconnect() {}, send() {} });',
                  );
                }
                return null;
              },
            },
          ]
        : [],
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: hmrDisabled ? false : undefined,
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Armonia server running on http://localhost:${PORT}`);
  });
}

startServer();
