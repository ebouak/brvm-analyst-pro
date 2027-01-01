'use client';

// Branche le composant animé SignInPage sur l'auth Supabase :
// OTP e-mail (code 6 chiffres) qui gère connexion ET inscription
// (shouldCreateUser), plus OAuth Google. Aucune dépendance Supabase
// dans le composant UI : tout passe par ces handlers.
import { useRef, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { createClient } from '@/lib/supabase/client';
import { SignInPage } from '@/components/ui/sign-in-flow-1';
import { phIdentify, phCapture } from '@/lib/analytics/posthogClient';
import { estNouveauCompte, nextSur, versEcranWhatsapp } from '@/lib/bienvenue/redirection';

// Clé de site Turnstile (publique — non secrète), lue depuis l'env
// (NEXT_PUBLIC_TURNSTILE_SITE_KEY, définie sur Vercel). Le repli n'est que la
// clé courante du widget Cloudflare « WESTBOURSE » (hostnames : westbourse.com,
// www.westbourse.com, frontend-zeta-ten-22.vercel.app, localhost) — 2026-07-03.
const TURNSTILE_SITE_KEY =
  process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '0x4AAAAAADvOkfhEvBYZQ45q';

export default function SignInClient({
  subscribeNewsletter = false,
  subtitle = 'Connexion ou inscription',
  next,
  emailInitial,
  src,
  apresFormulaire,
}: {
  /** Adresse saisie sur l'accueil : préremplit le formulaire, le parcours reste inchangé. */
  emailInitial?: string;
  /** Abonne l'e-mail à la newsletter après une première vérification réussie (flux signup). */
  subscribeNewsletter?: boolean;
  subtitle?: string;
  /** Destination post-connexion explicite (ex. depuis /societes → /actions/CODE). Prioritaire sur le comportement par défaut (bienvenue/dashboard). */
  next?: string;
  /** Source de campagne de /signup?src= (déjà normalisée) : comptée après une inscription réussie. */
  src?: string;
  /** Contenu discret sous le formulaire d'e-mail (transmis tel quel à SignInPage). */
  apresFormulaire?: ReactNode;
}) {
  const router = useRouter();
  const supabase = createClient();
  const captchaRef = useRef<TurnstileInstance | null>(null);
  const tokenRef = useRef<string>('');

  // Jeton CAPTCHA frais (les jetons Turnstile sont à usage unique).
  const freshToken = async (): Promise<string> => {
    if (tokenRef.current) return tokenRef.current;
    // Force une exécution et attend le token (max ~5 s).
    captchaRef.current?.execute();
    for (let i = 0; i < 50 && !tokenRef.current; i++) await new Promise((r) => setTimeout(r, 100));
    return tokenRef.current;
  };

  // Origine canonique de production — cohérente avec CANONICAL_ORIGIN dans
  // middleware.ts. Le cookie PKCE (code_verifier) posé par signInWithOAuth est
  // lié à l'origine utilisée ici : si un utilisateur arrive par un lien
  // non-canonique (ancien domaine Vercel, apex sans www), window.location.origin
  // diffère de l'origine où Google revient après le middleware, et
  // exchangeCodeForSession échoue au premier essai. On fixe donc l'origine en
  // production ; en local/preview on garde window.location.origin pour ne pas
  // casser le développement (pas de domaine canonique fixe hors prod).
  const CANONICAL_ORIGIN = 'https://www.westbourse.com';

  // ⚠️ RÉSOLU À L'APPEL, jamais pendant le rendu. Ce composant est client, mais
  // Next le pré-rend côté serveur où `window` n'existe pas : évaluer
  // `window.location.origin` au corps du composant lève « window is not
  // defined » à chaque rendu en dev et en preview. En production le ténaire
  // court-circuitait vers l'origine canonique, donc le défaut y était
  // invisible — raison pour laquelle il a survécu si longtemps.
  //
  // L'origine n'est nécessaire qu'au moment de signInWithOAuth, c'est-à-dire
  // après un clic : la calculer là est à la fois plus juste et plus sûr.
  const resoudreOauthOrigin = () => {
    if (process.env.NEXT_PUBLIC_VERCEL_ENV === 'production' || typeof window === 'undefined') return CANONICAL_ORIGIN;
    // Hors Vercel (Cloudflare), la variable n'existe pas : le domaine du site fait foi.
    return window.location.hostname.replace(/^www\./, '') === 'westbourse.com' ? CANONICAL_ORIGIN : window.location.origin;
  };

  return (
    <>
      <div className="fixed bottom-3 left-1/2 z-50 -translate-x-1/2">
        <Turnstile
          ref={captchaRef}
          siteKey={TURNSTILE_SITE_KEY}
          options={{ theme: 'dark', size: 'flexible' }}
          onSuccess={(t) => { tokenRef.current = t; }}
          onExpire={() => { tokenRef.current = ''; captchaRef.current?.reset(); }}
          onError={() => { tokenRef.current = ''; }}
        />
      </div>
    <SignInPage
      showNavbar={false}
      emailInitial={emailInitial}
      apresFormulaire={apresFormulaire}
      // Doit correspondre au réglage Supabase « Email OTP Length ».
      codeLength={8}
      // Cyan DeFi pour coller au thème.
      dotColors={[
        [86, 215, 253],
        [86, 215, 253],
      ]}
      title="WESTBOURSE"
      subtitle={subtitle}
      showNewsletterOptIn={subscribeNewsletter}
      onGoogle={async () => {
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: `${resoudreOauthOrigin()}/auth/callback?next=${encodeURIComponent(next ?? '/dashboard')}${src ? `&src=${encodeURIComponent(src)}` : ''}`,
          },
        });
      }}
      onRequestCode={async (email) => {
        const captchaToken = await freshToken();
        if (!captchaToken) return { error: 'La vérification anti-robot n’a pas pu se charger. Utilisez « Continuer avec Google » ci-dessus, ou réessayez dans quelques instants.' };
        const { error } = await supabase.auth.signInWithOtp({
          email: email.toLowerCase().trim(),
          options: { shouldCreateUser: true, captchaToken },
        });
        tokenRef.current = ''; captchaRef.current?.reset(); // jeton à usage unique
        if (error) return { error: error.message };
      }}
      onResend={async (email) => {
        const captchaToken = await freshToken();
        await supabase.auth.signInWithOtp({
          email: email.toLowerCase().trim(),
          options: { shouldCreateUser: true, captchaToken },
        });
        tokenRef.current = ''; captchaRef.current?.reset();
      }}
      onVerifyCode={async (token, email, opts) => {
        const normalized = email.toLowerCase().trim();
        const { error } = await supabase.auth.verifyOtp({
          email: normalized,
          token,
          type: 'email',
        });
        if (error) return { error: error.message };
        // Flux signup : abonnement newsletter si la case est cochée (best-effort).
        if (subscribeNewsletter && opts?.newsletter) {
          void fetch('/api/newsletter/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: normalized, source: 'signup' }),
          }).catch(() => null);
        }
      }}
      onSuccess={() => {
        // Relie l'activité anonyme pré-connexion au profil identifié (PostHog
        // fusionne automatiquement) — condition du funnel signup → premium.
        // Best-effort : jamais bloquant pour la navigation post-auth.
        void supabase.auth.getUser().then(({ data: { user } }) => {
          if (!user) return;
          // Pays du compte (segmentation CRM) : l'en-tête est lu côté serveur, best-effort.
          void fetch('/api/crm/geo', { method: 'POST', keepalive: true }).catch(() => {});
          // Journal des connexions + plafond d'appareils Premium (la session qui
          // vient de s'ouvrir est toujours gardée). Sans attendre : jamais bloquant.
          void fetch('/api/securite/connexion', { method: 'POST', keepalive: true }).catch(() => {});
          // Source de campagne : le serveur ne compte que si le compte vient d'être créé.
          if (src) {
            void fetch('/api/acquisition/inscription', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ src }),
              keepalive: true,
            }).catch(() => {});
          }
          phIdentify(user.id, { email: user.email });
          // plan: 'free' est un fait (tout nouveau compte démarre gratuit) —
          // pas de propriété 'source' inventée : $initial_referrer, déjà
          // capturé automatiquement par PostHog (autocapture), est la source
          // fiable pour un breakdown par canal (document.referrer à ce point
          // refléterait la navigation interne SPA, pas l'acquisition réelle).
          if (subscribeNewsletter) phCapture('signup_completed', { plan: 'free' });
        });
        // `next` explicite (ex. clic depuis /societes) prime sur le comportement
        // par défaut : depuis la page d'inscription (subscribeNewsletter), on
        // passe par le moment d'accueil « choisissez une action » ; depuis
        // /login, direct au tableau de bord.
        // `next` vient de l'URL : chemin interne seulement (nextSur).
        const destination = next
          ? nextSur(next)
          : subscribeNewsletter
            ? '/bienvenue'
            : '/dashboard';
        // Nouveau compte : écran WhatsApp facultatif d'abord (une seule fois).
        void supabase.auth
          .getUser()
          .then(({ data: { user } }) => {
            router.push(user && estNouveauCompte(user.created_at, new Date()) ? versEcranWhatsapp(destination) : destination);
            router.refresh();
          })
          .catch(() => {
            router.push(destination);
            router.refresh();
          });
      }}
    />
    </>
  );
}
