import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, Source, texte } from '../ui';
import { Liste } from './generiques';
import { Carte, Coche } from './l2';

/* Leçon 7 — Discipline et stratégie. Tout chiffre affiché vient du plan fond-l7, lui-même
 * vérifié contre la leçon publiée ; les assertions ci-dessous refont les calculs. */

const pct = (txt: string) => Number(txt.replace(/[+\s%]/g, '').replace('−', '-').replace(',', '.'));
const verifie = (cond: boolean, msg: string) => {
  if (!cond) throw new Error(`fond-l7 : ${msg}`);
};

/* ------------------------------------------------------------------ scène 1 */
export const PlanEcrit: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const tq = [T.q0, T.q1, T.q2, T.q3, T.q4, T.q5];
  const questions: { q: string; r: string }[] = p.questions;
  verifie(questions.length === 6, 'six questions attendues');
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.04 },
    { t: T.page - 0.3, x: 720, y: 540, z: 1.05, d: 1.0 },
    { t: T.ressens - 0.4, x: 1000, y: 540, z: 1.0, d: 1.1 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.methode}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 280, width: 960 }}>
          <Apparition s={s} t={T.page} dy={24}>
            <Carte style={{ padding: '26px 34px' }}>
              <div style={{ ...texte(20, 700, C.gris), marginBottom: 12 }}>Mon plan · une page · {p.note.replace(/\.$/, '').toLowerCase()}</div>
              {questions.map((q, i) => {
                const k = prog(s, tq[i], 0.35);
                return (
                  <div key={q.q} style={{ opacity: k, transform: `translateX(${(1 - k) * 20}px)`, marginBottom: i < 5 ? 12 : 0 }}>
                    <div style={texte(27, 800)}>{q.q}</div>
                    <div style={{ ...texte(20, 500, C.gris), marginTop: 2 }}>{q.r}</div>
                  </div>
                );
              })}
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 1240, top: 420, width: 600, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.ressens - 0.2}>
            <span style={{ position: 'relative', display: 'inline-block', ...texte(44, 700, C.gris) }}>
              « Que ressens-je ? »
              <Rature s={s} t={T.ressens + 0.5} epaisseur={7} />
            </span>
          </Apparition>
          <Apparition s={s} t={T.dit} style={{ marginTop: 34 }}>
            <div style={texte(52, 800, C.teal)}>« Que dit mon plan ? »</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
export const PrixMoyen: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const cours: number[] = p.cours;
  const actions: number[] = p.actions;
  cours.forEach((c, i) => verifie(p.versement / c === actions[i], `${p.versement} / ${c} ≠ ${actions[i]}`));
  const somme = actions.reduce((a, b) => a + b, 0);
  const investi = p.versement * cours.length;
  const dernier = cours[cours.length - 1];
  verifie(somme === p.total_actions && investi === p.total_investi, 'totaux faux');
  verifie(Math.abs(investi / somme - p.prix_moyen) < 0.05, 'prix de revient faux');
  verifie(cours.reduce((a, b) => a + b, 0) / cours.length === p.cours_moyen, 'cours moyen faux');
  verifie(somme * dernier === p.valeur_finale, 'valeur finale fausse');
  verifie(Math.abs((p.valeur_finale / investi - 1) * 100 - p.gain) < 0.005, 'gain faux');
  const BASE = 760;
  const K = 0.34;
  const X = (i: number) => 220 + i * 210;
  const tc = (i: number) => T.cours + (i / cours.length) * (T.cours_fin - T.cours);
  const ta = (i: number) => T.actions + (i / actions.length) * (T.actions_fin - T.actions);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.04 },
    { t: T.cours - 0.3, x: 620, y: 600, z: 1.08, d: 1.0 },
    // Les barres commencent en x 235 : au-delà de x 1040 (zoom 1,04), elles colleraient au bord du cadre.
    { t: T.pru - 0.3, x: 1040, y: 560, z: 1.04, d: 1.0 },
    { t: T.gain_fin + 0.8, x: 960, y: 540, z: 1.0, d: 1.3 },
  ]);
  const titreVisible = 1 - prog(s, T.cours - 0.3, 0.4);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: titreVisible }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.versement} dy={10} style={{ marginTop: 12 }}>
            <div style={texte(30, 700, C.teal)}>{fr(p.versement)} F investis chaque mois</div>
          </Apparition>
        </div>
        {cours.map((c, i) => {
          const pc = prog(s, tc(i), 0.4, E_ENTREE);
          const pa = prog(s, ta(i), 0.4, E_ENTREE);
          return (
            <React.Fragment key={i}>
              <div style={{ position: 'absolute', left: X(i), top: BASE - c * K * pc, width: 130, height: c * K * pc, background: C.encre, borderRadius: '10px 10px 0 0' }} />
              <div style={{ position: 'absolute', left: X(i) - 20, width: 170, top: BASE - c * K - 50, textAlign: 'center', opacity: pc, ...texte(30, 800) }}>{fr(c)} F</div>
              <div style={{ position: 'absolute', left: X(i) - 20, width: 170, top: BASE + 12, textAlign: 'center', ...texte(22, 600, C.gris), opacity: pc }}>mois {i + 1}</div>
              <div style={{ position: 'absolute', left: X(i) - 20, width: 170, top: BASE + 48, textAlign: 'center', opacity: pa, transform: `translateY(${(1 - pa) * 12}px)` }}>
                <div style={texte(40, 800, C.teal)}>{actions[i]}</div>
                <div style={texte(20, 600, C.teal)}>actions</div>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 1100, top: 300, width: 640 }}>
          <Apparition s={s} t={T.pru} dy={14}>
            <Carte>
              <div style={texte(24, 700, C.gris)}>Votre prix de revient moyen</div>
              <div style={{ ...texte(72, 800, C.teal), marginTop: 6 }}>{fr(p.prix_moyen, 1)} F</div>
              <div style={{ ...texte(26, 600, C.gris), marginTop: 10, opacity: prog(s, T.moyen, 0.4) }}>
                sous le cours moyen de <span style={{ color: C.encre, fontWeight: 800 }}>{fr(p.cours_moyen)} F</span>
              </div>
            </Carte>
          </Apparition>
          <Apparition s={s} t={T.gain - 0.1} dy={14} style={{ marginTop: 26 }}>
            <div style={texte(28, 700)}>
              {p.total_actions} actions × {fr(dernier)} F = {fr(p.valeur_finale)} F
            </div>
            <div style={{ ...texte(96, 800, C.teal), marginTop: 4 }}>
              +<Compteur s={s} t={T.gain} d={T.gain_fin - T.gain} valeur={p.gain} dec={2} /> %
            </div>
            <div style={texte(22, 600, C.gris)}>
              pour {fr(p.total_investi)} F investis · {p.note}
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
export const Depuis2016: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const verse: number[] = p.verse;
  const valeur: number[] = p.valeur;
  const labels: string[] = p.labels;
  const n = verse.length;
  verifie(valeur.length === n && labels.length === n, 'séries de longueurs différentes');
  const total = verse[n - 1];
  verifie(Math.abs((p.regulier.valeur / total - 1) * 100 - pct(p.regulier.gain)) < 0.05, 'gain régulier faux');
  verifie(Math.abs((p.unique.valeur / total - 1) * 100 - pct(p.unique.gain)) < 0.05, 'gain unique faux');
  const dur = String(p.plus_dur.detail).match(/([\d ]+) FCFA pour ([\d ]+) versés/);
  verifie(!!dur, 'détail du plus dur illisible');
  const [vDur, vVerse] = [Number(dur![1].replace(/\s/g, '')), Number(dur![2].replace(/\s/g, ''))];
  verifie(Math.abs((vDur / vVerse - 1) * 100 - pct(p.plus_dur.valeur)) < 0.05, 'perte au plus dur fausse');
  const X0 = 240;
  const X1 = 1060;
  const BASE = 840;
  const MAX = 1900000;
  const H = 440;
  verifie(Math.max(...valeur, ...verse) < MAX, 'échelle trop basse');
  const px = (i: number) => X0 + (i / (n - 1)) * (X1 - X0);
  const py = (v: number) => BASE - (v / MAX) * H;
  const u = prog(s, T.verse, T.verse_fin - T.verse);
  const trace = (serie: number[]) => {
    const k = u * (n - 1);
    const a = Math.floor(k);
    const pts: string[] = [];
    for (let i = 0; i <= Math.min(a, n - 1); i++) pts.push(`${px(i)},${py(serie[i])}`);
    const f = k - a;
    if (a < n - 1 && f > 0) pts.push(`${px(a) + (px(a + 1) - px(a)) * f},${py(serie[a] + (serie[a + 1] - serie[a]) * f)}`);
    return pts.join(' ');
  };
  const retour = T.abandon - 0.4;
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    { t: T.verse - 0.3, x: 660, y: 620, z: 1.1, d: 1.0 },
    // Le graphique part de x 200 : caméra recentrée pour qu'il ne touche pas le bord gauche.
    { t: T.unique - 0.3, x: 1000, y: 580, z: 1.03, d: 1.0 },
    { t: retour, x: 960, y: 560, z: 1.0, d: 1.0 },
  ]);
  const titreVisible = 1 - prog(s, T.verse - 0.3, 0.4) * (1 - prog(s, retour, 0.8));
  const axes = prog(s, T.sommet + 0.8, 0.5);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: titreVisible }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.sommet} dy={10} style={{ marginTop: 10 }}>
            <div style={texte(28, 700, C.teal)}>{p.versements}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: X0, top: BASE, width: X1 - X0, height: 3, background: C.encre, opacity: axes }} />
        {labels.map((l, i) =>
          i % 3 === 0 ? (
            <div key={l} style={{ position: 'absolute', left: px(i), top: BASE + 12, transform: 'translateX(-50%)', ...texte(18, 600, C.gris), opacity: axes, whiteSpace: 'nowrap' }}>
              {l}
            </div>
          ) : null,
        )}
        {u > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
            <polyline points={trace(verse)} fill="none" stroke={C.gris} strokeWidth={4} strokeDasharray="10 8" strokeLinejoin="round" />
            <polyline points={trace(valeur)} fill="none" stroke={C.teal} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" />
          </svg>
        )}
        <div style={{ position: 'absolute', left: X0, top: 370, display: 'flex', gap: 28, opacity: axes }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, ...texte(22, 700, C.gris) }}>
            <div style={{ width: 30, borderTop: `4px dashed ${C.gris}` }} /> somme versée
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, ...texte(22, 700, C.teal) }}>
            <div style={{ width: 30, borderTop: `5px solid ${C.teal}` }} /> valeur de l’épargne
          </div>
        </div>
        <div style={{ position: 'absolute', left: 1140, top: 300, width: 580 }}>
          <Apparition s={s} t={T.unique} dy={14}>
            <Carte style={{ padding: '18px 26px' }}>
              <div style={texte(21, 700, C.gris)}>{p.unique.detail}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 4 }}>
                <div style={texte(44, 800)}>{fr(p.unique.valeur)} F</div>
                <div style={{ ...texte(30, 800), opacity: prog(s, T.u19, 0.3) }}>{p.unique.gain}</div>
              </div>
            </Carte>
          </Apparition>
          <Apparition s={s} t={T.regulier} dy={14} style={{ marginTop: 18 }}>
            <Carte style={{ padding: '18px 26px', border: `2px solid ${C.teal}` }}>
              <div style={texte(21, 700, C.teal)}>{p.regulier.detail}</div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 4 }}>
                <div style={texte(56, 800, C.teal)}>
                  <Compteur s={s} t={T.r} d={T.r_fin - T.r} valeur={p.regulier.valeur} /> F
                </div>
                <div style={{ ...texte(32, 800, C.teal), opacity: prog(s, T.r_fin, 0.3) }}>{p.regulier.gain}</div>
              </div>
            </Carte>
          </Apparition>
          <Apparition s={s} t={T.aout} dy={14} style={{ marginTop: 18 }}>
            <Carte style={{ padding: '18px 26px' }}>
              <div style={texte(21, 700, C.gris)}>Au plus dur</div>
              <div style={{ ...texte(52, 800, C.rouge), marginTop: 2, opacity: prog(s, T.m36, 0.3) }}>{p.plus_dur.valeur}</div>
              <div style={{ ...texte(21, 600), marginTop: 2 }}>{p.plus_dur.detail}</div>
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: X0, top: BASE + 52, width: 1480 }}>
          <Apparition s={s} t={T.abandon}>
            <div style={texte(26, 700, C.rouge)}>{p.avertissement}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.verse}>
        Base WESTBOURSE, BRVM Composite à la 1re séance de chaque mois · hors frais et dividendes
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const Diversifier: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const secteurs: { nom: string; pct: number }[] = p.secteurs;
  verifie(secteurs.reduce((a, b) => a + b.pct, 0) === 100, 'la répartition ne fait pas 100 %');
  verifie(secteurs.every((x) => x.pct <= p.plafond_secteur), 'un secteur dépasse le plafond');
  const BASE = 820;
  const K = 11;
  const X = (i: number) => 260 + i * 260;
  const ts = (i: number) => T.secteur + (i / secteurs.length) * (T.secteur_fin - T.secteur);
  // Illustration SANS chiffre : un secteur a dérivé au-dessus de sa part cible, un autre en
  // dessous ; le rééquilibrage les ramène. Les pourcentages affichés restent les parts cibles.
  const HAUT = 0;
  const BAS = secteurs.length - 1;
  const ecart = 3 * K;
  const derive = prog(s, T.an, 0.6);
  const surplus = ecart * derive * (1 - prog(s, T.vendre, T.vendre_fin - T.vendre));
  const manque = ecart * derive * (1 - prog(s, T.renforcer, T.renforcer_fin - T.renforcer));
  const fleches = 1 - prog(s, T.rebours, 0.5);
  const plafond = prog(s, T.secteur, 0.5);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    { t: T.secteur - 0.3, x: 960, y: 540, z: 1.03, d: 1.1 },
    { t: T.rebours - 0.2, x: 960, y: 540, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <div style={{ display: 'flex', gap: 14, marginTop: 18 }}>
            <Apparition s={s} t={T.societe} dy={10}>
              <div style={{ padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${C.encre}`, ...texte(26, 700) }}>Au plus {p.plafond_societe} % par société</div>
            </Apparition>
            <Apparition s={s} t={T.secteur} dy={10}>
              <div style={{ padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${C.rouge}`, ...texte(26, 700, C.rouge) }}>Au plus {p.plafond_secteur} % par secteur</div>
            </Apparition>
          </div>
        </div>
        <div style={{ position: 'absolute', left: 220, top: BASE - p.plafond_secteur * K - 64, ...texte(22, 600, C.gris), opacity: prog(s, T.secteur, 0.5) }}>
          Part cible de chaque secteur
        </div>
        <div style={{ position: 'absolute', left: 220, top: BASE - p.plafond_secteur * K, width: 1340, borderTop: `3px dashed ${C.rouge}`, opacity: plafond }} />
        <div style={{ position: 'absolute', left: 1572, top: BASE - p.plafond_secteur * K - 18, ...texte(24, 800, C.rouge), opacity: plafond }}>{p.plafond_secteur} %</div>
        {secteurs.map((x, i) => {
          const pb = prog(s, ts(i), 0.45, E_ENTREE);
          const cible = x.pct * K * pb;
          const h = cible - (i === BAS ? manque : 0);
          return (
            <React.Fragment key={x.nom}>
              <div style={{ position: 'absolute', left: X(i), top: BASE - h, width: 170, height: h, background: C.encre2, borderRadius: i === BAS && manque > 0.5 ? 0 : '12px 12px 0 0' }} />
              {i === HAUT && surplus > 0.5 && (
                <div
                  style={{
                    position: 'absolute',
                    left: X(i),
                    top: BASE - h - surplus,
                    width: 170,
                    height: surplus,
                    borderRadius: '12px 12px 0 0',
                    background: `repeating-linear-gradient(135deg, ${C.teal} 0 8px, transparent 8px 16px)`,
                    border: `2.5px solid ${C.teal}`,
                    borderBottom: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              )}
              {i === BAS && manque > 0.5 && (
                <div
                  style={{
                    position: 'absolute',
                    left: X(i),
                    top: BASE - cible,
                    width: 170,
                    height: manque,
                    border: `2.5px dashed ${C.encre2}`,
                    borderBottom: 'none',
                    borderRadius: '12px 12px 0 0',
                    boxSizing: 'border-box',
                  }}
                />
              )}
              <div style={{ position: 'absolute', left: X(i) - 30, width: 230, top: BASE + 12, textAlign: 'center', ...texte(21, 600, C.gris), opacity: pb }}>{x.nom}</div>
              <div style={{ position: 'absolute', left: X(i) - 30, width: 230, top: BASE + 40, textAlign: 'center', ...texte(32, 800), opacity: pb }}>{x.pct} %</div>
              {i === HAUT && (
                <div style={{ position: 'absolute', left: X(i) + 186, top: BASE - cible - 40, opacity: prog(s, T.vendre, 0.3) * fleches, ...texte(52, 800, C.teal) }}>↓</div>
              )}
              {i === BAS && (
                <div style={{ position: 'absolute', left: X(i) + 186, top: BASE - cible - 40, opacity: prog(s, T.renforcer, 0.3) * fleches, ...texte(52, 800, C.teal) }}>↑</div>
              )}
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, right: 200, top: 935 }}>
          <Apparition s={s} t={T.an}>
            <div style={texte(30, 700)}>{p.reequilibrage}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const Journal: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const tl = [T.l0, T.l1, T.l2, T.l3];
  const lignes: { titre: string; exemple: string }[] = p.lignes;
  verifie(lignes.length === 4, 'quatre lignes attendues');
  const cam = camera(s, [
    { t: sc.debut, x: 900, y: 540, z: 1.04 },
    { t: T.trimestre - 0.3, x: 960, y: 580, z: 1.02, d: 1.0 },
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
        <div style={{ position: 'absolute', left: 200, top: 280, width: 1520 }}>
          <Carte style={{ opacity: prog(s, T.l0 - 0.3, 0.4), padding: '16px 30px' }}>
            {lignes.map((l, i) => (
              <div
                key={l.titre}
                style={{
                  display: 'flex',
                  gap: 24,
                  alignItems: 'baseline',
                  padding: '12px 0',
                  borderBottom: i < 3 ? '1.5px solid rgba(11,16,22,.08)' : 'none',
                  opacity: prog(s, tl[i], 0.35),
                }}
              >
                <div style={{ width: 500, flex: 'none', ...texte(28, 800, i === 1 ? C.teal : C.encre) }}>{l.titre}</div>
                <div style={texte(23, 500, C.gris)}>{l.exemple}</div>
              </div>
            ))}
          </Carte>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 690 }}>
          <Apparition s={s} t={T.trimestre} dy={10}>
            <div style={texte(30, 700)}>Chaque trimestre, on relit :</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 750, display: 'flex', gap: 30 }}>
          {(
            [
              [T.tient, p.revue.tient, true],
              [T.plus, p.revue.tient_plus, false],
            ] as [number, string, boolean][]
          ).map(([t, txt, oui]) => (
            <Apparition key={txt} s={s} t={t} dy={16}>
              <Carte style={{ width: 745, display: 'flex', gap: 18, alignItems: 'center', border: `2px solid ${oui ? C.teal : C.rouge}` }}>
                <Coche oui={oui} taille={46} />
                <div style={texte(27, 700, oui ? C.teal : C.rouge)}>{txt}</div>
              </Carte>
            </Apparition>
          ))}
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const AvantOrdre: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[0, 1, 2, 3, 4].map((i) => ({ i, t: `i${i}` }))}
    focus={{ t: 'h48', texte: 'Attendre 48 heures', couleur: C.teal, carte: true }}
    fin={{ t: 'fin', texte: 'La méthode protège de soi-même' }}
  />
);
