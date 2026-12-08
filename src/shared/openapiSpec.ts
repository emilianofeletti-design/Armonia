export const OPENAPI_SPEC = {
  openapi: '3.0.3',
  info: {
    title: 'Accordo & Metro — Music Theory, Solfeggio & Ear Training REST API',
    version: '1.0.0',
    description:
      'API REST open source per accedere al curriculum di teoria musicale, al motore deterministico di ripetizione spaziata (anti-ripetizione), al calcolo del punteggio basato su accuratezza e velocità, e alla sincronizzazione sicura dei progressi utente.',
    license: {
      name: 'MIT',
      url: 'https://opensource.org/licenses/MIT',
    },
  },
  servers: [
    {
      url: '/api/v1',
      description: 'Server API corrente',
    },
  ],
  components: {
    securitySchemes: {
      FirebaseBearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description:
          'Firebase ID Token (RS256) verificato crittograficamente lato server contro le chiavi pubbliche Google.',
      },
    },
    schemas: {
      TopicId: {
        type: 'string',
        enum: [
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
        ],
      },
      SequenceRequest: {
        type: 'object',
        required: ['topicId', 'mode', 'skillLevel', 'count', 'seed'],
        properties: {
          topicId: { $ref: '#/components/schemas/TopicId' },
          mode: { type: 'string', enum: ['quiz', 'ear'] },
          skillLevel: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
          count: { type: 'integer', minimum: 1, maximum: 30 },
          seed: { type: 'integer', minimum: 0, maximum: 4294967295 },
          recentHashes: {
            type: 'array',
            maxItems: 40,
            items: { type: 'string', maxLength: 128 },
          },
          weakConcepts: {
            type: 'array',
            maxItems: 20,
            items: { type: 'string', maxLength: 80 },
          },
        },
      },
      ScoreRequest: {
        type: 'object',
        required: ['isCorrect', 'responseMs', 'parMs', 'currentStreak'],
        properties: {
          isCorrect: { type: 'boolean' },
          responseMs: { type: 'number', minimum: 0, maximum: 600000 },
          parMs: { type: 'number', minimum: 500, maximum: 60000 },
          currentStreak: { type: 'integer', minimum: 0, maximum: 100 },
        },
      },
      StudyPlanUpdate: {
        type: 'object',
        required: ['skillLevel', 'dailyGoalMinutes', 'dailyGoalQuestions', 'focusTopics'],
        properties: {
          displayName: { type: 'string', minLength: 1, maxLength: 80 },
          skillLevel: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
          dailyGoalMinutes: { type: 'integer', minimum: 5, maximum: 120 },
          dailyGoalQuestions: { type: 'integer', minimum: 5, maximum: 100 },
          focusTopics: {
            type: 'array',
            maxItems: 12,
            items: { $ref: '#/components/schemas/TopicId' },
          },
          reminderEnabled: { type: 'boolean' },
          reminderTime: { type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$' },
          reminderDays: {
            type: 'array',
            maxItems: 7,
            items: { type: 'integer', minimum: 0, maximum: 6 },
          },
        },
      },
    },
  },
  paths: {
    '/health': {
      get: {
        summary: 'Verifica stato del servizio API',
        tags: ['Sistema'],
        responses: {
          '200': { description: 'Servizio operativo' },
        },
      },
    },
    '/openapi.json': {
      get: {
        summary: 'Specifica OpenAPI 3.0.3 in formato JSON',
        tags: ['Documentazione'],
        responses: {
          '200': { description: 'Documento OpenAPI 3.0.3' },
        },
      },
    },
    '/curriculum': {
      get: {
        summary: 'Elenco completo dei 12 moduli di teoria musicale e ear training',
        tags: ['Curriculum'],
        responses: {
          '200': { description: 'Lista ordinata degli argomenti e delle lezioni offline' },
        },
      },
    },
    '/curriculum/{topicId}': {
      get: {
        summary: 'Dettaglio lezione, formule e tabella di riferimento per un argomento',
        tags: ['Curriculum'],
        parameters: [
          {
            name: 'topicId',
            in: 'path',
            required: true,
            schema: { $ref: '#/components/schemas/TopicId' },
          },
        ],
        responses: {
          '200': { description: 'Dettaglio della lezione' },
          '404': { description: 'Argomento non trovato' },
        },
      },
    },
    '/engine/sequence': {
      post: {
        summary: 'Genera una sequenza deterministica anti-ripetizione ottimizzata per la ritenzione',
        tags: ['Motore Deterministico'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/SequenceRequest' },
            },
          },
        },
        responses: {
          '200': { description: 'Sequenza deterministica di domande (Teoria o Ear Training)' },
          '400': { description: 'Parametri non validi' },
        },
      },
    },
    '/engine/score': {
      post: {
        summary: 'Calcola il punteggio combinato accuratezza + velocità + moltiplicatore serie',
        tags: ['Motore Deterministico'],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/ScoreRequest' },
            },
          },
        },
        responses: {
          '200': { description: 'Dettaglio del punteggio calcolato' },
          '400': { description: 'Parametri non validi' },
        },
      },
    },
    '/users/me/progress': {
      get: {
        summary: 'Recupera il profilo e lo stato di padronanza dell’utente autenticato da Firestore',
        tags: ['Progressi Utente'],
        security: [{ FirebaseBearerAuth: [] }],
        responses: {
          '200': { description: 'Profilo utente e dati di padronanza per argomento' },
          '401': { description: 'Token Firebase mancante o non valido' },
        },
      },
    },
    '/users/me/study-plan': {
      put: {
        summary: 'Aggiorna il piano di studio personalizzato e gli orari dei promemoria su Firestore',
        tags: ['Progressi Utente'],
        security: [{ FirebaseBearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/StudyPlanUpdate' },
            },
          },
        },
        responses: {
          '200': { description: 'Piano di studio aggiornato' },
          '400': { description: 'Dati non validi' },
          '401': { description: 'Token Firebase mancante o non valido' },
        },
      },
    },
  },
} as const;
