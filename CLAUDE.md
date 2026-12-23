# CLAUDE.md — BRVM Analyst Pro

Guide destiné à Claude Code pour travailler efficacement sur ce dépôt.
À lire en premier. Voir aussi `HANDOFF.md` pour la reprise et `docs/` pour le détail.

## 1. Résumé produit

Plateforme web d'analyse et d'aide à la décision d'investissement sur la
**BRVM** (Bourse Régionale des Valeurs Mobilières, UEMOA). Couvre actions,
obligations, indices, signaux d'opportunité, watchlist/portefeuille, et un
module de rapports & événements. Trois usages : suivi quotidien du marché,
analyse technique/comparative, génération de signaux assistés.

Deux applications distinctes et **découplées** :
- **scraper/** : worker Node.js (TypeScript) qui collecte les données depuis le
  portail BDFIN BRVM (ASP.NET WebForms), calcule les signaux, ingère événements
  et dividendes, évalue les alertes — et écrit dans Supabase.
- **frontend/** : application Next.js 14 (App Router) qui lit **uniquement**
  Supabase (jamais le site BRVM directement).

## 2. Stack technique

| Couche | Techno |
|---|---|
| Scraper | Node ≥ 20, TypeScript (ESM), axios + tough-cookie (cookie jar), cheerio, zod, pino, @supabase/supabase-js |
| Base | Supabase PostgreSQL + Auth + RLS |
| Frontend | Next.js 14 (App Router), React 18, TypeScript, TailwindCSS, @supabase/ssr, Recharts |
| Tests | vitest (scraper) |

## 3. Structure des dossiers

```
brvm-analyst-pro/
├── CLAUDE.md, HANDOFF.md, README.md
├── docs/                       SCRAPER, SCORING, REPORTS, DEPLOYMENT, RECOVERY
├── supabase/migrations/        0001_init → 0006_dividends (SQL ordonné)
├── scraper/
│   ├── src/
│   │   ├── index.ts            CLI : daily | date | score | events | dividends | alerts
│   │   ├── config.ts           config zod (env), assertions de secrets
│   │   ├── logger.ts           pino (secrets masqués)
│   │   ├── client/             http (cookie jar), aspnet (VIEWSTATE), auth (login Forms)
│   │   ├── parsers/            table (mapping par en-tête), actions, obligations, indices
│   │   ├── scrapers/           activitesMarche (séance / date)
│   │   ├── scoring/            indicators, score (§9), runScoring
│   │   ├── events/             parser, classify, resolve, repository, mock, runEvents
│   │   ├── dividends/          extract, runDividends
│   │   ├── alerts/             evaluate (pur), channels (email/telegram/console), runAlerts
│   │   ├── persistence/        supabase (service_role), repository (upsert idempotent)
│   │   └── utils/              parseNumber, dates, retry, hash, validators
│   └── tests/                  parsers, scoring, alerts (+ fixture HTML)
└── frontend/
    ├── app/                    pages App Router + route handlers /api
    ├── components/             tables, charts (Recharts), cartes
    ├── lib/                    supabase/, indicators, eventStudy, narrative, reports, bonds, format, types
    └── middleware.ts           refresh session Supabase
```

## 4. Commandes dev / build

**Scraper** (`cd scraper`)
```bash
npm install
cp .env.example .env.local        # renseigner les secrets
npm run scrape:daily[:mock]        # collecte séance (mock = sans BDFIN)
npm run scrape:date -- 2025-05-20  # reprise d'une date
npm run score[:mock]               # signaux -> signals_daily
npm run events[:mock]              # ingestion événements
npm run dividends[:mock]           # ingestion dividendes
npm run alerts[:mock]              # évaluation alertes + notifications
npm test                           # vitest (32 tests)
npm run typecheck                  # tsc --noEmit
```

**Frontend** (`cd frontend`)
```bash
npm install
cp .env.example .env.local         # NEXT_PUBLIC_SUPABASE_URL / ANON_KEY
npm run dev                        # http://localhost:3000
npm run build && npm start
npm run typecheck
```

**Base** : appliquer `supabase/migrations/*.sql` dans l'ordre (Supabase CLI
`supabase db push` ou éditeur SQL).

## 5. Conventions de code

- **TypeScript strict** partout. ESM (imports avec extension `.js` côté scraper
  car `"type":"module"` + `moduleResolution: bundler`).
- **Logique pure et testable** isolée des I/O : indicateurs, scoring,
  event-study, bonds, évaluation d'alerte sont des fonctions pures avec tests.
- **Parsers robustes** : mapping des colonnes par **libellé d'en-tête normalisé**
  (deux passes : exact puis inclusion), jamais par index fixe.
- **Idempotence** : tous les upsert se font sur une clé naturelle
  (`code,date_marche` ; `dedupe_hash` pour events/dividends).
- **Nombres FR** : `utils/parseNumber.ts` gère espaces insécables, virgule
  décimale, %, FCFA. Toujours passer par lui.
- **UI** : thème dark finance (voir `tailwind.config.ts`), chiffres en classe
  `.tabular` (JetBrains Mono). Prose française. Pas de texte analytique inventé
  (toujours dérivé des métriques — voir `lib/narrative.ts`).
- **Sécurité** : la clé `service_role` n'est utilisée que par le scraper
  (backend). Le frontend utilise la clé **anon** soumise à la RLS.

## 6. Dépendances importantes

- `axios-cookiejar-support` + `tough-cookie` : indispensables pour conserver la
  session ASP.NET de BDFIN entre requêtes.
- `cheerio` : parsing HTML (scraper + parsers d'événements).
- `@supabase/ssr` : auth SSR côté frontend (client navigateur / serveur /
  middleware). Ne pas remplacer par l'ancien `auth-helpers`.
- `recharts` : tous les graphiques frontend.
- `zod` : validation de la config scraper.

## 7. Variables d'environnement

**scraper/.env.local** (voir `scraper/.env.example`)
- `BDFIN_BASE_URL`, `BDFIN_LOGIN_PATH`, `BDFIN_MARKET_PATH`
- `BDFIN_USERNAME`, `BDFIN_PASSWORD` (secrets)
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (secret serveur)
- `HTTP_*` (timeout, retries), `QUALITY_*`, `LOG_LEVEL`, `DRY_RUN`, `USE_MOCK`
- Notifications (optionnel) : `RESEND_API_KEY`, `ALERTS_EMAIL_FROM`,
  `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` — sans config, fallback console.

**frontend/.env.local** (voir `frontend/.env.example`)
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (clé anon **only**)

## 8. État actuel (au dernier passage)

Implémenté et vérifié (32 tests scraper verts ; tous les fichiers frontend
passent un contrôle syntaxique esbuild) :
- Scraper BDFIN (auth Forms, VIEWSTATE, retry, mock, scrape_runs, reprise par date).
- Migrations 0001→0006 (tables marché, référentiel, signaux, watchlist,
  portefeuille, alerts, events + pivot, report_snapshots, dividends,
  notifications_log) + vues matérialisées + RLS + cron.
- Scoring §9 explicable (sous-scores, confiance, neutralisation).
- Frontend : auth (login/signup + middleware), dashboard, marché actions
  (tableau, fiche instrument avec RSI/MACD/MA + détection, comparaison),
  signaux (explicabilité), watchlist/portefeuille (PRU, P&L latent, alertes),
  marché obligataire (YTM, duration, courbe des taux, comparatif dividendes),
  module rapports & événements (instrument/secteur/événement/marché journalier,
  event-study, texte analytique, export PDF via impression, rapports sauvegardés).
- Dividendes (ingestion mock + dérivation des communiqués, rendement dividende).
- Alertes (évaluation + notifications email/telegram/console + journal).

### Ajouts (passage 2026-06) — vérifiés (build Next + tsc verts, tests scraper)

- **Refonte UI complète « DeFi cyan »** : design system global (`tailwind.config.ts`
  + `app/globals.css`), tokens revalués (mêmes noms) — `bg`#030303, `surface`#0a1417,
  `accent`/`gold`/`info`=cyan #56D7FD, `up`#3fe18b, `down`#ff6b6b, texte #FCFCFC.
  Fonts via @import : Bespoke Serif (`font-display`) + Supreme (`font-sans`) +
  JetBrains Mono (`.tabular`). Kit réutilisable `@/components/ui/premium`
  (SectionHeader, PremiumPanel, MetricCard, SignalBadge, EmptyStatePremium, etc.).
  ~30 pages + shell refondus. (Historique des thèmes dans `docs/superpowers/specs/`.)
- **Routing** : `/` = **landing page publique** (`app/page.tsx`, composants
  `components/landing/taste/`), **`/dashboard`** = tableau de bord. Shell conditionnel
  (`components/ConditionalShell.tsx`) : `/`, `/login`, `/signup` en plein écran.
  Nav unique `lib/nav.ts` (sidebar desktop + `MobileNav` tiroir mobile).
- **Cours quasi temps réel (intraday)** : parser **brvm.org public**
  (`scraper/src/scrapers/brvmPublic.ts`, mapping par libellé) → upsert
  `brvm_actions_daily` **+ brvm_indices_daily** (indices BRVM-C/BRVM-30, veille
  dérivée de la variation). Commande `npm run intraday[:mock]` + workflow
  `.github/workflows/intraday.yml` (cron 15 min en séance). **Secrets repo requis :
  `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.**
- **Fondamentaux par famille comptable** (migration `0025`) : `famille_comptable`
  (banque/assurance/general) + `lignes_specifiques jsonb` sur income/balance.
  Extraction LLM (DeepSeek→Mistral) depuis les PDF de `publications` (pipeline
  `frontend/lib/import/full*`, route `/api/import-batch`, OCR Mistral en repli
  pour PDF scannés via `lib/import/ocr.ts`). Garde-fous stricts (magnitude, bilan
  équilibré, cohérence résultat/BPA). **Couverture : 44/48 sociétés** (4 sans
  publication source). PALC = `pdf-verified` (référence, jamais écrasé).
- **Diagnostic IA Premium** (migration `0024` `diagnostic_reports`, TTL 7j) :
  route streaming `/api/diagnostic/[code]` (cascade DeepSeek/Mistral/Grok via
  `lib/server/apiKeys`), métriques `lib/diagnostic/`, page `/premium/diagnostic/[code]`.
  Vérifié bout-en-bout (PALC). Réservé premium + super-admin `ebouak@gmail.com`.
- **Dashboard enrichi** : ticker permanent (actions+obligations), État du marché,
  graphiques hebdo indices (vraies bougies open=veille/close + tendance + RSI/MACD
  + sélecteur 1W/3W), Brief labellisé, composition portefeuille, signaux.
- **Export** : XLS (ExcelJS) + PDF (page `/print` + `window.print`) sur la fiche
  financials. Clés LLM stockées en table `api_keys` (lues via `resolveApiKey`).

### Ajouts (passage 2026-06-16) — Console admin, RBAC, billing, monitoring

Voir `docs/ADMIN_BILLING.md` pour le détail. Build Next vert, tsc vert, 244 tests
scraper verts.

- **Lot 1 — Admin & RBAC** (migration `0041_admin_billing_rbac.sql`, appliquée prod) :
  15 tables (plans/features, organizations, subscriptions, billing_transactions,
  admin_roles/permissions/role_permissions/user_roles, admin_audit_logs,
  scraper_sources/runs/run_steps/errors) + RLS + seed (3 plans, 5 rôles, 16
  permissions, `ebouak@gmail.com`=super_admin). RBAC serveur dans
  `lib/server/rbac.ts` (`requireAdmin`, `requirePermission(code)`, super_admin
  bypass). Console admin sous `/admin/*` avec layout dédié (`components/admin/AdminShell`).
- **Lot 2 — Pages admin données réelles** : `/admin/users` (profiles + KPIs),
  `/admin/subscriptions` (plan joint + email enrichi), `/admin/payments`
  (transactions + KPIs encaissement). Couche données isolée dans `lib/admin/`.
- **Lot 3 — Monitoring scraping** : module `scraper/src/monitoring/`
  (`buildRunRecord` pur + `withMonitoring` wrapper injectable + adaptateur
  Supabase). 6 commandes cron instrumentées (`intraday/daily/score/events/
  dividends/obligations`) → écrivent dans `scraper_runs`/`scraper_errors`
  (neutralisé en `--mock`, tolérant aux pannes, flag `--trigger=`). Dashboards
  `/admin/scraping` (KPIs 24h + runs + incidents) et `/admin/audit-logs`.
- **Lot 4 — Checkout + billing (provider-agnostic)** : abstraction
  `lib/billing/PaymentProvider` + provider `manual` (défaut, intention `pending`
  + confirmation admin). Pages `/account/plan` (souscription self-service) et
  `/account/billing` (historique, service-role filtré par user). Boutons
  Confirmer/Rejeter sur `/admin/payments` (`subscriptions.write`) →
  `activateSubscription` (txn `paid`, sub `active`, premium). Branchable
  CinetPay/PayDunya via `lib/billing/provider.ts` (env `PAYMENT_PROVIDER`).
- **Pricing** : page publique `/pricing` (3 plans, comparatif, FAQ) lue depuis
  `subscription_plans`.
- **Prérequis prod** : le projet **frontend Vercel** doit avoir
  `SUPABASE_SERVICE_ROLE_KEY` (présente — admin + billing l'utilisent server-side).

### Ajouts (passage 2026-07-20) — Liquidité v2

Spec `docs/superpowers/specs/2026-07-19-liquidite-v2-design.md`, plan
`docs/superpowers/plans/2026-07-19-liquidite-v2.md`. 397 tests scraper verts,
tsc + build frontend verts.

- **Moteur unique** `scraper/src/liquidity/` : `compute.ts` (score 0-100 en 4
  composantes — présence, activité en valeur, impact prix **Amihud**, spread ;
  ⚠️ correction 2026-12-23 : plus « parts égales » depuis liq-v3, pondérations
  0,10 / 0,35 / 0,45 / 0,10, voir `compute.ts`) et `flow.ts` (flux acheteur/vendeur par **tick rule** sur
  `brvm_intraday_snapshots`). Fonctions pures testées. `runLiquidity.ts` upsert
  `liquidity_daily` (migration `0111`, PK `code,date_marche`, RLS lecture
  publique). CLI `liquidity[:mock]`, job cron dans `.github/workflows/score.yml`.
- **Honnêteté** : score `null` sous 10 séances ; flux `null` sans snapshots ;
  fourchette `null` quand aucune source ne la donne → composante neutre.
  ⚠️ **CORRIGÉ le 2026-09-23** : cette ligne affirmait que « le carnet d'ordres
  n'étant pas publié par la BRVM, profondeur et coût d'exécution sont estimés ».
  **C'était faux.** La BRVM publie chaque séance un **Bulletin Officiel de la
  Cote** (PDF) dont une page donne, par valeur, les quantités résiduelles et les
  cours des DEUX côtés — voir la section « Carnet d'ordres » plus bas. L'impact
  prix (Amihud) reste, lui, calculé sur les échanges.
- **Unification** : la pénalité de liquidité du scoring §9 dérive désormais du
  score v2 (classe C/D uniquement) avec **fallback sur l'ancienne règle volume
  30 j** si `liquidity_daily` est absente — le scoring n'échoue jamais.
- **Frontend** : `lib/liquidity.ts` gagne `fromDailyRow` (+ types `LiquidityDailyRow`,
  `LiquidityScoreV2`) ; fiche action, conseiller et screener lisent la table avec
  fallback legacy ; `LiquidityCard` v2 (barre flux achat/vente, spread marché
  estimé, Amihud) ; page **`/liquidite`** (classement + méthodologie).

### Ajouts (passage 2026-07-21) — Academy P2 : examens & certificats

Spec `docs/superpowers/specs/2026-07-21-academy-examens-certificats-design.md`,
plan `docs/superpowers/plans/2026-07-21-academy-examens-certificats.md`. Build
frontend vert, exam.test.mjs vert.

- **Examen par niveau** (migration `0112`) : banque `academy_exam_questions`
  **jamais lisible** (RLS sans policy de lecture, assemblée serveur-only via
  service_role) ; `academy_exam_attempts` RLS owner ; `academy_certificates`
  exposé publiquement via la **vue `academy_certificates_public`** (colonnes
  `user_id`/`consent_at` masquées par grants de colonnes + policy `revoked=false`).
- **Moteur pur** `lib/academy/exam.ts` (`assembleExam`/`gradeExam`, PRNG seedé) :
  les bonnes réponses ne quittent jamais la base ; correction par **valeur**
  (le client renvoie l'ordre d'options vu). Seuil 70 %, tentatives illimitées,
  tirage aléatoire. Banque seedée par `scraper/scripts/seed-exam-bank.mjs`
  (qcm des leçons + inédits ; QCM historiques dans git `b7c3d9d`).
- **Routes** : `/api/academy/exam/[niveau]/start|submit` (gate `canAccess('formations')`
  + déblocage après leçons complétées), `/api/academy/certificate` (POST, exige
  consentement + examen réussi, écriture **service_role**), `PATCH .../[id]`
  (révocation service_role bornée à `user_id`).
- **Frontend** : page examen `/formations/academy/examen/[niveau]`, écran de
  génération (nom `profiles.display_name` + case de consentement), page publique
  `/certificat/[id]` (+ `opengraph-image` dynamique) ouverte dans le middleware,
  bouton « Ajouter à LinkedIn », entrée « Passer l'examen » sur le hub (100 %).
- **RGPD** : consentement horodaté (`consent_at`) ; export + delete couvrent
  désormais `academy_progress/notes/exam_attempts/certificates` (comble aussi un
  écart préexistant sur progress/notes). Certificat révocable.
- **P4 (hors scope)** : codes d'accès B2B.

### Ajouts (passage 2026-07-22) — Analyse hebdo des valeurs en vogue

Spec `docs/superpowers/specs/2026-07-22-analyse-hebdo-valeurs-design.md`, plan
`docs/superpowers/plans/2026-07-22-analyse-hebdo-valeurs.md`. 14 tests purs verts,
tsc + build frontend verts, 397 tests scraper sans régression.

- **Honnêteté** : tout dérive du réel (clôtures `brvm_actions_daily`, RSI/MACD
  calculés, niveaux via `computeLevels`). Aucun niveau ni chiffre saisi à la main.
- **Modules purs** `frontend/lib/hebdo/` : `levels.ts` (support/résistance/objectifs
  sur le canal 20 séances), `select.ts` (3-5 valeurs notables — variation, volume
  ≥ 2×, cassure, RSI — avec **au moins une baisse garantie**), `narrative.ts`
  (squelette déterministe + `assertNoForeignNumber`).
- **Garde-fou LLM** : `scraper/src/hebdo/polish.ts` reformule les liaisons via
  DeepSeek→Mistral mais **rejette toute sortie contenant un chiffre absent** de la
  whitelist → fallback squelette. Aucun chemin ne publie un texte non vérifié.
- **Worker** `scraper/src/hebdo/runHebdo.ts` (CLI `hebdo[:mock]`) : pagine
  PostgREST (plafond 1000 lignes), fige un **snapshot** `metrics` par valeur,
  **auto-publie** puis envoie une **alerte** (email/telegram) avec le lien.
  Cron `.github/workflows/hebdo.yml` samedi 06:00 UTC. Migration `0113`.
- **Duplication assumée** : `scraper/src/hebdo/pure/` copie les modules purs du
  frontend (deux paquets TS distincts, pas de module partagé). Toute correction
  est à reporter des deux côtés — commentaire en tête de chaque copie.
- **Frontend** : `/analyses/hebdo` (index) et `/analyses/hebdo/[date]` (graphe
  Recharts cours + RSI annoté des niveaux, narratif, lexique, disclaimer),
  `opengraph-image` + PNG haute-rés `/api/hebdo/[date]/image?code=`,
  admin `/admin/hebdo` (dépublier, `content.publish`). Nav : « Valeurs de la
  semaine » (à ne pas confondre avec `/weekly`, matières premières).

### Ajouts (passage 2026-09-03) — Vidéo de séance quotidienne

Voir `video/README.md`. Vérifié bout-en-bout en local sur la séance du 2026-09-02
(47 valeurs, 18/22/7, 2,55 Md) : génération, refus de publication, et absence de
secrets tous exercés.

- **Troisième worker `video/`** (paquet ESM distinct, playwright seul) —
  `genere.mjs` lit `brvm_actions_daily` + `brvm_indices_daily`, compose 7 scènes
  1080×1920 dans Chromium, synthétise la voix (`edge-tts`, `fr-FR-DeniseNeural`)
  et monte avec ffmpeg. **À ne pas confondre avec `remotion/`**, qui rend la
  vidéo décorative de fond de la landing.
- **Une seule lecture pour tout** : images, texte lu et légende publiée sont
  composés des **mêmes variables**. Régression à l'origine de cette règle : une
  version gardait l'audio figé pendant que les images suivaient la base, et la
  voix a annoncé 31 hausses quand l'écran en montrait 18.
- **Verrou de publiabilité** : `seance.json` porte 5 contrôles (`seance_recente`,
  `assez_de_valeurs`, `composite_present`, `capitaux_non_nuls`,
  `variations_non_plates`). `publie.mjs` **n'envoie rien** si l'un échoue — un
  cron publie sans relecture, mieux vaut un jour sans vidéo qu'un post faux.
- **Publication** `publie.mjs` : Facebook Graph `POST /{page}/videos` et TikTok
  Content Posting API. Le **jeton TikTok expire en 24 h** → échange du
  `refresh_token` à chaque exécution (et avertissement s'il est renouvelé).
  Défaut TikTok = `inbox` (brouillon), seul mode qui marche sans audit de l'app.
  Une plateforme non configurée est ignorée, jamais en échec.
- **Cron** `.github/workflows/video-seance.yml` — 18:00 UTC, lundi-vendredi.
  Artefact conservé 14 j **même si la publication échoue**. Secrets à créer :
  `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN`, `TIKTOK_CLIENT_KEY`,
  `TIKTOK_CLIENT_SECRET`, `TIKTOK_REFRESH_TOKEN`.
- **Landing** : `publie.mjs` héberge d'abord la vidéo dans le **bucket public
  `seance-video`** (`seance/<date>.mp4` + `.jpg` d'affiche + `derniere.json`),
  avant les réseaux — le site est servi même sans identifiants sociaux. L'URL
  **porte la date** : aucun cache ne peut montrer la vidéo d'hier sous les
  chiffres du jour. Côté site : `lib/landing/videoSeance.ts` (lecture anonyme,
  revalidation 300 s) + `components/landing/VideoSeance.tsx`, section placée
  après la cartographie. Elle **disparaît** sans vidéo publiée et affiche
  **« séance précédente »** si la vidéo n'est pas la dernière séance connue.
  Fichier servi depuis notre stockage : aucun lecteur tiers, la promesse
  « aucun traceur » tient. Transcription dépliable (la vidéo n'ayant pas de
  sous-titres, c'est le seul accès sans le son et le seul texte indexable).
- **Sans sous-titres** (demande explicite). À rouvrir si l'audience TikTok le
  justifie : la plupart des vues y démarrent sans son.

### Ajouts (passage 2026-09-08) — Telegram : canal public, alertes perso, agent

Migration `0129_telegram_alerts.sql` **à appliquer**. tsc frontend vert,
typecheck + **412 tests scraper verts**, `pairing.test.mjs` (6) vert après
extraction du module partagé.

- **Canal public** `@westbourse7` : `video/publie.mjs` y poste la vidéo en
  pièce jointe (`TELEGRAM_CANAL`). **Trois destinations Telegram distinctes, à
  ne jamais confondre** : `TELEGRAM_CHAT_ID` = conversation privée
  d'exploitation, `TELEGRAM_CANAL` = canal public,
  `notification_prefs.telegram_chat_id` = conversation d'un utilisateur.
- **DÉFAUT CORRIGÉ** : `scraper/src/alerts/channels.ts` envoyait TOUTE alerte
  Telegram vers l'unique `TELEGRAM_CHAT_ID` — celui de l'exploitant — alors que
  `/parametres/alertes` promettait « et Telegram si configuré ». `Notification`
  porte désormais `telegramChatId` ; **aucun repli** vers la conversation de
  l'exploitant (un repli silencieux reproduirait le défaut). Les messages
  d'exploitation posent `operateur: true` explicitement.
- **Preuve de possession, contrairement à WhatsApp** : `telegram_chat_id` n'est
  jamais saisi ; il vient de Telegram et n'est écrit que par le webhook après un
  code d'appairage valide. Là où `whatsapp_phone` reste déclaratif (0127),
  celui-ci est prouvé. Le composant `TelegramPrefs` ne l'écrit jamais.
- **Module partagé** `lib/pairingCodes.ts` : extrait de
  `whatsappAgent/pairing.ts` (qui le réexporte, appelants inchangés) — il n'a
  jamais rien eu de spécifique à un canal.
- **Agent** `lib/telegramAgent/` : réutilise **tels quels** `systemPrompt`
  (garde-fou « pas de conseil en investissement »), `watchlistContext` et
  `callAgentLlm` de whatsappAgent. Les dupliquer aurait créé deux garde-fous
  destinés à diverger. Consentement commun `agent_optin` — même agent, deux
  canaux. Quota : code `whatsapp_agent` conservé (mal nommé, mais en semer un
  autre refuserait tout le monde en silence).
- **Webhook** `/api/telegram/webhook` : secret partagé par en-tête
  (`TELEGRAM_WEBHOOK_SECRET`), comparé à **temps constant** — pas de HMAC comme
  Meta. Déduplication par `update_id`. **Ne traite que `chat.type === 'private'`** :
  sans ce filtre, le bot prendrait ses propres publications de canal pour des
  questions et répondrait devant tout le monde.
- ⚠️ **Telegram : long-polling OU webhook, jamais les deux.** Poser le webhook
  (`node telegram-init.mjs --webhook <url>`) désactive `getUpdates`, donc la
  découverte de `chat_id`. Les envois sortants n'en dépendent pas.
- **RGPD** : export et suppression couvrent `telegram_conversations` et
  `telegram_pairing_codes` ; purge 90 j / 1 j dans `purge_rgpd_retention()`. Le
  déliement efface le `chat_id`, pas seulement l'opt-in.
- **Reste à faire** : appliquer 0129, poser `TELEGRAM_WEBHOOK_SECRET` (Vercel
  `frontend` + `video/.env.local`) et `NEXT_PUBLIC_TELEGRAM_BOT`, déclarer le
  webhook, puis **tester la RLS des deux tables à la clé anon**.

### Ajouts (passage 2026-09-08) — Agent à outils, et audit des dividendes

417 tests scraper verts, tsc frontend vert, 17 tests purs frontend verts.

- **Agent outillé** (`lib/agent/outils.ts`) : 8 fonctions en **lecture seule** —
  `mon_portefeuille`, `mes_alertes`, `cours_valeur`, `historique_valeur`,
  `dividendes_valeur`, `actualites_valeur`, `liquidite_valeur`,
  `palmares_seance`. Le contexte n'est plus empilé dans le prompt avant de
  connaître la question. **Cela RENFORCE l'honnêteté** : chaque chiffre vient
  d'un retour de fonction, une donnée absente devient un `null` explicite.
  Élargir ce que l'agent voit n'élargit JAMAIS ce qu'il peut faire.
- `callAgentLlm(messages, outils?)` et `buildSystemPrompt({canal, outils})` :
  paramètres **facultatifs**, WhatsApp reste sur l'ancien comportement (non
  éprouvable ici). Les trois garde-fous sont une source unique, paramétrée par
  canal et non dupliquée. `MAX_TOURS = 3` borne la boucle d'outils.
- **AUDIT DIVIDENDES (2026-09-08) contre Sika Finance** — 123 points comparés,
  93 % concordants. Alignement établi : `exercice` = année Sika.
  **Sur 353 lignes, 179 étaient inexploitables** :
  + 90 avec `montant = exercice` (source `bdfin`, 28 codes, 1999-2015) ;
  + 68 à zéro (`sikafinance-societe`) ; 21 sans exercice ;
  + **8 mal attribuées** : TTLC portait les dividendes de TOTAL SENEGAL et
    BOABF ceux de BOA SENEGAL, 4 années sur 4 exactes.
- **Cause** : sikafinance **tronque ses libellés à 20 caractères**
  (« BANK OF AFRICA SENEG »), les alias curés attendaient les noms complets, et
  le repli flou tranchait au lieu de renoncer. Corrigé : motifs valides sur
  20 caractères, `TTLS` ajouté avant `TTLC`, et le flou **refuse désormais
  l'ambiguïté** (score ≥ 0,72 ET écart ≥ 0,12 avec le second) — un trou déclaré
  dans `unmatched` vaut mieux qu'une ligne fausse. Test de régression
  `tests/sikafinanceMatcher.test.ts`.
- **L'agent écarte à la lecture** les lignes non fiables : sans elles il
  annonçait « rendement 0 % » pour 13 actions sur 48.
- **Richbourse** (`richbourse.com/common/dividende/index`) : source plus propre
  — **codes BRVM natifs dans les liens** (pas de correspondance par nom, donc
  pas le bug ci-dessus) et **date de paiement**, absente à 100 % de la base.
  Année courante seulement. `src/dividends/richbourse.ts` (`parseRichbourse`
  pur + `fetchRichbourseDividends`), branché en **dernier** dans
  `runDividends` : le dédoublonnage intra-lot garde la dernière occurrence,
  donc Richbourse l'emporte sur la campagne en cours. Une ligne sans code
  exploitable est **ignorée, jamais devinée** (TRACTAFRIC, BOLLORE-AGL).
- **FAIT (2026-09-08)** : purge des 98 lignes fausses (353 → 263, exploitables
  49 % → 66 %, plus aucune ligne `montant = exercice`) ; import Richbourse
  exécuté en production — **18 premières dates de paiement** de la table, et
  15 montants arrondis par sikafinance remplacés par leur valeur exacte
  (écart maximal 0,48 FCFA, tous dans le même sens). ABJC ex.2025 tranché :
  **201,52 au 2026-09-30**, l'entier 202 était l'arrondi de sikafinance.
  Conséquence visible : `/calendrier` et `/dividendes/calendrier` affichent
  enfin des événements de paiement (5 dans les 90 jours), vérifiés à la clé
  anon. Cron `dividends.yml` (samedi 09:00 UTC) rafraîchit sans intervention.
- **Reste ouvert, délibérément** : 68 lignes à montant nul et 21 sans exercice
  ne sont **pas** supprimées — leur fausseté n'est pas prouvée, et elles sont
  déjà écartées à la lecture par `lib/agent/outils.ts`. Les supprimer sur une
  présomption détruirait de la donnée peut-être bonne.

### Ajouts (passage 2026-09-08) — Plage 52 semaines

- **Colonnes tenues, enfin.** `cours_haut_52s` / `cours_bas_52s` de
  `brvm_actions_daily` (migration `0018`) étaient lues par une douzaine de
  fichiers frontend et **jamais alimentées** : 0 ligne sur 48 640. La donnée
  n'est pas à collecter, elle se **calcule** depuis les clôtures déjà en base.
- **Module** `scraper/src/scrapers/range52.ts` : `calculerBornes()` pur (testé,
  7 cas) + `runRange52()`. Min/max des `cours_jour` sur 365 jours glissants,
  **écriture sur la seule dernière séance** (c'est `latestDaily` que le
  frontend lit). CLI `range52[:mock]`, job dans `.github/workflows/score.yml`
  (après `score`, 16:00 UTC — la clôture du jour doit être incluse).
- **Seuil `MIN_SEANCES = 20`** : sous 20 séances cotées, **aucune borne**. Sur
  un marché étroit, annoncer un « plus-bas 52 semaines » tiré de trois points
  serait une affirmation sans fondement. Zéros et nuls écartés — un zéro en
  base est un trou de collecte, pas un cours.
- **Pagination obligatoire** (~12 000 lignes) : PostgREST tronque à 1000 **en
  silence**, ce qui aurait produit des bornes fausses et plausibles.
- **Frontend** : `components/financials/WeekRange52.tsx` refondu en **tube
  gradué** (rail, dégradé bas→haut ancré au rail, repère de niveau, `role="meter"`,
  `motion-reduce`). Le dégradé encode la **position**, pas un verdict : un titre
  au plus-haut peut être une dynamique comme une survalorisation. Jetons du
  design system (les `bg-gray-700` / `bg-green-400` bruts ont disparu).
- **Vérifié en production** : 47/47 valeurs, cours du jour toujours dans
  `[bas ; haut]`, 0 incohérence.

### Ajouts (passage 2026-09-14) — Dossier valeur : rapport A4, prose polie, PDF par lot

tsc frontend vert, 33 tests purs verts (`lib/dossier/*.test.mjs` +
`lib/fundamentals.analyse.test.mjs`), 47/47 PDF imprimés en local à 7 pages
chacun, mur vérifié dans les quatre cas (sans en-tête 307, bon secret 200,
mauvais secret 307, autre route avec le bon secret 307).

- **Page `/rapports/dossier/[code]`** : 12 panneaux sur 7 feuilles A4, rendu
  serveur, SVG pur (Recharts est client-only et peut sortir vide à
  l'impression). Feuille CSS propre `.dv`, claire d'origine : le bloc
  `@media print` global blanchit des pages sombres, celle-ci n'a rien à
  défaire. Entrées : ligne de portefeuille (📄 page, ⬇ PDF) et fiche action.
- **PILOTÉ PAR LA DONNÉE, PAS PAR LA PROSE.** `lib/dossier/build.ts` lit ou
  calcule chaque chiffre ; `narratif.ts` dérive forces et vigilances
  (déterministe, chaque ligne porte son chiffre ET un `fait` sans chiffre) ;
  `prose.ts` assemble un squelette **sans aucun nombre par construction**
  (sauf l'année d'exercice et les renvois de panneaux). Les lacunes sont
  déclarées au panneau 12, jamais laissées en blanc.
- **Prose polie** (`/api/cron/dossier-polish?code=`, bearer `CRON_SECRET`,
  jamais en query string) : DeepSeek→Mistral reformule le squelette ;
  `validerProse` rejette tout chiffre hors liste blanche, toute causalité,
  tout titre modifié. Rangée dans `dossier_narratifs` (migration `0131`,
  lecture publique, écriture service_role) avec l'**empreinte** du squelette.
  À la lecture, la page revalide ET compare l'empreinte : une prose issue d'un
  squelette qui a changé (une force apparue, un risque disparu) est écartée.
  **Pourquoi sans chiffre** : une prose chiffrée le samedi serait contredite
  dès lundi par les panneaux vivants, et le garde-fou l'écarterait à raison —
  visible un jour sur sept. Les chiffres vivent dans les panneaux.
- **PDF par lot** (`video/dossiers.mjs`, cron `dossier.yml` samedi 11:00 UTC
  après `dividends.yml`) : Chromium imprime la page VIVANTE — une seule source
  de mise en page. Un dossier ne dépend que du code : **≤ 48 PDF par passage,
  jamais utilisateurs × lignes**. Bucket privé `dossiers` (`<CODE>/<date>.pdf`
  + `<CODE>/dernier.pdf`), servi par `/api/dossier/[code]/pdf` après contrôle
  de session, en URL signée 10 min.
- **Le worker n'a pas de session** : il présente `DOSSIER_RENDER_SECRET` dans
  l'en-tête `x-dossier-render`, que `lib/supabase/middleware.ts` accepte pour
  le SEUL préfixe `/rapports/dossier/` (comparaison à temps constant écrite à
  la main — `node:crypto` n'existe pas en Edge ; secret < 32 caractères refusé).
  Rayon d'exposition si le secret fuit : un rapport de données de marché,
  aucune donnée utilisateur.
- **Verrous du worker** : 7 feuilles exactement, PDF > 30 ko, et sous média
  print `scrollHeight ≤ clientHeight` sur chaque feuille — les feuilles ont une
  **hauteur fixe** de 297 mm à l'impression (297 mm = 1122,5 px ; une feuille
  mesurée à 1123 débordait d'un demi-pixel et ouvrait une page fantôme : NEIC
  sortait en 9 pages). Un débordement fait échouer le code, jamais un rognage
  silencieux. Le splash d'intro (`fixed`, 1 s) recouvrait chaque page :
  `[data-splash]` masqué en print + drapeau `ws_splash_seen` posé par le worker.
- **Corrections vues en chemin** : `litNotation` comptait deux fois la
  notation courante (`history[0]` la contient déjà) ; `fmtFcfa` laissait un
  point décimal sur la branche « M » ; `CookieBanner` sans `print:hidden`
  s'imprimait sur chaque page de tous les exports.
- **FAIT (2026-09-14)** : `0131` appliquée, `DOSSIER_RENDER_SECRET` posé sur
  Vercel et GitHub, `CRON_SECRET` réaligné (il avait divergé), lot complet
  exécuté — **47 proses polies et 47 PDF rangés**, avis de sécurité : aucun
  nouveau. Le cron tourne seul depuis.

### Ajouts (passage 2026-09-15) — Envoi hebdomadaire des dossiers aux porteurs

Spec `docs/superpowers/specs/2026-09-15-envoi-dossiers-design.md`, plan
`docs/superpowers/plans/2026-09-15-envoi-dossiers.md`. 3e étape de
`dossier.yml`, après l'impression.

- **Consentement distinct** (migration `0132`, **à appliquer**) :
  `notification_prefs.dossiers_email` / `dossiers_telegram` /
  `dossiers_optin_at`, cases décochées par défaut, UI `DossiersPrefs` dans
  `/parametres/alertes`. La case Telegram reste inerte tant que la
  conversation n'est pas appairée. Le composant n'écrit JAMAIS
  `telegram_chat_id` — seul le webhook le pose. WhatsApp EXCLU (numéro
  déclaratif, voir la précondition d'appairage plus bas).
- **Journal idempotent** `dossier_envois` (PK `user_id, semaine, canal`, RLS
  lecture owner, écriture service_role, rétention 90 j dans
  `purge_rgpd_retention`). Un couple déjà `envoye` cette semaine est sauté :
  **relancer le workflow à la main ne renvoie rien à personne.**
- **Modules purs testés** `scraper/src/dossiers/` : `selection.ts` (7 tests —
  fraîcheur 3 j, tri par valorisation, plafond 12 pièces jointes) et
  `message.ts` (7 tests). **AUCUN CHIFFRE dans le corps du message**, hors
  dates : les chiffres vivent dans les PDF où ils ont été vérifiés ; en
  remettre créerait une seconde source à tenir juste. Un test échoue à la
  moindre valeur numérique réintroduite.
- **Verrou de fraîcheur** : un PDF de plus de 3 jours n'est pas envoyé, il est
  **écarté ET NOMMÉ** dans le message. Un dossier périmé livré en silence est
  pire qu'un dossier absent.
- **Canaux** (`alerts/channels.ts`, 8 tests) : `Notification.attachments`
  (base64 encodé côté canal) et `sendTelegramDocument` en multipart. Même
  règle que `sendTelegram` : destinataire explicite, **aucun repli** vers la
  conversation de l'exploitant. L'URL portant le jeton du bot, seule la
  `description` de Telegram est relayée en cas d'échec.
- **Portefeuille vide → AUCUN message**, seulement une trace `vide`. Un canal
  demandé mais inutilisable (pas d'adresse, pas d'appairage) est ignoré : ce
  n'est pas un échec d'envoi.
- **Un lancement manuel ciblé (`inputs.codes`) réimprime sans envoyer** : on
  n'écrit pas à un client parce qu'on a relancé un PDF.
- **RGPD** : `dossier_envois` ajoutée à `/api/account/export` ; suppression
  couverte par la cascade `auth.users`.
- **FAIT (2026-09-17)** : `0132` appliquée ; RLS vérifiée (lecture anonyme `[]`,
  écriture `42501`, `purge_rgpd_retention` en anonyme `permission denied`,
  0 avis de sécurité) ; **premier envoi réel réussi** vers `ebouak@gmail.com`
  — `comptes 1 · envoyés 1 · échecs 0`, 4 PDF en pièces jointes, **réception
  confirmée**. L'idempotence est armée : relancer ne renvoie rien
  (`sautés` passerait à 1).

### Ajouts (passage 2026-09-16/17) — Landing : mouvement, récit, preuve

Audit complet en 12 axes. Trois commits en production, chacun vérifié dans le
HTML servi (et non déduit — voir la leçon en §9).

- **Hero animé** (`heroTerminal.css`) : le terminal s'initialise au chargement,
  **CSS pur, zéro JavaScript**. Un composant client posant une classe au
  montage aurait fait clignoter (visible → masqué → fondu), le HTML étant déjà
  rendu à l'état final. La colonne de discours n'est PAS animée : le `H1` est
  l'élément LCP (mesuré). `pathLength="1"` évite de mesurer la courbe en JS, et
  l'état de repos vaut `dashoffset: 0` — tracé entier si rien ne s'anime.
  **Coût LCP mesuré : −84 ms** (7 exécutions, Pixel 7, 4G bridée, CPU ×4, en
  n'éteignant QUE les classes `.ht-*`), c'est-à-dire rien. CLS 0,0001.
- **Récit remonté** : « De la donnée à la décision » passe de la 16ᵉ à la 5ᵉ
  place. Placé AVANT le tarif sans le déplacer — la décision documentée de
  montrer le prix tôt reste intacte.
- **Preuve de la donnée** (`PreuveDonnee.tsx`) : source → chiffre → horodatage
  sur un chiffre RÉEL. Réutilise `v_fraicheur_cours` (migration 0122), déjà
  employée par `/dashboard` et la fiche action mais absente de la landing.
  `computeFreshness` est calculé AU RENDU, pas dans `getData` (caché 5 min) :
  un âge figé serait faux dès la seconde visite.
- **Légendes A–F et BUY/HOLD/SELL** au point de contact — ils étaient affichés
  partout, définis nulle part.
- **Révélation au défilement** (`revelation.css`) : `animation-timeline: view()`
  sous `@supports`, donc aucun IntersectionObserver. Là où le support manque
  (Safari, Firefox), la règle n'existe pas et l'élément reste PLEINEMENT
  VISIBLE — jamais de contenu garé à `opacity: 0`.
- **FUSION ANNULÉE, et pourquoi** : `RatingSpotlight` avait été fusionné dans
  « Comprendre une action ». **C'était faux.** `featured`/`fundamentals`
  viennent de `candidat` (la plus ÉCHANGÉE) ; `spotlightSignal` de
  `order('score_total' desc)` (la mieux NOTÉE) — en production SNTS contre
  SHEC. Sous un titre annonçant une société, le sous-bloc en montrait une
  autre. Et les trois composants rendent `null` sur des conditions
  INDÉPENDANTES : sans cotation échangée, RatingSpotlight restait seul, `h3`
  orphelin. **Ne pas refusionner** sans lui passer le signal de `featured`, ce
  qui suppose de charger ses sous-scores (`inputs`), absents du select de
  `sigByCode`.

### Ajouts (passage 2026-09-17/18) — Remédiation de l'audit : soft-404, sécurité, dépendances

Audit complet en 5 phases (`AUDIT_REPORT.md`, plan `PLAN_REMEDIATION.md`).

- **SOFT-404, cause prouvée dans les deux sens.** Toute route publique absente
  (`/societes/ZZZZ`…) répondait **200**. Cause : `app/loading.tsx` à la RACINE.
  Une frontière Suspense fait diffuser la réponse en flux, donc le statut 200
  part avant que la page n'appelle `notFound()`. Retirer ce fichier rend le 404 ;
  en ajouter un à une app Next 14.2.35 VIERGE casse le sien. Vingt autres pistes
  ont été mesurées et écartées, dont **le middleware, innocent**.
  ⚠️ **RÈGLE : aucun `loading.tsx` au-dessus d'une route pouvant appeler
  `notFound()`.** Le squelette vit dans `components/ui/LoadingSkeleton.tsx` et
  n'est posé que segment par segment (`e2e/not-found.spec.ts` protège la règle
  en testant le STATUT, pas l'apparence). PR #16, `4fc8caa`, validée en
  production 8/8.
- **Mesurer le rendu, pas le HTML brut.** Le texte de `not-found.tsx` figure
  dans la charge RSC de TOUTES les pages : un grep sur le HTML signale une 404
  partout. Vérifier `innerText` dans un navigateur.
- **INCIDENT DU 2026-09-18 — la clé `service_role` de l'historique était
  VALIDE.** Présente dans l'historique PUBLIC depuis le commit initial (émise
  le 25/05), retirée des fichiers en `78c27ab`/`73455cc`. Ce dernier commit
  affirmait « déjà rotée côté Supabase » : **c'était faux**, et l'audit du
  17/09 l'avait repris sans test. Mesuré le 18/09 : la clé exposée lisait
  `profiles` sans RLS, et c'était **celle de production**. Accès complet à la
  base ouvert au public pendant environ 4 mois ; aucune trace d'altération dans
  les tables d'administration et de facturation, mais **une lecture ne laisse
  aucune trace** — l'extraction ne peut pas être exclue (point RGPD à trancher
  par le responsable de traitement).
  **Résolu le jour même, sans interruption** : passage aux nouvelles clés
  `sb_publishable_` / `sb_secret_` (GitHub, Vercel Production + Preview,
  `.env.local`), vérification de chaque consommateur, puis **désactivation des
  clés héritées** dans Supabase. La clé exposée renvoie désormais 401
  « Legacy API keys are disabled » (10 essais sur 10). Alerte GitHub #1 close
  en « revoked » avec la preuve. La clé Resend, elle, était bien morte (401).
  ⚠️ **Leçon : une clé n'est révoquée que si un TEST le prouve** — jamais sur
  la foi d'un message de commit, d'une doc ou d'un rapport.
  **RECHUTE DU 2026-11-03** (signalée par un chercheur externe) : désactiver les
  « legacy API keys » ne révoquait PAS l'ancien **secret de signature HS256**,
  resté dans « Previously used keys ». La base refusait la clé exposée, mais le
  **stockage** l'acceptait : liste des buckets et lecture d'un fichier privé
  (`dossiers/…pdf`) → 200. Le test du 18/09 n'avait porté que sur `/rest/v1`.
  Résolu le jour même : secret HS256 révoqué (Settings → JWT Keys, la clé ECC
  signe les sessions depuis 5 mois). Revérifié : base, auth admin, stockage
  (liste, lecture, vidéos Academy) → 401/403 ; clés `sb_` et site intacts.
  ⚠️ **Tester une clé exposée sur TOUS les services** (`/rest/v1`,
  `/auth/v1/admin`, `/storage/v1/bucket`, lecture d'un objet privé), et laisser
  un délai de propagation avant de conclure (une lecture a répondu 200 juste
  après la révocation, puis 401).
- **Deux pièges des nouvelles clés, mesurés pendant la bascule :**
  + en-têtes INCOMPATIBLES entre familles : clé héritée = `apikey` +
    `Authorization: Bearer` (apikey seul retombe au rôle anonyme) ; clé
    `sb_` = `apikey` SEUL (en Bearer : « Invalid JWT »). Tout `fetch` brut
    passe par `video/supabaseEntetes.mjs` ; supabase-js gère les deux ;
  + une clé `sb_secret_` est REFUSÉE (401 « Forbidden use of secret API key
    in browser ») si le User-Agent ressemble à un navigateur — dont celui de
    PowerShell 5.1 (`Mozilla/5.0…`). Toujours fixer un User-Agent explicite.
- **Historique git : pas de réécriture.** La clé qu'il contient est désormais
  inerte ; réécrire casserait clones et forks pour un gain nul.
- **Détection de secrets et blocage au push ACTIVÉS le 2026-09-18.** Ils
  étaient désactivés au niveau du dépôt, contrairement à ce que laissait
  croire `73455cc` (l'alerte venait du réglage du compte utilisateur).
- **MONTÉE FAITE LE 2026-11-11 : Next 15.5.29 + React 19.2** (branche `chore/next-15-5`). Les
  réserves ci-dessous (AVIF, `remotePatterns`, serveur de dev Windows) visaient 14.x ;
  15.5.29 ≥ 15.5.24 porte les correctifs. `params`/`searchParams`/`cookies()` sont
  asynchrones ; `lib/supabase/server.ts` attend `cookies()` dans getAll/setAll.
- **NEXT 14 NE REÇOIT PLUS DE CORRECTIFS.** 14.2.35 est la dernière 14.x ; les
  correctifs de sécurité sont reportés sur la **15.5** (≥ 15.5.24) et la 16.
  Deux avis CRITIQUES d'exécution de code à distance la visent :
  + CVE-2026-75604 — serveurs hébergés sous **Windows**. Vercel tourne sous
    Linux : production non concernée. **Le serveur de dev local l'est** : `next
    dev` écoute par défaut sur `0.0.0.0`, donc sur le réseau local.
  + GHSA-2xp9-vwfh-vxw4 — `libheif` via `sharp`, quand l'optimiseur traite un
    **AVIF**. Non exploitable aujourd'hui : aucun AVIF dans `public/`, aucun
    `images.remotePatterns`. ⚠️ **Ne PAS ajouter d'image AVIF, de
    `remotePatterns` ni de `formats: ['image/avif']` tant que Next n'est pas
    ≥ 15.5.24** — chacun de ces gestes rouvre la faille.
  Plusieurs avis HAUTS de déni de service (Server Components, Server Actions)
  s'appliquent, eux, et n'ont aucun correctif en 14.x : la montée en 15.5 est
  à planifier comme un chantier à part entière.
- **`postcss` embarqué par Next (8.4.31) : override NON appliqué.** Il ne
  traite que notre propre CSS au build ; les avis exigent un CSS fourni par un
  attaquant. Risque de casser le build > gain.
- **`npm audit fix` passé au lockfile seul** (`--package-lock-only`, pour ne
  pas tenter d'installer `canvas` sur Windows). Gain réel : `sanitize-html`
  2.17.5 → 2.17.7 — 17 charges XSS testées, aucune ne survit, sortie
  identique à l'ancienne version. `tar` (via `canvas`, optionnel, tiré par
  `pdfjs-dist`) reste vulnérable : n'intervient qu'à l'installation.
- **`scraper/` : avis hauts traités (2026-11-03, PR #150), 15 → 1.** `xlsx`
  vient du CDN officiel SheetJS (0.20.3, npm n'a plus de correctif) — vérifié
  en réel sur la Pink Sheet (2 740 lignes, 1960 → 2026-10). `puppeteer`
  remplacé par `puppeteer-core` 25 : on ne fait que `connect` à un navigateur
  distant, aucun Chromium à télécharger, ce qui retire toute la chaîne
  vulnérable (Node ≥ 22.12 exigé — tous les workflows sont en Node 22).
  `undici`, `follow-redirects`, `ip-address`, `js-yaml` corrigés par
  `npm audit fix`. Reste `zod` 3 (correctif en 4.6.6, majeure) : l'avis porte
  sur la validation de collections démesurées, or zod ne valide que notre
  propre configuration — non exploitable, migration sans urgence.
  La vérification TLS est **active** depuis `c1e263d` (2026-09-18) :
  `NODE_TLS_REJECT_UNAUTHORIZED=0` n'est plus posé nulle part, et
  `polyfills.ts` avertit si l'environnement le pose. Un hôte au certificat
  cassé se règle par `NODE_EXTRA_CA_CERTS`, jamais par le drapeau global.

### Agent WhatsApp — PRÉCONDITION avant de lui donner les outils (2026-09-08)

L'agent WhatsApp appelle encore `callAgentLlm(messages)` sans outils, là où
Telegram passe `{definitions: OUTILS, executer}`. **Ce n'est pas un oubli à
corriger d'un paramètre.**

`lib/whatsappAgent/handleMessage.ts` identifie l'utilisateur par le numéro
**déclaré** dans les paramètres : aucun OTP ne prouve la possession (le code le
dit lui-même). Si un compte saisit — par faute de frappe ou volontairement — le
numéro d'un tiers, c'est ce tiers qui, en écrivant au bot, reçoit les données de
l'autre. Aujourd'hui cela expose une watchlist ; **avec les outils, ce serait le
portefeuille, les positions et les alertes**. Telegram n'a pas ce problème : son
`chat_id` vient de Telegram et n'est écrit qu'après un code d'appairage.

Ordre imposé : **appairage d'abord, outils ensuite.** Le module de codes est
déjà partagé (`lib/pairingCodes.ts`, extrait précisément parce qu'il n'a rien
de spécifique à un canal).

Rien ne presse : au 2026-09-08 le canal est **dormant** — `whatsapp_conversations`
est vide et aucun identifiant Meta n'est configuré.

### Ajouts (passage 2026-09-08) — Flottant et volume moyen 30 j

- **`flottant` et `vol_moyen_30j` (0/335 depuis la migration `0020`) sont
  remplis** : 47 actions sur 48 (SVOC n'a pas de page richbourse — même trou
  que ses fondamentaux). Le module `runDetails` existait et écrivait déjà ces
  colonnes ; il prenait **403 sur chaque appel** (chaîne d'agent périmée) et
  n'était **planifié dans aucun workflow**.
- **Ce que cela change, honnêtement.** `flottant` est affiché sur la fiche
  action (« Titres flottant ») : gain réel. `vol_moyen_30j` **n'a aucun
  consommateur** — la fiche action calcule déjà sa propre moyenne sur nos
  20 dernières séances, et le repli de liquidité du scoring lit
  `avg_volume_30d` de `mv_signal_inputs`, une autre colonne. La remplir l'a
  rendue juste plutôt que vide ; **ne pas l'afficher à côté de la moyenne 20 j
  calculée** — deux moyennes de volume voisines, dont une tierce et en retard
  d'une séance, tromperaient plus qu'elles n'informeraient.
- **`src/client/richbourseAgent.ts`** : la chaîne d'agent et sa justification
  déontologique (robots.txt de richbourse, `/common/mouvements/` et
  `/common/dividende/` hors Disallow) vivaient en double, et une seule copie
  était juste. Constante partagée désormais.
- **PREUVE DE SÉANCE plutôt que date devinée.** La page ne porte aucune date de
  séance exploitable ; l'ancien code se rabattait **silencieusement** sur
  « aujourd'hui » — un dimanche, l'update ne visait aucune ligne et le journal
  annonçait un succès. `runDetails` s'ancre maintenant sur la dernière séance
  **de notre base**, et n'écrit `ouverture`/`plus_haut`/`plus_bas` que si la
  clôture de richbourse **égale notre `cours_jour`**.
- **Ce garde-fou a servi immédiatement** : au 2026-09-08, richbourse avait une
  séance de retard sur **39 valeurs sur 47** (SNTS 38 700 contre 39 200, NTLC
  18 000 contre 16 900). Sans lui, les extrêmes d'hier auraient été collés sous
  la clôture d'aujourd'hui — et auraient **écrasé** les valeurs correctes que
  `cotations` (daily.yml, sikafinance) écrit déjà. Ces colonnes n'étaient donc
  pas vides, contrairement à `flottant`/`vol_moyen_30j`.
- **Tests** (`tests/richbourseDetails.test.ts`, 7) sur le balisage réel, dont le
  piège de la cellule de libellé « Volume moyen » qui contient une infobulle
  entière : une égalité stricte la manquerait sans rien faire échouer.
- **Cron** : job `details` ajouté à `dividends.yml` (samedi 09:00 UTC) — même
  source, même jour, pour ne pas multiplier les visites chez un tiers.
  Hebdomadaire car le flottant ne bouge qu'aux opérations sur titres.

### Ajouts (passage 2026-09-23) — Carnet d'ordres : la BRVM le publie

Migrations `0138` (carnet) et `0139` (source de la fourchette), appliquées.
14 tests de parsing + 17 tests de liquidité, 505 tests scraper sans régression.

- **LA BRVM PUBLIE SON CARNET D'ORDRES.** Le **Bulletin Officiel de la Cote**
  (`brvm.org/fr/bulletins-officiels-de-la-cote/0`, un PDF par séance) porte une
  page « MARCHE DES ACTIONS » donnant, par valeur : quantité résiduelle à
  l'achat, cours achat / vente, quantité résiduelle à la vente, cours de
  référence. Le spike de juillet 2026 avait conclu l'inverse **en n'interrogeant
  que des pages HTML de cotation** (Richbourse, brvm.org/cours-actions,
  sikafinance) — jamais les publications de l'institution. ⚠️ **Leçon
  générale** : avant de conclure qu'une donnée n'existe pas, regarder ce que le
  PRODUCTEUR de la donnée publie en propre.
- **Collecte** : `scraper/src/carnet/` — `parse.ts` (pur, testé sur une fixture
  du bulletin réel), `fetch.ts`, `runCarnet.ts`. CLI `carnet [AAAA-MM-JJ]`,
  cron `.github/workflows/carnet.yml` (19:00 UTC et 07:30 UTC le lendemain :
  le bulletin paraît parfois seulement le jour suivant). Idempotent : une séance
  déjà en base est sautée. Le workflow **relit la base** et échoue si le carnet
  est vide — un run vert ne prouve rien.
- **Deux pièges du PDF, tous deux capables de passer inaperçus.** (1) Les
  colonnes ne se lisent PAS par index : le séparateur « / » tombe tantôt dans la
  ligne, tantôt sur une ligne à lui seul, et une valeur sans acheteur décale
  tout le reste — d'où un découpage par POSITION horizontale. (2) Deux
  conventions de nombres cohabitent dans le même tableau : « 12 790 » (espaces)
  et « 3,955 » qui vaut **3 955 francs**. Lire cette virgule comme un décimal
  diviserait le cours par mille, sans que rien ne le signale à l'écran.
- **Un ordre « au marché » n'a pas de cours.** Le spread vaut alors `null`, et
  une fourchette croisée est refusée aussi : elle trahirait une lecture fautive.
- **La fourchette réelle remplace l'estimateur de Roll** dans
  `liquidity/compute.ts` (paramètre optionnel ; Roll reste en repli et reste
  stocké à côté, pour pouvoir comparer l'estimation au fait). `liquidity_daily`
  gagne `spread_pct` et `spread_source` (`carnet` | `roll`) : l'interface
  n'affiche le « ≈ » que sur une estimation.
- **Effet mesuré, avant/après sur 48 valeurs** : fourchette renseignée **26 → 47**,
  médiane des scores 58,0 → 58,5 (donc pas d'inflation générale), un seul
  changement de classe (ONTBF B→C). Roll **surestimait** le coût (SNTS 1,41 %
  estimé contre 0,01 % réel ; STBC 3,37 contre 0,23) mais le **sous-estimait**
  ailleurs (FTSC 42→37, fourchette réelle 6,08 % ; BOAS 83→78). Seule SVOC
  reste sans fourchette. Bornes SPREAD_GOOD/BAD inchangées : les déplacer en
  même temps qu'on change de source aurait rendu l'avant/après illisible.
- **Profondeur : 11 séances seulement.** Le site n'expose qu'une dizaine de
  bulletins ; les URL anciennes existent mais leur suffixe varie (`_2` marche en
  juin, échoue en mars), donc une reprise profonde exigerait des milliers de
  requêtes dont beaucoup en 404 sur le serveur d'une institution publique —
  disproportionné. Le cron accumule à partir de maintenant.
- **Affichage** : `components/CarnetOrdres.tsx` sur la fiche société. La date de
  séance est écrite en toutes lettres (le bulletin paraît APRÈS la clôture : ces
  quantités ne sont pas l'état du marché à cet instant), le texte précise que
  seule la meilleure limite de chaque côté est publiée — ce n'est donc **pas la
  profondeur complète** — et la barre encode le rapport entre les deux côtés
  sans porter de verdict : un déséquilibre n'est pas un signal d'achat.

### Ajouts (passage 2026-09-24) — BBGC : une admission à la cote fait tomber la séance

Migration `0140_bbgc_bridge_bank.sql` **à appliquer**. tsc scraper + frontend verts,
**528 tests scraper verts** (14 nouveaux), build frontend inchangé.

- **LA PANNE.** `brvm_actions_daily.code` référence `brvm_instruments(code)`. Le
  24/09/2026 à 09:15 UTC, l'admission de **BBGC — Bridge Bank Group Côte d'Ivoire**
  (48e valeur, OPV de 10 M d'actions à 6 750 FCFA souscrite à 142 %) a fait violer
  cette clé étrangère. Comme `upsertActions` envoie le lot **en une seule requête**,
  UN code inconnu a rejeté **les 47 autres lignes** : 25 runs perdus, toute la
  séance sans cours intraday. `runIntraday` n'appelait que `ensureIndexInstruments`
  et portait le commentaire « Les instruments d'actions existent déjà ; pas besoin
  de les réécrire ici » — vrai pendant des mois, faux en une matinée.
- **Correctif structurel** : `ensureActionInstruments` (persistence/repository.ts)
  crée les actions manquantes **et elles seules**, en `ignoreDuplicates` sur un lot
  pré-filtré — une ligne existante n'est JAMAIS réécrite, sinon on écraserait
  secteur/pays du scrape quotidien (« secteur Inconnu »). Deux garde-fous, parce
  qu'une création automatique dans un cron non surveillé peut polluer le
  référentiel : un code doit être **3 à 5 majuscules** avec une désignation non
  vide, et **au plus 3 codes inédits par passage** — au-delà c'est le balisage de
  brvm.org qui a bougé, pas le marché qui a ouvert dix sociétés, et on refuse
  d'écrire. 14 tests.
- **La machine prouve, l'humain cure.** Le scraper ne reprend que la désignation
  publiée par brvm.org. Secteur, pays et famille comptable **restent nuls** : ils
  ne figurent pas sur la page des cours, les deviner produirait un fait faux.
  `runSecteurs` journalise déjà les actions sans secteur mappé — trou déclaré,
  comblé par la migration de curation.
- **OÙ ENREGISTRER UNE NOUVELLE VALEUR** (les huit registres, tous à 47 avant BBGC) :
  migration de curation dans `supabase/migrations/` · `scraper/src/refdata/runSecteurs.ts`
  (`SECTEURS`) · `scraper/src/notations/runNotations.ts` (`BRVM_CODES`) ·
  `scraper/src/dividends/sikafinance.ts` (alias curé) · `frontend/lib/brvmSectors.json` ·
  `frontend/lib/financials/sectors.ts` (`FAMILLE_PAR_CODE`) ·
  `frontend/app/notations/page.tsx` (`COMPANIES`) · `frontend/public/logos/` +
  `frontend/lib/brvmLogos.json`.
- **« Les 47 sociétés » était écrit en dur à sept endroits** et tous sont devenus
  faux le même matin. Désormais `NB_SOCIETES_COTEES` (`frontend/lib/universe.ts`),
  **dérivé** de `brvmSectors.json`. L'un des sept n'était pas qu'un libellé :
  `/dashboard` plafonnait ses sparklines à `10 * 47` lignes et aurait tronqué la
  48e valeur **en silence** — il lit maintenant le nombre réel de valeurs de la
  séance. ⚠️ **Un compte d'univers ne se saisit pas, il se dérive.**
- **Alias dividendes posé d'avance** : `/bridge bank group/` → BBGC. Sikafinance
  tronque à 20 caractères (« BRIDGE BANK GROUP CO ») ; le motif y survit. Le repli
  flou aurait peut-être suffi, mais c'est lui qui a mal attribué quatre exercices
  en 2026.
- **Lacunes assumées, à combler à la main** : pas de **logo** BBGC (dégradation
  propre — `ActionsTable` affiche les deux premières lettres), pas d'**identifiant
  portail** dans `runPublicationsBrowser.ts` (il ne s'invente pas), et **aucun
  fondamental** tant qu'aucune publication n'est en base (BICB, BOAB et CABC,
  citées ici à l'époque, sont couvertes depuis le 2026-12-23 : voir §10).
- ⚠️ **La leçon générale** : un lot idempotent qui part en une seule requête
  transforme le rejet d'UNE ligne en perte de TOUT le lot. Partout où une clé
  étrangère pointe vers un référentiel curé, la donnée nouvelle doit pouvoir
  s'enregistrer seule — ou le référentiel devient un point de panne à chaque
  nouveauté du marché.

### Ajouts (passage 2026-09-26) — Les deux replis LLM étaient morts en silence

558 tests scraper verts, tsc vert (scraper + frontend), commande exécutée en réel.

- **L'INCIDENT.** Un rapport de production affichait « tous les fournisseurs ont
  échoué ». Trois causes distinctes, mesurées par appel HTTP réel et non déduites
  d'une documentation : DeepSeek à court de crédit (**402**),
  `mistral-large-latest` **403 « not available in your subscription tier »**,
  `grok-2-latest` **404**. En creusant : `pixtral-large-latest` **400 « Invalid
  model »** et `grok-2-vision-latest` **404** également. **27 remplacements dans
  14 fichiers** (frontend + scraper) : `mistral-small-latest` et `grok-4.6`
  couvrent désormais texte ET image, les variantes « vision » ont disparu côté
  fournisseurs.
- ⚠️ **LA LEÇON, plus importante que le correctif.** Le produit tournait depuis
  un moment sur **DeepSeek seul, sans filet**. Un repli qui échoue NE SE VOIT
  PAS : il n'est sollicité que le jour où le premier fournisseur tombe. Il a
  fallu une panne de crédit simultanée pour découvrir que les deux secours
  étaient morts depuis longtemps. Quatrième incident de ce type ici, après les
  sept semaines d'emails muets et le demi-envoi resté vert.
- **Contrôle quotidien** `scraper/src/sante/` : `evaluerSante.ts` pur (8 tests)
  + `runSanteLlm.ts` qui SONDE réellement les trois fournisseurs (un jeton
  chacun, timeout 10 s). CLI `sante:llm`, cron `.github/workflows/sante-llm.yml`
  à 06:30 UTC. Écrit dans `scraper_runs`/`scraper_errors` via `monitored` —
  **aucune migration**, les tables de 0041 suffisent.
- ⚠️ **UN 429 N'EST PAS UNE PANNE.** Le compte Mistral est sur un palier gratuit
  qui renvoie 429 même à deux secondes d'intervalle : le modèle est bon, le
  débit ne l'est pas. Le classer en panne fabriquerait une alerte quotidienne
  permanente, donc ignorée — le défaut même que ce contrôle doit éviter. Trois
  états : `ok` / `limite` / `panne`. Alerte Telegram (`operateur: true`)
  seulement sur `panne` ; sortie en code 1 seulement quand plus AUCUN
  fournisseur n'est utilisable.
- **Comme repli réel, xAI est le seul des deux sur lequel compter** tant que
  l'abonnement Mistral n'est pas monté.
- **Modèles dupliqués** : `frontend/lib/server/llmModels.ts` et
  `FOURNISSEURS_LLM` dans `scraper/src/sante/runSanteLlm.ts`. Deux paquets TS
  distincts, comme `scraper/src/hebdo/pure/` — à corriger des deux côtés.
- **Diagnostic : la panne était livrée sur le canal du CONTENU.** La route
  écrivait « [Erreur : tous les fournisseurs LLM ont échoué] » dans le flux du
  rapport ; le client l'affichait en paragraphe sous l'en-tête « Rapport du … »,
  avec un bouton PDF. Le statut HTTP ne peut pas servir (arrêté à 200 avant
  d'interroger un fournisseur) → marqueur `lib/diagnostic/echec.ts` contenant un
  octet nul. Et `generate()` vidait le rapport AVANT de tenter la régénération :
  un échec effaçait un rapport valide de l'écran.

### Ajouts (passage 2026-10-20) — Calendrier officiel des dividendes, IRVM 12 %, double retenue corrigée

Spec `docs/superpowers/specs/2026-10-20-dividendes-calendrier-design.md`, plan
`docs/superpowers/plans/2026-10-20-dividendes-calendrier.md`. Migration `0157`
**à appliquer AVANT le premier `--ecrire`**.

- **Source de référence** : le « calendrier de paiement des dividendes » publié
  par la BRVM (PDF) donne, par valeur, montant net, avis BRVM, dates de
  publication, de détachement et de paiement. `scraper/src/dividends/` :
  `calendrier.ts` (lecture PDF **par position**, ancrée sur le fragment
  `BRVMDG`), `calendrierCodes.ts` (nom → code, 35 entrées curées), `esv.ts`
  (table HTML de brvm.org : découverte du dernier calendrier par ses dates
  d'avis, ≤ 5 sondes HEAD à 10 s — Crawl-delay), `rapprochementCalendrier.ts`
  (pur), `runCalendrier.ts`. CLI `dividends:calendrier [--ecrire]`, sans
  `--ecrire` = lecture à blanc. Étape de `dividends.yml` + `verify-data.ts
  dividends-calendrier` (≥ 20 lignes datées, sinon rouge).
- **Brut / net** : un montant marqué `(*)` est BRUT → `montant` = brut × (1 −
  taux lu dans la note de bas de page), le brut conservé dans `montant_brut`,
  le taux dans `taux_retenue`. Sans `(*)`, `montant_brut` reste NULL — aucune
  retenue supposée. Contrainte `montant_brut >= montant`.
- **Dates incohérentes** : PDF et table HTML recoupés par numéro d'avis ; un
  désaccord REJETTE la ligne et la nomme dans le rapport (SOGB le 2026-10-20).
  La table HTML a ses propres erreurs : elle ne fait jamais foi seule.
- **Préséance** : calendrier > BOC > richbourse > sikafinance
  (`SOURCES_REFERENCE` dans `runDividends.ts`). Ni l'historique ni le BOC
  n'écrasent plus une ligne `brvm-calendrier`.
- **IRVM Côte d'Ivoire : 12 % personnes physiques, 10 % personnes morales**
  depuis l'annexe fiscale à la LF 2025 (vérifié sur les montants : ORANGE CI
  800 → 704). `BAREME.CI.dividende_cote.taux = 0.12`, `tauxPersonneMorale`.
- **DÉFAUT CORRIGÉ — DOUBLE IRVM.** `dividends.montant` est NET (0130 :
  `base_fiscale`), mais `/dividendes` (bascule « net »), la fiche action
  (« Rdt net d'IRVM ») et `/simulateur-budget` lui retiraient encore l'impôt.
  `rendementNetSelonBase` (`lib/tax/compute.ts`) : `net` → tel quel, `brut` →
  barème, base inconnue → **indisponible**, jamais supposée. Le simulateur
  retient ligne à ligne (`SimAction.rendementDejaNet`). ⚠️ **Ne plus appeler
  `rendementNet` sur un rendement de dividende sans connaître la base.**

### Ajouts (passage 2026-10-21) — Répondre aux messages du formulaire de contact

Spec `docs/superpowers/specs/2026-10-21-contact-reponses-design.md`, plan
`docs/superpowers/plans/2026-10-21-contact-reponses.md`. Migration `0158`.

- **Le constat** : sur 7 messages réels (17/09 → 14/10), **4 sans réponse** malgré
  l'accusé promettant « sous 2 jours ouvrés » ; une réponse partie vers
  `noreply@westbourse.com` (domaine **sans MX** → rejetée) ; des réponses portant un
  préambule d'assistant collé, du Markdown brut et une signature personnelle
  (téléphones, adresses). Rien ne gardait trace d'un message.
- **`support@westbourse.com` existe** : routage email Cloudflare → Gmail de
  l'exploitant (MX `route*.mx.cloudflare.net`, posé le 2026-10-21, aller-retour
  vérifié). Resend envoie par `send.westbourse.com` : pas de conflit.
- **Conservation** : `contact_messages`, RLS **sans policy** (service_role seul),
  purge 12 mois après la dernière activité. `/api/contact` enregistre AVANT l'email ;
  un échec d'enregistrement n'empêche pas l'email (qui le signale).
- **Console `/admin/contact`** (`support.read` / `support.reply`) : brouillon IA rédigé
  à l'ouverture (`lib/contact/brouillon.ts`, canal `email` de `buildSystemPrompt`,
  fiche produit FIXE `ficheProduit.ts`, outils de **marché seulement**). L'humain
  corrige et confirme ; envoi depuis `WESTBOURSE <support@westbourse.com>`, signature
  et avertissement **fixes** ajoutés par `rendu.ts`.
- **`validerBrouillon`** (pur, testé, appliqué au navigateur ET au serveur) refuse
  Markdown, préambule d'assistant, téléphone, toute adresse autre que support@, tout
  lien hors westbourse.com / amf-umoa.org / brvm.org. Chaque règle = un défaut réel.
- **Pas de double envoi** : `nouveau → envoi` conditionnel ; échec Resend → retour à
  `nouveau`, jamais « répondu » à tort.
- **Relance** : `contact:rappel` (`contact-rappel.yml`, 07:00 UTC lun-ven) → Telegram
  exploitant au-delà d'un jour ouvré, sans donnée personnelle ; échoue si la table est
  illisible ou si le message ne part pas. `joursOuvresEcoules` dupliqué
  frontend/scraper (à corriger des deux côtés).
- **Hors V1** : les relances d'un visiteur arrivent dans Gmail, pas dans la console.
- **Vente (2026-10-21)** : sous chaque réponse, un bloc FIXE « Pour aller plus loin »
  présente la formation complète (`academy:integrale` : 4 niveaux à vie + 1 mois
  Premium, qui comprend les alertes email). Prix et disponibilité lus au catalogue
  Chariow **à l'envoi** ; offre inactive → pas de bloc. Lien
  `/signup?next=/formations/academy` : l'achat EXIGE un compte, seul moyen de
  rattacher la vente Chariow à un acheteur — ⚠️ ne jamais mettre un lien de
  paiement Chariow brut dans un email. L'IA renvoie au bloc, ne l'écrit pas
  (règles 6-10 du canal `email` : réponse exacte, aucun chiffre hors sujet,
  aucun prix, aucune donnée personnelle demandée, aucune urgence ni promesse).
- **Livraison vérifiée (migration 0159)** : « envoyé » ne prouve pas « reçu ».
  Webhook `/api/webhooks/resend` (protocole Svix : corps BRUT, HMAC-SHA256 à temps
  constant, horodatage ±5 min, secret `RESEND_WEBHOOK_SECRET` sur Vercel) →
  `contact_messages.livraison` : envoye < retarde < remis < rejete < spam, **ne
  recule jamais** (mise à jour conditionnelle : rejeu et désordre sans effet).
  `contact:rappel` (07:00 et 14:00 UTC) signale aussi les réponses non remises (une
  alerte par réponse, `livraison_alerte_at`), les remises non confirmées après 24 h
  — signe d'un webhook muet — et les envois bloqués. ⚠️ La clé Resend de la table
  `api_keys` était **invalide** au 2026-10-21 (le site utilise celle de Vercel) :
  le repli de `resolveResendKey` ne sauverait rien si la variable disparaissait.

### Ajouts (passage 2026-10-23) — WhatsApp sans Meta : passerelle WAHA (P0)

Spec `docs/superpowers/specs/2026-10-23-whatsapp-passerelle-design.md`.
Décision de l'exploitant : **non officiel pour tester, puis officiel**.

- ⚠️ **Non officiel = contraire aux conditions de WhatsApp** : le numéro dédié
  (+33 7 43 65 72 71) peut être banni sans préavis. Risque confiné à ce numéro.
- **Infra** : Hetzner projet `WESTBOURSE`, serveur `westbourse-wa` (CX23,
  2.31.31.43), `/opt/waha` (WAHA `gows-2026.9.2` non publié derrière Caddy
  `2.11.7`, HTTPS `wa.westbourse.com`). Clé SSH dédiée `~/.ssh/westbourse_wa`.
  Scripts serveur : `session.sh` (statut / relancer / qr / code), `diag.sh`,
  `journaux.sh` — aucun n'affiche de secret.
- **Interface d'envoi unique** `lib/whatsapp/passerelle.ts` (`waha` | `meta`,
  `WHATSAPP_PASSERELLE`) : n'y entre que ce que les deux savent faire.
- **Webhook** `/api/whatsapp/waha` : HMAC-SHA512 du corps BRUT
  (`X-Webhook-Hmac`, `WAHA_WEBHOOK_HMAC_KEY`), l'horodatage WAHA n'étant PAS
  signé, l'anti-rejeu passe par la déduplication sur l'identifiant de message.
  Groupes, statuts et Chaînes ignorés ; `@lid` traité comme conversation privée.
  `session.status` hors WORKING/STARTING → Telegram immédiat (`alerteExploitant`,
  extrait de `billing/chariow/alerte.ts`).
- **Surveillance** `whatsapp:sante` (`whatsapp-sante.yml`, horaire 06-22 h UTC) :
  couvre WAHA ou le serveur arrêté, que le webhook ne peut pas signaler. Run rouge
  + Telegram en panne. Secrets GitHub `WAHA_URL`, `WAHA_API_KEY`.
- **P0 ne traite aucun message** : il prouve la chaîne. P1 (contact), P2
  (appairage puis agent), P3 (alertes, modèle + variables), P4 (Chaîne).
- **P1 (2026-10-23, migration 0160)** : un message WhatsApp privé entre dans
  `/admin/contact` (`canal = 'whatsapp'`), en FIL tant qu'il attend une réponse ;
  accusé FIXE (une fois / 24 h, en réponse seulement), email à l'exploitant ; la
  réponse repart par le canal d'arrivée et sa remise est suivie par `message.ack`.
  Hetzner déclaré sous-traitant dans `/confidentialite`.
- **Feuille de route révisée (2026-10-23)**, spec
  `2026-10-23-whatsapp-lot-a-design.md` §0 : A (commandes, bouton, suivi),
  B (Chaîne), C (vocaux), D (appairage par identifiant PROUVÉ + agent : gratuit
  3/j marché, Premium 100/j + portefeuille), E (alertes/dossiers Premium).
  **Chaîne oui, groupe NON** : un groupe expose le numéro de chaque membre à
  tous et attire les « tuyaux » sous notre marque. WAHA ≥ 2026.6.1 inclut
  médias et Chaînes dans la version gratuite.
- **Lot A (migration 0161, à appliquer)** : `COURS`/`PRIX`, `DIV`, `PALMARES`
  (`BAISSES`/`VOLUMES`), `AIDE` → réponse SANS IA, chiffres de
  `lib/agent/outils.ts` (même source que l'agent), ni signal ni rendement. Toute
  phrase va à la console. 30 commandes/h/conversation, au-delà silence. Journal
  `whatsapp_commandes` sans numéro ni texte. Pied incitatif (inscrire son
  numéro ; Chaîne si `WHATSAPP_CHAINE_URL`). Numéro affiché = **+33 7 43 65 72 71**
  (`NEXT_PUBLIC_WHATSAPP_NUMBER`, absente de Vercel avant ce lot : l'encart de
  contact n'avait AUCUN bouton WhatsApp). `/dividendes` exige une connexion :
  les liens publics pointent vers `/societes/<CODE>` et `/actions`.
- **Lot B — Chaîne WhatsApp (2026-10-24)** : « WESTBOURSE Bourse BRVM »
  (`120363411964806044@newsletter`, https://whatsapp.com/channel/0029VbDkKjK5K3zL18MshI0d).
  Étape 3b de `video/publie.mjs` : `sendVideo` par l'URL du bucket (dépend de
  l'étape site), légende pure `video/chaineWhatsapp.mjs` tirée de `seance.json`,
  marqueur `chaine/<séance>.json` en création seule → une relance ne republie
  pas. Variable GitHub `WHATSAPP_CHAINE_ID`. Le bucket `seance-video` refuse
  `text/plain` (415). Création de Chaîne : WhatsApp refuse description/photo
  à la création (graphql 400) — nom seul, le reste depuis l'application.
- **Lot D — appairage + agent (2026-10-24, migration 0162 à appliquer)** :
  code envoyé depuis WhatsApp → `whatsapp_chat_id` PROUVÉ (…@lid accepté) ;
  la PRÉCONDITION ci-dessous (« appairage d'abord, outils ensuite ») est
  remplie pour la passerelle WAHA (`lib/whatsapp/agent.ts`). Gratuit : 3/j,
  outils de marché seuls ; Premium : 100/j + portefeuille/alertes, appliqué
  côté serveur. `HUMAIN` → console. **Verrou 0162** : le propriétaire ne peut
  plus POSER `telegram_chat_id`/`whatsapp_phone`/`whatsapp_chat_id` avec la clé
  publique (il pouvait avant), seulement les vider. ⚠️ Tout composant qui
  upsert `notification_prefs` ne doit JAMAIS inclure ces colonnes : la branche
  INSERT du déclencheur les viderait à chaque enregistrement.
- **Lot E — envois personnels WhatsApp (2026-10-24, migration 0163 à appliquer)** :
  point de clôture (même texte que Telegram + lien Chaîne), alertes (Premium),
  dossiers PDF (Premium) vers `whatsapp_chat_id` UNIQUEMENT, par
  `scraper/src/whatsapp/passerelle.ts`, 2-4 s entre envois. Ancien chemin Meta
  seulement sans passerelle. `/parametres/alertes` : canaux visibles pour tout
  compte connecté, alertes/dossiers derrière `canAccess('alertes')`.
  ⚠️ `scrape-daily.yml` lance `alerts` sans aucun canal — à vérifier.

### Ajouts (passage 2026-10-28) — Articles de presse générés depuis la donnée

Spec `docs/superpowers/specs/2026-10-28-articles-presse-design.md`, plan
`docs/superpowers/plans/2026-10-28-articles-presse-lot1.md`. Migration `0167`
**à appliquer**. 26 tests purs (`scraper/tests/articles.test.ts`).

- **Un fait en base = un article.** `scraper/src/articles/` : détecteurs purs
  (dividende annoncé, détachement J-1 à J-3 ouvrés, paiement la veille,
  opération sur titres ±5 j, séance hors norme = |var| ≥ 5 % ET volume ≥ 2×
  la moyenne 30 séances, ou record 52 semaines, 2 au plus). `fait` unique :
  une relance ne crée rien.
- **Aucun chiffre inventé, par construction.** Tout nombre écrit passe par
  `Plume` (`redaction.ts`), qui l'inscrit dans la liste blanche ;
  `polishNarrative` (cascade LLM de l'hebdo) est jugé contre elle, et les
  verrous la relisent. Un détachement est JUXTAPOSÉ à une séance, jamais
  présenté comme sa cause.
- **Publication mixte** : lot 1 automatique si les 5 verrous passent
  (fraîcheur, plausibilité ±50 %, chiffres, source, avertissement), sinon
  brouillon avec sa raison (`/admin/articles`). Lots 2-3 (résultats,
  notations, thèmes tendance) passeront par `a_valider`.
- **Image tirée de la donnée** (`/api/articles/[slug]/image`, Edge, `next/og`) :
  rendue depuis `chiffres` figés, 404 tant que l'article n'est pas publié.
- **Diffusion** Chaîne WhatsApp + canal Telegram, **3 posts par jour** au plus,
  regroupement « Les faits du jour » au-delà ; journal dans `diffuse`.
  Cron `articles.yml` 17:00 UTC lun-ven.
- `/actualites/[slug]` public (préfixe ajouté au middleware), JSON-LD
  `NewsArticle`, sitemap. **Pas de `loading.tsx`** au-dessus (soft-404).

### Ajouts (passage 2026-10-29) — Gabarit « Décryptage valeur »

- **Données, puis rendu.** `lib/articles/decryptage.ts` produit un objet
  `DecryptageDonnees` (version 1) rangé dans `articles.chiffres.decryptage` ;
  `components/decryptage/DecryptageVue.tsx` (+ `Graphiques.tsx`, Recharts) le
  rend sur `/actualites/[slug]` et sur la relecture `/admin/articles/[id]`. Le
  `corps_md` en est DÉRIVÉ (diffusion, repli). Aucune migration : jsonb.
- **Deux sources, pas une troisième** : le dossier valeur (base) et la couche
  éditoriale `lib/articles/decryptageEditorial.ts` (registre par code). Chaque
  chiffre de cette couche figure TEL QUEL dans le document cité, vérifié sur le
  PDF lui-même (`verifie_le`). Des `comptes` d'un autre exercice que le dossier
  sont IGNORÉS — mélanger deux exercices fabriquerait des ratios faux.
- **Prochain décryptage d'une valeur** : `/admin/articles` → Générer. Sans
  entrée éditoriale, la page sort complète depuis la seule base (les sections
  éditoriales disparaissent). Pour l'enrichir : ajouter une entrée au registre
  (résultat part du groupe, fonds propres part du groupe, impôt, FCF, dividende
  brut, risques sourcés, catalyseurs datés), sources relues, puis regénérer.
- **PER et P/B sur la part du groupe** quand les comptes éditoriaux le
  permettent : SNTS 12,3x et non 10,2x (le résultat consolidé inclut 71,6 Md
  de minoritaires). Le pilier valorisation est recalculé sur cette base.
- **Marge de sécurité** (`jaugePilier`) : échelle propre à chaque critère,
  écrite sous le tableau. Pas un score. Statuts en badges texte, pas d'emoji.
- **Thème** : les graphiques lisent les jetons CSS (`--color-*`) et suivent le
  mode clair comme le sombre — des couleurs figées rendaient les étiquettes
  invisibles en clair.

### Ajouts (passage 2026-10-29) — Articles sur la landing et envoi par email

Migration `0169_article_campagnes.sql` **à appliquer**.

- **Landing** : section « Nos articles » (`components/landing/bis/NosArticles.tsx`,
  après les écrans du terminal). Un décryptage publié depuis moins de 30 jours
  prend la une, sinon le plus récent (`lib/landing/articlesUne.ts`, testé) ;
  trois autres articles à côté. Clé anon : seuls les publiés sont visibles. Sans
  article, la section disparaît.
- **Envoi email** : bouton « Envoyer par email » sur `/admin/articles` (colonne
  Diffusion) et `/admin/newsletter`. Abonnés confirmés seulement, pied de
  désabonnement, article PUBLIÉ seulement (le lien mènerait sinon à une 404).
  Le courriel reprend ce que l'article publié contient déjà (titre, image,
  chapô, chiffres clés et cartes de lecture d'un décryptage), sans recalcul.
- **Une seule fois par article** : `article_campagnes` (PK `article_id`) est
  insérée AVANT l'envoi et sert de verrou. Seul un échec total (`echec`, aucun
  email parti) se relance ; un envoi partiel ne se relance pas, il a déjà écrit
  à des abonnés. Service_role seul, aucune adresse stockée, l'auteur est dans
  `admin_audit_logs`.
- ⚠️ **Ne pas ranger l'envoi email dans `articles.diffuse`** : le scraper ne
  diffuse sur WhatsApp/Telegram que les articles où `diffuse` est NULL, puis la
  réécrit entière. L'article aurait perdu sa diffusion sociale, et celle-ci
  aurait effacé la trace de l'email.

### Ajouts (passage 2026-10-29) — Publication LinkedIn et TikTok

Migration `0170_reseaux_sociaux.sql` **à appliquer**. Consultation Fable 1/3.

- **Périmètre (choix de l'exploitant, contre l'avis Fable qui recommandait de
  réduire)** : TOUS les articles publiés → LinkedIn (profil personnel) et TikTok
  (brouillon photo), au plus **3 par jour et par réseau** ; plus la vidéo de
  séance sur les deux. Automatique, sans semaine de simulation.
- **Jetons** : table `social_tokens` (service_role seul), remplie par
  `/admin/reseaux` → `/api/admin/reseaux/[reseau]/connexion|retour` (OAuth,
  `state` en cookie httpOnly, comparaison à temps constant). PAS de secret
  GitHub : un retour OAuth sur Vercel ne peut pas en écrire un, et TikTok fait
  TOURNER son jeton de rafraîchissement — deux copies divergeraient. Écriture
  du jeton tourné sous verrou optimiste (`refresh_token = ancien`).
- **LinkedIn n'a PAS de jeton de rafraîchissement** (self-serve) : 60 jours,
  puis reconnexion manuelle. `sante:reseaux` (étape de `sante-llm.yml`)
  alerte Telegram **chaque jour** à partir de J-10.
- **Verrou** `publications_sociales` (PK `cible, cible_id, reseau`) inséré
  AVANT l'appel ; seul `echec` se reprend ; un `en_cours` de plus d'une heure
  est signalé, jamais repris (l'API a pu publier). Interrupteur `actif` par
  réseau ; « coupé » ne retombe jamais sur les anciens secrets TikTok.
- **Articles** : `scraper/src/social/` appelé après `diffuser()` dans le cron
  `articles` (17:00 UTC), isolé (une panne réseau ne fait pas échouer les
  articles, elle est alertée). Reprise manuelle : `npm run social:articles`.
  Texte = titre + chapô, rien d'autre (aucun LLM). ⚠️ Le `commentary`
  LinkedIn est en « little text format » : `\ | { } @ [ ] ( ) < > # * _ ~`
  doivent être échappés, sinon 400 ou texte tronqué (`echapperLinkedIn`).
- **TikTok n'accepte que JPEG/WebP par URL, sur un préfixe vérifié** :
  route `/api/articles/[slug]/photo.jpg` (Node, `pngjs` + `jpeg-js`, PAS
  `sharp`). Elle ré-encode l'image Edge `/image?format=carre` au lieu de
  rendre next/og en Node, qui échoue sous Windows (« Invalid URL » sur sa
  police, mesuré).
- **Vidéo** : `video/reseaux.mjs` (duplication assumée de `src/social`, deux
  paquets) ; étape 4b LinkedIn dans `publie.mjs` ; TikTok lit d'abord la table,
  les secrets `TIKTOK_*` ne servent qu'en repli tant qu'aucun compte n'est connecté.
- **À poser** : Vercel `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`,
  `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` ; GitHub `TIKTOK_CLIENT_KEY`,
  `TIKTOK_CLIENT_SECRET`. URL de retour à déclarer dans chaque application :
  `https://www.westbourse.com/api/admin/reseaux/<reseau>/retour`. Préfixe
  TikTok à vérifier : `https://www.westbourse.com/api/articles/`.
- `Linkedin-Version` figée à `202609` (`LINKEDIN_VERSION` pour la monter) :
  LinkedIn retire une version après ~1 an et répond 426, message explicite.
- ⚠️ **TikTok ne se publie PAS par cron (migration `0171`, 2026-10-31).** Les
  règles d'audit de la publication directe (Content Sharing Guidelines)
  exigent à CHAQUE envoi : compte affiché (creator_info), visibilité choisie
  sans défaut, commentaires/duo/collage décochés, déclaration commerciale,
  aperçu, consentement « Music Usage Confirmation ». Un envoi automatique se
  ferait refuser à l'audit. Les workers déposent donc une ligne `a_valider`
  (+ `contenu`) et l'exploitant publie depuis `/admin/reseaux/tiktok`
  (`lib/social/tiktokRegles.ts`, testé ; règles rejouées côté serveur).
  TikTok va chercher les médias sur le domaine VÉRIFIÉ : photos
  `/api/articles/[slug]/photo.jpg`, vidéos `/api/seance/[date]/video.mp4`
  (relais en flux du bucket). Avant audit, TikTok n'autorise que le privé.
  Le brouillon « inbox » est resté bloqué en PROCESSING_UPLOAD de longues
  minutes (constaté le 2026-10-31) : ne pas en dépendre.

### Ajouts (passage 2026-11-01) — CRM : WhatsApp, numéro après inscription, e-mail habillé, dossier offert

Spec `docs/superpowers/specs/2026-11-01-crm-relance-whatsapp-offre-design.md`,
plan `docs/superpowers/plans/2026-11-01-crm-relance-whatsapp-offre.md`, PR #138.
Migration `0174` **appliquée** (vérifiée : RLS, clé publique refusée `42501`).
1061 tests frontend verts, build vert. Parcours du dossier offert vérifié EN
PRODUCTION (PDF SNTS réel téléchargé, second choix refusé).

- **Offre = un dossier PDF au choix**, pas de remise (aucun système de coupon
  n'existe). Lien `/offre/dossier?t=<48 hex>` : un jeton par relance, 14 jours,
  UN dossier, consommation ATOMIQUE (`update … is('bonus_at', null)`),
  fraîcheur ≤ 3 jours vérifiée AVANT de consommer, URL signée 10 min, rendu
  de la place si la signature échoue. ⚠️ **La page n'affiche AUCUNE
  information de portefeuille** : le lien peut être transféré ou parvenir à un
  numéro déclaré erroné. Ne pas réintroduire « dans votre portefeuille ».
- **E-mail habillé** `lib/crm/emailRelance.ts` (pur) : tableaux + styles en
  ligne, logo PNG (Gmail n'affiche pas le SVG). Liens https seuls, échappés ;
  **sans lien d'opposition valide, il lève** et la ligne passe en `echec`.
- **WhatsApp : envoi MANUEL uniquement** (`wa.me` depuis la fiche CRM), jamais
  par la passerelle WAHA (non officielle : un envoi commercial en série fait
  bannir le numéro). Texte pré-rempli NEUTRE (aucun montant ni date : le numéro
  peut être déclaré). Journal `canal='whatsapp'`, `statut='prepare'` — on sait
  que WhatsApp a été ouvert, pas que le message est parti. ⚠️ Envoyer depuis le
  WhatsApp WESTBOURSE, sinon le STOP de la personne n'arrive pas chez nous.
- **Deux numéros, à ne pas confondre** : `whatsapp_phone` / `whatsapp_liaisons`
  (PROUVÉS par appairage, verrou 0162) et `notification_prefs.telephone_declare`
  (DÉCLARÉ, E.164). Le déclaré ne sert JAMAIS à identifier quelqu'un auprès de
  l'agent. Consentement `recontact_optin_at` distinct, décoché par défaut,
  retrait toujours possible ; aucun consentement sans moyen de contact.
- **Écran `/bienvenue/whatsapp`** une fois, comptes de moins de 24 h
  (`lib/bienvenue/redirection.ts`), appairage d'abord. « Plus tard »
  n'enregistre rien et ne bloque jamais.
- **STOP** (`lib/whatsapp/stop.ts`) → `crm_oppositions` source `whatsapp`,
  pour TOUS les comptes rattachés au numéro ; aucun accusé si rien n'a été
  enregistré ; STOP non rattaché → alerte exploitant.
- **Trou bouché au passage** : `next` de la page de connexion n'était pas
  filtré (redirection externe possible) ; il passe désormais par `nextSur`.
- RGPD : `docs/RGPD.md` et `/confidentialite` informent ; export complété
  (`bonus_code`, `bonus_at`).
- **Reste à faire** : e-mail de relance réel non encore reçu par l'exploitant
  (pas de clé Resend en local ; `/admin/crm` refuse de relancer un admin).

### Ajouts (passage 2026-11-01) — CRM v2 : vues de travail, relance pilotée, séquences

Spec `docs/superpowers/specs/2026-11-01-crm-v2-design.md`. PR #139 (SP1), #140
(SP2), #141 (SP3). Migrations `0175`→`0178` **appliquées**. 1198 tests verts.
Conseil Fable tenté, indisponible (crédits) : décisions tranchées sans lui,
relecture adverse en deux passes à la place.

- **Le CRM ne modifie JAMAIS `billing_transactions`** : il en DÉRIVE un état
  par personne (`lib/crm/paiement.ts`) : `paye` (= Premium SEULEMENT ; un
  `paid` récent sans Premium est une contradiction → `a_verifier`),
  `a_verifier`, `abandonne`, `expire`, `aucun`. Une intention antérieure à un
  paiement réussi est un **doublon ignoré** (2 cas réels en production).
- **Décisions = événements** de `crm_actions` (`type = 'decision'` : clôture +
  motif, réouverture, échéance, responsable, réponse reçue, réponse traitée),
  la plus récente l'emporte. 6 vues exclusives (`lib/crm/vues.ts`), fiche en
  panneau latéral (`?fiche=`).
- **Éligibilité UNIQUE** (`lib/crm/eligibilite.ts`) pour l'e-mail, WhatsApp et
  les séquences ; paiement revérifié juste avant l'envoi
  (`paiementServeur.ts`, marge 60 s) ; un statut `envoi` compte comme contact
  (« peut-être parti ») ; spam signalé ⇒ plus jamais d'e-mail commercial.
- **Réglages** `crm_reglages` (une ligne, onglet Réglages). Indicateurs :
  « après relance, pas nécessairement grâce à », % seulement à partir de 5.
- **Séquences : `mode_sequences = 'off'` à la livraison.** `paiement_inacheve`
  J+1 / J+8 (état `abandonne` uniquement), `offre_consultee` J+2. E-mail
  seulement. Simulation = clés `sim_` (ne consomme pas les vraies étapes).
  Toute réponse arrête la séquence. Cœur d'envoi partagé avec la relance
  manuelle (`lib/crm/envoiRelance.ts`). Route `POST /api/cron/crm-sequences`,
  workflow `crm-sequences.yml` 09:00 UTC — prouvé en production le
  2026-11-01 (`{"mode":"off","traites":0}`, 401 sans secret).
- ⚠️ **Aucune panne silencieuse** : réglages illisibles, base indisponible,
  journal non mis à jour ⇒ 500 + workflow rouge + alerte. Un `off` LU reste
  200 sans alerte. Ne pas « simplifier » en repli silencieux sur `off`.
- **Manuel = sans limite de cadence** (PR #142, demande de l'exploitant) :
  `max_relances` / `delai_min_jours` ne valent QUE pour les séquences
  (`eligibilite(..., { manuel: true })`). Restent bloquants en manuel :
  opposition, payé/à vérifier/Premium/admin, clôture, spam (e-mail), anti
  double-clic 2 min. **Relance e-mail en masse** (sélection par vue/filtres,
  confirmation serveur, envoi un par un depuis le navigateur, audit
  `masse: true`) ; jamais de WhatsApp en masse.
- **Passage en `actif`** = décision de l'exploitant après au moins une
  semaine de `simulation` relue. Les étapes simulées des 30 derniers jours
  partiront alors (plafonnées par passage et par jour).

### Ajouts (passage 2026-11-03) — Qualité & Tests (suivi Playwright, lecture seule)

Spec `docs/superpowers/specs/2026-11-03-qualite-tests-design.md`, PR #145.
Migration `0186` **appliquée** (RLS sans policy, clé publique → 401 sur les 4
tables et la fonction). 1332 tests frontend verts.

- `/admin/qualite` (permission `qa.read`, super_admin + data_admin) : dernière
  exécution, version testée vs `VERCEL_GIT_COMMIT_SHA`, compteurs, historique
  filtrable, détail scénario/tentatives, pièces jointes par URL signée 5 min
  (`/api/admin/qa/artefacts/[id]`, qa.read + 2FA). **V1 sans déclenchement**.
- **La CI n'a PAS la clé service_role** : `e2e.yml` (03:00 UTC + manuel)
  publie via `/api/qa/ingest/{debut,fin,artefacts/confirmer}` avec
  `QA_INGEST_SECRET` (Vercel prod + secret GitHub, variable `QA_INGEST_URL`).
  Publication en `if: always()`, job remis au rouge si les tests échouent.
- **Une panne n'est jamais un succès** (`lib/qa/normaliser.ts`, `verdict.ts`) :
  build cassé / rapport absent / erreur hors scénario / navigateur introuvable
  = `erreur_infra` ; runner tué = « incomplet » après 3 h (dérivé, pas de cron) ;
  zéro test exécuté = « aucun test exécuté ».
- Erreurs nettoyées avant stockage (`lib/qa/nettoyer.ts`) ; stdout/stderr retirés
  dès la CI. Bucket privé `qa-artefacts`, pièces jointes 30 j, exécutions 180 j.
  ⚠️ Ne JAMAIS publier traces/rapports comme artefacts GitHub : dépôt public.
- **Tests connectés (8) IGNORÉS en CI, lancés EN LOCAL** (choix de
  l'exploitant) : Supabase exige le jeton Turnstile même pour une connexion par
  mot de passe (`captcha_failed`, vérifié), la CI ne peut pas se connecter.
  `npm run e2e:connecte` (`scripts/qa-sessions-locales.mjs`) prépare les comptes
  `qa-e2e-actif@` (Premium, 2 positions) et `qa-e2e-debutant@` (sans position),
  ouvre leurs sessions avec la clé de `.env.local` et lance toute la suite :
  37/37 le 2026-11-03. `--fermer` révoque les sessions. Comptes marqués
  `app_metadata.qa_e2e`, exclus du CRM, jamais admin, onboarding passé.
  ⚠️ Une route qui ouvrirait une session pour la CI a été REFUSÉE par le
  garde-fou de sécurité de Claude Code puis écartée par l'exploitant : ne pas la
  recréer sans décision explicite.

### Ajouts (passage 2026-11-03) — Tour de contrôle et e-mails d'alerte réparés

PR #146. Migration `0187_ops_workflows.sql` **appliquée** (RLS sans policy,
clé publique → 401). Frontend 1491 tests, scraper 851.

- **`/admin/controle`** (`scraping.read`) : envois, tâches, fraîcheur des
  données sur UNE page, jugés sur la DONNÉE produite. Source illisible =
  « inconnu », jamais « ok ». Modules purs `frontend/lib/controle/` (contrat
  `types.ts`), chargeurs `lecture*.ts` qui LÈVENT.
- **Collecte des workflows** : `ops-controle.yml` (horaire :17, `GITHUB_TOKEN`
  natif en lecture, branche par défaut, PR exclues) → `ops_workflows`. Couvre
  les 44 workflows, y compris ceux absents de `scraper_runs` (alerts, vidéo,
  dossiers…) et les désactivations GitHub à 60 j.
- Règles clés : échec décidé sur `echecs_consecutifs` (pas sur le dernier run) ;
  retard mesuré au DERNIER passage planifié, marge 8 h (GitHub a retardé
  alerts.yml/video-seance.yml de ~7 h) ; clôture prouvée par la commande
  `daily`, pas par la ligne que l'intraday écrit à 15:55 ; runs bloqués
  « running » et partiels comptés.
- **DÉFAUT RÉEL CORRIGÉ** : les alertes de COURS ne partaient JAMAIS par e-mail
  (`runAlerts` → `dispatch({ to: null })`), alors que /parametres/alertes le
  promettait. Elles partent désormais à l'adresse du compte qui a coché
  `alerts_email` (même chemin que les thèses) ; adresse introuvable = échec
  journalisé. Le repli de `sendEmail` vers `ALERTS_EMAIL_TO` est réservé à
  `operateur: true` (comme Telegram depuis 0129) : ⚠️ tout nouveau message
  d'exploitation par e-mail doit poser `operateur: true`.
- Premier passage réel (2026-11-03) : `interim.yml` 5 échecs consécutifs,
  `commodity-weekly.yml` 2, `eval-signaux.yml` jamais lancé, 2 runs `events`
  bloqués « running » depuis le 2026-08-06 et le 2026-10-26.

### Ajouts (passage 2026-11-04) — Recherche partout, WhatsApp : Jev puis vrai assistant

Specs `2026-11-04-recherche-societes-jev-design.md` (PR #163, #165) et
`2026-11-04-whatsapp-chatbot-design.md`. Migrations `0191`, `0192`, `0193` **appliquées**.

- **Recherche en langage naturel** (Jev, TypeSafe) sur `/societes`, la landing et
  `/dashboard` ; réservée aux connectés, un visiteur voit d'abord l'invitation à se
  connecter puis la recherche simple par mots-clés.
- **Jev aiguille les messages WhatsApp libres** (`whatsapp_jev`, actif) : réponse
  exacte sans IA quand il est sûr. Un nom de société seul (« sonatel ») reçoit son
  cours (#166 : Jev reconnaît la société à 0,89-0,98 mais hésite sur la demande).
- **Constat** : 0 conversation avec l'agent en 30 jours, 21 messages partis à la
  console — l'agent exigeait compte + appairage + case `agent_optin` (1 compte).
- **Assistant ouvert à tous** (`whatsapp_chatbot` ; livré coupé, **ACTIF depuis le
  2026-11-04** : `whatsapp_chatbot` et `whatsapp_jev` sont `free`, relevé en base le
  2026-11-29) : tout message
  libre que ni les commandes ni Jev ne traitent va à l'agent au lieu de la console.
  Inconnus : `quota_free` du drapeau (2 au 2026-11-29, repli 1), liés selon `whatsapp_agent`, Premium + `agent_optin`
  pour portefeuille/alertes. Plafond global `whatsapp_ia` (300) + sous-plafond
  `whatsapp_ia_inconnu` (150) dans `jev_budget`. Commandes et réponses Jev illimitées.
- **Verrou des chiffres** (`lib/whatsapp/chatbot/chiffres.ts`) : tout nombre de la
  réponse doit figurer dans les retours d'outils ou la conversation (arrondi et
  échelle « Md » tolérés) ; sinon une réécriture, puis réponse sans chiffre + lien.
- **Mémoire** : `whatsapp_conversations` par `chat_hash` (HMAC), 10 messages / 72 h,
  30 j sans compte ; **EFFACER** vide la conversation. Notes vocales transcrites par
  Gemini, audio jamais stocké ; l'URL de fichier WAHA est réécrite sur `WAHA_URL`
  (préfixe `/api/files/` seul) car le serveur n'a pas d'URL publique configurée.
- Nouveaux outils (`lib/agent/outilsChatbot.ts`) : fiche société, carnet d'ordres,
  comparaison, recherche par description, notions Academy (titres + lien, jamais le
  contenu payant). Signal/confiance retirés de tout retour.
- **BPA, dividende par action et PER de la fiche de l'agent** : exclus au départ sur un
  diagnostic FAUX (voir la correction du 2026-11-06 plus bas), réintroduits le même jour
  via `chiffresParAction` (`lib/agent/chatbotPur.ts`) : BPA à moins de 5 % de résultat ÷
  titres, comptes de moins de 2 ans, dividende nul = inconnu. Le PER sort de
  `computeRatios`, comme la fiche société, donc sur le résultat CONSOLIDÉ : SNTS y
  paraît moins chère que sur la part du groupe (12,3x dans le décryptage du 29/10).
- **Activation** : décision de l'exploitant, après essai réel (message libre, suite de
  conversation, notion, comparaison, conseil déguisé, note vocale, EFFACER).

### Ajouts (passage 2026-11-05/06) — Nettoyage des tics IA, logo animé, QR d'appairage

PR #168 à #174. 1681 tests frontend verts.

- **Appairage WhatsApp par QR code** (#168) : `lib/whatsapp/qrAppairage.ts` encode le lien
  `wa.me` avec le code SEUL (le webhook compare le message entier au code),
  `useDetectionLiaison` relit l'état toutes les 4 s. La preuve de possession est
  inchangée : seul le webhook crée une liaison.
- **Échéance par message dans la cascade LLM** (#169) : `callAgentLlm(..., { echeance })`,
  module pur `whatsappAgent/delai.ts`. Sans échéance, 30 s comme avant. Chaque abandon
  de fournisseur est journalisé (`[agent-llm] gemini : HTTP 402`).
- **Nettoyage impeccable** (#170, #171, #172) : plus de surtitre au-dessus d'un titre
  (prop `kicker` supprimée de `SectionHeader`), plus de capitales espacées, emoji et
  glyphes remplacés par `lucide-react`, plus de barre latérale colorée > 1 px. Les
  états vides passent par `EmptyStatePremium`, qui traduit l'ancien glyphe en icône.
  ⚠️ `overline` est AUSSI un utilitaire Tailwind (`text-decoration`) : `.overline` le
  remet à zéro dans `globals.css`, sinon chaque étiquette porte un trait au-dessus.
  ⚠️ Tailwind ne scanne pas `lib/` : une classe renvoyée par un helper de `lib/` n'est
  générée que si le fichier est ajouté à `content` (`calendarHelpers.ts`).
  Non traités, volontairement : `components/landing/` hors `bis/` (code mort) et `/apercu`.
- **Logo animé** (#173) : une seule idée, le W se trace comme une courbe de cours et la
  flèche prolonge son dernier jambage. Splash posé à 0,8 s, sorti à 1,2 s (il durait
  1,57 s pour un écran coupé à 0,95 s : le logo complet n'était jamais visible).
  Signature vidéo de 2,2 s : `remotion/seance-modeles/signature.tsx`, après les 1,5 s de
  la carte finale (avertissement légal). La version fixe de repli n'en a pas.
- **Playwright et Ubuntu 26.04** : le 2026-11-06, GitHub a commencé à passer
  `ubuntu-latest` en 26.04, que Playwright 1.60 ne prend pas en charge (job « Matin » en
  échec). Bascule PROGRESSIVE : le même jour, une machine était encore en 24.04.
  Versions désormais EXACTES (1.64.1) : un `^` a résolu vers une version sortie la
  veille.
- **Indices africains : cron coupé de nouveau (2026-11-06).** AFX filtre désormais aussi
  le serveur Hetzner (expiration depuis le serveur, 200 depuis une connexion
  résidentielle) et son `robots.txt` demande `Crawl-delay: 60`. La source refuse les
  serveurs : ne PAS empiler un autre détour. Il faut une autre source, ou son accord.
- **RichBourse refuse désormais les robots** (2026-11-06) : `/common/mouvements/index/<CODE>`
  répond 403 « Extraction automatique non autorisée », bien que cette page figure dans
  leur sitemap. Le job `details` restait VERT en prenant 403 sur chaque valeur : c'est
  pourquoi le flottant de SNTS n'avait pas suivi le fractionnement. Job retiré, remplacé
  par `flottant` (`scraper/src/refdata/runFlottant.ts`, fiches société Sika, autorisées
  par son robots.txt), qui écarte et nomme une valeur si le nombre de titres diverge, et
  passe au rouge sous 50 % d'écritures. ⚠️ **Ne pas contourner ce refus** (autre
  identité, navigateur, service tiers) : il faut leur accord ou une autre source.
  Dividendes : le calendrier officiel (quotidien) fait foi. RichBourse n'est interrogé
  que s'il est KO (`RICHBOURSE_REPLI=1`, posé par `dividends.yml` après un test à blanc),
  après le Bulletin officiel, et par l'URL du sitemap, qui répond 403 elle aussi :
  le vrai filet est donc le Bulletin et Sika. La mention « hors Disallow » de
  `richbourseAgent.ts` ne vaut plus autorisation.
- ⚠️ **CORRECTION DU 2026-11-06 — le « défaut SNTS ÷ 10 » n'existait pas.** Le passage du
  2026-11-04 affirmait que le BPA de 413,6 était faux. **C'était faux.** SNTS a été
  fractionnée par 10 le 26/10/2026 (`fa41e205`) : 413,59 Md ÷ 1 000 000 000 de titres
  = 413,6 FCFA. J'avais comparé à l'ancien nombre de titres, sans vérifier. Le BPA a
  ainsi été exclu de la fiche de l'agent sans raison valable.
  Audit de 30 sociétés (résultat net ÷ titres, comparé au BPA) : aucune erreur d'un
  facteur 10. Écarts à recouper sur les documents, sans correction faite : BOAC (0,67),
  SAFC (0,68), SEMC (0,56), ORGT (1,18), ETIT (1,30). Un écart peut venir d'une
  augmentation de capital ou d'un résultat part du groupe : ne rien corriger sans source.
  **Leçon** : avant de déclarer une donnée fausse, chercher un événement sur titres.

### Ajouts (passage 2026-11-06) — Landing « la cote du soir »

Refonte par le skill `unslop`, sans changer l'ordre du fond : tests purs
`lib/landing/courbeSeance.test.ts`, détecteur impeccable à 0 constat.

- **Le premier écran montre la séance réelle** (`components/landing/bis/Seance.tsx`,
  rendu serveur) : indice, courbe 60 séances, largeur du marché, plus forte hausse et
  baisse, valeur échangée. Aucun chiffre saisi ; une donnée absente retire sa ligne.
- **Signature : `<Source>`** (« Source BRVM · relevé le JJ/MM à HH:MM UTC »), sous la
  carte de séance et « La BRVM aujourd'hui ». À réutiliser, pas à redessiner.
- **Une seule palette.** La charte marine de « La BRVM aujourd'hui » (`41241f3a`) est
  retirée : la section suit les jetons du site. Plus d'écriture manuscrite Caveat, de
  numéros d'étapes ni de mots colorés dans les titres.
- **Carrousel sous le premier écran** (`.une`), donc les annonceurs `placement=hero`
  (BGFI, Bridge) ne sont plus à côté du titre. Bandeau `landing_slides` « Votre
  marque, ici. » désactivé en base, réversible.
- **DÉFAUT CORRIGÉ** : « Marché en cours » s'affichait hors séance, l'état `frais` de
  `computeFreshness` valant aussi « base à jour ». Il faut `estEnSeance(now)` en plus.
- **Fil de la méthode** : `.fil-panel` était une grille à 3 colonnes avec un seul enfant,
  ce qui le compressait. Corrigé en `.fil-contenu`.
- **Mobile** : 19 900 → 14 355 px, en retirant ce qui répète le premier écran.
- **Veille de l'indice** : `valeur_precedente` est vide 8 séances sur 9. `veilleIndice`
  (`lib/landing/serieSaine.ts`) reprend la clôture précédente, seulement si elle concorde
  avec la variation publiée (±0,02 point). Mesuré sur 67 séances : 12 rejets, aucun depuis
  le 15/09 ; les six plus récents sont des trous de collecte où la veille aurait été fausse.

### Ajouts (passage 2026-11-07) — Vidéo de séance : modèle « verre » et version 16:9 du site

- **4e modèle `verre`** dans la rotation (`video/recit.mjs`, `MODELES`) : studio
  sombre, panneaux de verre, logo officiel en tuile, signature où le logo se
  construit. Mêmes scènes que `nuit` (helper `sombre(th)` dans `theme.ts`).
  Rotation sur 4 : jamais le même modèle deux séances de suite.
- **Version 16:9 du site** (`remotion/seance-site.tsx`, composition
  `seance-site`) : même `seance.json`, même voix, même plan que la verticale.
  Ajout facultatif : en échec, `paysage_raison` et la landing garde la
  verticale (`Terminal.tsx`, classe `tc-grid paysage`). L'ancre
  `#seance-<date>` du brief pointe enfin sur la section vidéo.
- **Fraîcheur** : aucune vidéo figée sur le site ; tout est rendu chaque soir
  par `video-seance.yml` sous le verrou de publiabilité existant.

### Ajouts (passage 2026-11-11) — Bulletin officiel : calendrier des AG et page « Informations »

Migration `0209_boc_ag_informations.sql` **à appliquer** (puis tester la RLS à la
clé anon). Branche `feat/boc-ag-informations`. 32 tests scraper + 10 tests purs
frontend sur le bulletin RÉEL du 22/09/2026.

- **Avant** : une AG n'existait que par l'avis de convocation, daté du jour de
  sa PUBLICATION ; l'agenda du dashboard passait `assemblees: []`. Le BOC
  publie chaque jour le calendrier des AG de l'année (date, heure, nature, lieu)
  et une page « Informations » (opérations en cours, avis BRVM, communiqués).
- **Lecture par position** (`scraper/src/boc/`, module pur `tableau.ts`) : le
  bandeau « CALENDRIER DES ASSEMBLEES GENERALES » est une IMAGE — la page se
  reconnaît à « ANNEE : AAAA » + l'en-tête `Société Nature Date Heure Lieu` ; le
  tableau continue sur la page suivante SANS en-tête (reconnue à ses lignes
  date + heure). Une cellule longue continue sous sa ligne ; un mot coupé
  (« Abidjan-⏎Plateau ») se recolle sans espace. Un titre de section INCONNU
  ferme la section au lieu d'être collé à l'émetteur précédent.
- **Noms → codes** : table curée `boc/noms.ts` (46 noms du bulletin), sans
  rapprochement flou. « TOTAL » seul = TTLC, « ECOBANK TG » = ETIT, « ERIUM CI »
  = SIVC. Un nom inconnu est enregistré avec `code` NULL et NOMMÉ
  (`boc_bulletins_lus.non_rapproches`, avertissement dans le workflow) ; les
  émetteurs obligataires (ETAT DU …, TPCI…) ne sont pas signalés.
- **Tables** `boc_assemblees`, `boc_operations`, `boc_avis` (lecture publique),
  `boc_bulletins_lus` (journal, service_role seul). Pas de FK vers
  `brvm_instruments` (leçon BBGC). `premier_bulletin`/`dernier_bulletin` : la
  fusion (`versBase.ts`) les élargit dans N'IMPORTE QUEL ordre de lecture.
  ⚠️ **Une AG à venir n'est affichée que si le DERNIER bulletin lu la liste
  encore** (sinon retirée ou reportée) ; une opération n'est « en cours » qu'à
  la même condition.
- **CLI** `boc:infos` : dernier bulletin (cron) · `AAAA-MM-JJ` · `--reprise`
  (toutes les pages de liste de brvm.org, plus ancien d'abord, 10 s entre
  requêtes) · `--fichier x.pdf` / `--dossier dir/` (bulletins locaux, date du
  nom de fichier CONFIRMÉE par l'en-tête imprimé) · `--forcer` · `--a-blanc`.
  Idempotent par le journal. Job `informations` de `carnet.yml`, après le
  carnet (jamais en parallèle sur brvm.org), entrée manuelle `reprise`. Rouge
  si la page Informations manque, ou le calendrier des AG de mars à décembre.
- **Site** : agenda du dashboard (AG en statut `officiel`), `/calendrier`,
  fiche `/societes/[code]` (bloc `BulletinSociete` : AG à venir et passées,
  opérations en cours, avis et communiqués). Tables absentes = blocs absents,
  jamais une page en erreur.
### Ajouts (passage 2026-11-11) — Audit F-04 : tables d'analyse lisibles à la clé publique

PR #232, migrations `0212` et `0213` **appliquées**. Avis Fable suivi (expansion puis
contraction, fonction bornée plutôt que vue SECURITY DEFINER).

- **`public.signaux_publics(p_code)`** (0212) : dernière séance par valeur, cinq
  colonnes (code, date, signal, score, confiance). Les pages servies SANS session
  (`createPublicClient` : `/societes`, OG, landing, `/apercu`) la lisent. Avertissement
  advisors `anon_security_definer_function_executable` attendu : publique par conception.
- **Décision produit (option A)** : `signaux`, `actions_metrics`,
  `indicateurs_techniques`, `screener_intraday`, `backtest` sont « free » depuis le
  2026-07-15, et ⚠️ **`canAccess` accorde « free » à TOUT visiteur, anonyme compris**.
  Leurs tables restent donc publiques ; seule `advisor_history` (Premium, sans lecteur)
  est fermée (0213). **Si un de ces flags repasse en « premium », sa table devient une
  fuite par l'API REST** : la fermer alors, après avoir basculé ses lecteurs anonymes.
- **Fuites de code corrigées** (indépendantes de la RLS) : `/apercu/actions` et
  `/apercu/signaux` affichaient les colonnes calculées sans contrôle ;
  `/api/reports/market/daily` renvoyait les signaux sans session ; `/api/metrics`
  comptait à la clé publique.
- `/rapports/dossier/[code]` lit avec le client serveur : le worker d'impression n'a
  pas de session, et une table fermée lui rendrait `[]` en silence.

### Ajouts (passage 2026-11-15) — Hebdo matières premières : référentiel, verrous, trois niveaux

Branche `feat/hebdo-matieres-analyste`. 48 tests purs (`test_commodity_qualite.py`),
lancés par `commodity-weekly.yml` AVANT la génération. Non exécuté en réel ici
(pas de réseau) : le premier passage est à faire en `dry_run`, puis à relire.

- **Le constat (S46/2026)** : l'article citait SVOC, SIFCA, SAPH, SOGB, SUCR —
  absents de la cote — et « TotalEnergies CI (TTLS) » (TTLS est le Sénégal).
  Cacao corrélé à CFAC (CFAO Motors). Texte tronqué au milieu du sucre
  (`max_tokens=4096` sous une consigne « sans limite de longueur »). Le prompt
  demandait une « Recommandation WestBourse actionnable », contre l'avertissement
  du pied de page. Le « score d'exposition » n'était que |variation| normalisée,
  et le LLM l'écrivait « notation technique maximale ».
- **Module pur `commodity_weekly_qualite.py`** : registre d'exposition validé au
  démarrage contre `frontend/lib/brvmSectors.json` (un code inconnu ARRÊTE le
  script) ; canaux de transmission ⚠️ **à valider par l'analyste** (prix à la
  pompe administrés, sucre encadré : ce sont des lectures, pas des données).
- **Aucun texte de LLM non vérifié** (`rediger_editorial`) : deux essais, chacun
  passé à `verrous()` — texte tronqué, matière absente, code hors cote, conseil,
  score lu comme une note, chiffre absent des données (liste blanche, comme
  `hebdo/polish.ts`). Le second essai reçoit les raisons du refus ; sinon le
  squelette calculé est publié et le bloc « Méthode » le dit.
- **Blocs calculés, sans LLM** : synthèse « Essentiel », prix en FCFA (parité
  655,957 et EUR/USD ; absent si le change manque), scénarios Brent ±10 %,
  seuils à surveiller, **bilan de la semaine précédente** (seuils rangés dans
  `metadata.seuils`, reconstruits de `yf_prices` pour les anciens numéros).
- **Trois niveaux** (badges Essentiel / Investisseur / Pro) et **trois éditions**
  (`choisir_edition` : dossier si un marché domine, briefing si semaine calme,
  note sinon) qui réordonnent les blocs.
- **Garde-fous de données** : clôture hors de sa fourchette → contrat écarté ;
  moins de 4 contrats → rien n'est publié (code 1).
- **Non fait** : effet d'un scénario sur le RÉSULTAT des distributeurs (stocks
  non publiés) ; huile de palme et caoutchouc restent mensuels (Banque mondiale).

### Ajouts (passage 2026-11-19) — Appels vocaux Bland : rappel sur demande, alerte exploitant

Migration `0250_appels_vocaux.sql` **à appliquer**. Usages 1 (ligne entrante) et 3
(rappel de session par cron) **REPORTÉS** — l'usage 3 attend la mesure du taux de
décroché de l'usage 2 (conseil Fable) : ne pas le construire avant.

- **Modules** `frontend/lib/voix/` : purs et testés (`numero.ts` E.164 + empreinte
  HMAC, `fenetre.ts` 6 h, `stop.ts`, `script.ts`, `statut.ts` lecture Bland +
  éligibilité) ; serveur : `bland.ts` (client mince, `authorization` SANS Bearer,
  aucun réessai), `appel.ts` (orchestration), `lecture.ts`, `rgpd.ts`.
- **Ordre d'un appel** : empreinte → opposition revérifiée → plafond du jour
  (`VOIX_MAX_JOUR`, 10, tous motifs) → INSERTION `en_cours` → POST Bland. Délai
  dépassé ou 5xx = `peut_etre_parti`, **jamais de réessai automatique**.
- **Aucun numéro en clair dans `appels_vocaux`** : empreinte `BLAND_HASH_SECRET`.
  ⚠️ Faire tourner ce secret rend la liste `oppositions_vocales` inopérante.
- **Usage 2** : case DÉCOCHÉE par défaut sur l'encart de contact ; sans elle le
  numéro n'est pas enregistré (la base le refuse aussi). Bouton « Rappeler
  (assistant vocal) » sur `/admin/contact/[id]` (`support.reply`, deux temps),
  « Actualiser » relit `GET /calls/{id}` ; « stop » dans les paroles de la
  PERSONNE → opposition. **Pas d'appel depuis `/admin/crm`** : le consentement
  recontact ne couvre pas un robot. Script FIXE et neutre (le numéro déclaré
  peut être celui d'un tiers).
- **Usage 4** : `alerterExploitant(…, { critique })` (frontend) et
  `scraper/src/alerts/alerteExploitant.ts` (copie, à tenir des deux côtés)
  appellent en plus l'exploitant. Côté site, appel direct ; côté scraper,
  `POST /api/voix/alerte` (Bearer `VOIX_ALERTE_SECRET`, types en liste FERMÉE).
  Verrou en base `unique(motif, source_id)` sur `<type>:<fenêtre 6 h>`. Quatre
  cas seulement : séance absente au passage de clôture (`verify-data daily`,
  désormais lancé même si la collecte échoue), panne LLM TOTALE, Chariow (webhook
  en échec / accord refusé), session WhatsApp hors WORKING.
- **Contrôle** : `/admin/controle` signale toute ligne non terminale de plus de
  24 h et les transcriptions absentes ; table illisible = « inconnu ». Pas de cron.

### Ajouts (passage 2026-11-20) — Publication du soir sur clôture confirmée

Migration `0252_dispatch_cloture.sql` **à appliquer**.

- **Clôture confirmée** = un run `daily` (source `daily` de `scraper_sources`,
  workflow **`bdfin.yml`**) `success`, `metadata.date_marche` = la séance,
  `finished_at` ≥ séance 15:00 UTC, `metadata.nb_actions` ≥ 20. Règle tenue À
  TROIS endroits : `video/cloture.mjs`, `scraper/src/cloture/confirmation.ts`,
  `public.cloture_confirmee()` (0252). ⚠️ `scrape-daily.yml` ne lance PAS la
  commande `daily` (il lance `intraday`) : ne jamais le prendre pour la preuve.
- 8ᵉ contrôle `cloture_confirmee` dans `genere.mjs` (motif dans `seance.json`) ;
  `runCloture` refuse aussi sans elle, et relit `notifications_log` juste avant
  chaque envoi.
- **pg_cron** (0252) déclenche `bdfin.yml` à 15:20, 15:50, 16:30, 17:30 UTC tant
  que la clôture n'est pas confirmée ; `video-seance.yml` part sur
  `workflow_run` de bdfin.yml, derrière `porte.mjs` (rien à faire → vert sans
  rendu). Cron 16:45 gardé en rattrapage.
- **Verrous** : `publication/<séance>/<destination>.json` (site, telegram-canal,
  facebook, notification) en création seule avant chaque envoi, et
  `publication/<séance>.json` quand tout est parti. La Chaîne garde
  `chaine/<séance>.json`, LinkedIn/TikTok `publications_sociales`.
- **Veille** `publication-veille.yml` (23:00 UTC) : jour ouvré sans
  `chaine/<séance>.json` → Telegram exploitant + run rouge, avec la raison.
- ⚠️ BDFIN a parfois UNE SÉANCE DE RETARD toute la soirée (05/11 et 17/11/2026 :
  les runs de 22:00-23:36 lisaient la veille). Ces jours-là, plus de vidéo
  automatique : la veille le signale, la décision reste humaine.

### Ajouts (passage 2026-11-22) — Direct de séance, rejeu, alertes en page

PR #358 puis PR « spectacle ». Migration `0256_brvm_indices_snapshots.sql`
**appliquée** (lecture anon 200, écriture anon 401 `42501`). **La landing n'est
pas touchée** : ni `components/landing`, ni `components/vitrine`, ni
`app/page.tsx`, ni `lib/realtime/useRealtimeActions.ts` / `FlashValue`.

- **Direct** : `useCoursSeance` (abonnement Realtime **seulement pendant la
  séance**) alimente `/actions`, `/dashboard`, `/portefeuille`, les fiches et
  la carte de chaleur. ⚠️ Il écoute la date du JOUR, jamais la `dateMarche`
  rendue par le serveur (qui désigne la séance précédente avant le premier
  relevé, sur un onglet de la veille ou un jour férié), et « En direct » ne
  s'affiche que via `estEnDirect` (cours du jour affichés ou reçus) — revue
  Fable du 2026-11-22. `recomposer` n'écrase que les colonnes de marché : les
  champs serveur ne disparaissent jamais. ⚠️ Un seul abonnement par sujet de
  canal et par page (deux `cours-live-<date>` peuvent se fermer l'un l'autre).
- **Portefeuille** : serveur et direct partagent `valoriser` (pur, testé).
- **Rejeu** (`components/rejeu/`) : relevés RÉELS de `brvm_intraday_snapshots`
  (lecture publique, ~1 440 lignes → `fetchAllRows`, sinon troncature
  silencieuse), toujours étiqueté « relevés réels, pas le direct ». Tout
  composant qui lit `useCoursSeance` sous un `RejeuProvider` rejoue sans le
  savoir. Valeur échangée et transactions = `null` pendant le rejeu (inconnues
  à 10 h) ; les indices ne sont pas encore rejoués.
- **Relevés d'indices** (0256) : écrits par `runIntraday` (non bloquant), lus
  pour les mini-courbes du dashboard. Courbes absentes avant deux relevés :
  rien n'est reconstitué.
- **Alertes en page** (`components/alertes/AlertesEnDirect.tsx`, monté dans
  `ConditionalShell` pour un compte connecté) : seulement les 3 alertes de
  PRIX, seulement un FRANCHISSEMENT vu pendant la visite. ⚠️ Règles dupliquées
  de `scraper/src/alerts/evaluate.ts` dans `lib/alertes/franchissement.ts` :
  corriger des deux côtés. Ne remplace pas l'e-mail ni Telegram.
- **Intensité** : `FlashFort` (+ balayage de ligne), `ChiffreRoulant`
  (texte ordinaire au repos), `CourbeDuJour`, bandeau d'ouverture, bilan de
  séance. ⚠️ Ne pas relancer une animation en recréant le nœud (`key`) autour
  d'un `ChiffreRoulant` : il perdrait son roulement. Tout est coupé sous
  `prefers-reduced-motion`. Rien n'est animé sur les signaux.
  ⚠️ **Pas de roulement ni d'effet sur l'argent de l'utilisateur**
  (valorisation, plus-value, variation du portefeuille) : en faire un
  spectacle pousse à réagir (revue Fable du 2026-11-22). Le roulement est
  réservé aux données de MARCHÉ (cours, indices, bilan de séance).
- **Brief du soir v2** (`video/brief.mjs`, `video/briefDonnees.mjs` pur et
  testé) : bandeau sans anneaux vides + barre de largeur du marché ; « Votre
  séance » (Premium + `recap_soir` + positions : même périmètre que la pièce
  jointe, calculé à l'envoi, jamais stocké) ; courbe du jour du Composite
  (dès 3 relevés de 0256) ; agenda 7 jours (dividendes fiables : montant > 0
  ET exercice connu, montant NET ; AG listées par le dernier bulletin) ;
  résumés de mur payant écartés (`nettoyerResume`). Tout est figé dans
  `seance.json` par `genere.mjs` : le brief et l'envoi ne relisent pas la base.

### Ajouts (passage 2026-11-23) — Rendre le direct visible : persistance, pas intensité

PR #368, #369, #370. Relecture avec le compte test Premium puis consultation Fable.

- **Le constat mesuré** : le direct marchait, il était invisible. Un relevé
  toutes les 15 min (intraday.yml) ; à 12:15:59, 114 animations en une seconde
  sur `/actions`, puis rien pendant 15 min. Aucun cours ne bouge avant le relevé
  de 10:15 (volumes nuls jusqu'à 10:01). Verdict Fable : **ce qu'apporte un
  relevé doit RESTER à l'écran jusqu'au suivant** ; ne pas animer plus fort.
- **Une seule heure de relevé** (`lib/realtime/releve.ts` pur, `useReleve.ts`
  magasin) : `brvm_actions_daily.updated_at` (déclencheur `trg_actions_updated`,
  posé à CHAQUE collecte) publié par `useCoursSeance`, lu par `FreshnessBadge`
  (devenu client, il suivait l'heure du rendu et restait sur « il y a 13 min »)
  et `EnDirect`. « prochain vers 12:30 », jamais de compte à rebours (le cron
  varie) ; « relevé en retard » au-delà de 25 min ; « Aucun échange relevé
  depuis l'ouverture » tiré des VOLUMES, pas de l'horloge.
- **Bandeau « pouls de séance »** (`PoulsSeance`, sous l'en-tête du tableau de
  bord, en séance seulement) : Composite, barre hausses/baisses, relevé, ligne
  « dernier relevé ». La page n'est pas réordonnée.
- **« Dernier relevé »** (`dernierReleve.ts` pur, `useDernierReleve`) : écart
  entre les DEUX derniers relevés de `brvm_intraday_snapshots`, relu en base à
  chaque relevé (jamais déduit de l'onglet), relevés identiques non fusionnés.
  Encart sur `/actions` (6 mouvements, titres échangés, note neutre), point par
  ligne jusqu'au relevé suivant. Éclairs de ligne étalés < 2 s (`useFlashesEtales`).
- ⚠️ **Aucun abonnement Realtime de plus** : le bandeau LIT `useReleve`, que
  remplissent les hooks déjà présents (`useCoursSeance` pour la largeur quand il
  voit ≥ 20 valeurs, `useIndicesSeance` pour le Composite). Deux abonnements au
  même sujet peuvent se fermer l'un l'autre.
- ⚠️ **Le rendu serveur du tableau de bord peut être périmé** (`unstable_cache`
  60 s, servi tel quel à la première visite après une pause) : vérifié en
  production, le bandeau a montré le Composite du relevé de 13:30 à côté de
  « Relevé de 13:45 ». En séance, `useCoursSeance` et `useIndicesSeance`
  relisent donc UNE fois au montage les cours et indices du jour (48 lignes,
  3 indices), sans éclair ni `derniereMaj` : un rattrapage n'est pas un mouvement.
- **Écartés (Fable)** : rejeu automatique au chargement (brouille rejeu et
  direct), relevé toutes les 5 min (1 s de mouvement par relevé quand même, 3×
  la charge sur brvm.org). Le glissement animé des lignes du tableau
  (`layout` framer-motion, antérieur) a été RETIRÉ (« effet casino », avis
  Fable repris par l'exploitant) ; la pastille de fraîcheur de l'en-tête du
  tableau de bord s'efface en séance, le bandeau disant déjà le relevé.

### Ajouts (passage 2026-11-24) — Academy : modules 0 (fondamental et technique)

PR #376, #377, #378. Migrations `0258`, `0259`, `0260` **appliquées** et vérifiées en
production (compte test Premium, bureau et mobile). 615 tests Academy verts.

- **Niveau 2, module 0** (8 leçons « Leçon 0.1 » à « 0.8 », fichiers `niveau2/l00a…l00h`) :
  cours complet d’analyse fondamentale sur ECOC, SGBC, SNTS, ORAC. Généré par
  `frontend/scripts/academy-module-zero.mjs` depuis `niveau2/sources/cours-complet-2026-11-23.json` ;
  `niveau2.test.ts` recalcule les chiffres clés **indépendamment** du générateur.
- **Niveau 3, leçon 0** (`niveau3/l00-grille-decision.json`) : la grille de décision en six
  familles, liquidité réelle (`niveau3/sources/liquidite-2026-11-23.json`), générée par
  `scripts/academy-lecon0-technique.mjs`.
- **Schéma relevé** (`lib/academy/types.ts`) : graphiques multi-séries (axe droit, `null` =
  année vide, légende cliquable), `tableaux`, `encadres`, `graphiques` dans les sections,
  simulateurs `croissance`, `endettement`, `roe_moyen`, badge `nouveaute` (s’éteint après
  45 jours, `lib/academy/nouveaute.ts`).
- ⚠️ **Ordre : code déployé AVANT la migration de contenu.** Une seule leçon refusée par
  `courseContentSchema` fait répondre 404 au cours ENTIER (`learn.ts`).
- ⚠️ **Choix éditorial (exploitant) : aucun site tiers cité** (Sika Finance, Richbourse,
  StockAnalysis, etc.) ; WESTBOURSE est mis en avant comme source qui rassemble et
  recalcule. Un chiffre venu d’un tiers est recalculé depuis la base ou les comptes
  officiels, sinon retiré — jamais gardé sans source. Test dédié dans `niveau2.test.ts`.
  Reste à traiter : 3 cours hors niveaux (Dangote) citent encore Sika et Daba Finance.
- **Erreur évitée** : le cours fourni (repris de S&P) donnait à Sonatel 133 Md de dette
  nette en 2025 ; ses comptes publiés donnent une **trésorerie nette** de 133,4 Md.
  ⚠️ `cash_flow_statements.flux_tresorerie_disponible` de SNTS 2025 vaut 363,956 en base,
  incohérent avec flux − investissements (392,388) : ne pas l’utiliser, recalculer.
- **Modifier une leçon** : éditer le générateur, relancer, puis une migration de
  remplacement gardée par titre (modèle `0259`). Insérer des leçons en tête décale
  `academy_progress`/`academy_notes` (modèle `0258`, décalage par +1000).

### Ajouts (passage 2026-11-24) — Academy niveau 3 : les bougies, sur des séances réelles

PR #380, #381, #382. Migrations `0261` et `0262` **appliquées** après déploiement,
vérifiées en base et en production (compte test Premium).

- **Leçon 1 enrichie** (`niveau3/l01-lire-graphique.json`, 0261) : anatomie d’une bougie,
  six figures, cinq ateliers de chandeliers, pièges propres à la BRVM, 12 questions.
  Convention rappelée : **vert = hausse** à la BRVM (le document fourni disait l’inverse).
- **Leçon 2 recentrée** (`niveau3/l02-chandeliers.json`, 0262, générée par
  `scripts/academy-lecon2-bougies.mjs`) : les quatre figures à trois bougies (étoiles du
  matin et du soir, trois soldats, trois corbeaux), chacune avec son atelier ; les règles
  de repérage écrites ; les vraies bougies de six valeurs ; puis ce que montrent
  4 923 bougies réelles (2021-2026).
- **Moteur pur** `lib/academy/figuresBougies.ts` (sans import, testé par
  `figuresBougies.test.ts`) : seuils dans `SEUILS_BOUGIES`, une séance sans échange ou
  sans OHLC complet n’est **jamais** lue comme une figure, pas de chevauchement d’une
  même figure. **Aucun écart d’ouverture exigé** : l’ouverture égale la clôture de la
  veille dans 40,9 % des séances, l’exiger rendrait les étoiles introuvables.
- **Simulateurs** `bougies` (séances réelles, 1 à 6 codes, 10 à 60 séances) et
  `figure_bougies` (atelier de 2 à 5 bougies modifiables, cohérence OHLC vérifiée par le
  schéma), rendus par `components/academy/lecon/SimulateurBougies.tsx` (SVG). `/api/academy/serie`
  renvoie désormais `ouverture`/`haut`/`bas`/`volume` : `null` si absent ou ≤ 0, **jamais
  remplacés par la clôture** (ce qui dessinerait une bougie plate inventée).
- **La mesure** (`scripts/academy-lecon2-stats.mjs` → `niveau3/sources/bougies-brvm-2026-11-24.json`) :
  sur les 10 valeurs les plus échangées, 38,6 % des séances seulement sont lisibles en
  bougie ; mouvement à 5 séances comparé au taux de base **dans le sens de la figure**,
  intervalle de Wilson à 95 %, 30 cas minimum. **Aucune figure ne fait nettement mieux
  qu’une séance quelconque** ; l’avalement baissier fait même moins bien (33,6 % de
  baisses contre 42,0 %). La leçon le dit, et ses tests vérifient que chaque verdict suit
  le calcul. ⚠️ Ne pas réécrire une figure comme « signal » sans une nouvelle mesure.
- ⚠️ Un curseur `.lp-curseur` (grille à trois colonnes) ne tient pas dans une cellule
  `.lp-champs` : il s’y réduit à un point. Le placer dans un bloc `.lp-curseurs` (#382).
- **DÉFAUT CORRIGÉ — indicateurs « Données réelles » figés au 23 octobre.** Les blocs
  `donnees_reelles` de vue `technique` (moyennes, RSI) de TOUT le niveau 3 lisaient leurs
  clôtures en une requête `.limit(1000)` triée par date croissante
  (`lib/academy/donneesServer.ts`). À onze codes × 113 séances (1 243 lignes), PostgREST
  coupait EN SILENCE les séances les plus récentes : le 24 novembre, le tableau s’arrêtait
  au 23 octobre. Paginé (`fetchAllRows`, second tri sur `code`), vérifié sur la base :
  1 243 lignes distinctes, dernière séance pour les onze codes. ⚠️ Chaque code ajouté à un
  bloc `technique` augmente ce volume : ne jamais revenir à une lecture non paginée.

### Ajouts (passage 2026-11-24) — Academy niveau 3 : moyennes mobiles et RSI, mesurés

PR #384, #385. Migrations `0263`, `0265`, `0266` **appliquées** après déploiement,
vérifiées en base et en production (compte test).

- **Leçon 3 (moyennes mobiles)** : atelier `moyenne_glissante` (`AtelierMoyenne.tsx`,
  `moyenneGlissante`) ; simulateur `technique` avec `methode` simple | exponentielle et
  `dernierCroisementMoyennes` (croisement des DEUX moyennes, distinct du passage du cours
  sous sa moyenne longue) ; écart du cours à chaque moyenne dans le tableau « Données
  réelles » (`ecart20Pct`, `ecart50Pct`). Mesure `scripts/academy-lecon3-stats.mjs` :
  1 465 croisements 20/50, toutes actions, 2021 → 23/11/2026 ; aucun ne fait nettement
  mieux qu’une séance quelconque (croisements isolés et sous-périodes compris).
- **Leçon 4 (RSI)** : atelier `rsi_pas_a_pas` (`AtelierRsi.tsx`, `rsiPasAPas` testé
  **égal à `rsiSeries`**) ; `lectureRsi` signale les séances sans échange de la fenêtre
  et le RSI figé. Section « Focus BRVM : rendre le RSI intelligent pour les acteurs
  régionaux » (titre exigé par l’exploitant, testé). Mesure
  `scripts/academy-lecon4-stats.mjs` : ni la survente ni le surachat n’ont annoncé la
  suite à 20 séances, dans aucune classe de liquidité.
- ⚠️ **RSI figé** : avec le lissage de Wilder (celui de WESTBOURSE), un cours inchangé
  fait décroître hausse et baisse moyennes du même facteur, donc le RSI garde
  indéfiniment sa dernière valeur (SEMC 46,4 et SICC 56,3, sans échange depuis le
  15/09/2026). Ce n’est pas une zone neutre : c’est une absence de marché.
- **Faits mesurés, réutilisables** (2021 → 23/11/2026) : seuils 80/20 pour les valeurs
  peu liquides **non confirmés** (classe C 9,2 % des séances en surachat contre 13,6 %
  en A) ; survente toujours sous la moyenne 50, surachat toujours au-dessus (2 289 et
  6 429 séances, aucune exception) ; détachement de dividende : −8,8 points de RSI en
  médiane (34 cas 2026), détachements de mai à septembre ; janvier est le mois le plus
  calme, pas l’été (valeur échangée médiane 2023-2025).
- **Limites des données** : `liquidity_daily` n’existe que depuis le 17/07/2026 (les
  classes appliquées à l’historique sont celles d’aujourd’hui) ; `valeur_echangee` n’est
  renseignée sur toutes les lignes que depuis 2023 ; un volume nul n’est enregistré
  presque qu’en 2026 (avant, une séance sans échange est souvent une ligne absente).
- ⚠️ **Deux erreurs de ma part, corrigées par 0265** : (1) export lu PENDANT la séance,
  donc des cours intraday pris pour des clôtures ; toute mesure s’arrête désormais à la
  dernière séance COMPLÈTE (`FIN` dans les scripts). (2) générateur non idempotent
  (`[...ancienne.liens, …]`), d’où des liens triplés en production ; un générateur de
  leçon ne reprend RIEN de sa sortie précédente, et `niveaux3-4.test.ts` interdit les
  liens en double.
- **Non repris de la relecture fournie** : les lignes « candidat à surveiller » et les
  fondamentaux non vérifiés (conseil sur une valeur) ; les affirmations contredites par
  la mesure sont listées dans la PR #385.


### Ajouts (passage 2026-11-26) — Sécurité des comptes : plafond d'appareils, signaux, rapport Telegram

Migration `0273_securite_comptes.sql`. Décisions de l'exploitant : Premium plafonné à
**3 appareils**, ACTIF tout de suite ; gratuits sans plafond (détection des inscriptions
groupées seulement) ; rapport quotidien Telegram. Conseil Fable tenté, indisponible
(crédits) : relecture adverse faite à la place.

- **Le journal des connexions était aveugle** : `auth_events` (0092) n'avait JAMAIS
  enregistré une connexion (10 déconnexions en tout), la connexion par code se faisant
  dans le navigateur. `POST /api/securite/connexion` (appelé par `SignInClient` après le
  code) et `/auth/callback` (Google, via `after()`) journalisent désormais la connexion
  (pays, `session_id`, une ligne par session, seulement si la session a < 15 min).
- **Plafond** (`lib/securite/plafond.ts`, pur, testé) : « appareil » = CRÉNEAU (système +
  préfixe réseau), pas session — Chrome et le navigateur intégré de Gmail sur le même
  téléphone comptent pour UN. Le créneau le moins récemment utilisé ferme en entier ; la
  session qui vient de se connecter n'est JAMAIS fermée ; admins et comptes `qa_e2e`
  exemptés. Garde-fou : > 40 fermetures ou > 10 récentes en un passage = rien n'est fermé
  + Telegram. E-mail seulement pour une session utilisée dans les 14 jours.
- **Fermer une session = supprimer la ligne `auth.sessions`** (`securite_fermer_sessions`,
  SECURITY DEFINER, service_role, 50 max, journalisée). Le jeton d'accès reste valide
  jusqu'à 1 h pour le middleware (`getClaims`), mais `getUser()` le refuse aussitôt : les
  pages et API serveur coupent immédiatement.
- ⚠️ **`auth.admin.signOut(userId)` ne marche pas** : il attend le JETON d'une session.
  Le bouton « Déconnecter tous les appareils » de `/admin/users/[id]` renvoyait une erreur
  depuis toujours ; il passe par `fermerToutesSessions`.
- **Déconnexion = cet appareil seulement** (`signOut({ scope: 'local' })`) : le défaut
  `global` fermait TOUS les appareils. « Déconnecter les autres appareils » est sur
  `/account/security` (section « Appareils connectés », même regroupement que le plafond).
- **Signaux** (`lib/securite/signaux.ts`, `SEUILS` affichés tels quels) : sièges disputés
  (fermetures de sessions encore utilisées), appareils distincts, pays, changement de pays
  < 6 h, usage IA vs médiane Premium, inscriptions même réseau + même user-agent. Aucune
  sanction automatique (art. 22) ; « légitime » neutralise 90 jours.
- **Suspension du Premium** = décision `securite_decisions`, lue par `getEntitlements`,
  par `premiumEffectif` (6 routes IA qui lisent `is_premium` directement) et par le
  middleware `/premium/*` via `premium_suspendu_moi()` (booléen, auth.uid() seul). Ni
  `profiles.is_premium` ni la facturation ne sont touchés. Lecture en échec = PAS de
  suspension. ⚠️ Toute nouvelle route qui lit `is_premium` directement doit passer par
  `premiumEffectif`, sinon une suspension ne la couvre pas.
- **Console** `/admin/securite` (+ fiche `[id]`, permission `users.suspend`, mode du
  plafond `settings.write`) ; motif obligatoire et INTERNE (jamais dans un e-mail).
- **Cron** `securite.yml` : horaire (:23, instantané + plafond) et 07:05 UTC (signaux +
  rapport Telegram, compteurs seulement, verrou `securite_rapports`). `ok:false` = rouge.
- **Non couvert** : téléchargements de dossiers PDF et vidéos Academy (non journalisés) ;
  échecs de connexion (le code se vérifie dans le navigateur).

### Ajouts (passage 2026-11-26) — Academy : cours IPO BRVM à la place du cas Dangote

Migration `0275_academy_cours_ipo_brvm.sql` **à appliquer** (aucun déploiement
préalable requis : le contenu n'utilise que des blocs déjà acceptés par le schéma).

- **Nouveau cours** `introduction-en-bourse-ipo-brvm` (7 leçons, 27 questions) :
  conditions d'admission, 8 étapes, souscription/allocation/frais, PER/P/B/dividende,
  marché avant et après, quatre IPO réelles (Orange CI, LNB, BIIC, Bridge Bank) et le
  contre-exemple BGFI Holding (BVMAC). Source : `contenus/autres/<slug>.json`, testé par
  `ipo-brvm.test.ts` (dont égalité stricte avec la migration).
- **Le cours Dangote** `ipo-et-processus-brvm-cas-pratique-de-l-introduction-de-dang`
  est DÉPUBLIÉ, pas supprimé (modèle 0242) : repasser `published` à true le republie.
- **Choix de l'exploitant** : nouvelle URL ; aucun site tiers cité (faits BRVM, BVMAC,
  gouvernement du Bénin, dépliant BGFI ; le reste en calcul annoncé) ; pas de partie
  d'actualité (OPV Coris, périmée dès janvier 2027). Bridge Bank : 67,5 Md = total BRVM
  des quatre offres (352,13) moins les trois autres. Exemples de valorisation sur une
  banque FICTIVE. Les cours après IPO sont lus en base (`donnees_reelles` vue `cours`).

### Ajouts (passage 2026-11-28) — Leçon 1 premium « Lire un rapport annuel » (cas Sonatel 2025)

Spec `docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md`, plans
`docs/superpowers/plans/2026-11-28-academy-lecon1-premium-phase1.md` et `-phase2.md`.
PR #427 à #431. Migration `0283` **appliquée** (pose `experience: 'rapport-annuel'` sur la
leçon d'index 8 du Niveau 2 ; à appliquer APRÈS déploiement, sinon le cours est illisible).

- **Expérience dédiée** sur le modèle de la Leçon 7 (`LessonContent` aiguille).
  Le texte de la base est rendu EN ENTIER via `SectionLecon` (sorti de `LessonContent`) ;
  les composants passent par des **emplacements optionnels** (`slots` : points, étapes,
  avant/après les blocs). Rattachement par index ET titre (`ancres.ts`) : un titre retouché
  rend la section en rendu standard, jamais un texte perdu.
- **Documents authentiques** : `scripts/academy/extraits_sonatel_2025.py` (PyMuPDF,
  `python -P`) télécharge le communiqué officiel, vérifie son SHA-256, recadre 10 extraits,
  calcule chaque zone d'annotation DANS le PDF et compare le chiffre imprimé à
  `sonatel-2025.json` (36 annotations ; un écart arrête tout). Il écrit
  `lib/academy/cas/sonatel-2025.extraits.json` (généré, ne pas éditer). Aucune signature ni
  nom d'associé. C'est un **communiqué**, pas le rapport annuel : la page le dit.
- **Chiffres** : `lib/academy/cas/derivations.ts` (pur, testé). Chaque chiffre porte une
  étiquette publié / calculé / exemple. Trois **arrondis du communiqué** sont montrés, jamais
  absorbés (flux +1 M, résultat −1 M, capitaux propres part du groupe + minoritaires = total
  − 1 M). Test de **traçabilité** : tout chiffre affiché (`tabular`) doit venir de la source
  ou d'un calcul testé. Les mots (`sonatel2025Textes.ts`, `editorial.ts`) ne contiennent
  aucun chiffre (test) ; les mises en situation injectent les valeurs par `{clés}`.
- **Composants réutilisables** `components/academy/premium/` (bandeau, navigation collante,
  objectifs, frise, mises en situation, bibliothèque, fiche mémo) et `finance/` (visionneuse
  annotée avec zoom `<dialog>`, cartes, indicateurs, cascade, bilan à l'échelle, dividende,
  simulateur, étiquette). Graphiques en listes lisibles, barres décoratives, pas de Recharts.
- ⚠️ **Raccourci ← / → du lecteur** : il changeait de leçon depuis les onglets d'une
  visionneuse. `lib/academy/raccourcis.ts` (testé) ignore désormais une touche déjà traitée,
  avec modificateur, ou venue d'onglets / curseur / liste / dialogue ouvert.
- ⚠️ **Impression isolée** : masquer le reste en `visibility: hidden` imprimait la fiche
  puis des dizaines de pages blanches. La fiche mémo pose une COPIE dans `<body>` et passe
  le reste en `display: none` le temps de l'impression.
- ⚠️ **React 19 précharge toute image non différée** : l'image du zoom n'existe que
  dialogue ouvert (sinon ≈ 150 ko par visionneuse dès l'ouverture de la page).
- Tableaux défilants des leçons (`.lp-table-wrap`, toutes leçons) : région focalisable et
  nommée (axe `scrollable-region-focusable`). Audit axe WCAG A/AA de la leçon : 0 violation
  (mesuré avec « réduire les animations » : l'animation au défilement fausse le contraste
  mesuré en cours d'entrée).

### Ajouts (passage 2026-11-29) — Assistant WhatsApp : correctifs et compte rendu Telegram

Branche `fix/whatsapp-chatbot-cr`. Relevé en base le 2026-11-29 (lecture seule) :
`whatsapp_chatbot` = `free` (quota_free 2), `whatsapp_jev` = `free` (quota_free 1),
`whatsapp_agent` = `free` (3 / 100), tous les deux posés le 2026-11-04 : l'assistant est
**ACTIF**, la mention « livré COUPÉ » ci-dessus ne décrit que la livraison.

- **Jev « humain » à toute confiance → console** (`aiguillage/decider.ts`) : sous le
  seuil, l'étiquette retombait sur `aiguillage_actuel`, c'est-à-dire sur l'IA. Seule
  l'étiquette retenue compte (un « humain » simple second ne force rien).
- **Fiche produit** : `lib/contact/ficheProduit.ts` (source UNIQUE, celle de l'email)
  est ajoutée au prompt WhatsApp par `chatbot/produit.ts`, avec une note : aucun bloc
  fixe ne suit la réponse, aucun montant écrit, tarif = lien `/pricing`. Ses nombres
  (« 4 niveaux »…) sont admis par le verrou des chiffres ; un prix inventé reste refusé.
- **Cadence anti-bannissement** (`chatbot/rythme.ts`) : « écrit… » (WAHA `startTyping` /
  `stopTyping`, `Passerelle.indiquerSaisie`, facultatif, best-effort, 2,5 s max) puis
  1,5 à 3,5 s aléatoires avant CHAQUE réponse de l'assistant. Un échec de l'indicateur
  n'empêche jamais l'envoi. ⚠️ Endpoints WAHA non éprouvés sur le serveur réel.
- **Réponse tronquée** : `callAgentLlm` traite `finish_reason: 'length'` comme un échec
  du fournisseur (suivant essayé, jamais de texte coupé envoyé), y compris sur des
  arguments d'outil coupés. Même règle que `lib/server/redacteur.ts`.
- **Avertissement** (`textes.ts`, `piedPour`) : pied complet au premier échange ; ensuite
  « _Information, pas un conseil en investissement._ » sous toute réponse qui parle de
  marché (chiffre, retour d'outil, code de valeur) ET au moins une fois par 24 h (aucun
  échange assistant de moins de 24 h dans la mémoire). Heuristique large, assumée.
- **Quota des numéros non liés** : lu dans `feature_flags.whatsapp_chatbot.quota_free`
  (`chatbot/regles.ts`, repli 1) au lieu du 1 codé en dur. Le texte de quota est au
  pluriel (« vos questions du jour »).
- **Masquage** : `whatsapp/agent.ts` (abonnés liés) masque e-mail et téléphone avant
  l'IA et la mémoire, comme l'assistant ouvert à tous.
- **Compte rendu Telegram à CHAQUE réponse IA envoyée** (`chatbot/rapport.ts`,
  `lib/server/whatsappChatbot.ts`) : conversation privée de l'exploitant
  (`TELEGRAM_CHAT_ID`, préfixe « WhatsApp IA »). Contenu : canal, palier
  (inconnu/lié/Premium), fournisseur LLM retenu, outils appelés, question et réponse
  (masquées : e-mail, téléphone, identifiants WhatsApp, suites de 9 chiffres ou plus ;
  1 300 caractères chacune, message < 3 500). **Jamais de numéro ni d'identifiant de
  conversation.** Envoi en arrière-plan (`waitUntil`), APRÈS l'envoi à l'utilisateur :
  un échec Telegram ne change rien. `alerterExploitant` accepte `longueurMax`
  (défaut 900, inchangé pour les autres appelants).
- **Alerte de repli** : quand l'assistant renonce et passe à la console (plafond
  global, compteur de budget illisible, aucun fournisseur, envoi refusé, erreur
  interne), une alerte courte part, sans texte utilisateur, au plus une par motif et
  par 10 minutes (une panne ne doit pas inonder la conversation de l'exploitant).
- ⚠️ **RGPD** : le texte des questions (masqué) est désormais relayé vers Telegram
  (conversation privée de l'exploitant). Décision de l'exploitant ; à mentionner dans
  `docs/RGPD.md` et `/confidentialite` si ce n'est pas déjà couvert.

### Ajouts (passage 2026-12-22) — Publications : brvm.org en seconde source, porte anti-jumeaux

Avis Fable (2 consultations) : option A' — « aucun jumeau par construction ».
Deux relectures adverses, 1 558 tests scraper verts. Migrations `0302`
(appliquée : événement NEIC T3 réaligné) et `0303` (`publication_copies`).

- **Le manque** : BDFIN n'a pas tout. Le 2026-12-22, 61 rapports récents
  n'existaient que sur www.brvm.org (SITAB S1/T3 2026, SGBCI T3, ORANGE CI S1,
  PALM CI S1, comptes 2025 de BOA Bénin, vrai semestriel SONATEL — la ligne
  BDFIN pointe vers « 1st Quarter Results »…).
- **Collecteur** `scraper/src/publications/` : `brvmOrg.ts` (pur : pages,
  table slug → code, `preparer`, `trierCandidats`, `douteJumeau`),
  `runPublicationsBrvm.ts`. CLI `publications:brvm [--ecrire] [--pages=N]
  [--depuis=AAAA-MM-JJ] [CODE…]`, À BLANC sans `--ecrire`. Cron
  `publications-brvm.yml` dimanche 07:00 UTC (veille de `interim.yml`), qui
  écrit. 11 s entre requêtes (Crawl-delay 10), User-Agent sans donnée perso.
  Échec franc : page d'index inconnue ou disparue, page vide, code inconnu,
  `--pages` invalide, format du site changé (> 50 % sans date ou illisibles).
- **Porte anti-jumeaux** (`sens.ts`, appliquée dans
  `repository.upsertPublicationsDetail`, donc AUSSI à la collecte BDFIN
  quotidienne) : un document n'entre pas si sa copie existe sous l'autre
  source — même URL d'un autre collecteur, ou même clé jumelable
  (`cleJumelable` : nature, année, période, révision, IFRS, attestation jointe,
  MÊMES mots distinctifs ; clé corroborée par le nom du fichier ; URL présente)
  sur un autre hôte, à 15 jours au plus (`dateDuDocument` : préfixe AAAAMMJJ du
  fichier, BDFIN liste parfois des semaines en retard). La copie écartée va
  dans `publication_copies` ; un échec d'écriture y fait échouer l'appel.
- ⚠️ **Asymétrie assumée** : écarter un document distinct le fait disparaître
  de trente consommateurs, laisser passer un jumeau le fait lire deux fois. Au
  doute la porte LAISSE PASSER ; côté brvm.org, le doute (`douteJumeau`) fait
  NE PAS insérer, et le cas est nommé (« à vérifier »).
- **Mesuré** : sur 4 773 lignes BDFIN, 10 paires de même clé jumelable à moins
  de 15 jours, toutes des republications au libellé identique. Pièges trouvés
  par la relecture : comptes « provisoires » puis « approuvés », sociaux puis
  consolidés, partie 1/2, « semestriels au 30 juin » lus comme annuels, rapport
  des CAC « sur les états financiers » lu comme les comptes, gabarits BOAB sans
  URL qui bloquaient le vrai PDF.
- **Reprise** : trois jumeaux SICOR saisis à la main (`ajout-publications-brvm.ts`)
  consignés puis retirés par 0303. ⚠️ Changer `publications.source_url` impose
  de réaligner l'événement dérivé (`market_events.dedupe_hash` contient l'URL) :
  c'est l'objet de 0302.

### Ajouts (passage 2026-12-23) — Moteurs d'après séance : séance CLOSE, jamais l'intraday

Avis Fable (1 consultation, suivi). 1 566 tests scraper verts, tsc vert.

- **Le défaut** : liquidité et Conseiller calculaient « la dernière date de
  `brvm_actions_daily` ». Le cron de `score.yml` (16:00) partait 5 à 20 h en
  retard et tombait parfois le lendemain EN SÉANCE : il calculait l'intraday du
  jour et sautait la veille. 01/12 et 14/12/2026 absents de `liquidity_daily`,
  `conseiller_facteurs`, `conseiller_signaux` ; 02/12 et 15/12 calculés en séance.
- **Séance close** (`scraper/src/cloture/seancesCloses.ts`, pur + testé) :
  `confirmee` (règle `evaluerCloture`, heure = PREMIER run `daily` qui confirme)
  ou `succession` (une séance ultérieure existe en base ; heure = minuit UTC le
  lendemain). Le second mode existe parce que BDFIN reste parfois bloqué des
  jours sur une séance ancienne (14/12 jamais confirmé). La dernière date en base
  n'est jamais close sans confirmation.
- **Liquidité** : `runLiquiditeSeancesCloses(fenetre=10)` (re)calcule les séances
  closes ABSENTES ou calculées AVANT leur clôture (`updated_at` < heure de
  clôture), lectures bornées à la séance cible. Rien de clos = échec (code 1).
  Rattrapage plus large : `npm run liquidity -- --fenetre=20`.
- **Conseiller** : `chargerHistorique({ jusqua })` coupe les cours à la cible
  (calendrier, nettoyage, ruptures recalculés sur la série coupée). Facteurs et
  signaux visent la dernière séance close. ⚠️ **`conseiller_signaux` n'est JAMAIS
  rattrapé** (registre d'époque du test pré-enregistré) : une séance manquée
  reste un trou, NOMMÉ dans `scraper_runs.metadata.seances_manquees`. Vérifié :
  signaux recalculés au 22/12 avec l'historique coupé = registre (0 divergence).
- **`range52` inchangé, volontairement** : il écrit sur la DERNIÈRE ligne, celle
  que le frontend lit ; viser la séance close laisserait la ligne du jour sans
  bornes (avis Fable).
- **Déclenchement** : `score.yml` part sur `workflow_run` de `bdfin.yml`
  (succès seulement) ; le cron 16:00 reste en rattrapage. Plusieurs passages le
  même soir sont sans effet (idempotence).
- **Reste ouvert (décision exploitant)** : les signaux d'époque du 02/12 et du
  15/12 ont été écrits EN SÉANCE et sont figés. Faut-il que le test
  confirmatoire écarte les lignes créées avant la clôture de leur séance ?
  Amendement au protocole pré-enregistré : pas fait sans décision.

## 9. Bugs connus / limites

- **Calibrage scraping requis** : les sélecteurs CSS et noms de contrôles
  ASP.NET (login, sélecteur de date, GridView) dans `scraper/src/client/auth.ts`,
  `scrapers/activitesMarche.ts`, `parsers/*.ts` et `events/parser.ts` sont des
  **valeurs par défaut** basées sur les conventions WebForms. À confirmer sur le
  markup réel (voir `docs/SCRAPER.md` §4). Le mode `--mock` permet de tout
  développer sans cette dépendance.
- **OHLCV** : les sources (BDFIN, brvm.org) ne fournissent pas high/low intraday.
  Les bougies hebdo des indices (dashboard) sont construites avec open = clôture
  veille et close = valeur du jour (corps réel, sans mèches) — honnête, pas de
  high/low inventés. Les cours actions restent des courbes de clôture + volume.
- **SIGNAUX QUASI MUETS — calibrage des seuils (constaté le 2026-09-10).**
  Sur **3 533 signaux depuis le 1er juin**, 98 % sont `HOLD` : seulement 1,05 %
  dépassent `+0,6` et 0,82 % passent sous `-0,6`. Or `score_total` a une médiane
  de **0,011**, un 99e centile à **0,604** et un maximum à 0,821 — les seuils
  `BUY_THRESHOLD = 0.6` / `SELL_THRESHOLD = -0.6` de `scoring/score.ts` sont donc
  posés **au centile 99**. Mécanique en cause : le score est une moyenne pondérée
  de sous-scores bornés à ±1, et la moyenne écrase vers zéro. Depuis le 1er août :
  980 `HOLD`, 20 `BUY`, **aucun `SELL`**.
  ⚠️ **Ne pas « corriger » en abaissant le seuil sans décision produit** :
  descendre à ±0,45 rendrait ~13 % des signaux actionnables, c'est-à-dire
  fabriquerait des recommandations d'achat. Deux options, et le choix engage
  l'argent des utilisateurs : (a) recalibrer les seuils sur la distribution
  réelle, (b) assumer l'abstention et le dire. **L'option (b) a été appliquée au
  niveau du discours** — `PlatformUniverses` et `AppPreview` annoncent désormais
  que le moteur s'abstient tant que rien n'est net. La calibration reste ouverte.
  **Banc d'évaluation (2026-10-31)** : `npm run eval:signaux`
  (`src/signaux/evaluation.ts`, cron `eval-signaux.yml` le samedi) mesure
  l'écart au marché à 5/20/60 séances par tranche de score, sur des cas
  **indépendants**, avec intervalle à 95 %. ⚠️ **RÈGLE : aucun seuil de
  `scoring/score.ts` ne change sans un verdict « prouvé » du banc dans le bon
  sens.** Premier passage (5 259 signaux, 25/05 → 30/10) : **rien de prouvé**.
  Une mesure naïve donnait −2,9 % pour les achats à 20 séances ; dé-chevauchée,
  il reste −0,9 % dans [−5,6 ; +4,4] — du bruit. Abaisser le seuil n'aurait
  rien amélioré : aucune tranche d'achat ne montre de gain établi.
- **mv_signal_inputs** ne matérialise que la dernière séance : le scoring d'une
  date passée précise est partiel (voir `docs/SCORING.md` §6).
- **Comparatif dividendes** : dépend de l'ingestion des dividendes (mock fourni).
- **Pas de typecheck complet exécuté** ici (deps non installées dans
  l'environnement de build) — seul un contrôle syntaxique esbuild a été fait.
  Lancer `npm run typecheck` dans chaque dossier après `npm install`.
- **lint** : `scraper` référence eslint mais sans fichier `eslint.config.js`
  (à ajouter si on veut lint). Non bloquant.
- **PANNE EMAIL SILENCIEUSE DE 7 SEMAINES (23/07 → 17/09/2026).** `RESEND_API_KEY`
  était invalide côté GitHub et **totalement absente de Vercel**. Conséquence :
  aucun email envoyé depuis le 23 juillet — `notifications_log` ne portait plus
  que du `telegram` et de la `console`. **`alerts.yml` affichait « success »
  pendant tout ce temps** : `dispatch` ne lève pas quand un canal refuse, il
  retombe sur la console. Découverte par accident, parce que le job d'envoi des
  dossiers, lui, **échoue bruyamment** (code 1 + `statut='echec'` + raison dans
  `dossier_envois`).
  ⚠️ **La leçon générale** : un workflow vert ne prouve pas qu'un message est
  parti. Tout nouveau canal doit journaliser son échec, pas seulement son
  succès. Vérifier la délivrabilité par la DONNÉE (`notifications_log`,
  `dossier_envois`), jamais par la couleur du run.
  ⚠️ **Piège de validation** : une clé Resend à portée « Sending access » ne
  peut PAS appeler `GET /domains` — elle y répond 401 tout en étant valide. Pour
  tester une clé sans rien envoyer : `POST /emails` avec un corps VIDE ; 401
  « API key is invalid » = mauvaise clé, 422 `missing_required_field` = bonne.
  Scripts de rotation : `~/.claude/resend-key.ps1` et `resend-vercel.ps1`.

## 10. Prochaines tâches prioritaires

1. **Brancher un provider de paiement live** (CinetPay ou PayDunya) : implémenter
   `lib/billing/<provider>.ts`, l'ajouter au registry, définir `PAYMENT_PROVIDER`,
   et faire appeler `activateSubscription` par le webhook du provider. Le flux
   manuel (intention + confirmation admin) fonctionne déjà. Voir `docs/ADMIN_BILLING.md` §4.
2. ~~Fondamentaux des 4 sociétés sans source~~ — **FAIT** (correction 2026-12-23 :
   cette entrée était périmée). BICB, BOAB et CABC ont leurs comptes annuels
   2021-2025 et leurs intermédiaires 2025-2026 (collecteur `publications:brvm`
   puis `interim.yml`). BICB : rapports 2025 en normes locales rejetés, série
   intermédiaire toute IFRS (migration `0307`). **Reste SVOC** (MOVIS CI, plus
   cotée depuis mai 2019) : comptes de résultat 2015-2019 conformes aux PDF,
   **bilans 2018-2019 absents** — `npx tsx scripts/reextract.ts SVOC` (frontend)
   les extraira, bloqué au 2026-12-23 par le crédit DeepSeek (402).
3. ~~Planifier les workers~~ — **FAIT** (correction 2026-07-13 : cette entrée était
   périmée et m'a fait affirmer à tort qu'ils ne tournaient pas). `score`, `events`,
   `dividends`, `alerts`, `bdfin`, `veille`, `macro-bceao`… sont tous planifiés en
   **GitHub Actions** (`.github/workflows/*.yml`). **Toujours vérifier `ls .github/
   workflows/` plutôt que de se fier à cette liste.**
4. ~~Playwright~~ — **installé** (`e2e.yml`). Étendre la couverture si besoin.
5. Calibrer les sélecteurs **BDFIN** (auth Forms) si on réactive cette source ;
   `brvm.org` public est déjà calibré (parser + fixture de régression).
6. V3 module rapports : sentiment réel, corrélation événements/signaux.

> Cron intraday : déjà actif via **pg_cron + pg_net** (secret Vault `github_pat_brvm`
> déclenchant `intraday.yml`). L'historique des indices s'étoffe séance après séance.

## 11. Précautions avant modification

- **Ne jamais commiter de secret.** Identifiants uniquement en `.env.local` /
  secrets de plateforme. Le code lit l'environnement. Filet côté GitHub : la
  détection de secrets et le blocage au push sont actifs (2026-09-18) — un
  push contenant une clé reconnue est REFUSÉ. Ne jamais le contourner par
  « allow secret » sans avoir d'abord roté la clé.
- **Garder le frontend découplé de BRVM** : il ne lit que Supabase. Ne pas
  appeler le site BRVM depuis le frontend.
- **Préserver l'idempotence** des upsert (clés de conflit) — sinon doublons.
- **Toujours fournir un fallback mock / "aucune donnée"** : la base peut être
  vide ; chaque page le gère déjà.
- **Après toute modif** : `npm run typecheck` + `npm test` (scraper) ; vérifier
  que les pages gèrent l'état vide.
- **RLS** : ne pas exposer la clé `service_role` au frontend ; vérifier les
  policies si on ajoute une table user-scopée.
- **Discipline RLS (obligatoire, pentest 2026-07-09)** : toute nouvelle **table
  OU vue** touchant des données utilisateur = RLS activée **+ policy explicite**.
  Les **vues** ne doivent JAMAIS être en `SECURITY DEFINER` (elles contournent la
  RLS) → utiliser `security_invoker = true`. Sur les **fonctions** sensibles :
  `revoke execute … from public, anon, authenticated;` — **les trois**.
  ⚠️ **`from public` NE SUFFIT PAS** (erreur constatée en prod le 2026-07-13, corrigée
  par la migration `0093`) : Supabase applique un `ALTER DEFAULT PRIVILEGES … GRANT ALL
  ON FUNCTIONS TO anon, authenticated`, qui sont des grants **nominatifs aux rôles**.
  Révoquer `PUBLIC` (le pseudo-rôle « tout le monde ») ne retire pas un grant nominatif :
  les deux coexistent et le nominatif l'emporte. Résultat : `purge_auth_events()`,
  `api_usage_increment()` et `feature_usage_increment()` étaient appelables en `curl`
  anonyme **malgré** leur `revoke … from public`. Après CHAQUE migration : lancer le scan
  `get_advisors` (type security) **et** tester la table/vue avec la **clé anon**
  (`curl …/rest/v1/<objet>` sans login) avant de merger. Voir migrations
  `0079`/`0080` pour le modèle.
- **Cohérence colonnes** : un upsert doit refléter exactement les colonnes de la
  migration correspondante.

## 12. RGPD / Protection des données (by design)

SaaS traitant des données personnelles → conformité RGPD **by design**. Détail et
inventaire des traitements : `docs/RGPD.md`.

### Règles produit

- **Minimiser** les données collectées ; ne jamais ajouter un champ personnel sans
  finalité explicite.
- Prévoir une **durée de conservation** pour chaque table contenant des données
  personnelles.
- Identifier la **base légale** dès qu'une feature touche au marketing, au
  recrutement ou au profiling.
- Éviter les **SDK/traceurs tiers** non justifiés.
- Tout nouveau traitement prévoit : **information** utilisateur, **export**,
  **rectification**, **suppression**.
- Aucun **log** ne contient mot de passe, token, pièce d'identité ou donnée
  sensible (le logger scraper masque déjà les secrets).
- Les **cookies/traceurs non essentiels** sont bloqués sans consentement
  (`components/consent/` : `ConsentProvider`, `CookieBanner`, `CookiePreferences`).

### Règles techniques

- Proposer les changements **SQL avec impact RGPD** (nouvelle donnée perso → finalité,
  rétention, RLS owner, base légale).
- Vérifier **RLS, permissions, rétention, audit logs, secrets** à chaque feature.
- Droits utilisateur câblés : **export** `GET /api/account/export`, **suppression**
  `DELETE /api/account/delete` (doivent couvrir toute nouvelle table user-scopée).

### Mini-checklist obligatoire (toute nouvelle feature touchant des données perso)

> Données collectées · Finalité · Base légale · Conservation · Droits (accès/export/
> rectif/suppression) · Sécurité (RLS, service-role server-only, pas de secret en log).

## Agent skills

### Issue tracker

GitHub Issues (`ebouak/brvm-analyst-pro`, via `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Cinq rôles canoniques (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context (`CONTEXT.md` + `docs/adr/` à la racine). See `docs/agents/domain.md`.

### Conseil avant décision irréversible (fable-advisor)

Avant de t'engager sur une décision **coûteuse à défaire**, consulte d'abord le
skill `fable-advisor` : architecture système ou workflow, schéma de base et
modèle de données, contrat d'API ou de webhook, choix de technologie ou de
prestataire, migration en production, suppression ou renommage de route.
Consulte-le aussi **avant de lancer une boucle, un cron ou une routine non
surveillée** — un défaut de conception s'y répète à chaque itération — et
lorsque tu es bloqué après deux tentatives réellement différentes.

Pourquoi c'est écrit ici : trancher seul une porte à sens unique est
exactement le mode d'échec que ce protocole évite, et le déclenchement ne doit
pas dépendre de mon appréciation du moment.

**Fable facture 2× Opus** (10 $/50 $ par MTok). Le protocole impose ses propres
plafonds : un consult par tâche, trois interactions Fable au maximum. Ne pas
l'utiliser pour de la génération de code — c'est un conseiller en lecture
seule, il rend un verdict, pas un livrable.
