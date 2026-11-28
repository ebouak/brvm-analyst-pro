'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { ExtraitDocument } from '@/lib/academy/cas/documents';
import { formaterChiffre } from '@/lib/academy/cas/chiffre';
import EtiquetteDonnee from './EtiquetteDonnee';
import './finance.css';

/** Largeur affichée dans le zoom, en part de la largeur native de l'extrait (rendu ×3). */
const NIVEAUX = [0.5, 0.75, 1] as const;

/**
 * Visionneuse de documents financiers authentiques. Spec Leçon 1 premium §6.
 * Accessibilité : la liste ordonnée des notes est la commande accessible ; les
 * zones et repères de l'image en sont le doublon visuel (aria-hidden). Zoom dans
 * un <dialog> natif : piège du focus et touche Échap gérés par le navigateur.
 */
export default function FinancialDocumentViewer({
  titre,
  extraits,
  source,
}: {
  titre: string;
  extraits: readonly ExtraitDocument[];
  source: { href: string; libelle: string };
}) {
  const base = useId();
  const [index, setIndex] = useState(0);
  const [actif, setActif] = useState<string | null>(null);
  const [niveau, setNiveau] = useState(0);
  // L'image du zoom n'existe que dialogue ouvert : rendue d'avance, React 19 la
  // précharge à l'ouverture de la page (≈ 150 ko par visionneuse, pour rien).
  const [zoomOuvert, setZoomOuvert] = useState(false);
  const dialogue = useRef<HTMLDialogElement>(null);
  const onglets = useRef<(HTMLButtonElement | null)[]>([]);

  const page = extraits[index] ?? extraits[0];
  if (!page) return null;
  const plusieurs = extraits.length > 1;

  const choisir = (i: number) => {
    setIndex(i);
    setActif(null);
  };
  const surOnglet = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const n = (i + (e.key === 'ArrowRight' ? 1 : -1) + extraits.length) % extraits.length;
    choisir(n);
    onglets.current[n]?.focus();
  };
  const zoomer = (pas: number) => setNiveau((n) => Math.min(NIVEAUX.length - 1, Math.max(0, n + pas)));
  const libelleZoom = `${String(NIVEAUX[niveau] / NIVEAUX[0]).replace('.', ',')}×`;

  return (
    <figure className="fv" aria-labelledby={`${base}-titre`}>
      <div className="fv-entete">
        <p id={`${base}-titre`} className="fv-titre">
          {titre}
        </p>
        {plusieurs && (
          <div role="tablist" aria-label="Pages du document" className="fv-onglets">
            {extraits.map((e, i) => (
              <button
                key={e.id}
                ref={(el) => {
                  onglets.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-onglet-${i}`}
                aria-selected={i === index}
                aria-controls={`${base}-panneau`}
                tabIndex={i === index ? 0 : -1}
                className="fv-onglet"
                onClick={() => choisir(i)}
                onKeyDown={(ev) => surOnglet(ev, i)}
              >
                {e.onglet}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        id={`${base}-panneau`}
        role={plusieurs ? 'tabpanel' : undefined}
        aria-labelledby={plusieurs ? `${base}-onglet-${index}` : undefined}
        className="fv-panneau"
      >
        <div className="fv-scene">
          <div className="fv-image">
            <div className="fv-cadre">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={page.fichier} width={page.largeur} height={page.hauteur} alt={page.alt} loading="lazy" decoding="async" />
              {page.annotations.map((a) => (
                <span
                  key={a.id}
                  aria-hidden="true"
                  className={`fv-zone${actif === a.id ? ' is-actif' : ''}`}
                  style={{ left: `${a.x}%`, top: `${a.y}%`, width: `${a.largeur}%`, height: `${a.hauteur}%` }}
                  onMouseEnter={() => setActif(a.id)}
                />
              ))}
              {page.annotations.map((a) => (
                <span
                  key={`r-${a.id}`}
                  aria-hidden="true"
                  className={`fv-repere tabular${actif === a.id ? ' is-actif' : ''}`}
                  style={{ top: `${Math.round((a.y + a.hauteur / 2) * 100) / 100}%` }}
                >
                  {a.numero}
                </span>
              ))}
            </div>
          </div>
          <button type="button" className="fv-agrandir" onClick={() => {
              setZoomOuvert(true);
              dialogue.current?.showModal();
            }}>
            Agrandir le document
          </button>
        </div>

        <ol className="fv-notes">
          {page.annotations.map((a) => (
            <li key={a.id} className={actif === a.id ? 'is-actif' : undefined} onMouseEnter={() => setActif(a.id)}>
              <button
                type="button"
                className="fv-note"
                aria-pressed={actif === a.id}
                onClick={() => setActif(a.id)}
                onFocus={() => setActif(a.id)}
              >
                <span className="fv-note-num tabular" aria-hidden="true">
                  {a.numero}
                </span>
                <span>{a.titre}</span>
              </button>
              <p className="fv-note-texte">{a.texte}</p>
              {a.chiffre && (
                <p className="fv-note-valeur">
                  <span className="tabular">{formaterChiffre(a.chiffre)}</span>
                  <EtiquetteDonnee chiffre={a.chiffre} />
                </p>
              )}
            </li>
          ))}
        </ol>
      </div>

      <figcaption className="fv-legende">
        {page.legende}{' '}
        <a href={source.href} target="_blank" rel="noopener noreferrer">
          {source.libelle}
        </a>
      </figcaption>

      <dialog
        ref={dialogue}
        className="fv-dialogue"
        aria-labelledby={`${base}-zoom`}
        onClose={() => setZoomOuvert(false)}
        onKeyDown={(e) => {
          if (e.key === '+' || e.key === '=') zoomer(1);
          else if (e.key === '-') zoomer(-1);
        }}
      >
        <div className="fv-dialogue-barre">
          <p id={`${base}-zoom`} className="fv-dialogue-titre">
            {titre} · {page.onglet}
          </p>
          <div className="fv-dialogue-actions">
            <button type="button" onClick={() => zoomer(-1)} disabled={niveau === 0} aria-label="Réduire">
              −
            </button>
            <span className="tabular" aria-live="polite">
              {libelleZoom}
            </span>
            <button type="button" onClick={() => zoomer(1)} disabled={niveau === NIVEAUX.length - 1} aria-label="Agrandir">
              +
            </button>
            <button type="button" className="fv-fermer" onClick={() => dialogue.current?.close()}>
              Fermer
            </button>
          </div>
        </div>
        <div className="fv-dialogue-scene">
          {zoomOuvert && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
            src={page.fichier}
            width={Math.round(page.largeur * NIVEAUX[niveau])}
            height={Math.round(page.hauteur * NIVEAUX[niveau])}
              alt={page.alt}
            />
          )}
        </div>
      </dialog>
    </figure>
  );
}
