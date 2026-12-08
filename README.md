# Armonia — Teoria Musicale ed Ear Training (PWA)

Applicazione Web Progressiva (**PWA**) open source, progettata prima per smartphone e tablet con interfaccia essenziale, offline-first, per studiare e allenare la **teoria musicale** e l'**ear training** attraverso un motore deterministico di apprendimento adattivo.

---

## Funzionalità principali

- **12 moduli progressivi di teoria ed ear training**:
  1. Notazione musicale internazionale (`C, D, E, F, G, A, B` e corrispondenza anglosassone/italiana)
  2. Scala cromatica e alterazioni (diesis e bemolli)
  3. Scale maggiori
  4. Scale minori naturali
  5. Intervalli musicali
  6. Triadi maggiori, minori, aumentate e diminuite
  7. Rivolti delle triadi e notazione slash (`C/E`, `C/G`)
  8. Accordi di settima (`maj7`, `7`, `m7`, `m7b5`, `°7`) e Circolo delle Quinte
  9. Scale minori armonica e melodica (sensibile, 2ª aumentata, 6ª e 7ª innalzate)
  10. Scale modali della scala maggiore (`Ionico`–`Locrio`), armonizzazione a 4 voci e relazione scala–accordo
  11. Scale modali minori (modi di Minore Melodica e Armonica: `Lidio Dominante`, `Alterata`, `Locrio #2`, `Frigio Dominante`) con armonizzazione
  12. Progressioni armoniche nella scala maggiore e minore naturale (`I–IV–V–I`, `II–V–I`, `I–V–VIm–IV`, `i–VI–VII–i`) con Ear Training su sequenze reali di accordi
- **Ripasso Mirato dagli Errori (5 flashcard giornaliere)**: sessione lampo da 5 domande che seleziona automaticamente i concetti deboli delle ultime sessioni e i moduli in scadenza secondo la ripetizione spaziata.
- **Tastiera interattiva come metodo di risposta**: costruisci note, intervalli, scale, triadi, rivolti e accordi di settima toccando direttamente i tasti della tastiera virtuale, con ascolto istantaneo e verifica visiva tasto per tasto.
- **Motore deterministico adattivo**: genera sequenze di domande sempre diverse evitando ripetizioni sistematiche dello stesso concetto, calibrando difficoltà e ripasso in base al livello (`Principiante`, `Intermedio`, `Avanzato`) e alle aree di debolezza.
- **Punteggio basato su accuratezza e velocità**: premia non solo la risposta corretta ma anche i tempi di esecuzione.
- **Ear Training con sintesi Web Audio multi-timbro**: ascolto di note singole, intervalli, scale, rivolti e quadriadi scegliendo timbro (`Pianoforte`, `Chitarra`, `Synth`) e registro d'ottava (`-8va`, `Std`, `+8va`) direttamente nel browser.
- **Modalità Offline & PWA installabile**: lezioni, quiz ed ear training restano disponibili anche senza connessione tramite Service Worker e cache locale; percorsi relativi (`./`) progettati per non entrare in conflitto con altri progetti hostati sullo stesso account GitHub Pages.
- **Monitoraggio progressi, notifiche e feedback in-app**: dashboard personale, analisi per argomento, piano di studio configurabile, promemoria giornalieri, modulo di segnalazione bug/consigli e sincronizzazione cloud opzionale con **Firebase Authentication + Firestore**.
- **REST API + OpenAPI 3.0.3**: backend Express opzionale con endpoint `/api/v1/*` documentati via `/api/v1/openapi.json`.

---

## Stack tecnologico (100% open source)

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **PWA / Offline**: `vite-plugin-pwa` + Workbox
- **Audio & Notazione**: Web Audio API nativa + componenti SVG dedicati (pentagramma e tastiera interattiva)
- **Backend opzionale**: Express + Zod (`server.ts`)
- **Database & Auth opzionale**: Firebase Auth (Google) + Cloud Firestore (`firestore.rules`)

---

## Avvio in locale

### Requisiti
- Node.js 20+ (o Bun)

### Installazione e sviluppo

```bash
npm install
npm run dev
```

L'app e le API locali saranno disponibili su `http://localhost:3000`.

### Altri comandi utili

```bash
# Build statica PWA nella cartella dist/
npm run build

# Controllo tipi TypeScript
npm run lint

# Anteprima build statica
npm run preview

# Avvio server Node.js completo in produzione (dopo build)
npm run start

# Suite completa di stress test (201 verifiche con server avviato)
npx tsx scripts/stress-test.ts
```

---

## Configurazione Firebase (opzionale per sync cloud)

Il file `firebase-applet-config.json` è escluso da Git (`.gitignore`) per non pubblicare credenziali nel repository pubblico.

- **Sviluppo locale**: copia `firebase-applet-config.example.json` in `firebase-applet-config.json` e inserisci i dati del tuo progetto Firebase, oppure usa le variabili d'ambiente `VITE_FIREBASE_*`.
- **Regole di sicurezza**: deploya `firestore.rules` sul tuo progetto Firebase per garantire l'accesso isolato ai dati del singolo utente (`users/{userId}`).

---

## Pubblicazione su GitHub Pages

Questa app è già configurata per essere pubblicata in una sottocartella GitHub Pages (`https://<utente>.github.io/<nome-repo>/`) senza interferire con altre PWA installate sullo stesso dominio:

- `vite.config.ts` imposta `base: './'` in fase di build.
- Il manifest PWA usa `id: './'`, `start_url: './'`, `scope: './'` e percorsi icona relativi.
- Le icone in `index.html` e nelle notifiche risolvono in modo relativo alla directory del repository.

### Passaggi consigliati per il deploy

1. **Prepara Firebase (se vuoi il login Google e la sincronizzazione cloud)**:
   - In **Firebase Console → Authentication → Settings → Authorized domains**, aggiungi `<tuo-utente>.github.io`.
   - In **GitHub → Settings → Secrets and variables → Actions**, aggiungi le variabili/secrets `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, `VITE_FIREBASE_DATABASE_ID` in modo che la build su GitHub Actions possa includerle senza committarle nel codice.

2. **Abilita GitHub Pages con GitHub Actions**:
   - Il repository include già il workflow pronto **`.github/workflows/deploy.yml`**.
   - Su GitHub vai su **Settings → Pages → Build and deployment → Source** e seleziona **GitHub Actions**.
   - Ad ogni `push` su `main` (oppure avviando il workflow manualmente dalla scheda **Actions**), GitHub installerà le dipendenze, eseguirà `npm run build` iniettando le variabili `VITE_FIREBASE_*` dai Secrets e pubblicherà la cartella `dist/`.

3. **Cosa funziona su GitHub Pages (hosting statico)**:
   - **Incluso al 100%**: tutta l'app React, PWA installabile, modalità offline con Service Worker, lezioni, generatore deterministico di quiz, ear training Web Audio, salvataggio locale `localStorage`, login Google e sync Firestore.
   - **Richiede un server Node.js esterno**: gli endpoint server `/api/v1/*` (`server.ts`) non girano su GitHub Pages (che serve solo file statici); se ti servono pubblicamente, puoi deployare `server.ts` separatamente su un servizio Node.js mantenendo il frontend su GitHub Pages.

---

## Licenza

Progetto distribuito per uso aperto e didattico su GitHub. Contributi, segnalazioni e miglioramenti al curriculum musicale sono i benvenuti.
