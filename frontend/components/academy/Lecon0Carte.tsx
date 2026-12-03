'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { BookOpen, GraduationCap } from 'lucide-react';
import { LECON0 } from '@/lib/academy/lecon0';
import { GUIDE_SGI } from '@/lib/academy/guideSgi';
import { LECONS_OFFERTES, lienOffre, type LeconOfferte } from '@/lib/academy/leconsOffertes';

/**
 * Carte « Leçon 0 · gratuite » du hub Academy et de /formations. Affichée à
 * TOUS, y compris au-dessus du bloc d'accès premium : la leçon 0 est la porte
 * d'entrée gratuite de la formation (décision du 2026-09-29).
 *
 * Seule image réelle de ces pages : c'est elle qui porte la couleur, le reste
 * reste neutre autour. Si l'image manque (bucket absent, fichier retiré), une
 * vignette neutre prend sa place : jamais d'icône d'image brisée.
 */
export function Lecon0Carte({ className = '' }: { className?: string }) {
  const [imageKo, setImageKo] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  // L'image peut avoir échoué avant l'hydratation : onError ne se déclenche alors jamais.
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setImageKo(true);
  }, []);
  return (
    <Link
      href={LECON0.chemin}
      className={`group flex items-center gap-4 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${className}`}
    >
      {imageKo ? (
        <div
          aria-hidden
          className="flex h-[104px] w-24 flex-none items-center justify-center rounded-lg border border-border bg-elevated text-faint"
        >
          <GraduationCap size={28} strokeWidth={1.5} />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={LECON0.vignette}
          alt=""
          width={96}
          height={104}
          loading="lazy"
          onError={() => setImageKo(true)}
          className="h-[104px] w-24 flex-none rounded-lg object-cover"
        />
      )}
      <div className="min-w-0">
        <p className="font-display text-base text-ivory transition-colors group-hover:text-accent-ink">
          {LECON0.titre}
        </p>
        <p className="mt-1 text-xs text-accent-ink">
          Formation BRVM gratuite · Leçon 0 · vidéo <span className="tabular">{LECON0.duree}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{LECON0.resume}</p>
      </div>
    </Link>
  );
}

/**
 * Carte « Cours gratuit · Simulateur SGI » affichée aux côtés de la Leçon 0
 * sur le hub Academy et /formations.
 */
export function SimulateurSgiCarte({ className = '' }: { className?: string }) {
  const [imageKo, setImageKo] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth === 0) setImageKo(true);
  }, []);
  return (
    <Link
      href={GUIDE_SGI.chemin}
      className={`group flex items-center gap-4 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${className}`}
    >
      {imageKo ? (
        <div
          aria-hidden
          className="flex h-[104px] w-28 flex-none items-center justify-center rounded-lg border border-border bg-elevated text-faint"
        >
          <GraduationCap size={28} strokeWidth={1.5} />
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={GUIDE_SGI.vignette}
          alt=""
          width={112}
          height={104}
          loading="lazy"
          onError={() => setImageKo(true)}
          className="h-[104px] w-28 flex-none rounded-lg object-cover"
        />
      )}
      <div className="min-w-0">
        <p className="font-display text-base text-ivory transition-colors group-hover:text-accent-ink">
          {GUIDE_SGI.titre}
        </p>
        <p className="mt-1 text-xs text-up">
          Cours gratuit · vidéo <span className="tabular">{GUIDE_SGI.duree}</span>
        </p>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{GUIDE_SGI.resume}</p>
      </div>
    </Link>
  );
}

/**
 * Carte d'une leçon offerte de l'Academy (lib/academy/leconsOffertes.ts) :
 * la Leçon 1 du Niveau 1, ouverte à tous, et le cas Sonatel du Niveau 2,
 * ouvert avec un compte gratuit. Elles étaient offertes mais absentes de la
 * section « cours gratuits » : seules la Leçon 0 et le guide SGI y figuraient.
 * Pas de vignette propre : une tuile neutre, même gabarit que les deux autres.
 */
export function LeconOfferteCarte({ offre, className = '' }: { offre: LeconOfferte; className?: string }) {
  return (
    <Link
      href={lienOffre(offre)}
      className={`group flex items-center gap-4 rounded-xl border border-border bg-surface p-3 transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 ${className}`}
    >
      <div
        aria-hidden
        className="flex h-[104px] w-24 flex-none items-center justify-center rounded-lg border border-border bg-elevated text-accent-ink"
      >
        <BookOpen size={28} strokeWidth={1.5} />
      </div>
      <div className="min-w-0">
        <p className="font-display text-base text-ivory transition-colors group-hover:text-accent-ink">{offre.titre}</p>
        <p className={`mt-1 text-xs ${offre.acces === 'public' ? 'text-up' : 'text-accent-ink'}`}>
          {offre.niveau} · {offre.acces === 'public' ? 'leçon offerte, sans compte' : 'leçon offerte avec un compte gratuit'}
        </p>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{offre.resume}</p>
      </div>
    </Link>
  );
}

/** Les leçons offertes, dans l'ordre du registre. */
export function LeconsOffertesCartes({ className = '' }: { className?: string }) {
  return (
    <>
      {LECONS_OFFERTES.map((o) => (
        <LeconOfferteCarte key={o.slug} offre={o} className={className} />
      ))}
    </>
  );
}
