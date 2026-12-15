import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Fond, Plateau, Rature, texte, type Cle } from '../ui';

/**
 * Deux gabarits réutilisés par plusieurs leçons : des cartes qui arrivent une à une sur la voix
 * (la caméra se pose sur chacune), et une liste de règles cochées une à une.
 *
 * Honnêteté : tout texte affiché vient du plan. Un extrait (`sous`) doit figurer MOT POUR MOT
 * dans le texte de sa carte ; sinon le rendu échoue plutôt que d'afficher une phrase inventée.
 */

export const couleurTon = (ton?: string) => (ton === 'crimson' ? C.rouge : ton === 'emerald' ? C.teal : C.encre);

/** Le chiffre d'une carte, compté depuis zéro quand il commence par un nombre simple. */
function chiffreAnime(chiffre: string, s: number, t: number): string {
  const m = /^([≈>−-]?\s?)(\d{1,3}(?:[\s ]\d{3})*(?:,\d+)?)(\s?(?:%|£|F|FCFA|ans|jours|mois)?(?:\s?\/\s?[a-z]+)?)$/i.exec(chiffre);
  if (!m) return chiffre;
  const brut = m[2].replace(/[\s ]/g, '').replace(',', '.');
  const dec = (m[2].split(',')[1] ?? '').length;
  const v = Number(brut);
  if (!Number.isFinite(v)) return chiffre;
  const p = prog(s, t, 0.9);
  const courant = v * (1 - Math.pow(1 - p, 5));
  return `${m[1]}${fr(courant, dec)}${m[3]}`;
}

export type CarteConf = {
  i: number; // index dans plan.cartes
  t: string; // temps d'apparition
  tc?: string; // temps où le chiffre se révèle (sinon avec la carte)
  sous?: string; // extrait mot pour mot du texte de la carte
  ts?: string; // temps de l'extrait
  tampon?: { t: string; texte: string };
};

type Carte = { tag: string; chiffre: string; ton?: string; titre: string; texte: string };

/** Étiquettes écrites en capitales : casse de phrase, sigles et noms propres conservés
 * (sinon « IMPACT MACRO · FMI » devenait « Impact macro · fmi »). */
const CASSE_FIXE: Record<string, string> = { 'AMF-UMOA': 'AMF-UMOA', ICC: 'ICC', SERVICES: 'Services', MMM: 'MMM', FMI: 'FMI', VIP: 'VIP' };
const casseEtiquette = (tag: string) =>
  tag
    .split(' ')
    .map((m) => CASSE_FIXE[m] ?? m.toLowerCase())
    .join(' ')
    .replace(/^\p{L}/u, (x) => x.toUpperCase());

export const Cartes: React.FC<SceneProps & { titre: string; cartes: CarteConf[]; fin?: string; source?: string }> = ({
  s,
  sc,
  p,
  titre,
  cartes,
  fin,
  source,
}) => {
  const T = sc.temps;
  const toutes: Carte[] = p.cartes;
  const n = cartes.length;
  const deux = n === 4;
  const W = deux ? 740 : 480;
  const Hc = deux ? 250 : 330;
  const pos = cartes.map((_, k) =>
    deux ? { x: 200 + (k % 2) * (W + 40), y: 380 + Math.floor(k / 2) * (Hc + 36) } : { x: 200 + k * (W + 40), y: 420 },
  );
  for (const c of cartes) {
    if (c.sous && !toutes[c.i].texte.includes(c.sous)) {
      throw new Error(`${sc.id} : « ${c.sous} » ne figure pas dans le texte de la carte ${c.i}`);
    }
    for (const k of [c.t, c.tc, c.ts, c.tampon?.t]) if (k && T[k] === undefined) throw new Error(`${sc.id} : temps ${k} absent`);
  }
  const tFin = fin ? T[fin] : Math.max(...cartes.map((c) => T[c.t])) + 2.4;
  const cles: Cle[] = [{ t: sc.debut, x: 960, y: 560, z: 1.0 }];
  cartes.forEach((c, k) => {
    if (deux) {
      // Grille 2×2 (x 200 → 1720) : un zoom fort couperait les cartes voisines et pousserait la rangée du haut
      // sous l'en-tête. Poussée légère vers la carte ; le projecteur (opacité) désigne la carte commentée.
      cles.push({ t: T[c.t] - 0.35, x: 960 + (k % 2 ? 60 : -60), y: k < 2 ? 630 : 670, z: 1.06, d: 0.9 });
    } else {
      // Rangée de trois (x 200 → 1720) : à 1,28 sur chaque carte, les voisines touchaient le bord du cadre.
      // Même principe que la grille : poussée légère, le projecteur désigne la carte commentée.
      cles.push({ t: T[c.t] - 0.35, x: 960 + (k - (n - 1) / 2) * 60, y: 545, z: 1.05, d: 0.9 });
    }
  });
  cles.push({ t: tFin, x: 960, y: 560, z: 1.0, d: 1.3 });
  const cam = camera(s, cles);
  // Le titre s'efface pendant que la caméra s'approche des cartes (il passerait sous l'en-tête).
  const premier = Math.min(...cartes.map((c) => T[c.t]));
  // Il ne revient qu'une fois la caméra presque revenue (sinon il passe un instant sous l'en-tête).
  // Rangée de trois (caméra y 545, zoom 1,05) : le titre reste au-dessous de l'en-tête, il ne s'efface pas.
  const vuTitre = deux ? 1 - prog(s, premier - 0.35, 0.4) * (1 - prog(s, tFin + 0.8, 0.5)) : 1;
  // Projecteur : la carte commentée reste pleine, les autres s'estompent, puis tout revient à la fin.
  const debutFocus = cartes.map((c) => T[c.t] - 0.35);
  const projecteur = (k: number) => {
    const actif = prog(s, premier - 0.35, 0.5) * (1 - prog(s, tFin, 0.6));
    const vu = prog(s, debutFocus[k], 0.5) * (1 - prog(s, k + 1 < n ? debutFocus[k + 1] : tFin, 0.5));
    return 1 - 0.55 * Math.max(0, actif - vu);
  };

  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1520, opacity: vuTitre }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(56)}>{titre}</div>
          </Apparition>
        </div>
        {cartes.map((c, k) => {
          const d = toutes[c.i];
          const pc = prog(s, T[c.t], 0.5);
          if (pc <= 0) return null;
          const col = couleurTon(d.ton);
          const st = c.tampon ? prog(s, T[c.tampon.t], 0.35, E_ENTREE) : 0;
          return (
            <div
              key={c.i}
              style={{
                position: 'absolute',
                left: pos[k].x,
                top: pos[k].y,
                width: W,
                height: Hc,
                padding: '30px 34px',
                boxSizing: 'border-box',
                background: '#FBF8F1',
                border: '1.5px solid rgba(11,16,22,.08)',
                borderRadius: 24,
                boxShadow: '0 1px 0 rgba(11,16,22,.04), 0 24px 48px -30px rgba(11,16,22,.35)',
                opacity: pc * projecteur(k),
                transform: `translateY(${(1 - pc) * 26}px) scale(${0.97 + 0.03 * pc})`,
                filter: pc < 1 ? `blur(${(1 - pc) * 8}px)` : undefined,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 20 }}>
                <div style={texte(22, 700, col === C.encre ? C.gris : col)}>{casseEtiquette(d.tag)}</div>
              </div>
              <div style={{ ...texte(deux ? 64 : 58, 800, col), opacity: c.tc ? prog(s, T[c.tc], 0.4) : 1, whiteSpace: 'nowrap' }}>
                {chiffreAnime(d.chiffre, s, c.tc ? T[c.tc] : T[c.t])}
              </div>
              <div>
                <div style={texte(32, 700)}>{d.titre}</div>
                {c.sous && (
                  <div style={{ ...texte(24, 500, C.gris), marginTop: 8, opacity: prog(s, c.ts ? T[c.ts] : T[c.t], 0.5) }}>
                    {c.sous}
                  </div>
                )}
              </div>
              {c.tampon && st > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    right: 26,
                    top: 20,
                    padding: '8px 18px',
                    border: `4px solid ${C.rouge}`,
                    borderRadius: 12,
                    ...texte(28, 800, C.rouge),
                    textTransform: 'uppercase',
                    letterSpacing: '0.04em',
                    opacity: st * 0.92,
                    transform: `rotate(-8deg) scale(${1.5 - 0.5 * st})`,
                  }}
                >
                  {c.tampon.texte}
                </div>
              )}
            </div>
          );
        })}
      </Plateau>
      {source && (
        <div style={{ position: 'absolute', left: 88, bottom: 46, ...texte(20, 500, C.gris), opacity: prog(s, T.titre + 0.6, 0.6) }}>
          Source : {source}
        </div>
      )}
    </>
  );
};

export type ItemConf = { i: number; t: string; detail?: string };

type Regle = { titre: string; detail: string };

/** Drapeau (danger) ou pastille numérotée (à retenir). */
const Puce: React.FC<{ type: 'drapeau' | 'numero'; n: number; p: number }> = ({ type, n, p }) =>
  type === 'drapeau' ? (
    <svg width={44} height={50} viewBox="0 0 44 50" style={{ transform: `scale(${0.6 + 0.4 * p})`, opacity: p }}>
      <rect x="4" y="2" width="4" height="46" rx="2" fill={C.encre} />
      <path d="M8 4 H40 L32 15 L40 26 H8 Z" fill={C.rouge} />
    </svg>
  ) : (
    <div
      style={{
        width: 52,
        height: 52,
        borderRadius: 26,
        background: C.teal,
        color: C.creme,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...texte(24, 800, C.creme),
        transform: `scale(${0.6 + 0.4 * p})`,
        opacity: p,
      }}
    >
      {String(n).padStart(2, '0')}
    </div>
  );

export const Liste: React.FC<
  SceneProps & {
    titre: string;
    items: ItemConf[];
    puce: 'drapeau' | 'numero';
    /** `carte` : le texte se pose sur une carte opaque, pour une liste aux lignes longues. */
    focus?: { t: string; texte: string; couleur?: string; carte?: boolean };
    tampon?: { t: string; texte: string };
    fin?: { t: string; texte: string };
  }
> = ({ s, sc, p, titre, items, puce, focus, tampon, fin }) => {
  const T = sc.temps;
  const regles: Regle[] = p.regles;
  for (const it of items) {
    if (!regles[it.i]) throw new Error(`${sc.id} : règle ${it.i} absente du plan`);
    if (T[it.t] === undefined || (it.detail && T[it.detail] === undefined)) throw new Error(`${sc.id} : temps absent`);
  }
  const n = items.length;
  // Espacement selon le nombre de lignes : la conclusion doit rester au-dessus de la mention légale.
  const pas = n > 5 ? 80 : n === 5 ? 100 : 118;
  const y0 = n > 5 ? 300 : n === 5 ? 330 : 360;
  const tFocus = focus ? T[focus.t] : Infinity;
  const tFin = fin ? T[fin.t] : Infinity;
  const derniere = (k: number) => y0 + k * pas;
  const cles: Cle[] = [{ t: sc.debut, x: 900, y: 520, z: 1.04 }];
  // Plafond de la caméra : au-delà de y = 545 (zoom 1,06), le titre (y 170) remonterait sous l'en-tête.
  items.forEach((it, k) => {
    if (n > 4 && k >= 2) cles.push({ t: T[it.t] - 0.3, x: 900, y: Math.min(derniere(k) - 80, 545), z: 1.06, d: 0.9 });
  });
  if (focus) cles.push({ t: tFocus - 0.2, x: 960, y: 540, z: 1.0, d: 1.0 });
  if (fin) cles.push({ t: tFin - 0.2, x: 960, y: 560, z: 1.02, d: 1.2 });
  const cam = camera(s, cles);
  const eteint = focus ? prog(s, tFocus, 0.6) : 0;

  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        {/* Un titre long tient sur une ligne : sur deux, il touchait le premier point. */}
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1520 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(titre.length > 44 ? 48 : 56)}>{titre}</div>
          </Apparition>
        </div>
        {items.map((it, k) => {
          const pi = prog(s, T[it.t], 0.45);
          if (pi <= 0) return null;
          const r = regles[it.i];
          return (
            <div
              key={it.i}
              style={{
                position: 'absolute',
                left: 200,
                top: derniere(k),
                display: 'flex',
                alignItems: 'flex-start',
                gap: 28,
                opacity: pi * (1 - 0.72 * eteint),
                // Au focus, la liste recule (x 200 → ≤ 1135) pour laisser la place à la carte posée en x 1180.
                transform: `translateX(${(1 - pi) * 40}px) scale(${1 - 0.15 * eteint})`,
                transformOrigin: 'left center',
                filter: pi < 1 ? `blur(${(1 - pi) * 6}px)` : undefined,
              }}
            >
              <div style={{ width: 52, display: 'flex', justifyContent: 'center', paddingTop: 2 }}>
                <Puce type={puce} n={k + 1} p={pi} />
              </div>
              <div>
                <div style={texte(n > 5 ? 38 : 44, 700)}>{r.titre}</div>
                {it.detail && (
                  <div style={{ ...texte(26, 500, C.gris), marginTop: 8, maxWidth: 1100, opacity: prog(s, T[it.detail], 0.5) }}>
                    {r.detail}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {focus && (
          <div style={{ position: 'absolute', left: 1180, top: 420, width: 560 }}>
            <Apparition s={s} t={tFocus + 0.15}>
              {focus.carte ? (
                <div
                  style={{
                    background: C.creme,
                    borderRadius: 26,
                    padding: '30px 40px',
                    boxShadow: '0 1px 0 rgba(11,16,22,.04), 0 30px 60px -28px rgba(11,16,22,.45)',
                    border: `2px solid ${focus.couleur ?? C.rouge}`,
                    ...texte(84, 800, focus.couleur ?? C.rouge),
                  }}
                >
                  {focus.texte}
                </div>
              ) : (
                <div style={texte(96, 800, focus.couleur ?? C.rouge)}>{focus.texte}</div>
              )}
            </Apparition>
            {tampon && (
              <div
                style={{
                  display: 'inline-block',
                  marginTop: 36,
                  padding: '12px 28px',
                  border: `6px solid ${C.rouge}`,
                  borderRadius: 14,
                  ...texte(56, 800, C.rouge),
                  textTransform: 'uppercase',
                  opacity: prog(s, T[tampon.t], 0.3),
                  transform: `rotate(-6deg) scale(${1.5 - 0.5 * prog(s, T[tampon.t], 0.3)})`,
                }}
              >
                {tampon.texte}
              </div>
            )}
          </div>
        )}
        {fin && (
          <div style={{ position: 'absolute', left: 200, right: 200, top: derniere(n) + 30 }}>
            <Apparition s={s} t={tFin}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 22,
                  padding: '22px 34px',
                  borderRadius: 20,
                  background: C.teal,
                  ...texte(40, 700, C.creme),
                }}
              >
                <svg width={34} height={34} viewBox="0 0 34 34">
                  <path d="M6 18 L14 26 L28 8" stroke={C.creme} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                {fin.texte}
              </div>
            </Apparition>
          </div>
        )}
      </Plateau>
    </>
  );
};

/** Un mot qui arrive puis se barre (réutilisé par plusieurs scènes). */
export const MotBarre: React.FC<{ s: number; t: number; tb: number; taille: number; couleur?: string; children: React.ReactNode }> = ({
  s,
  t,
  tb,
  taille,
  couleur = C.gris,
  children,
}) => (
  <Apparition s={s} t={t}>
    <span style={{ position: 'relative', display: 'inline-block', ...texte(taille, 700, couleur) }}>
      {children}
      <Rature s={s} t={tb} epaisseur={Math.max(6, taille / 12)} />
    </span>
  </Apparition>
);
