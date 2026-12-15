import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Source, texte, valeurCompteur } from '../ui';
import { Carte, Coche } from './l2';

/* Leçon 3 — Les dettes. Chiffres : plan fond-l3, vérifié contre la leçon publiée. */

const Puce: React.FC<{ couleur: string; children: React.ReactNode }> = ({ couleur, children }) => (
  <div style={{ display: 'inline-block', padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${couleur}`, ...texte(28, 700, couleur), whiteSpace: 'nowrap' }}>{children}</div>
);

/* ------------------------------------------------------------------ scène 1 */
export const BonneMauvaise: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const cols = [
    { d: p.bonne, couleur: C.teal, oui: true, t: T.utile, tx: [T.b0, T.b1, T.b2], x: 200 },
    { d: p.mauvaise, couleur: C.rouge, oui: false, t: T.cher, tx: [T.m0, T.m1, T.m2], x: 980 },
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    // Zoom 1,04 décalé vers la carte active : les deux restent entières (à 1,1 le bord coupait l'autre carte).
    { t: T.utile - 0.3, x: 800, y: 560, z: 1.04, d: 1.0 },
    { t: T.cher - 0.3, x: 1120, y: 560, z: 1.04, d: 1.0 },
    { t: T.question - 0.3, x: 960, y: 600, z: 1.0, d: 1.2 },
  ]);
  // La carte « bonne dette » recule pendant que l'on commente la mauvaise, puis revient pour la question.
  const reculBonne = prog(s, T.cher, 0.5) * (1 - prog(s, T.question - 0.3, 0.6));
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 170, textAlign: 'center' }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(64)}>{p.titre}</div>
          </Apparition>
        </div>
        {cols.map(({ d, couleur, oui, t, tx, x }) => (
          <div key={d.titre} style={{ position: 'absolute', left: x, top: 320, width: 740, opacity: oui ? 1 - 0.55 * reculBonne : 1 }}>
            <Apparition s={s} t={t}>
              <Carte style={{ minHeight: 400 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                  <Coche oui={oui} taille={52} />
                  <div style={texte(36, 800, couleur)}>{d.titre}</div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 30 }}>
                  {d.exemples.map((e: string, i: number) => (
                    <Apparition key={e} s={s} t={tx[i]} dy={12}>
                      <Puce couleur={C.encre}>{e}</Puce>
                    </Apparition>
                  ))}
                </div>
                <div style={{ ...texte(26, 500, C.gris), marginTop: 30, opacity: prog(s, tx[2] + 0.5, 0.5) }}>{d.pourquoi}</div>
              </Carte>
            </Apparition>
          </div>
        ))}
        <div style={{ position: 'absolute', left: 200, right: 200, top: 770 }}>
          <Apparition s={s} t={T.question}>
            <div style={{ padding: '26px 36px', borderRadius: 22, background: C.encre, ...texte(36, 700, C.creme), textAlign: 'center' }}>{p.question}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
export const TauxUsure: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const X0 = 620;
  const X1 = 1700;
  const MAX = 30;
  const K = (X1 - X0) / MAX;
  const rangs = [
    { ...p.taux[0], y: 440, t: T.banques, f: T.banques_fin },
    { ...p.taux[1], y: 580, t: T.micro, f: T.micro_fin },
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    { t: T.banques - 0.4, x: 960, y: 560, z: 1.06, d: 1.2 },
    { t: T.informels - 0.3, x: 1000, y: 620, z: 1.06, d: 1.0 },
    { t: T.informels + 2.2, x: 960, y: 560, z: 1.0, d: 1.4 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(56)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.depuis} dy={10} style={{ marginTop: 18 }}>
            <Puce couleur={C.teal}>{p.depuis}</Puce>
          </Apparition>
        </div>
        {[0, 10, 20, 30].map((v, i) => (
          <React.Fragment key={v}>
            <div style={{ position: 'absolute', left: X0 + v * K, top: 410, width: 2, height: 420, background: C.trait, opacity: prog(s, T.depuis + i * 0.06, 0.4) }} />
            <div style={{ position: 'absolute', left: X0 + v * K, top: 840, transform: 'translateX(-50%)', ...texte(22, 600, C.gris), opacity: prog(s, T.depuis + i * 0.06, 0.4) }}>{v} %</div>
          </React.Fragment>
        ))}
        {rangs.map((r) => {
          const pr = prog(s, r.t, r.f - r.t, E_ENTREE);
          return (
            <React.Fragment key={r.label}>
              <div style={{ position: 'absolute', left: 200, top: r.y, width: 400 }}>
                <Apparition s={s} t={r.t - 0.2} dy={10}>
                  <div style={texte(32, 700)}>{r.label}</div>
                  <div style={{ ...texte(22, 500, C.gris), marginTop: 4 }}>taux maximal par an</div>
                </Apparition>
              </div>
              <div style={{ position: 'absolute', left: X0, top: r.y + 6, height: 54, width: r.valeur * K * pr, borderRadius: '0 10px 10px 0', background: C.encre }} />
              <div style={{ position: 'absolute', left: X0 + r.valeur * K * pr + 18, top: r.y + 6, height: 54, display: 'flex', alignItems: 'center', opacity: prog(s, r.t + 0.2, 0.4) }}>
                <span style={texte(48, 800)}>
                  <Compteur s={s} t={r.t} d={r.f - r.t} valeur={r.valeur} /> %
                </span>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: 720, width: 400 }}>
          <Apparition s={s} t={T.informels} dy={10}>
            <div style={texte(32, 700, C.rouge)}>Prêteurs informels</div>
          </Apparition>
        </div>
        {prog(s, T.informels + 0.2, 1.4) > 0 && (
        <div
          style={{
            position: 'absolute',
            left: X0,
            top: 726,
            height: 54,
            width: (X1 - X0 + 120) * prog(s, T.informels + 0.2, 1.4, E_ENTREE),
            borderRadius: 10,
            border: `3px dashed ${C.rouge}`,
            borderRight: 'none',
            background: 'linear-gradient(90deg, rgba(194,65,45,.12), rgba(194,65,45,0))',
          }}
        />
        )}
        <div style={{ position: 'absolute', left: X0 + 24, top: 734, opacity: prog(s, T.informels + 0.7, 0.5) }}>
          <div style={texte(32, 800, C.rouge)}>aucun contrôle, aucun plafond</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 900 }}>
          <Apparition s={s} t={T.teg} dy={10}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ padding: '8px 18px', borderRadius: 12, background: C.encre, ...texte(28, 800, C.creme) }}>TEG</div>
              <div style={texte(30, 600)}>{p.teg.replace(/^TEG : /, '')}</div>
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
type Ligne = { duree: string; mensualite: string; interets: number };

export const CoutCredit: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const lignes: Ligne[] = p.lignes;
  if (lignes.length !== 3) throw new Error('cout_credit : 3 durées attendues');
  const ratio = lignes[2].interets / lignes[0].interets;
  if (Math.round(ratio) !== 3) throw new Error(`cout_credit : « trois fois plus » faux (${ratio.toFixed(2)})`);
  const X0 = 760;
  const L = 840;
  const K = L / lignes[2].interets;
  const Y = [380, 540, 700];
  const tl = [T.l0, T.l1, T.l2];
  const ti = [T.i0, T.i1, T.i2];
  const fi = [T.i0_fin, T.i1_fin, T.i2_fin];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    { t: T.l0 - 0.3, x: 900, y: 460, z: 1.12, d: 1.0 },
    // Les durées (x 200) et le crochet « × 3 » (x 1760) encadrent la scène : zoom recentré.
    { t: T.l2 - 0.4, x: 990, y: 640, z: 1.08, d: 1.0 },
    { t: T.trois - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.l0 - 0.3, 0.4) * (1 - prog(s, T.trois - 0.2, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(48)}>{p.titre}</div>
          </Apparition>
        </div>
        {lignes.map((l, i) => {
          const pb = prog(s, ti[i], fi[i] - ti[i], i === 2 ? undefined : E_ENTREE);
          const w = l.interets * K * (i === 2 ? valeurCompteur(s, ti[i], fi[i] - ti[i], 1) : pb);
          const dernier = i === 2;
          return (
            <React.Fragment key={l.duree}>
              <div style={{ position: 'absolute', left: 200, top: Y[i] - 10, width: 520 }}>
                <Apparition s={s} t={tl[i]} dy={14}>
                  <div style={texte(64, 800)}>{l.duree}</div>
                  <div style={{ ...texte(24, 600, C.gris), marginTop: 2 }}>mensualité {l.mensualite}</div>
                </Apparition>
              </div>
              <div style={{ position: 'absolute', left: X0, top: Y[i], height: 66, width: w, borderRadius: '0 12px 12px 0', background: dernier ? C.rouge : C.encre }} />
              <div style={{ position: 'absolute', left: X0, top: Y[i] + 76, opacity: prog(s, ti[i] + 0.1, 0.4) }}>
                <div style={texte(36, 800, dernier ? C.rouge : C.encre)}>
                  <Compteur s={s} t={ti[i]} d={fi[i] - ti[i]} valeur={l.interets} /> F d’intérêts
                </div>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: X0 + L + 30, top: Y[0] + 20, height: Y[2] - Y[0] + 30, width: 24, borderTop: `3px solid ${C.rouge}`, borderBottom: `3px solid ${C.rouge}`, borderRight: `3px solid ${C.rouge}`, opacity: prog(s, T.trois, 0.4) }} />
        <div style={{ position: 'absolute', left: X0 + L + 70, top: (Y[0] + Y[2]) / 2 + 10, opacity: prog(s, T.trois, 0.4) }}>
          <div style={texte(64, 800, C.rouge)}>× 3</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 880, width: 1520 }}>
          <Apparition s={s} t={T.conclusion}>
            <div style={texte(38, 800)}>Plus la durée s’allonge, plus la mensualité baisse, et plus le crédit coûte cher.</div>
          </Apparition>
          <div style={{ ...texte(22, 500, C.gris), marginTop: 12, opacity: prog(s, T.conclusion + 0.5, 0.5) }}>{p.note}</div>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const RendementGaranti: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const b = p.bourse;
  const A0 = -35;
  const A1 = 45;
  const X0 = 1000;
  const X1 = 1700;
  const px = (v: number) => X0 + ((v - A0) / (A1 - A0)) * (X1 - X0);
  const AXE = 680;
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 520, z: 1.06 },
    { t: T.composite - 0.3, x: 1000, y: 560, z: 1.04, d: 1.1 },
    { t: T.conclusion - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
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
        <div style={{ position: 'absolute', left: 200, top: 340, width: 680 }}>
          <Apparition s={s} t={T.garanti}>
            <Carte style={{ background: C.teal, border: 'none' }}>
              <div style={texte(28, 700, C.creme)}>Rembourser un crédit à 14 %</div>
              <div style={{ ...texte(170, 800, C.creme), marginTop: 6 }}>{p.garanti.valeur}</div>
              <div style={{ ...texte(30, 600, C.creme), marginTop: 4 }}>{p.garanti.texte}</div>
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 1000, top: 340, width: 720 }}>
          <Apparition s={s} t={T.composite}>
            <div style={texte(28, 700, C.gris)}>BRVM Composite · {b.periode}</div>
          </Apparition>
          <Apparition s={s} t={T.moyenne - 0.1} d={0.3} dy={10}>
            <div style={{ ...texte(110, 800), marginTop: 8 }}>
              <Compteur s={s} t={T.moyenne} d={T.moyenne_fin - T.moyenne} valeur={b.moyenne} dec={1} /> %
            </div>
            <div style={texte(30, 600, C.gris)}>par an en moyenne, non garanti</div>
          </Apparition>
        </div>
        {/* La dispersion réelle des années : de −29,1 % à +39,3 % */}
        <div style={{ opacity: prog(s, T.pire, 0.5) }}>
          <div style={{ position: 'absolute', left: px(b.pire), top: AXE, width: (px(b.meilleur) - px(b.pire)) * prog(s, T.pire, 0.9, E_ENTREE), height: 6, background: C.encre, borderRadius: 3 }} />
          <div style={{ position: 'absolute', left: px(0) - 1, top: AXE - 26, width: 2, height: 58, background: C.gris }} />
          {[
            { v: b.pire, a: b.pire_annee, c: C.rouge },
            { v: b.meilleur, a: b.meilleur_annee, c: C.teal },
          ].map(({ v, a, c }) => (
            <React.Fragment key={a}>
              <div style={{ position: 'absolute', left: px(v) - 13, top: AXE - 10, width: 26, height: 26, borderRadius: 13, background: c }} />
              <div style={{ position: 'absolute', left: px(v), top: AXE + 30, transform: 'translateX(-50%)', textAlign: 'center', whiteSpace: 'nowrap' }}>
                <div style={texte(36, 800, c)}>
                  {v > 0 ? '+' : '−'}
                  {fr(Math.abs(v), 1)} %
                </div>
                <div style={texte(22, 600, C.gris)}>en {a}</div>
              </div>
            </React.Fragment>
          ))}
          <div style={{ position: 'absolute', left: px(b.moyenne) - 9, top: AXE - 6, width: 18, height: 18, borderRadius: 9, background: C.encre, border: `3px solid ${C.creme}` }} />
        </div>
        <div style={{ position: 'absolute', left: 200, right: 200, top: 860 }}>
          <Apparition s={s} t={T.conclusion}>
            <div style={{ padding: '24px 34px', borderRadius: 22, background: C.encre, ...texte(36, 700, C.creme) }}>{p.conclusion}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const OrdreRemboursement: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const te = [T.e0, T.e1, T.e2, T.e3, T.e4];
  const tm = [T.avalanche, T.boule];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 540, z: 1.06 },
    // Liste (x 200) et cartes avalanche / boule de neige (jusqu'à x 1727) entières dans le cadre.
    { t: T.avalanche - 0.3, x: 1000, y: 560, z: 1.06, d: 1.1 },
    { t: T.boule + 2.2, x: 960, y: 560, z: 1.0, d: 1.4 },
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
        <div style={{ position: 'absolute', left: 200, top: 300, width: 820 }}>
          {p.etapes.map((e: string, i: number) => {
            const cle = i === 2;
            return (
              <Apparition key={e} s={s} t={te[i]} dy={14} style={{ marginBottom: 18 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20, padding: cle ? '14px 20px' : '6px 20px', borderRadius: 18, background: cle ? 'rgba(22,182,164,.12)' : 'transparent' }}>
                  <div style={{ width: 50, height: 50, borderRadius: 25, background: cle ? C.teal : C.encre, display: 'flex', alignItems: 'center', justifyContent: 'center', ...texte(22, 800, C.creme), flex: 'none' }}>
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div style={texte(32, cle ? 800 : 700, cle ? C.teal : C.encre)}>{e}</div>
                </div>
              </Apparition>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 1080, top: 300, width: 640 }}>
          {p.methodes.map((m: { nom: string; ordre: string; avantage: string }, i: number) => (
            <Apparition key={m.nom} s={s} t={tm[i]} dy={18} style={{ marginBottom: 26 }}>
              <Carte>
                <div style={texte(44, 800)}>{m.nom}</div>
                <div style={{ ...texte(28, 600), marginTop: 8 }}>{m.ordre}</div>
                <div style={{ ...texte(26, 600, C.teal), marginTop: 10 }}>{m.avantage}</div>
              </Carte>
            </Apparition>
          ))}
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const AndhraPradesh: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const pct: number = p.pct;
  const remplis = Math.round(pct * valeurCompteur(s, T.pct, T.pct_fin - T.pct, 1));
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 540, z: 1.06 },
    // Titre et grille (x 200) restent entiers pendant l'arrivée du tampon (jusqu'à x 1660).
    { t: T.octobre - 0.3, x: 980, y: 540, z: 1.06, d: 1.1 },
    { t: T.lecon - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>Un cas documenté</div>
            <div style={{ ...texte(52), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 340, opacity: prog(s, T.pct - 0.3, 0.5) }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 30px)', gap: 8 }}>
            {Array.from({ length: 100 }, (_, i) => (
              <div key={i} style={{ width: 30, height: 30, borderRadius: 8, background: i < remplis ? C.rouge : 'transparent', border: i < remplis ? 'none' : '2px solid rgba(11,16,22,.2)', boxSizing: 'border-box' }} />
            ))}
          </div>
          <div style={{ ...texte(20, 500, C.gris), marginTop: 12 }}>100 ménages enquêtés, à l’échelle</div>
        </div>
        <div style={{ position: 'absolute', left: 640, top: 360, width: 520 }}>
          <Apparition s={s} t={T.pct} dy={10}>
            <div style={texte(130, 800, C.rouge)}>
              <Compteur s={s} t={T.pct} d={T.pct_fin - T.pct} valeur={pct} /> %
            </div>
            <div style={{ ...texte(30, 600), marginTop: 4 }}>{p.pct_texte}</div>
          </Apparition>
          <Apparition s={s} t={T.prets} style={{ marginTop: 30 }}>
            <div style={texte(32, 800)}>{p.prets}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 1240, top: 380, width: 480 }}>
          {prog(s, T.octobre, 0.3) > 0 && (
            <div
              style={{
                display: 'inline-block',
                padding: '12px 26px',
                border: `5px solid ${C.rouge}`,
                borderRadius: 14,
                ...texte(48, 800, C.rouge),
                textTransform: 'uppercase',
                opacity: prog(s, T.octobre, 0.3),
                transform: `rotate(-6deg) scale(${1.5 - 0.5 * prog(s, T.octobre, 0.3)})`,
              }}
            >
              {p.date}
            </div>
          )}
          <div style={{ ...texte(26, 600, C.gris), marginTop: 26, opacity: prog(s, T.octobre + 0.4, 0.5) }}>{p.date_texte}</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 800, width: 1520 }}>
          <Apparition s={s} t={T.lecon}>
            <div style={texte(40, 800)}>{p.lecon}</div>
          </Apparition>
          <Apparition s={s} t={T.fin} style={{ marginTop: 26 }}>
            <div style={texte(56, 800, C.teal)}>{p.conclusion}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.pct}>
        {p.source}
      </Source>
    </>
  );
};
