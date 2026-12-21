import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, E_SORTIE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, recul, Source, texte, valeurCompteur } from '../ui';
import { Carte, Coche } from './l2';

/* Leçon 4 — Objectifs, horizon et passage à l'investissement. Chiffres : plan fond-l4. */

const signe = (v: number, dec = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fr(Math.abs(v), dec)} %`;

/* ------------------------------------------------------------------ scène 1 */
export const Objectif: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const f = p.formule;
  if (f.montant / f.mois !== f.mensuel) throw new Error('objectif : formule fausse');
  const tc = [T.c0, T.c1, T.c2];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 500, z: 1.08 },
    { t: T.c0 - 0.4, x: 960, y: 480, z: 1.03, d: 1.0 },
    { t: T.division - 0.3, x: 960, y: 640, z: 1.04, d: 1.0 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 210 }}>
          <Apparition s={s} t={T.vague} sortie={T.division - 0.4}>
            <div style={recul(s, T.c0, 0.3)}>
              <span style={{ position: 'relative', display: 'inline-block', ...texte(110, 800, C.gris) }}>
                « {p.vague} »
                <Rature s={s} t={T.barre} epaisseur={11} />
              </span>
              <div style={{ ...texte(34, 600, C.gris), marginTop: 6 }}>n’est pas un objectif</div>
            </div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 470, display: 'flex', gap: 30 }}>
          {p.cartes.map((c: { tag: string; valeur: string }, i: number) => {
            const actif = prog(s, T.trio + i * 0.55, 0.3);
            return (
              <Apparition key={c.tag} s={s} t={tc[i]} dy={18}>
                <Carte style={{ width: 486, border: `2px solid ${actif > 0 ? `rgba(22,182,164,${actif})` : 'rgba(11,16,22,.08)'}` }}>
                  <div style={texte(26, 700, actif > 0.5 ? C.teal : C.gris)}>{c.tag}</div>
                  <div style={{ ...texte(52, 800), marginTop: 8 }}>{c.valeur}</div>
                </Carte>
              </Apparition>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 700, textAlign: 'center' }}>
          <Apparition s={s} t={T.division}>
            <div style={texte(30, 700, C.gris)}>{f.nom}</div>
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'baseline', gap: 26, marginTop: 10 }}>
              <div style={texte(64, 800)}>
                {fr(f.montant)} F ÷ {f.mois} mois =
              </div>
              <div style={{ ...texte(100, 800, C.teal), opacity: prog(s, T.resultat - 0.1, 0.3) }}>
                <Compteur s={s} t={T.resultat} d={T.resultat_fin - T.resultat} valeur={f.mensuel} /> F
              </div>
            </div>
            <div style={{ ...texte(34, 700, C.teal), opacity: prog(s, T.resultat_fin, 0.4) }}>par mois</div>
          </Apparition>
          <Apparition s={s} t={T.trajectoire} style={{ marginTop: 20 }}>
            <div style={texte(30, 600, C.gris)}>Chaque mois, on vérifie la trajectoire.</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
export const AnneesBrvm: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const vals: number[] = p.valeurs;
  const ans: string[] = p.labels;
  const nBaisse = vals.filter((v) => v < 0).length;
  if (!new RegExp(`^${['Zéro', 'Une', 'Deux', 'Trois', 'Quatre', 'Cinq', 'Six', 'Sept', 'Huit', 'Neuf', 'Dix'][nBaisse]} années sur ${['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'dix-huit'][vals.length]}`).test(p.baisses)) {
    throw new Error(`annees_brvm : « ${p.baisses} » ne correspond pas aux ${nBaisse} baisses sur ${vals.length}`);
  }
  const X0 = 220;
  const PAS = 1480 / vals.length;
  const BW = PAS * 0.66;
  const ZERO = 600;
  const K = 6.2;
  const i2018 = ans.indexOf('2018');
  const i2013 = ans.indexOf('2013');
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 560, z: 1.02 },
    { t: T.pire - 0.3, x: 1000, y: 620, z: 1.06, d: 1.0 },
    { t: T.huit, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.pire - 0.3, 0.4) * (1 - prog(s, T.huit, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(48)}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: X0 - 20, top: ZERO, width: vals.length * PAS + 20, height: 3, background: C.encre, opacity: prog(s, T.titre + 0.3, 0.5) }} />
        {vals.map((v, i) => {
          const t = T.annees + (i / vals.length) * (T.annees_fin - T.annees);
          const pv = prog(s, t, 0.35, E_ENTREE);
          const h = Math.abs(v) * K * pv;
          const x = X0 + i * PAS;
          const baisse = v < 0;
          const souligne = (i === i2018 && s >= T.pire) || (i === i2013 && s >= T.meilleur);
          const pulse = s >= T.huit && baisse ? 1 + 0.06 * Math.sin(Math.min(1, (s - T.huit) / 0.6) * Math.PI) : 1;
          return (
            <React.Fragment key={ans[i]}>
              <div
                style={{
                  position: 'absolute',
                  left: x,
                  width: BW,
                  top: baisse ? ZERO + 3 : ZERO - h,
                  height: h,
                  background: baisse ? C.rouge : C.encre,
                  borderRadius: baisse ? '0 0 6px 6px' : '6px 6px 0 0',
                  opacity: s >= T.pire && !souligne && s < T.huit ? 0.45 : 1,
                  transform: `scaleX(${pulse})`,
                }}
              />
              <div style={{ position: 'absolute', left: x + BW / 2, top: baisse ? ZERO - 30 : ZERO + 10, transform: 'translateX(-50%)', ...texte(16, 600, C.gris), opacity: pv }}>{ans[i]}</div>
              {(i === i2018 || i === i2013) && (
                <div style={{ position: 'absolute', left: x + BW / 2, top: baisse ? ZERO + h + 14 : ZERO - h - 62, transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap', opacity: prog(s, i === i2018 ? T.pire : T.meilleur, 0.4) }}>
                  <div style={texte(40, 800, baisse ? C.rouge : C.encre)}>{signe(v)}</div>
                </div>
              )}
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: 880, width: 1520 }}>
          <Apparition s={s} t={T.huit}>
            <div style={texte(44, 800, C.rouge)}>{p.baisses}</div>
          </Apparition>
          <Apparition s={s} t={T.tout} style={{ marginTop: 6 }}>
            <div style={texte(32, 700)}>Sur un an, tout est possible.</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.annees}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
type Duree = { duree: string; pire: number; pire_periode: string; meilleure: number; meilleure_periode: string; hausse: string };

export const Eventail: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const durees: Duree[] = p.durees;
  const A0 = -60;
  const A1 = 145;
  const X0 = 600;
  const X1 = 1700;
  const px = (v: number) => X0 + ((v - A0) / (A1 - A0)) * (X1 - X0);
  const Y = [370, 560, 750];
  const td = [T.d0, T.d1, T.d2];
  const fd = [T.d0_fin, T.d1_fin, T.d2_fin];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 560, z: 1.02 },
    // Les libellés (x 200) et « +137,8 % » (x 1823) bornent l'éventail : zoom léger, recentré.
    { t: T.d2 - 0.3, x: 1010, y: 560, z: 1.05, d: 1.0 },
    { t: T.conclusion - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.d2 - 0.3, 0.4) * (1 - prog(s, T.conclusion - 0.2, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>Pire et meilleure période, BRVM Composite</div>
            <div style={{ ...texte(52), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
        </div>
        {[-50, 0, 50, 100].map((v, i) => (
          <React.Fragment key={v}>
            <div style={{ position: 'absolute', left: px(v), top: 340, width: v === 0 ? 3 : 2, height: 520, background: v === 0 ? C.encre : C.trait, opacity: prog(s, T.titre + 0.3 + i * 0.06, 0.4) }} />
            <div style={{ position: 'absolute', left: px(v), top: 870, transform: 'translateX(-50%)', ...texte(22, 600, C.gris), opacity: prog(s, T.titre + 0.3 + i * 0.06, 0.4) }}>{signe(v, 0)}</div>
          </React.Fragment>
        ))}
        {durees.map((d, i) => {
          const fin = i === 2;
          const u = fin ? valeurCompteur(s, td[i], fd[i] - td[i], 1) : prog(s, td[i], fd[i] - td[i], E_ENTREE);
          const xa = px(0) - (px(0) - px(d.pire)) * u;
          const xb = px(0) + (px(d.meilleure) - px(0)) * u;
          return (
            <React.Fragment key={d.duree}>
              <div style={{ position: 'absolute', left: 200, top: Y[i] - 6, width: 360 }}>
                <Apparition s={s} t={td[i] - 0.2} dy={12}>
                  <div style={texte(56, 800, fin ? C.teal : C.encre)}>{d.duree}</div>
                  <div style={{ ...texte(22, 600, C.gris), marginTop: 2 }}>{d.hausse}</div>
                </Apparition>
              </div>
              {u > 0 && (
                <>
                  <div style={{ position: 'absolute', left: xa, top: Y[i] + 14, width: px(0) - xa, height: 44, background: C.rouge, borderRadius: '10px 0 0 10px' }} />
                  <div style={{ position: 'absolute', left: px(0), top: Y[i] + 14, width: xb - px(0), height: 44, background: fin ? C.teal : C.encre, borderRadius: '0 10px 10px 0' }} />
                  <div style={{ position: 'absolute', right: 1920 - xa + 14, top: Y[i] + 4, textAlign: 'right', whiteSpace: 'nowrap' }}>
                    <div style={texte(34, 800, C.rouge)}>
                      −<Compteur s={s} t={td[i]} d={fd[i] - td[i]} valeur={Math.abs(d.pire)} dec={1} /> %
                    </div>
                    <div style={texte(18, 600, C.gris)}>{d.pire_periode}</div>
                  </div>
                  <div style={{ position: 'absolute', left: xb + 14, top: Y[i] + 4, whiteSpace: 'nowrap' }}>
                    <div style={texte(34, 800, fin ? C.teal : C.encre)}>
                      +<Compteur s={s} t={td[i]} d={fd[i] - td[i]} valeur={d.meilleure} dec={1} /> %
                    </div>
                    <div style={texte(18, 600, C.gris)}>{d.meilleure_periode}</div>
                  </div>
                </>
              )}
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, right: 200, top: 920 }}>
          <Apparition s={s} t={T.conclusion}>
            <div style={texte(44, 800)}>{p.conclusion}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.d0}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const HorizonSupport: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const th = [T.h0, T.h1, T.h2];
  const couleurs = [C.teal, C.encre, C.rouge];
  const W = 480;
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    // Trois cartes de x 202 à 1721 : à zoom 1,1 décalé, la première sortait du cadre à gauche.
    { t: T.h0 - 0.3, x: 900, y: 560, z: 1.05, d: 1.0 },
    { t: T.h2 - 0.3, x: 1010, y: 560, z: 1.05, d: 1.0 },
    { t: T.baisse + 1.6, x: 960, y: 580, z: 1.0, d: 1.3 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.h0 - 0.3, 0.4) * (1 - prog(s, T.baisse + 1.6, 0.8)) }}>
          <Apparition s={s} t={T.regle}>
            <div style={texte(30, 700, C.teal)}>{p.titre}</div>
            <div style={{ ...texte(52), marginTop: 8 }}>{p.regle}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 400, width: 1520, height: 6, background: C.creme2, borderRadius: 3 }} />
        {p.horizons.map((h: { horizon: string; supports: string; risque: string }, i: number) => {
          const x = 200 + i * (W + 40);
          return (
            <React.Fragment key={h.horizon}>
              <div style={{ position: 'absolute', left: x, top: 400, width: W * prog(s, th[i], 0.6, E_ENTREE), height: 6, background: couleurs[i], borderRadius: 3 }} />
              <div style={{ position: 'absolute', left: x, top: 440, width: W }}>
                <Apparition s={s} t={th[i]} dy={18}>
                  <Carte style={{ minHeight: 400 }}>
                    <div style={texte(44, 800, couleurs[i])}>{h.horizon}</div>
                    <div style={{ ...texte(28, 600), marginTop: 18 }}>{h.supports}</div>
                    <div style={{ marginTop: 26, ...texte(22, 700, C.gris) }}>Risque de perte accepté</div>
                    <div style={{ ...texte(30, 800, couleurs[i]), marginTop: 6 }}>{h.risque}</div>
                  </Carte>
                </Apparition>
              </div>
            </React.Fragment>
          );
        })}
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const Pyramide: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const etages: { titre: string; detail: string }[] = p.etages;
  const tn = [T.n0, T.n1, T.n2, T.n3, T.n4];
  const H = 104;
  const GAP = 10;
  const BASE = 930;
  const largeur = (i: number) => 1240 - i * 185;
  const chute = prog(s, T.sable + 0.4, 0.8, E_SORTIE);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 580, z: 1.05 },
    { t: T.n2, x: 960, y: 560, z: 1.03, d: 1.6 },
    { t: T.sable - 0.3, x: 900, y: 560, z: 1.0, d: 1.0 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(56)}>{p.titre}</div>
          </Apparition>
        </div>
        {etages.map((e, i) => {
          const pe = prog(s, tn[i], 0.5, E_ENTREE);
          if (pe <= 0) return null;
          const w = largeur(i);
          const sommet = i === etages.length - 1;
          return (
            <div
              key={e.titre}
              style={{
                position: 'absolute',
                left: 960 - w / 2 + 120,
                top: BASE - (i + 1) * (H + GAP),
                width: w,
                height: H,
                borderRadius: 16,
                background: sommet ? C.teal : C.encre,
                opacity: pe,
                transform: `translateY(${(1 - pe) * -40}px)`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                alignItems: 'center',
                textAlign: 'center',
                padding: '0 20px',
                boxSizing: 'border-box',
              }}
            >
              <div style={texte(32, 800, C.creme)}>{e.titre}</div>
              <div style={{ ...texte(19, 500, 'rgba(246,242,231,.75)'), marginTop: 4 }}>{e.detail}</div>
            </div>
          );
        })}
        {/* Commencer par le sommet : un étage sans base s'effondre */}
        {prog(s, T.sable - 0.1, 0.3) > 0 && (
          <div
            style={{
              position: 'absolute',
              left: 200,
              top: 330 + chute * 560,
              width: 360,
              height: H,
              borderRadius: 16,
              border: `3px dashed ${C.rouge}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: prog(s, T.sable - 0.1, 0.3) * (1 - prog(s, T.sable + 0.9, 0.3)),
              transform: `rotate(${chute * -14}deg)`,
              ...texte(26, 800, C.rouge),
            }}
          >
            Le sommet seul
          </div>
        )}
        <div style={{ position: 'absolute', left: 200, top: 300, width: 520 }}>
          <Apparition s={s} t={T.sable + 0.5}>
            <div style={texte(40, 800, C.rouge)}>{p.sable}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const PretAInvestir: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const ti = [T.i0, T.i1, T.i2, T.i3, T.i4, T.i5];
  const cam = camera(s, [
    { t: sc.debut, x: 840, y: 540, z: 1.05 },
    // Le titre et les cases (x 200) restent à distance du bord pendant la carte « −61,85 % » (jusqu'à x 1717).
    { t: T.baisse - 0.3, x: 980, y: 560, z: 1.04, d: 1.0 },
    { t: T.fin - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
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
        <div style={{ position: 'absolute', left: 200, top: 300, width: 860 }}>
          {p.points.map((pt: string, i: number) => {
            const c = prog(s, ti[i] + 0.25, 0.3);
            return (
              <Apparition key={pt} s={s} t={ti[i]} dy={12} style={{ marginBottom: 22 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                  <div style={{ width: 46, height: 46, borderRadius: 10, border: `3px solid ${C.encre}`, flex: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', background: c > 0 ? `rgba(22,182,164,${c})` : 'transparent', borderColor: c > 0.5 ? C.teal : C.encre }}>
                    {c > 0 && (
                      <svg width={30} height={30} viewBox="0 0 30 30">
                        <path d="M6 16 L12.5 22 L24 8" stroke={C.creme} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={c} />
                      </svg>
                    )}
                  </div>
                  <div style={texte(32, 700)}>{pt}</div>
                </div>
              </Apparition>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 1120, top: 520, width: 600 }}>
          <Apparition s={s} t={T.baisse - 0.1} d={0.3} dy={12}>
            <Carte>
              <div style={texte(90, 800, C.rouge)}>
                <Compteur s={s} t={T.baisse} d={1.2} valeur={p.rappel.valeur} dec={2} /> %
              </div>
              <div style={{ ...texte(24, 600, C.gris), marginTop: 6 }}>{p.rappel.texte}</div>
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, right: 200, top: 880 }}>
          <Apparition s={s} t={T.fin}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 18, padding: '20px 32px', borderRadius: 20, background: C.encre }}>
              <Coche oui={false} taille={42} />
              <div style={texte(38, 700, C.creme)}>{p.conclusion}</div>
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};
