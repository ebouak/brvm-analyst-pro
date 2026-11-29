'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowRight, Compass, RotateCcw, X } from 'lucide-react';
import { phCapture } from '@/lib/analytics/posthogClient';
import { LECON0 } from '@/lib/academy/lecon0';
import {
  CHAPITRES,
  TRANSCRIPTION,
  VISITE_GUIDEE,
  chapitre,
  chapitreCourant,
  formatTemps,
  type CleChapitre,
} from '@/lib/academy/visiteGuidee';

/**
 * Visite guidée de la formation (1 min 58) — un seul film, trois présentations :
 *  - `entete`  : colonne droite de l'en-tête de /formations (sans cadre propre) ;
 *  - `bandeau` : panneau autonome (bandeau d'essai / « Commencer ici » du catalogue) ;
 *  - `modal`   : boîte de dialogue ouverte par un lien de contexte, au bon chapitre.
 *
 * `<video controls>` natif servi depuis notre stockage : aucun lecteur ni script
 * tiers. Pas de lecture automatique : sans `depart`, rien ne se lance avant le
 * clic ; avec `depart` (le visiteur vient de cliquer sur un lien), la lecture
 * démarre au chapitre demandé, dans le geste de l'utilisateur.
 *
 * Mesure : uniquement `phCapture` (porte de consentement intégrée, no-op sans
 * accord). Lecture, mi-parcours et fin ne partent qu'une fois par montage.
 *
 * Le diagnostic « Trouver mon niveau » est une bascule locale du catalogue : là,
 * l'appelant passe `onTrouverNiveau`. Ailleurs, on pointe vers
 * /formations/academy?diagnostic=1, que le catalogue lit pour l'ouvrir.
 */

export const LIEN_DIAGNOSTIC = '/formations/academy?diagnostic=1';

export type VarianteVisite = 'entete' | 'bandeau' | 'modal';

interface Props {
  variante: VarianteVisite;
  /** Seconde de départ : lecture lancée à cet instant dès l'ouverture. */
  depart?: number;
  /** Modal : affichée seulement si `ouvert`. */
  ouvert?: boolean;
  onClose?: () => void;
  /** Ouvre le diagnostic dans la page courante (catalogue). Sinon : lien. */
  onTrouverNiveau?: () => void;
}

const BOUTON_PRIMAIRE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:bg-gold-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface';
const BOUTON_SECONDAIRE =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-ivory transition hover:border-accent/40 hover:bg-elevated focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

/** Les deux suites proposées après la visite. Réutilisé hors lecteur (« Commencer ici »). */
export function ActionsVisite({
  variante,
  onTrouverNiveau,
  className = '',
}: {
  variante: VarianteVisite;
  onTrouverNiveau?: () => void;
  className?: string;
}) {
  return (
    <div className={`flex flex-wrap gap-2.5 ${className}`}>
      <Link
        href={LECON0.chemin}
        onClick={() => void phCapture('visite_guidee_cta', { cible: 'lecon-0', variante })}
        className={BOUTON_PRIMAIRE}
      >
        Commencer la Leçon 0 (gratuite) <ArrowRight size={16} aria-hidden />
      </Link>
      {onTrouverNiveau ? (
        <button
          type="button"
          onClick={() => {
            void phCapture('visite_guidee_cta', { cible: 'trouver-mon-niveau', variante });
            onTrouverNiveau();
          }}
          className={BOUTON_SECONDAIRE}
        >
          <Compass size={16} aria-hidden /> Trouver mon niveau (2 min)
        </button>
      ) : (
        <Link
          href={LIEN_DIAGNOSTIC}
          onClick={() => void phCapture('visite_guidee_cta', { cible: 'trouver-mon-niveau', variante })}
          className={BOUTON_SECONDAIRE}
        >
          <Compass size={16} aria-hidden /> Trouver mon niveau (2 min)
        </Link>
      )}
    </div>
  );
}

function Lecteur({
  variante,
  depart,
  onTrouverNiveau,
  onNavigate,
}: {
  variante: VarianteVisite;
  depart?: number;
  onTrouverNiveau?: () => void;
  /** Appelée quand le visiteur choisit une suite (ferme la modale). */
  onNavigate?: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [courant, setCourant] = useState<CleChapitre | null>(null);
  const [fini, setFini] = useState(false);
  const envoye = useRef({ lecture: false, moitie: false, fin: false });
  const idTitre = useId();

  /** Place la lecture à `t` puis lance. `preload="none"` : les métadonnées peuvent manquer. */
  const lireDepuis = useCallback((t: number) => {
    const v = videoRef.current;
    if (!v) return;
    const placer = () => {
      v.currentTime = t;
    };
    if (v.readyState >= 1) placer();
    else v.addEventListener('loadedmetadata', placer, { once: true });
    void v.play().catch(() => {
      /* lecture refusée par le navigateur : les commandes natives restent */
    });
  }, []);

  useEffect(() => {
    if (depart !== undefined) lireDepuis(depart);
    // Au montage seulement : un changement de `depart` remonte le composant (modale).
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const onTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    setCourant(chapitreCourant(v.currentTime)?.cle ?? null);
    const total = v.duration > 0 && Number.isFinite(v.duration) ? v.duration : VISITE_GUIDEE.duree;
    if (!envoye.current.moitie && v.currentTime >= total / 2) {
      envoye.current.moitie = true;
      void phCapture('visite_guidee_moitie', { variante });
    }
  };

  const choisirChapitre = (cle: CleChapitre) => {
    void phCapture('visite_guidee_chapitre', { cle, variante });
    setFini(false);
    setCourant(cle);
    lireDepuis(chapitre(cle));
  };

  const revoir = () => {
    setFini(false);
    lireDepuis(0);
  };

  return (
    <div className="min-w-0">
      <h2 id={idTitre} className="font-display text-lg leading-tight text-ivory">
        {VISITE_GUIDEE.titre} · <span className="tabular">{VISITE_GUIDEE.dureeLibelle}</span>
      </h2>
      <p className="mt-1 text-sm text-muted">{VISITE_GUIDEE.sousTitre}</p>

      <div className="relative mt-3">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="none"
          poster={VISITE_GUIDEE.affiche}
          aria-labelledby={idTitre}
          onPlay={() => {
            setFini(false);
            if (!envoye.current.lecture) {
              envoye.current.lecture = true;
              void phCapture('visite_guidee_lecture', { variante });
            }
          }}
          onTimeUpdate={onTimeUpdate}
          onEnded={() => {
            setFini(true);
            if (!envoye.current.fin) {
              envoye.current.fin = true;
              void phCapture('visite_guidee_fin', { variante });
            }
          }}
          className="aspect-video w-full rounded-xl border border-border/60 bg-black"
        >
          <source src={VISITE_GUIDEE.video} type="video/mp4" />
          <track kind="subtitles" srcLang="fr" label="Français" src={VISITE_GUIDEE.vtt} />
          Votre navigateur ne peut pas lire cette vidéo. La transcription est disponible sous le lecteur.
        </video>

        {fini && (
          // Laisse la barre de commandes native (≈ 3rem) accessible sous l'écran de fin.
          <div
            role="group"
            aria-label="Et maintenant ?"
            className="absolute inset-x-0 top-0 bottom-12 flex flex-col items-center justify-center gap-4 rounded-t-xl bg-bg/90 p-4 text-center"
          >
            <p className="font-display text-lg text-ivory">Prêt à commencer ?</p>
            <ActionsVisite
              variante={variante}
              onTrouverNiveau={
                onTrouverNiveau
                  ? () => {
                      onNavigate?.();
                      onTrouverNiveau();
                    }
                  : undefined
              }
              className="justify-center"
            />
            <button
              type="button"
              onClick={revoir}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-muted transition hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <RotateCcw size={13} aria-hidden /> Revoir la visite
            </button>
          </div>
        )}
      </div>

      <nav aria-label="Chapitres de la visite guidée" className="mt-3">
        <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 sm:flex-wrap sm:overflow-visible sm:pb-0">
          {CHAPITRES.map((c) => {
            const actif = courant === c.cle;
            return (
              <li key={c.cle} className="shrink-0 snap-start">
                <button
                  type="button"
                  onClick={() => choisirChapitre(c.cle)}
                  aria-current={actif ? 'true' : undefined}
                  aria-label={`${c.titre}, à ${formatTemps(c.t)}`}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                    actif
                      ? 'border-accent bg-accent/15 text-ivory'
                      : 'border-border bg-surface text-muted hover:border-accent/40 hover:text-ivory'
                  }`}
                >
                  <span className="tabular text-accent-ink">{formatTemps(c.t)}</span>
                  <span>{c.titre}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* La voix off en clair : seul accès sans le son, et texte indexable. */}
      <details className="mt-3">
        <summary className="cursor-pointer rounded-md py-1 text-xs text-muted transition-colors hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          Transcription
        </summary>
        <div className="mt-2 space-y-2 text-xs leading-relaxed text-faint">
          {TRANSCRIPTION.map((ligne) => (
            <p key={ligne}>{ligne}</p>
          ))}
        </div>
      </details>
    </div>
  );
}

const FOCALISABLES =
  'a[href], button:not([disabled]), summary, video[controls], [tabindex]:not([tabindex="-1"])';

/** Boîte de dialogue minimale : piège de focus, Échap, clic sur le fond, défilement bloqué. */
function Modale({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const panneau = useRef<HTMLDivElement>(null);
  const [monte, setMonte] = useState(false);

  useEffect(() => {
    setMonte(true);
  }, []);

  useEffect(() => {
    if (!monte) return;
    const avant = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panneau.current?.querySelector<HTMLElement>('[data-fermer]')?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panneau.current) return;
      const liste = Array.from(panneau.current.querySelectorAll<HTMLElement>(FOCALISABLES)).filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (liste.length === 0) return;
      const premier = liste[0]!;
      const dernier = liste[liste.length - 1]!;
      if (e.shiftKey && document.activeElement === premier) {
        e.preventDefault();
        dernier.focus();
      } else if (!e.shiftKey && document.activeElement === dernier) {
        e.preventDefault();
        premier.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      avant?.focus?.();
    };
  }, [monte, onClose]);

  if (!monte) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/70 p-3 sm:items-center sm:p-6"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panneau}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        className="relative my-auto w-full max-w-3xl rounded-2xl border border-border bg-surface p-4 shadow-2xl sm:p-6"
      >
        <button
          type="button"
          data-fermer
          onClick={onClose}
          aria-label="Fermer la visite guidée"
          className="absolute right-3 top-3 z-10 rounded-full p-2 text-muted transition hover:bg-elevated hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X size={18} aria-hidden />
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
}

export default function VisiteGuidee({ variante, depart, ouvert, onClose, onTrouverNiveau }: Props) {
  if (variante === 'modal') {
    if (!ouvert || !onClose) return null;
    return (
      <Modale onClose={onClose} label="Visite guidée de la formation">
        <div className="pt-6 sm:pt-0 sm:pr-10">
          <Lecteur variante="modal" depart={depart} onTrouverNiveau={onTrouverNiveau} onNavigate={onClose} />
        </div>
      </Modale>
    );
  }
  if (variante === 'bandeau') {
    return (
      <div className="rounded-2xl border border-border bg-bg/55 p-4">
        <Lecteur variante="bandeau" onTrouverNiveau={onTrouverNiveau} />
      </div>
    );
  }
  return <Lecteur variante="entete" onTrouverNiveau={onTrouverNiveau} />;
}

/**
 * Lien de contexte : un bouton discret qui ouvre la visite dans une modale, au
 * chapitre demandé (page d'une leçon, intro d'examen…). Sans lui, ces pages
 * resteraient des culs-de-sac pour qui se demande « comment ça marche ? ».
 */
export function LienChapitreVisite({
  cle,
  children,
  className = '',
}: {
  cle: CleChapitre;
  children: ReactNode;
  className?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const fermer = useCallback(() => setOuvert(false), []);
  return (
    <>
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-haspopup="dialog"
        className={`rounded-md text-left underline-offset-4 transition hover:text-ivory hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${className}`}
      >
        {children}
      </button>
      <VisiteGuidee variante="modal" depart={chapitre(cle)} ouvert={ouvert} onClose={fermer} />
    </>
  );
}
