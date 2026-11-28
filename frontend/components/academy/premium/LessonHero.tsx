import type { ReactNode } from 'react';
import type { ZoneAnnotee } from '@/lib/academy/cas/documents';

export interface VisuelHero {
  src: string;
  largeur: number;
  hauteur: number;
  alt: string;
  legende: string;
  lien?: { href: string; libelle: string };
  zone?: ZoneAnnotee;
  annotation?: string;
}

/** Bandeau d'ouverture d'une leçon premium. Pas de surtitre (charte du site). */
export default function LessonHero({
  titre,
  sousTitre,
  reperes,
  visuel,
  panneau,
  children,
}: {
  titre: string;
  sousTitre?: string | null;
  reperes: readonly string[];
  visuel?: VisuelHero;
  /** À la place de l'extrait : un panneau (indicateurs d'un cas, parcours). */
  panneau?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="ra-hero">
      <div className="ra-hero-texte">
        <h1 className="ra-hero-titre">{titre}</h1>
        {sousTitre && <p className="ra-hero-sous-titre">{sousTitre}</p>}
        {reperes.length > 0 && (
          <ul className="ra-reperes" aria-label="Repères de la leçon">
            {reperes.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {children && <div className="ra-hero-resume">{children}</div>}
      </div>
      {panneau && <div className="ra-hero-visuel">{panneau}</div>}
      {!panneau && visuel && (
        <figure className="ra-hero-visuel">
          <div className="ra-document">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={visuel.src}
              width={visuel.largeur}
              height={visuel.hauteur}
              alt={visuel.alt}
              fetchPriority="high"
              decoding="async"
            />
            {visuel.zone && (
              <span
                className="ra-document-zone"
                aria-hidden="true"
                style={{
                  left: `${visuel.zone.x}%`,
                  top: `${visuel.zone.y}%`,
                  width: `${visuel.zone.largeur}%`,
                  height: `${visuel.zone.hauteur}%`,
                }}
              />
            )}
          </div>
          {visuel.annotation && <p className="ra-hero-annotation">{visuel.annotation}</p>}
          <figcaption className="ra-hero-legende">
            {visuel.legende}
            {visuel.lien && (
              <>
                {' '}
                <a href={visuel.lien.href} target="_blank" rel="noopener noreferrer">
                  {visuel.lien.libelle}
                </a>
              </>
            )}
          </figcaption>
        </figure>
      )}
    </header>
  );
}
