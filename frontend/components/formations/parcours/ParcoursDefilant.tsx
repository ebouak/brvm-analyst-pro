'use client';

/**
 * « Le parcours en quatre niveaux » : texte à gauche, lecteur Remotion collant
 * à droite (en haut sur mobile). Le DÉFILEMENT pilote l'image du lecteur :
 * chaque scène est entièrement dessinée quand le texte de son niveau passe la
 * ligne de lecture (lib/formations/parcoursNiveaux.ts).
 *
 * - Le texte porte toute l'information : le lecteur est décoratif
 *   (aria-hidden), rien ne s'y lit qui ne soit écrit à côté.
 * - Mouvement réduit : aucune interpolation, le lecteur passe d'une scène
 *   posée à la suivante.
 * - Aucun son, aucune lecture automatique : le lecteur ne joue jamais seul.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import type { PlayerRef } from '@remotion/player';
import { ArrowRight, Check } from 'lucide-react';
import {
  ETAPES_PARCOURS,
  etapeDepuisPosition,
  imageDepuisPosition,
  imagePoseeEtape,
  positionLecture,
} from '@/lib/formations/parcoursNiveaux';

/** Mêmes proportions que la composition (960 × 800) : aucun saut au chargement. */
const PROPORTIONS = '960 / 800';

// Remotion n'est chargé qu'après l'hydratation : le texte n'en dépend pas.
const LecteurParcours = dynamic(() => import('./LecteurParcours'), {
  ssr: false,
  loading: () => <div className="w-full bg-surface" style={{ aspectRatio: PROPORTIONS }} />,
});

/** Sous cette largeur de lecteur, la composition passe en mode compact. */
const LARGEUR_COMPACTE = 520;

export default function ParcoursDefilant() {
  const lecteur = useRef<PlayerRef | null>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const etapes = useRef<(HTMLElement | null)[]>([]);
  const recaler = useRef<() => void>(() => {});
  const [active, setActive] = useState(0);
  const [compact, setCompact] = useState(false);
  const onPret = useCallback(() => recaler.current(), []);

  // Mode compact : suit la largeur RÉELLE du lecteur, pas celle de l'écran.
  useEffect(() => {
    const el = cadre.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => setCompact(e.contentRect.width < LARGEUR_COMPACTE));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Défilement → image. Une boucle rAF ne tourne que tant que l'image affichée
  // n'a pas rejoint sa cible : l'inertie adoucit le défilement à la molette.
  useEffect(() => {
    const reduit = window.matchMedia('(prefers-reduced-motion: reduce)');
    const large = window.matchMedia('(min-width: 1024px)');
    let cible = 0;
    let courante = 0;
    let boucle = 0;
    let mesure = 0;
    let dernier = 0;

    const afficher = (f: number) => lecteur.current?.seekTo(Math.round(f));

    // Amortissement fondé sur le TEMPS écoulé, pas sur le nombre d'images :
    // la même inertie (~0,3 s) sur un écran 120 Hz que sur un téléphone lent.
    const avancer = (t: number) => {
      boucle = 0;
      const dt = dernier ? Math.min(250, t - dernier) : 16;
      dernier = t;
      const ecart = cible - courante;
      if (Math.abs(ecart) < 0.6) {
        courante = cible;
        dernier = 0;
        afficher(courante);
        return;
      }
      courante += ecart * (1 - Math.exp(-dt / 90));
      afficher(courante);
      boucle = requestAnimationFrame(avancer);
    };

    const calculer = () => {
      const centres = etapes.current.map((el) => {
        if (!el) return Number.NaN;
        const r = el.getBoundingClientRect();
        return r.top + r.height / 2;
      });
      // Sur mobile le lecteur occupe le haut de l'écran : on lit plus bas.
      const ligne = window.innerHeight * (large.matches ? 0.5 : 0.7);
      const s = positionLecture(ligne, centres);
      const etape = etapeDepuisPosition(s);
      setActive(etape);
      return reduit.matches ? imagePoseeEtape(etape) : imageDepuisPosition(s);
    };

    const mesurer = () => {
      mesure = 0;
      cible = calculer();
      if (reduit.matches) {
        cancelAnimationFrame(boucle);
        boucle = 0;
        dernier = 0;
        courante = cible;
        afficher(cible);
        return;
      }
      if (!boucle) boucle = requestAnimationFrame(avancer);
    };

    const demander = () => {
      if (!mesure) mesure = requestAnimationFrame(mesurer);
    };

    // Première mesure, et à l'arrivée du lecteur : pas d'inertie, on se place.
    recaler.current = () => {
      cancelAnimationFrame(boucle);
      boucle = 0;
      dernier = 0;
      cible = courante = calculer();
      afficher(courante);
    };
    recaler.current();

    window.addEventListener('scroll', demander, { passive: true });
    window.addEventListener('resize', demander);
    reduit.addEventListener('change', demander);
    large.addEventListener('change', demander);
    return () => {
      window.removeEventListener('scroll', demander);
      window.removeEventListener('resize', demander);
      reduit.removeEventListener('change', demander);
      large.removeEventListener('change', demander);
      cancelAnimationFrame(boucle);
      cancelAnimationFrame(mesure);
      recaler.current = () => {};
    };
  }, []);

  return (
    <div className="grid gap-2 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] lg:gap-12">
      {/* Lecteur : en premier sur mobile (collé en haut), à droite sur bureau. */}
      <div className="sticky top-[var(--barre-h)] z-10 -mx-4 bg-bg/95 px-4 pb-3 pt-2 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:top-[calc(var(--barre-h)+2rem)] lg:order-2 lg:mx-0 lg:h-fit lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div
          ref={cadre}
          aria-hidden
          className="mx-auto w-full max-w-[min(100%,calc(40svh*1.2))] overflow-hidden rounded-3xl border border-border shadow-[0_30px_80px_-40px_rgb(var(--color-accent)/0.45)] lg:max-w-[min(100%,calc((100svh-var(--barre-h)-4rem)*1.2))]"
        >
          <LecteurParcours lecteur={lecteur} compact={compact} onPret={onPret} />
        </div>
      </div>

      <ol className="lg:order-1">
        {ETAPES_PARCOURS.map((e, i) => (
          <li
            key={e.cle}
            ref={(el) => {
              etapes.current[i] = el;
            }}
            className="flex min-h-[60svh] flex-col justify-center py-6 lg:min-h-[78svh] lg:py-8"
          >
            {/* Filet fin et grand chiffre, comme le reste de la page : pas de carte. */}
            <div
              className={`border-t pt-6 transition-[opacity,border-color] duration-300 motion-reduce:transition-none ${
                i === active ? 'border-accent/60 opacity-100' : 'border-border opacity-55'
              }`}
            >
              <div className="flex items-end gap-4">
                <span
                  aria-hidden
                  className={`tabular text-[56px] font-semibold leading-[0.85] tracking-[-0.06em] transition-colors duration-300 motion-reduce:transition-none lg:text-[72px] ${
                    i === active ? 'text-accent-ink' : 'text-faint'
                  }`}
                >
                  {i + 1}
                </span>
                <p className="pb-1 text-sm font-semibold text-accent-ink">{e.niveau}</p>
              </div>
              <h3 className="mt-5 font-display text-2xl font-semibold leading-tight tracking-tight text-ivory [text-wrap:balance] sm:text-3xl">
                {e.titre}
              </h3>
              <p className="mt-3 max-w-[52ch] text-sm leading-relaxed text-muted sm:text-base">{e.accroche}</p>
              <ul className="mt-5 space-y-2.5">
                {e.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5 text-sm text-ivory/90">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent-ink">
                      <Check size={12} strokeWidth={2.6} aria-hidden />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <Link
                href={e.href}
                className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Voir le programme du niveau {i + 1}
                <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
