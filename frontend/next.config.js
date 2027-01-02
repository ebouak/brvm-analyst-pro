const { withSentryConfig } = require('@sentry/nextjs');

// Essai Cloudflare (docs/ESSAI_CLOUDFLARE.md) : CF_BUILD=1 allège la mémoire du
// build. Sans cette variable (Vercel, CI), rien ne change.
const CF_BUILD = process.env.CF_BUILD === '1';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Dossier de build surchargeable, pour faire coexister un serveur de DEV et
  // un serveur de PROD sur la même copie du dépôt. Sans ça les deux se
  // disputent `.next` et le dev plante sur un `EINVAL readlink` en lisant les
  // manifestes de production. Vercel n'a pas la variable et garde `.next`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Retire l'en-tête de fingerprinting `X-Powered-By: Next.js`.
  poweredByHeader: false,
  // Commit en ligne chez Cloudflare (Vercel fournit VERCEL_GIT_COMMIT_SHA).
  ...(CF_BUILD ? { env: { COMMIT_CLOUDFLARE: process.env.WORKERS_CI_COMMIT_SHA || process.env.GITHUB_SHA || '' } } : {}),
  // Next 15 : sorti d'`experimental` (anciennement serverComponentsExternalPackages).
  serverExternalPackages: ['@react-pdf/renderer', 'docx'],
  experimental: {
    // Permet l'upload de PDF/images via Server Action (défaut 1 Mo trop bas).
    serverActions: { bodySizeLimit: '10mb' },
    ...(CF_BUILD ? { webpackMemoryOptimizations: true, cpus: 1 } : {}),
    // instrumentation.ts (init Sentry) est chargé par défaut depuis Next 15 :
    // l'ancien drapeau instrumentationHook a été retiré.
    // NB : `staleTimes` retiré — suspecté de casser la navigation par <Link>
    // depuis la page d'entrée /dashboard (test e2e). À réévaluer plus tard.
  },
  // ESLint disponible via `npm run lint` mais NON bloquant au build : le code
  // existant n'a jamais été linté → on évite de casser les déploiements Vercel.
  // À durcir progressivement (corriger puis passer à false).
  eslint: { ignoreDuringBuilds: true },
  // Vercel seulement : pas de vérification des types pendant `next build`.
  // Le 2026-11-15, deux constructions d'aperçu (#308, #310) ont été tuées par
  // manque de mémoire (OOM, SIGKILL) précisément à « Checking validity of
  // types », après une compilation réussie ; le projet a dépassé la mémoire du
  // conteneur Vercel. Le contrôle n'est pas perdu : la CI GitHub (ci.yml,
  // « Frontend — typecheck + build ») lance `npm run typecheck` puis un build
  // complet sur chaque PR, et aucune PR n'est fusionnée sans elle.
  typescript: { ignoreBuildErrors: process.env.VERCEL === '1' || CF_BUILD },
  async redirects() {
    return [
      // Squelette premium fusionné avec la vraie page backtest (audit 2026-06-12)
      { source: '/premium/backtesting', destination: '/backtest', permanent: true },
      // Seconde version du tableau de bord retirée le 2026-11-11 : ses deux apports
      // (verdict à règle affichée, cote sur un axe unique) sont repris dans
      // /dashboard, bloc « Lecture de la séance ».
      { source: '/dashboard/v2', destination: '/dashboard', permanent: true },
      // /rendement-reel fusionné dans /rendement-vrai (vue « cours seul · réel »).
      // 308 edge — les query params entrants (code, annees) sont conservés et
      // fusionnés avec mode=reel. Consolide le SEO des deux anciennes URL.
      { source: '/rendement-reel', destination: '/rendement-vrai?mode=reel', permanent: true },
      // Refonte de l'espace Rapports (2026-11-12, lot 2) : quatre produits restent
      // (Dossier valeur, Revue de résultats, Événements, Relevé mensuel). Les
      // anciennes pages redirigent pour qu'aucun lien ne casse.
      { source: '/reports', destination: '/dashboard/reports/events', permanent: true },
      { source: '/dashboard/reports', destination: '/dashboard/reports/events', permanent: true },
      { source: '/dashboard/reports/market/daily', destination: '/dashboard/reports/events', permanent: true },
      { source: '/dashboard/reports/sector/:sector', destination: '/dashboard/reports/events', permanent: true },
      { source: '/dashboard/reports/instrument/:code', destination: '/actions/:code', permanent: true },
      { source: '/rapports/builder', destination: '/rapports/dossiers', permanent: true },
      { source: '/rapports/print', destination: '/rapports/dossiers', permanent: true },
      { source: '/actions/:code/rapport', destination: '/rapports/dossier/:code', permanent: true },
      // Trois cours « fondations » réunis le 2026-12-04 en un seul cours à trois
      // modules (lib/academy/coursGratuits.ts, ANCIENS_COURS_FONDATIONS).
      ...['epargne-et-budget-les-fondations-avant-d-investir', 'psychologie-de-l-investisseur', 'securite-financiere-et-arnaques'].map(
        (ancien) => ({
          source: `/formations/academy/${ancien}`,
          destination: '/formations/academy/fondations-de-l-investisseur',
          permanent: true,
        }),
      ),
    ];
  },
  // En-têtes de sécurité HTTP sur toutes les routes. (Étaient définis dans un
  // next.config.mjs ignoré — Next ne lit que ce next.config.js → ils n'étaient
  // jamais servis. Consolidés ici.)
  async headers() {
    // CSP en mode BLOQUANT. Allowlist vérifiée contre les origines réellement
    // chargées par le navigateur : polices (Google Fonts + Fontshare), Turnstile,
    // Supabase, Sentry, replays formations (YouTube/Vimeo). 'unsafe-inline'/
    // 'unsafe-eval' requis par Next + lightweight-charts. (DeepSeek/Resend sont
    // appelés côté serveur → hors CSP navigateur.)
    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      // 'self' (pas 'none') pour autoriser l'embarquement same-origin : la page
      // /formations/academy charge /academy/index.html dans un iframe. Protection
      // anti-clickjacking tiers préservée (cohérent avec X-Frame-Options SAMEORIGIN).
      "frame-ancestors 'self'",
      "form-action 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://cdn.plot.ly https://eu-assets.i.posthog.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://api.fontshare.com",
      "font-src 'self' data: https://fonts.gstatic.com https://cdn.fontshare.com",
      "img-src 'self' data: blob: https:",
      // Vidéos : Cloudflare R2 depuis le 2026-12-05 — media.westbourse.com (bucket
      // public : séance, leçon 0) et *.r2.cloudflarestorage.com (URL présignées des
      // vidéos Academy payantes). Supabase gardé en repli pour les anciens fichiers.
      "media-src 'self' blob: data: https://*.supabase.co https://media.westbourse.com https://*.r2.cloudflarestorage.com",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.sentry.io https://*.ingest.de.sentry.io https://challenges.cloudflare.com https://api.fontshare.com https://eu.i.posthog.com https://eu-assets.i.posthog.com",
      "frame-src 'self' https://challenges.cloudflare.com https://www.youtube.com https://www.youtube-nocookie.com https://player.vimeo.com",
      "worker-src 'self' blob:",
    ].join('; ');

    // CSP des pages embarquables (/embed/*) : politique identique, mais
    // `frame-ancestors *` — c'est tout l'objet des widgets (médias partenaires).
    const cspEmbed = csp.replace("frame-ancestors 'self'", 'frame-ancestors *');

    return [
      {
        // Adresse provisoire Cloudflare : copie du site, à ne jamais indexer.
        source: '/:path*',
        has: [{ type: 'host', value: '.*\\.workers\\.dev' }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
      {
        // Cache navigateur des images et vidéos de public/ (règle 27 de l'audit
        // de performance). Next les sert sinon en `max-age=0` : chaque visite
        // revalidait logos, drapeaux, photos. Ces fichiers ne portent PAS
        // d'empreinte dans leur nom, d'où un jour et non un an : un logo
        // remplacé est pris au plus tard le lendemain, et en arrière-plan
        // (stale-while-revalidate) sans jamais bloquer l'affichage.
        // Les JS/CSS de /_next/static sont déjà versionnés et immuables (Next).
        // sw.js, manifest.json et les pages HTML ne sont PAS concernés.
        // ⚠️ /api EXCLU : des routes y servent des .mp4/.jpg PRIVÉS (vidéos
        // Academy derrière abonnement) ; un `public` les laisserait en cache CDN.
        source: '/((?!api/|_next/).*)\\.(jpg|jpeg|png|webp|avif|gif|svg|ico|mp4|woff2)',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
        ],
      },
      {
        // Tout SAUF /embed : anti-clickjacking tiers intact.
        source: '/((?!embed).*)',
        headers: [
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' }, // anti-clickjacking tiers, autorise iframe same-origin
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Content-Security-Policy', value: csp },
          // Isolation du contexte de navigation (anti XS-Leaks / cross-window).
          // 'allow-popups' préserve les flux OAuth/popup éventuels.
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
          // NB : pas de CSP Trusted-Types en report-only. Next.js 14 n'est pas
          // conforme Trusted-Types (son bundler crée des TrustedScriptURL hors
          // policy) → l'en-tête report-only ne bloquait rien (0 protection
          // active) et ne faisait que polluer la console. La vraie CSP bloquante
          // ci-dessus (`Content-Security-Policy`) reste la protection effective.
        ],
      },
      {
        // Widgets embarquables par des sites tiers.
        // AUCUN X-Frame-Options ici : l'en-tête legacy PRIME sur la CSP dans
        // tous les navigateurs — le laisser annulerait silencieusement
        // l'ouverture. Pas de COOP non plus (isolerait l'iframe du parent).
        // Pages en lecture seule, sans session ni formulaire : rien à détourner.
        source: '/embed/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Content-Security-Policy', value: cspEmbed },
        ],
      },
    ];
  },
};

// Wrap Sentry : capture runtime (erreurs client/serveur/edge) toujours active.
// L'upload des source maps ne s'exécute que si SENTRY_ORG/PROJECT/AUTH_TOKEN sont
// définis (en CI/Vercel) — sinon ignoré, le build reste vert.
module.exports = withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  silent: !process.env.CI,
  widenClientFileUpload: !CF_BUILD,
  ...(CF_BUILD ? { sourcemaps: { disable: true } } : {}),
});
