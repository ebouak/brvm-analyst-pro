import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, texte, type Cle } from '../ui';
import { Cartes, Liste } from './generiques';
import { Carte } from './l2';

/* Leçon 9 — Investir en toute sécurité. Intitulés et chiffres : plan fond-l9, vérifié contre la
 * leçon publiée. Exemples pédagogiques : aucune entité réelle visée. */

const verifie = (cond: boolean, msg: string) => {
  if (!cond) throw new Error(`fond-l9 : ${msg}`);
};

/** Flèche horizontale qui se trace de gauche à droite. */
const Fleche: React.FC<{ x: number; y: number; l: number; p: number; couleur?: string }> = ({ x, y, l, p, couleur = C.encre }) =>
  p <= 0 ? null : (
    <svg width={l + 20} height={30} style={{ position: 'absolute', left: x, top: y - 15, overflow: 'visible' }}>
      <line x1={0} y1={15} x2={(l - 12) * p} y2={15} stroke={couleur} strokeWidth={4} strokeLinecap="round" />
      {p > 0.85 && <path d={`M${l - 16} 6 L${l} 15 L${l - 16} 24`} fill="none" stroke={couleur} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" opacity={(p - 0.85) / 0.15} />}
    </svg>
  );

/* ------------------------------------------------------------------ scène 1 */
export const CheminOfficiel: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const flux: { titre: string; detail: string }[] = p.flux;
  const contournements: string[] = p.contournements;
  verifie(flux.length === 4 && contournements.length === 3, 'quatre étapes et trois contournements attendus');
  const tn = [T.vous, T.sgi, T.brvm, T.dcbr];
  const tf = [T.fonds, T.brvm, T.dcbr];
  const tc = [T.c0, T.c1, T.c2];
  const LW = 330;
  const GAP = 70;
  const X = (i: number) => 200 + i * (LW + GAP);
  const Y = 330;
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.04 },
    { t: T.vous - 0.3, x: 780, y: 540, z: 1.05, d: 1.0 },
    { t: T.dcbr - 0.3, x: 960, y: 540, z: 1.0, d: 1.1 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        {flux.map((f, i) => {
          const k = prog(s, tn[i], 0.45, E_ENTREE);
          const cle = i === 1 || i === 3;
          return (
            <div key={f.titre} style={{ position: 'absolute', left: X(i), top: Y, width: LW, opacity: k, transform: `translateY(${(1 - k) * 22}px)` }}>
              <Carte style={{ height: 170, border: cle ? `2px solid ${C.teal}` : undefined }}>
                <div style={texte(40, 800, cle ? C.teal : C.encre)}>{f.titre}</div>
                <div style={{ ...texte(21, 600, i === 3 ? (prog(s, T.separes, 0.4) > 0.5 ? C.teal : C.gris) : C.gris), marginTop: 10 }}>{f.detail}</div>
              </Carte>
            </div>
          );
        })}
        {tf.map((t, i) => (
          <Fleche key={i} x={X(i) + LW + 8} y={Y + 85} l={GAP - 16} p={prog(s, t, i === 0 ? T.fonds_fin - T.fonds : 0.5)} couleur={C.teal} />
        ))}
        <div style={{ position: 'absolute', left: X(1), top: Y + 190, width: LW, textAlign: 'center' }}>
          <Apparition s={s} t={T.amf} dy={10}>
            <span style={{ display: 'inline-block', padding: '8px 18px', borderRadius: 999, background: C.teal, ...texte(21, 700, C.creme) }}>{p.agrement}</span>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 640, display: 'flex', gap: 22 }}>
          {contournements.map((c, i) => (
            <Apparition key={c} s={s} t={tc[i]} dy={14}>
              <span style={{ position: 'relative', display: 'inline-block', padding: '14px 26px', borderRadius: 16, border: `2.5px dashed ${C.rouge}`, ...texte(30, 700, C.rouge) }}>
                {c}
                <Rature s={s} t={T.contourne + 0.15 * i} epaisseur={5} />
              </span>
            </Apparition>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 200, top: 760, width: 1500 }}>
          <Apparition s={s} t={T.prive}>
            <div style={texte(40, 800)}>
              Hors de ce chemin : <span style={{ color: C.rouge }}>{p.conclusion.charAt(0).toLowerCase() + p.conclusion.slice(1)}</span>
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
export const ReglesOr: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[0, 1, 2, 3, 4, 5].map((i) => ({ i, t: `i${i}` }))}
    fin={{ t: 'fin', texte: props.p.fin }}
  />
);

/* ------------------------------------------------------------------ scène 3 */
export const CinqMinutes: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const etapes: { titre: string; detail: string }[] = p.etapes;
  verifie(etapes.length === 5, 'cinq étapes attendues');
  const annuel = (Math.pow(1 + p.taux_mensuel_pct / 100, p.mois) - 1) * 100;
  verifie(Math.abs(annuel - p.annuel_pct) < 0.05, `${p.taux_mensuel_pct} % par mois sur ${p.mois} mois ≠ ${p.annuel_pct} %`);
  verifie(p.offre.texte.includes(`${p.taux_mensuel_pct} % par mois`), 'la promesse affichée ne correspond pas au taux');
  const te = [T.e0, T.e1, T.e2, T.e3, T.e4];
  // Le message occupe d'abord le centre, puis se range à gauche quand la méthode commence.
  const range = prog(s, T.titre, 0.8);
  const bx = 560 - range * 360;
  const by = 380 - range * 80;
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.06 },
    { t: T.titre - 0.2, x: 960, y: 540, z: 1.0, d: 0.9 },
    { t: T.annuel - 0.4, x: 600, y: 600, z: 1.12, d: 1.0 },
    { t: T.e3 - 0.4, x: 960, y: 540, z: 1.0, d: 1.1 },
  ]);
  const titreVu = 1 - prog(s, T.annuel - 0.4, 0.4) * (1 - prog(s, T.e3 - 0.4, 0.6));
  const avant = p.offre.texte.split(`${p.taux_mensuel_pct} % par mois`)[0];
  const surligne = Math.max(prog(s, T.promesse, 0.4), prog(s, T.mensuel, 0.4));
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: titreVu }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: bx, top: by, width: 560 }}>
          <Apparition s={s} t={T.offre} dy={20}>
            <div style={{ ...texte(18, 700, C.gris), marginBottom: 8 }}>Message reçu · {p.note.replace(/\.$/, '').toLowerCase()}</div>
            <div style={{ background: '#FBF8F1', border: '1.5px solid rgba(11,16,22,.10)', borderRadius: '26px 26px 26px 6px', padding: '22px 28px', boxShadow: '0 24px 48px -30px rgba(11,16,22,.35)' }}>
              <div style={texte(34, 800)}>{p.offre.nom}</div>
              <div style={{ ...texte(26, 600, C.encre2), marginTop: 6 }}>
                {avant}
                <span style={{ background: `rgba(194,65,45,${0.16 * surligne})`, color: surligne > 0.5 ? C.rouge : C.encre2, borderRadius: 6, padding: '0 4px' }}>
                  {p.taux_mensuel_pct} % par mois
                </span>
              </div>
            </div>
          </Apparition>
          <Apparition s={s} t={T.annuel - 0.1} dy={16} style={{ marginTop: 34 }}>
            <div style={texte(24, 700, C.gris)}>
              {p.taux_mensuel_pct} % par mois, composés sur {p.mois} mois
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
              <div style={texte(120, 800, C.rouge)}>
                <Compteur s={s} t={T.annuel} d={T.annuel_fin - T.annuel} valeur={p.annuel_pct} dec={1} /> %
              </div>
              <div style={texte(36, 800, C.rouge)}>par an</div>
            </div>
            <div style={{ ...texte(22, 600, C.gris), marginTop: 2 }}>
              (1 + {fr(p.taux_mensuel_pct / 100, 2)})<sup>{p.mois}</sup> − 1 = {fr(p.annuel_pct, 1)} %
            </div>
          </Apparition>
          <Apparition s={s} t={T.drapeau} dy={12} style={{ marginTop: 22 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, padding: '12px 20px', borderRadius: 14, background: C.rouge, ...texte(24, 700, C.creme) }}>
              <svg width={22} height={26} viewBox="0 0 44 50">
                <rect x="4" y="2" width="5" height="46" rx="2" fill={C.creme} />
                <path d="M9 4 H40 L32 15 L40 26 H9 Z" fill={C.creme} />
              </svg>
              {p.drapeau}
            </div>
          </Apparition>
        </div>
        {/* Pendant le zoom sur le calcul, la liste sortirait du cadre à droite : elle s'efface avec le titre. */}
        <div style={{ position: 'absolute', left: 880, top: 290, width: 860, opacity: range * titreVu }}>
          {etapes.map((e, i) => {
            const k = prog(s, te[i], 0.4);
            const montre = i === 0 ? prog(s, T.arret, 0.4) : k;
            return (
              <div key={e.titre} style={{ display: 'flex', gap: 22, alignItems: 'flex-start', marginBottom: 22, opacity: k, transform: `translateX(${(1 - k) * 30}px)` }}>
                <div style={{ width: 50, height: 50, borderRadius: 25, flex: 'none', background: i === 2 ? C.rouge : C.teal, display: 'flex', alignItems: 'center', justifyContent: 'center', ...texte(24, 800, C.creme) }}>
                  {i + 1}
                </div>
                <div>
                  <div style={texte(32, 700)}>{e.titre}</div>
                  {e.detail && <div style={{ ...texte(22, 600, i === 0 ? C.rouge : C.gris), marginTop: 4, opacity: montre }}>{e.detail}</div>}
                </div>
              </div>
            );
          })}
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const FauxAgrements: React.FC<SceneProps> = (props) => (
  <Cartes
    {...props}
    titre={props.p.titre}
    source={props.p.source}
    fin="prouve"
    cartes={[
      { i: 0, t: 'c2023', sous: 'cette catégorie d’acteurs n’existe pas sur le marché régional', ts: 'categorie', tampon: { t: 'existe', texte: 'Démenti' } },
      { i: 1, t: 'c2025', sous: 'ni reconnus, ni autorisés', ts: 'robots' },
      { i: 2, t: 'minute', sous: 'Sur la liste des intervenants agréés', ts: 'liste' },
    ]}
  />
);

/* ------------------------------------------------------------------ scène 5 */
export const SecuriteNumerique: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const menaces: { menace: string; parade: string }[] = p.menaces;
  verifie(menaces.length === 4, 'quatre menaces attendues');
  const tm = [T.m0, T.m1, T.m2, T.m3];
  const tp = [T.p0, T.p1, T.p2, T.p3];
  const CW = 740;
  const CH = 200;
  const pos = (k: number) => ({ x: 200 + (k % 2) * (CW + 40), y: 300 + Math.floor(k / 2) * (CH + 30) });
  const cles: Cle[] = [{ t: sc.debut, x: 960, y: 540, z: 1.03 }];
  // Grille 2×2 (x 200 → 1720) : à 1,14 sur chaque carte, la colonne voisine sortait du cadre.
  // Poussée légère vers la carte ; le projecteur (opacité) désigne la menace commentée.
  menaces.forEach((_, k) => cles.push({ t: tm[k] - 0.3, x: 960 + (k % 2 ? 60 : -60), y: 530, z: 1.05, d: 0.9 }));
  cles.push({ t: T.regle - 0.3, x: 960, y: 560, z: 1.0, d: 1.1 });
  const cam = camera(s, cles);
  // Zoom léger (caméra y 530) : le titre reste lisible sous l'en-tête, il n'a plus à s'effacer.
  const titreVu = 1;
  const projecteur = (k: number) => {
    const actif = prog(s, tm[0] - 0.3, 0.5) * (1 - prog(s, T.regle - 0.3, 0.6));
    const vu = prog(s, tm[k] - 0.3, 0.5) * (1 - prog(s, k + 1 < tm.length ? tm[k + 1] - 0.3 : T.regle - 0.3, 0.5));
    return 1 - 0.55 * Math.max(0, actif - vu);
  };
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: titreVu }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        {menaces.map((m, k) => {
          const pc = prog(s, tm[k], 0.45);
          const pp = prog(s, tp[k], 0.4);
          if (pc <= 0) return null;
          return (
            <div key={m.menace} style={{ position: 'absolute', left: pos(k).x, top: pos(k).y, width: CW, opacity: pc * projecteur(k), transform: `translateY(${(1 - pc) * 22}px)` }}>
              <Carte style={{ height: CH, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div style={{ width: 14, height: 14, borderRadius: 7, background: C.rouge, flex: 'none' }} />
                  <div style={texte(34, 800)}>{m.menace}</div>
                </div>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, opacity: pp, transform: `translateX(${(1 - pp) * 18}px)` }}>
                  <svg width={28} height={28} viewBox="0 0 34 34" style={{ flex: 'none', marginTop: 2 }}>
                    <path d="M6 18 L14 26 L28 8" stroke={C.teal} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  <div style={texte(26, 700, C.teal)}>{m.parade}</div>
                </div>
              </Carte>
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: 790 }}>
          <Apparition s={s} t={T.regle}>
            <div style={{ ...texte(22, 700, C.gris), marginBottom: 10 }}>Règle unique</div>
          </Apparition>
          <Apparition s={s} t={T.sms}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 20, padding: '20px 34px', borderRadius: 20, background: C.encre, ...texte(40, 800, C.creme) }}>
              {p.regle}
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const DejaVerse: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const etapes: { titre: string; detail: string }[] = p.etapes;
  verifie(etapes.length === 6, 'six étapes attendues');
  const te = [T.e0, T.e1, T.e2, T.e3, T.e4, T.e5];
  const Y0 = 330;
  const PAS = 84;
  const st = prog(s, T.memes, 0.35, E_ENTREE);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.04 },
    { t: T.e0 - 0.3, x: 900, y: 560, z: 1.05, d: 1.0 },
    { t: T.fin - 0.3, x: 960, y: 560, z: 1.0, d: 1.2 },
  ]);
  const rail = prog(s, T.e0, T.e5 - T.e0);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.honte} dy={10} style={{ marginTop: 8 }}>
            <div style={texte(28, 700, C.teal)}>Agir vite, dans cet ordre</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 224, top: Y0 + 25, width: 3, height: 5 * PAS * rail, background: 'rgba(11,16,22,.15)' }} />
        {etapes.map((e, i) => {
          const k = prog(s, te[i], 0.4);
          if (k <= 0) return null;
          const danger = i === 0 || i === 5;
          return (
            <div key={e.titre} style={{ position: 'absolute', left: 200, top: Y0 + i * PAS, width: 1520, display: 'flex', alignItems: 'center', gap: 24, opacity: k, transform: `translateX(${(1 - k) * 30}px)` }}>
              <div style={{ width: 50, height: 50, borderRadius: 25, flex: 'none', background: danger ? C.rouge : C.teal, display: 'flex', alignItems: 'center', justifyContent: 'center', ...texte(24, 800, C.creme) }}>
                {i + 1}
              </div>
              <div style={{ width: 760, flex: 'none', ...texte(32, 700, danger ? C.rouge : C.encre) }}>{e.titre}</div>
              {e.detail && (
                <div style={{ position: 'relative', ...texte(22, 600, C.gris), opacity: i === 0 ? prog(s, T.seconde, 0.4) : 1 }}>
                  {e.detail}
                  {i === 5 && st > 0 && (
                    <div
                      style={{
                        // Sous le détail : au-dessus, il recouvrait la ligne précédente et son propre texte.
                        position: 'absolute',
                        left: 0,
                        top: '100%',
                        marginTop: 26,
                        padding: '6px 16px',
                        border: `4px solid ${C.rouge}`,
                        borderRadius: 12,
                        ...texte(26, 800, C.rouge),
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em',
                        whiteSpace: 'nowrap',
                        opacity: st * 0.92,
                        transform: `rotate(-6deg) scale(${1.5 - 0.5 * st})`,
                      }}
                    >
                      Mêmes escrocs
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: Y0 + 6 * PAS + 56 }}>
          <Apparition s={s} t={T.fin}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 22, padding: '20px 34px', borderRadius: 20, background: C.teal, ...texte(40, 700, C.creme) }}>
              <svg width={34} height={34} viewBox="0 0 34 34">
                <path d="M6 18 L14 26 L28 8" stroke={C.creme} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {p.fin}
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};
