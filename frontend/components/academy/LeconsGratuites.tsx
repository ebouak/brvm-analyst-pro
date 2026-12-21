'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Play } from 'lucide-react';
import { LECON0 } from '@/lib/academy/lecon0';
import { GUIDE_SGI } from '@/lib/academy/guideSgi';
import { LECONS_OFFERTES, lienOffre } from '@/lib/academy/leconsOffertes';

/**
 * Section « leçons gratuites » de /formations, pour le visiteur comme pour
 * l'abonné. Une couverture par leçon, jamais une icône générique :
 *  - vidéo : sa vraie vignette, bouton lecture et durée par-dessus ;
 *  - leçon écrite, ou vignette introuvable : couverture typographique sur
 *    bande sombre, le repère en grand (0, SGI, 1, 2) comme la frise des
 *    niveaux plus bas dans la page.
 * Tout vient des registres existants (LECON0, GUIDE_SGI, LECONS_OFFERTES).
 */

type Lecon = {
  cle: string;
  href: string;
  repere: string;
  rubrique: string;
  titre: string;
  resume: string;
  acces: string;
  action: string;
  vignette?: string;
  duree?: string;
};

const LECONS: Lecon[] = [
  {
    cle: 'lecon-0',
    href: LECON0.chemin,
    repere: '0',
    rubrique: 'Leçon 0 · vidéo',
    titre: LECON0.titre,
    resume: LECON0.resume,
    acces: 'Gratuit, sans compte',
    action: 'Regarder',
    vignette: LECON0.vignette,
    duree: LECON0.duree,
  },
  {
    cle: 'sgi',
    href: GUIDE_SGI.chemin,
    repere: 'SGI',
    rubrique: 'Cours pratique · vidéo',
    titre: GUIDE_SGI.titre,
    resume: GUIDE_SGI.resume,
    acces: 'Gratuit, sans compte',
    action: 'Regarder',
    vignette: GUIDE_SGI.vignette,
    duree: GUIDE_SGI.duree,
  },
  ...LECONS_OFFERTES.map((o) => ({
    cle: o.slug,
    href: lienOffre(o),
    repere: /\d+/.exec(o.niveau)?.[0] ?? o.niveau,
    rubrique: `${o.niveau} · leçon complète`,
    titre: o.titre,
    resume: o.resume,
    acces: o.acces === 'public' ? 'Gratuit, sans compte' : 'Gratuit avec un compte',
    action: 'Lire la leçon',
  })),
];

/** Couverture typographique : bande sombre dans les deux thèmes. */
function CouvertureTexte({ repere, rubrique }: { repere: string; rubrique: string }) {
  return (
    <div className="dark-band flex h-full w-full flex-col justify-between bg-surface p-5 text-ivory [color-scheme:dark]">
      <span className="text-xs text-muted">{rubrique}</span>
      <span
        aria-hidden
        className={`font-display font-semibold tabular-nums leading-[0.8] tracking-[-0.06em] text-accent ${
          repere.length > 2 ? 'text-[64px]' : 'text-[112px]'
        }`}
      >
        {repere}
      </span>
    </div>
  );
}

function Couverture({ lecon }: { lecon: Lecon }) {
  const [ko, setKo] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  // L'image peut avoir échoué avant l'hydratation : onError ne part alors jamais.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) setKo(true);
  }, []);

  if (!lecon.vignette || ko) return <CouvertureTexte repere={lecon.repere} rubrique={lecon.rubrique} />;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={ref}
        src={lecon.vignette}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setKo(true)}
        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
      />
      <span className="absolute inset-0 flex items-center justify-center" aria-hidden>
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[rgb(3_3_3/0.7)] text-[#fcfcfc] ring-1 ring-[rgb(252_252_252/0.3)] backdrop-blur-sm transition-transform group-hover:scale-110 motion-reduce:transition-none">
          <Play size={22} fill="currentColor" className="ml-0.5" />
        </span>
      </span>
    </>
  );
}

export function LeconsGratuites() {
  const sansCompte = LECONS.filter((l) => l.acces === 'Gratuit, sans compte').length;
  const reste = LECONS.length - sansCompte;
  return (
    <section aria-labelledby="h-lecons-gratuites" id="lecons-gratuites" className="border-b border-border pb-16 pt-4 sm:pb-20 sm:pt-6">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4">
          <h2
            id="h-lecons-gratuites"
            className="font-display text-[32px] font-semibold leading-[1.04] tracking-[-0.045em] text-ivory [text-wrap:balance] sm:text-[44px]"
          >
            {LECONS.length} leçons pour commencer, <span className="font-accent">sans payer.</span>
          </h2>
          <p className="max-w-sm text-base leading-relaxed text-muted">
            {sansCompte} s’ouvrent sans compte
            {reste > 0 && <>, {reste > 1 ? `les ${reste} autres` : 'la dernière'} avec un compte gratuit</>}. Aucun achat.
          </p>
        </div>

        {/* Mobile : rangée défilante, la carte suivante dépasse au bord. Dès sm : grille. */}
        <ul
          aria-label="Leçons gratuites"
          className="-mx-4 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-3 sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-4"
        >
          {LECONS.map((l) => (
            <li key={l.cle} className="w-[82%] flex-none snap-start sm:w-auto">
              <Link
                href={l.href}
                className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
              >
                <div className="relative aspect-video overflow-hidden border-b border-border">
                  <Couverture lecon={l} />
                  {l.duree && (
                    <span className="tabular absolute bottom-2.5 right-2.5 rounded-md bg-[rgb(3_3_3/0.8)] px-2 py-0.5 text-xs text-[#fcfcfc]">
                      {l.duree}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-5">
                  <span className="self-start rounded-full border border-accent/40 px-2.5 py-0.5 text-xs font-medium text-accent-ink">
                    {l.acces}
                  </span>
                  <h3 className="mt-3 font-display text-lg font-semibold leading-snug tracking-tight text-ivory transition-colors group-hover:text-accent-ink">
                    {l.titre}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{l.resume}</p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-accent-ink">
                    {l.action}
                    <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
