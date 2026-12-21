'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { DUREE_VUE_MS, indexVoisin, type VueBanniere } from '@/lib/vitrine/banniere';

/**
 * Bannière « À la une » : analyses, actualités et une publicité, qui défilent.
 *
 * Accessibilité (WCAG 2.2.2) : le défilement automatique se met en pause au
 * survol, au focus clavier, hors écran et sur le bouton Pause ; « réduire les
 * animations » le coupe entièrement. Les vues cachées sont `inert`. Le rendu
 * serveur montre la première vue : rien ne bouge avant l'hydratation, et la
 * hauteur est celle de la plus haute vue (pas de saut entre deux vues).
 */
export function BanniereUne({ vues }: { vues: VueBanniere[] }) {
  const [i, setI] = useState(0);
  const [pauseUtilisateur, setPauseUtilisateur] = useState(false);
  const [survol, setSurvol] = useState(false);
  const [visible, setVisible] = useState(false);
  const [calme, setCalme] = useState(true);
  const ref = useRef<HTMLElement>(null);
  const toucher = useRef<number | null>(null);
  const n = vues.length;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setCalme(mq.matches);
    const f = () => setCalme(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const aller = useCallback((k: number) => setI(((k % n) + n) % n), [n]);
  const enPause = pauseUtilisateur || survol || !visible || calme || n < 2;

  if (n === 0) return null;
  const auto = !calme && n > 1;

  return (
    <section
      ref={ref}
      className="vitrine-une"
      aria-roledescription="carrousel"
      aria-label="À la une"
      onMouseEnter={() => setSurvol(true)}
      onMouseLeave={() => setSurvol(false)}
      onFocus={() => setSurvol(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setSurvol(false); }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') toucher.current = e.clientX; }}
      onPointerUp={(e) => {
        if (toucher.current == null) return;
        const dx = e.clientX - toucher.current;
        toucher.current = null;
        if (Math.abs(dx) > 50) aller(i + (dx < 0 ? 1 : -1));
      }}
      onPointerCancel={() => { toucher.current = null; }}
    >
      <div className="vitrine-une__fenetre">
        <div className="vitrine-une__piste" style={{ '--une-i': i } as CSSProperties}>
          {vues.map((v, k) => (
            <Vue key={v.id} v={v} rang={k} total={n} active={k === i} />
          ))}
        </div>
      </div>

      {n > 1 && (
        <div className="vitrine-une__commandes">
          <div className="vitrine-une__onglets" role="group" aria-label="Choisir une vue">
            {vues.map((v, k) => (
              <button
                key={v.id}
                type="button"
                className={`vitrine-une__onglet${k === i ? ' is-actif' : ''}${v.type === 'publicite' ? ' is-pub' : ''}`}
                aria-current={k === i ? 'true' : undefined}
                aria-label={`Vue ${k + 1} sur ${n} : ${v.titre}`}
                onClick={() => aller(k)}
              >
                <span className="vitrine-une__onglet-type">{v.type === 'analyse' ? 'Analyse' : v.type === 'actualite' ? 'Actualité' : 'Publicité'}</span>
                <span className="vitrine-une__jauge" aria-hidden>
                  {k === i && auto && (
                    <span
                      key={`${i}-${pauseUtilisateur}`}
                      className="vitrine-une__jauge-plein"
                      style={{ animationDuration: `${DUREE_VUE_MS}ms`, animationPlayState: enPause ? 'paused' : 'running' }}
                      onAnimationEnd={() => aller(indexVoisin(i, n, 1))}
                    />
                  )}
                  {k === i && !auto && <span className="vitrine-une__jauge-plein is-fixe" />}
                </span>
              </button>
            ))}
          </div>
          <div className="vitrine-une__boutons">
            <button type="button" className="vitrine-une__bouton" aria-label="Vue précédente" onClick={() => aller(i - 1)}>
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
            </button>
            {auto && (
              <button type="button" className="vitrine-une__bouton" aria-label={pauseUtilisateur ? 'Reprendre le défilement' : 'Mettre le défilement en pause'} aria-pressed={pauseUtilisateur} onClick={() => setPauseUtilisateur((p) => !p)}>
                {pauseUtilisateur ? (
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                ) : (
                  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z" /></svg>
                )}
              </button>
            )}
            <button type="button" className="vitrine-une__bouton" aria-label="Vue suivante" onClick={() => aller(i + 1)}>
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

function Vue({ v, rang, total, active }: { v: VueBanniere; rang: number; total: number; active: boolean }) {
  const [imageKo, setImageKo] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // Une image en échec AVANT l'hydratation ne déclenche plus `onError` : on le constate au montage.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setImageKo(true);
  }, []);
  // Fonction et non composant : un composant déclaré ici serait recréé à chaque
  // rendu, et l'image rechargée à chaque changement de vue.
  // `doublon` : le visuel mène au même endroit que le bouton ; hors tabulation et
  // hors lecture d'écran, pour ne pas annoncer deux fois le même lien.
  const lien = (className: string, children: ReactNode, doublon = false) => {
    const a11y = doublon ? { tabIndex: -1, 'aria-hidden': true } : {};
    return v.externe
      ? <a href={v.lien} className={className} target="_blank" rel="sponsored noopener" {...a11y}>{children}</a>
      : <Link href={v.lien} className={className} {...a11y}>{children}</Link>;
  };

  return (
    <article
      className={`vitrine-avp vitrine-une__vue vitrine-une__vue--${v.type}`}
      role="group"
      aria-roledescription="diapositive"
      aria-label={`${rang + 1} sur ${total}`}
      aria-hidden={!active}
      inert={!active}
    >
      {/* Chargement immédiat : une vue hors champ (décalée dans la piste) n'est jamais
          « proche de l'écran » pour le chargement différé, et s'afficherait vide. */}
      {lien('vitrine-avp__image', v.image && !imageKo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img ref={img} src={v.image.src} alt={v.image.alt} width={1200} height={630} decoding="async" style={{ objectFit: v.image.fit ?? 'cover' }} onError={() => setImageKo(true)} />
        ) : (
          <span className="vitrine-une__panneau" aria-hidden>
            <span className="vitrine-une__panneau-mot">{v.etiquette ?? 'À la une'}</span>
            <span className="vitrine-une__panneau-marque">WESTBOURSE</span>
          </span>
        ), true)}
      <div className="vitrine-avp__body">
        <p className="vitrine-avp__eyebrow">{v.surtitre}</p>
        <h2 className="vitrine-une__titre">{v.titre}</h2>
        {v.texte && <p>{v.texte}</p>}
        {v.faits && v.faits.length > 0 && (
          <div className="vitrine-avp__facts" aria-label="Chiffres clés">
            {v.faits.map((f) => <span key={f.libelle}><strong>{f.valeur}</strong> {f.libelle}</span>)}
          </div>
        )}
        {lien('vitrine-avp__cta', <>{v.libelleLien} →</>)}
      </div>
    </article>
  );
}
