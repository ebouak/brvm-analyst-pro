'use client';

import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile';
import { Lock } from 'lucide-react';
import ProtectedVideo, { type ProtectedVideoProps } from './ProtectedVideo';
import { PremiumPanel } from '@/components/ui/premium';
import { createClient } from '@/lib/supabase/client';
import { phCapture } from '@/lib/analytics/posthogClient';
import {
  CLE_EMAIL_DONNE,
  cumulerLecture,
  doitBloquer,
  emailValide,
  lienRetour,
  messageErreurEnvoi,
  normaliserEmail,
} from '@/lib/academy/porteEmail';

// Même clé de site que la page de connexion (app/login/SignInClient.tsx).
const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '0x4AAAAAADvOkfhEvBYZQ45q';
const CANONICAL_ORIGIN = 'https://www.westbourse.com';

function lireDrapeau(): boolean {
  try {
    return window.localStorage.getItem(CLE_EMAIL_DONNE) === '1';
  } catch {
    return false;
  }
}
function poserDrapeau() {
  try {
    window.localStorage.setItem(CLE_EMAIL_DONNE, '1');
  } catch {
    // stockage indisponible (navigation privée) : la session prendra le relais
  }
}

/**
 * Vidéo d'une leçon offerte, avec porte e-mail : l'introduction est libre,
 * puis la lecture s'arrête et une adresse est demandée (connexion sans mot
 * de passe, compte créé au passage). Voir lib/academy/porteEmail.ts.
 *
 * `active` = la porte s'applique (leçon offerte, visiteur sans session au
 * rendu serveur). La session est revérifiée ici : une page statique (Leçon 0)
 * ne la connaît pas.
 */
export default function PorteEmailVideo({
  active,
  lecon,
  className: classeVideo,
  conteneurClassName,
  ...video
}: Omit<ProtectedVideoProps, 'videoRef'> & {
  active: boolean;
  /** Identifiant court de la leçon, pour l'analytique (jamais d'adresse). */
  lecon: string;
  /** Classe de la vidéo elle-même. */
  className?: string;
  /** Classe du conteneur (porte + message de confirmation). */
  conteneurClassName?: string;
}) {
  const props: ProtectedVideoProps = { ...video, className: classeVideo };
  const ref = useRef<HTMLVideoElement | null>(null);
  const cumul = useRef(0);
  const derniere = useRef(0);
  const vueEnvoyee = useRef(false);
  const bloqueRef = useRef(false);
  const [connecte, setConnecte] = useState(false);
  const [emailDonne, setEmailDonne] = useState(false);
  const [bloque, setBloque] = useState(false);
  const [modale, setModale] = useState(false);
  const [envoye, setEnvoye] = useState<string | null>(null);
  const [noteMarketing, setNoteMarketing] = useState<string | null>(null);

  // Session et drapeau local, lus après le montage (rien côté serveur).
  useEffect(() => {
    if (!active) return;
    setEmailDonne(lireDrapeau());
    const supabase = createClient();
    void supabase.auth.getSession().then(({ data }) => setConnecte(Boolean(data.session)));
    const { data: abo } = supabase.auth.onAuthStateChange((_e, session) => setConnecte(Boolean(session)));
    return () => abo.subscription.unsubscribe();
  }, [active]);

  const libre = !active || connecte || emailDonne;

  // Une session ou une adresse donnée lève la porte.
  useEffect(() => {
    if (libre) {
      bloqueRef.current = false;
      setBloque(false);
      setModale(false);
    }
  }, [libre]);

  useEffect(() => {
    const v = ref.current;
    if (!v || libre) return;
    const verifier = () => {
      cumul.current = cumulerLecture(cumul.current, derniere.current, v.currentTime);
      derniere.current = v.currentTime;
      if (doitBloquer({ cumul: cumul.current, position: v.currentTime, connecte, emailDonne, active })) {
        v.pause();
        if (!bloqueRef.current) {
          bloqueRef.current = true;
          setBloque(true);
          setModale(true);
        }
        if (!vueEnvoyee.current) {
          vueEnvoyee.current = true;
          void phCapture('porte_email_vue', { lecon });
        }
      }
    };
    const surSaut = () => {
      derniere.current = v.currentTime;
      verifier();
    };
    v.addEventListener('timeupdate', verifier);
    v.addEventListener('seeked', surSaut);
    return () => {
      v.removeEventListener('timeupdate', verifier);
      v.removeEventListener('seeked', surSaut);
    };
  }, [libre, connecte, emailDonne, active, lecon]);

  // Porte fermée : toute reprise (clavier, contrôles natifs) est annulée.
  useEffect(() => {
    const v = ref.current;
    if (!v || !bloque) return;
    // Lu dans la référence : après l'envoi, la reprise passe avant le retrait du gestionnaire.
    const stop = () => {
      if (bloqueRef.current) v.pause();
    };
    v.addEventListener('play', stop);
    return () => v.removeEventListener('play', stop);
  }, [bloque]);

  const plusTard = useCallback(() => {
    setModale(false);
    void phCapture('porte_email_ferme', { lecon });
  }, [lecon]);

  const surSucces = useCallback(
    (email: string, note: string | null) => {
      poserDrapeau();
      setEnvoye(email);
      setNoteMarketing(note);
      bloqueRef.current = false;
      setBloque(false);
      setModale(false);
      setEmailDonne(true);
      void ref.current?.play().catch(() => {});
    },
    [],
  );

  return (
    <div className={`relative ${conteneurClassName ?? ''}`.trim()}>
      <div className="relative">
        <ProtectedVideo {...props} videoRef={ref} />

        {/* Porte sur le lecteur : la vidéo reste arrêtée, le texte de la page reste lisible. */}
        {bloque && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-bg/90 p-3 text-center backdrop-blur-sm">
            <Lock className="h-5 w-5 text-muted" aria-hidden />
            {!modale && (
              <>
                <p className="text-sm text-ivory">La suite de la vidéo s’ouvre avec votre adresse e-mail.</p>
                <button
                  type="button"
                  autoFocus
                  onClick={() => setModale(true)}
                  className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:opacity-90"
                >
                  Continuer la vidéo
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <ModalePorte ouverte={bloque && modale} lecon={lecon} surSucces={surSucces} plusTard={plusTard} />

      {envoye && <ConfirmationEnvoi email={envoye} note={noteMarketing} />}
    </div>
  );
}

function ModalePorte({
  ouverte,
  lecon,
  surSucces,
  plusTard,
}: {
  ouverte: boolean;
  lecon: string;
  surSucces: (email: string, note: string | null) => void;
  plusTard: () => void;
}) {
  const reduire = useReducedMotion();
  const boite = useRef<HTMLDivElement | null>(null);
  const titre = useId();

  // Focus initial dans la fenêtre.
  useEffect(() => {
    if (!ouverte) return;
    const t = window.setTimeout(() => boite.current?.querySelector<HTMLInputElement>('input[type="email"]')?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [ouverte]);

  // Échap = « Plus tard », Tab reste dans la fenêtre.
  const auClavier = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      plusTard();
      return;
    }
    if (e.key !== 'Tab' || !boite.current) return;
    const cibles = [
      ...boite.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ];
    if (cibles.length === 0) return;
    const premier = cibles[0]!;
    const dernier = cibles[cibles.length - 1]!;
    if (e.shiftKey && document.activeElement === premier) {
      e.preventDefault();
      dernier.focus();
    } else if (!e.shiftKey && document.activeElement === dernier) {
      e.preventDefault();
      premier.focus();
    }
  };

  return (
    <AnimatePresence mode="wait">
      {ouverte && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-bg/70 p-4 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduire ? 0.1 : 0.2 }}
        >
          <motion.div
            ref={boite}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titre}
            onKeyDown={auClavier}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto"
            initial={{ y: reduire ? 0 : 20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: reduire ? 0 : 20, opacity: 0 }}
            transition={reduire ? { duration: 0.1 } : { type: 'spring', damping: 24, stiffness: 260 }}
          >
            <FormulairePorte lecon={lecon} surSucces={surSucces} titreId={titre} plusTard={plusTard} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function FormulairePorte({
  lecon,
  surSucces,
  titreId,
  plusTard,
}: {
  lecon: string;
  surSucces: (email: string, note: string | null) => void;
  titreId?: string;
  plusTard?: () => void;
}) {
  const champ = useId();
  const caseId = useId();
  const erreurId = useId();
  const captcha = useRef<TurnstileInstance | null>(null);
  const jeton = useRef('');
  const [email, setEmail] = useState('');
  const [marketing, setMarketing] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const jetonFrais = async (): Promise<string> => {
    if (jeton.current) return jeton.current;
    captcha.current?.execute();
    for (let i = 0; i < 50 && !jeton.current; i++) await new Promise((r) => setTimeout(r, 100));
    return jeton.current;
  };

  const soumettre = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (!emailValide(email)) {
      setErreur('Cette adresse e-mail n’est pas valide.');
      return;
    }
    const adresse = normaliserEmail(email);
    setEnvoi(true);
    try {
      const captchaToken = await jetonFrais();
      if (!captchaToken) {
        setErreur('La vérification anti-robot n’a pas pu se charger. Réessayez dans quelques instants.');
        return;
      }
      const origine =
        process.env.NEXT_PUBLIC_VERCEL_ENV === 'production' ? CANONICAL_ORIGIN : window.location.origin;
      const { error } = await createClient().auth.signInWithOtp({
        email: adresse,
        options: {
          shouldCreateUser: true,
          captchaToken,
          emailRedirectTo: lienRetour(origine, `${window.location.pathname}${window.location.search}`),
        },
      });
      // Jeton à usage unique, quel que soit le résultat.
      jeton.current = '';
      captcha.current?.reset();
      if (error) {
        setErreur(messageErreurEnvoi(error));
        return;
      }

      // Consentement marketing distinct : double opt-in de la newsletter existante.
      let note: string | null = null;
      if (marketing) {
        const r = await fetch('/api/newsletter/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: adresse, source: 'academy_video' }),
        }).catch(() => null);
        if (r?.ok) {
          note = 'Un second e-mail vous demande de confirmer l’inscription aux nouveautés.';
        } else {
          const corps = (await r?.json().catch(() => null)) as { error?: string } | null;
          note = `Votre accès est ouvert, mais l’inscription aux nouveautés n’a pas abouti${
            corps?.error ? ` : ${corps.error}` : '.'
          } Vous pourrez la refaire depuis votre compte.`;
        }
      }
      void phCapture('porte_email_envoye', { lecon, marketing });
      surSucces(adresse, note);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <PremiumPanel>
      <form onSubmit={soumettre} noValidate className="p-5 sm:p-6">
        <h2 id={titreId} className="font-display text-xl text-ivory">
          La suite de la vidéo est gratuite
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          Indiquez votre adresse e-mail : la lecture reprend aussitôt, et votre compte gratuit garde votre progression.
        </p>

        <label htmlFor={champ} className="mt-4 block text-sm font-medium text-ivory">
          Adresse e-mail
        </label>
        <input
          id={champ}
          type="email"
          inputMode="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? erreurId : undefined}
          className="mt-1.5 w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-ivory placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40"
          placeholder="nom@exemple.com"
        />

        <div className="mt-3 flex items-start gap-2">
          <input
            id={caseId}
            type="checkbox"
            checked={marketing}
            onChange={(e) => setMarketing(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-accent"
          />
          <label htmlFor={caseId} className="text-sm text-ivory">
            Recevoir les nouveautés et offres WESTBOURSE
          </label>
        </div>

        <div className="mt-3 min-h-[65px]">
          <Turnstile
            ref={captcha}
            siteKey={TURNSTILE_SITE_KEY}
            options={{ theme: 'auto', size: 'flexible' }}
            onSuccess={(t) => {
              jeton.current = t;
            }}
            onExpire={() => {
              jeton.current = '';
              captcha.current?.reset();
            }}
            onError={() => {
              jeton.current = '';
            }}
          />
        </div>

        {erreur && (
          <p id={erreurId} role="alert" className="mt-2 text-sm text-down">
            {erreur}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={envoi}
            className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:opacity-90 disabled:opacity-60"
          >
            {envoi ? 'Envoi…' : 'Continuer la vidéo'}
          </button>
          {plusTard && (
            <button
              type="button"
              onClick={plusTard}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-muted transition hover:text-ivory"
            >
              Plus tard
            </button>
          )}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-muted">
          Votre adresse crée un compte gratuit pour suivre le cours. Les nouveautés et offres ne vous sont envoyées que
          si vous cochez la case.{' '}
          <Link href="/confidentialite" className="underline transition hover:text-accent">
            Confidentialité
          </Link>
        </p>
      </form>
    </PremiumPanel>
  );
}

/**
 * Après l'envoi : le message demandé, et un repli si le courriel porte un code
 * plutôt qu'un lien (la page de connexion fonctionne par code).
 */
function ConfirmationEnvoi({ email, note }: { email: string; note: string | null }) {
  const router = useRouter();
  const champ = useId();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [verif, setVerif] = useState(false);

  const verifier = async (e: FormEvent) => {
    e.preventDefault();
    setErreur(null);
    const token = code.replace(/\s+/g, '');
    if (!/^\d{6,10}$/.test(token)) {
      setErreur('Le code contient uniquement des chiffres.');
      return;
    }
    setVerif(true);
    const { error } = await createClient().auth.verifyOtp({ email, token, type: 'email' });
    setVerif(false);
    if (error) {
      setErreur(error.message);
      return;
    }
    router.refresh();
  };

  return (
    <div role="status" className="mt-3 rounded-xl border border-up/30 bg-up/[0.06] px-4 py-3 text-sm">
      <p className="text-ivory">
        Vérifiez votre boîte mail : un lien vous connecte et enregistre votre progression.
      </p>
      {note && <p className="mt-1.5 text-muted">{note}</p>}
      <form onSubmit={verifier} className="mt-2 flex flex-wrap items-end gap-2">
        <label htmlFor={champ} className="w-full text-xs text-muted">
          Le courriel contient un code plutôt qu’un lien ? Saisissez-le ici.
        </label>
        <input
          id={champ}
          inputMode="numeric"
          autoComplete="one-time-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="tabular w-40 rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ivory focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        <button
          type="submit"
          disabled={verif}
          className="rounded-lg border border-border px-3 py-2 text-sm font-semibold text-ivory transition hover:border-accent/50 hover:text-accent disabled:opacity-60"
        >
          {verif ? 'Vérification…' : 'Valider'}
        </button>
      </form>
      {erreur && (
        <p role="alert" className="mt-2 text-sm text-down">
          {erreur}
        </p>
      )}
    </div>
  );
}
