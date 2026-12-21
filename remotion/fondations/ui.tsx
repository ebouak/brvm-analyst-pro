import React from 'react';
import { interpolate } from 'remotion';
import { C, E_CAMERA, E_ENTREE, E_SORTIE, fr, H, POLICE, prog, U, W } from './theme';

/**
 * Briques des scènes Fondations. Tout se calcule depuis `s`, l'instant absolu en
 * secondes : aucune animation ne dépend d'un état, chaque image est déterministe.
 */

/** Entrée « mise au point » : fondu, montée courte, flou qui se dissipe. Aucun rebond. */
export const Apparition: React.FC<{
  s: number;
  t: number;
  d?: number;
  dy?: number;
  sortie?: number;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ s, t, d = U, dy = 28, sortie, style, children }) => {
  const p = prog(s, t, d);
  const q = sortie === undefined ? 0 : prog(s, sortie, U, E_SORTIE);
  return (
    <div
      style={{
        opacity: p * (1 - q),
        transform: `translateY(${(1 - p) * dy - q * 14}px)`,
        filter: p < 1 ? `blur(${(1 - p) * 10}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Un élément déjà dit passe au second plan quand le suivant arrive. */
export function recul(s: number, t: number, jusqua = 0.26): React.CSSProperties {
  const p = prog(s, t, 0.6);
  return { opacity: 1 - p * (1 - jusqua), transform: `scale(${1 - p * 0.04})`, transformOrigin: 'left center' };
}

/** Trait de rature qui se trace de gauche à droite sur toute la largeur du parent. */
export const Rature: React.FC<{ s: number; t: number; d?: number; couleur?: string; epaisseur?: number; y?: string }> = ({
  s,
  t,
  d = 0.45,
  couleur = C.rouge,
  epaisseur = 10,
  y = '54%',
}) => {
  const p = prog(s, t, d);
  return (
    <div
      style={{
        position: 'absolute',
        left: -10,
        right: -10,
        top: y,
        height: epaisseur,
        marginTop: -epaisseur / 2,
        background: couleur,
        borderRadius: epaisseur,
        transform: `scaleX(${p})`,
        transformOrigin: 'left center',
      }}
    />
  );
};

/** Compteur qui ralentit en arrivant (courbe en puissance 5, la même que les tics de la bande-son). */
export function valeurCompteur(s: number, t: number, d: number, valeur: number, depart = 0): number {
  const lin = interpolate(s, [t, t + d], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return depart + (valeur - depart) * (1 - Math.pow(1 - lin, 5));
}

export const Compteur: React.FC<{
  s: number;
  t: number;
  d: number;
  valeur: number;
  dec?: number;
  depart?: number;
  style?: React.CSSProperties;
}> = ({ s, t, d, valeur, dec = 0, depart = 0, style }) => (
  <span style={{ fontVariantNumeric: 'tabular-nums', ...style }}>{fr(valeurCompteur(s, t, d, valeur, depart), dec)}</span>
);

export type Cle = { t: number; x: number; y: number; z: number; d?: number };

/** Caméra : tenue sur une clé, puis glissement vers la suivante (une seule intention par mouvement). */
export function camera(s: number, cles: Cle[]): { x: number; y: number; z: number } {
  let cur = { x: cles[0].x, y: cles[0].y, z: cles[0].z };
  for (let i = 1; i < cles.length; i++) {
    const k = cles[i];
    const p = interpolate(s, [k.t, k.t + (k.d ?? 1.2)], [0, 1], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
      easing: E_CAMERA,
    });
    if (p <= 0) break;
    cur = { x: cur.x + (k.x - cur.x) * p, y: cur.y + (k.y - cur.y) * p, z: cur.z + (k.z - cur.z) * p };
  }
  return cur;
}

/** Le plateau 1920×1080 vu par la caméra : le point (x, y) est au centre de l'écran. */
export const Plateau: React.FC<{ cam: { x: number; y: number; z: number }; children: React.ReactNode }> = ({ cam, children }) => (
  <div
    style={{
      position: 'absolute',
      left: 0,
      top: 0,
      width: W,
      height: H,
      transformOrigin: '0 0',
      transform: `translate(${W / 2 - cam.x * cam.z}px, ${H / 2 - cam.y * cam.z}px) scale(${cam.z})`,
    }}
  >
    {children}
  </div>
);

/** Papier crème, trame de points très légère qui suit la caméra à 25 % (profondeur), grain fixe. */
export const Fond: React.FC<{ cam: { x: number; y: number; z: number } }> = ({ cam }) => (
  <>
    <div style={{ position: 'absolute', inset: 0, background: C.creme }} />
    <div
      style={{
        position: 'absolute',
        inset: -200,
        backgroundImage: `radial-gradient(${C.encre} 1.4px, transparent 1.6px)`,
        backgroundSize: '48px 48px',
        backgroundPosition: `${-(cam.x - W / 2) * 0.25}px ${-(cam.y - H / 2) * 0.25}px`,
        opacity: 0.07,
      }}
    />
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: 'radial-gradient(ellipse at 50% 45%, transparent 55%, rgba(11,16,22,.07) 100%)',
      }}
    />
  </>
);

/** Grain de papier, fixe (un grain animé scintillerait). */
export const Grain: React.FC = () => (
  <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: 0.05, mixBlendMode: 'multiply' }}>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);

/** En-tête fixe (hors caméra) : la leçon, et où l'on en est. */
export const Entete: React.FC<{ s: number; numero: number; titre: string; index: number; total: number }> = ({
  s,
  numero,
  titre,
  index,
  total,
}) => {
  const p = prog(s, 0.2, 0.8);
  return (
    <div
      style={{
        position: 'absolute',
        left: 88,
        right: 88,
        top: 60,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        fontFamily: POLICE,
        fontSize: 26,
        color: C.encre,
        opacity: p,
      }}
    >
      <div>
        <span style={{ fontWeight: 700 }}>Leçon {numero}</span>
        <span style={{ color: C.gris, fontWeight: 500 }}> · {titre}</span>
      </div>
      <div style={{ display: 'flex', gap: 10 }}>
        {Array.from({ length: total }, (_, i) => (
          <div
            key={i}
            style={{
              width: i === index ? 40 : 12,
              height: 12,
              borderRadius: 6,
              background: i <= index ? C.encre : C.grisClair,
              opacity: i === index ? 1 : 0.55,
            }}
          />
        ))}
      </div>
    </div>
  );
};

export const Mention: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      right: 88,
      bottom: 46,
      fontFamily: POLICE,
      fontSize: 20,
      fontWeight: 500,
      color: C.gris,
    }}
  >
    Contenu pédagogique et informatif · pas un conseil en investissement
  </div>
);

/** Source d'un chiffre, toujours affichée avec lui. */
export const Source: React.FC<{ s: number; t: number; children: React.ReactNode }> = ({ s, t, children }) => (
  <div
    style={{
      position: 'absolute',
      left: 88,
      bottom: 46,
      fontFamily: POLICE,
      fontSize: 20,
      fontWeight: 500,
      color: C.gris,
      opacity: prog(s, t, 0.6),
    }}
  >
    Source : {children}
  </div>
);

/** Transition « le point » de l'habillage : un disque d'encre naît d'un point sarcelle,
 * couvre l'image, puis se retire sur la scène suivante. 0,7 s, centrée sur la coupe. */
export const Iris: React.FC<{ s: number; coupe: number }> = ({ s, coupe }) => {
  const a = coupe - 0.36;
  const b = coupe + 0.34;
  if (s < a - 0.2 || s > b) return null;
  const R = 1200;
  const ferme = prog(s, a, 0.36, E_SORTIE);
  const ouvre = prog(s, coupe, 0.34, E_ENTREE);
  const r = s < coupe ? ferme * R : (1 - ouvre) * R;
  const point = s < a ? prog(s, a - 0.2, 0.2) : s < coupe ? 1 : 1 - ouvre;
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: W / 2 - r,
          top: H / 2 - r,
          width: r * 2,
          height: r * 2,
          borderRadius: '50%',
          background: C.encre,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: W / 2 - 14,
          top: H / 2 - 14,
          width: 28,
          height: 28,
          borderRadius: '50%',
          background: C.teal,
          opacity: point,
          transform: `scale(${0.4 + 0.6 * point})`,
        }}
      />
    </>
  );
};

export const texte = (taille: number, poids = 800, couleur: string = C.encre): React.CSSProperties => ({
  fontFamily: POLICE,
  fontSize: taille,
  fontWeight: poids,
  color: couleur,
  letterSpacing: taille >= 80 ? '-0.035em' : taille >= 48 ? '-0.02em' : '-0.005em',
  lineHeight: 1.04,
});
