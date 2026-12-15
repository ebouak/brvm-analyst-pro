import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Source, texte, valeurCompteur } from '../ui';
import { Liste } from './generiques';
import { Carte } from './l2';

/* Leçon 6 — Les biais cognitifs. Chiffres : plan fond-l6, vérifié contre la leçon publiée. */

/* ------------------------------------------------------------------ scène 1 */
export const Raccourci: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  // Illustration : des tirs qui manquent tous la cible du même côté (un biais, pas du hasard).
  const tirs = [
    [58, -32],
    [92, -14],
    [44, -66],
    [100, -52],
    [74, -82],
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 520, z: 1.06 },
    { t: T.kt - 0.3, x: 990, y: 520, z: 1.04, d: 1.1 },
    { t: T.regles - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 220, width: 720 }}>
          <Apparition s={s} t={T.raccourci}>
            <div style={texte(30, 700, C.teal)}>Un biais cognitif</div>
            <div style={{ ...texte(52), marginTop: 10 }}>{p.definition}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 300, top: 520, opacity: prog(s, T.sens - 0.2, 0.5) }}>
          <svg width={420} height={320} viewBox="-160 -160 320 320" style={{ overflow: 'visible' }}>
            {[150, 105, 60].map((r, i) => (
              <circle key={r} r={r} fill="none" stroke={i === 2 ? C.encre : 'rgba(11,16,22,.25)'} strokeWidth={i === 2 ? 4 : 3} />
            ))}
            <circle r={10} fill={C.encre} />
            {tirs.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={10 * prog(s, T.sens + i * 0.15, 0.3)} fill={C.rouge} />
            ))}
          </svg>
          <div style={{ ...texte(18, 600, C.gris), marginTop: 4 }}>Illustration : l’erreur va toujours du même côté</div>
        </div>
        <div style={{ position: 'absolute', left: 1040, top: 260, width: 680 }}>
          <Apparition s={s} t={T.kt}>
            <Carte>
              <div style={texte(36, 800)}>{p.fondateurs.noms}</div>
              <div style={{ ...texte(26, 600, C.gris), marginTop: 6 }}>{p.fondateurs.theorie}</div>
            </Carte>
          </Apparition>
          {p.idees.map((idee: string, i: number) => (
            <Apparition key={idee} s={s} t={i === 0 ? T.ref : T.pertes} dy={12} style={{ marginTop: 18 }}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                <div style={{ width: 14, height: 14, borderRadius: 7, background: i === 1 ? C.rouge : C.encre, flex: 'none' }} />
                <div style={texte(30, 700, i === 1 ? C.rouge : C.encre)}>{idee}</div>
              </div>
            </Apparition>
          ))}
          <Apparition s={s} t={T.nobel} dy={10} style={{ marginTop: 22 }}>
            <div style={{ display: 'inline-block', padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${C.encre}`, ...texte(26, 700) }}>{p.fondateurs.nobel}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, right: 200, top: 900 }}>
          <Apparition s={s} t={T.regles}>
            <div style={{ padding: '22px 32px', borderRadius: 20, background: C.teal, ...texte(34, 700, C.creme) }}>{p.parade}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
type LigneAv = { baisse: number; hausse: number; note?: string };

export const AversionPertes: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  if (Math.abs(p.perte * p.rapport - p.gain) > 1e-6) throw new Error('aversion_pertes : perte × rapport ≠ gain');
  const lignes: LigneAv[] = p.lignes;
  for (const l of lignes) {
    const calc = (1 / (1 + l.baisse / 100) - 1) * 100;
    if (Math.abs(calc - l.hausse) > 0.06) throw new Error(`aversion_pertes : ${l.baisse} % → ${calc.toFixed(1)} %, plan ${l.hausse} %`);
  }
  const AXE = 1180;
  const K = 2.9; // à 3,2, l'étiquette « +162,1 % » finissait à 60 px du bord droit
  const Y0 = 330;
  const PAS = 96;
  const tl = [T.math, T.math + 0.25, T.math + 0.5, T.b50, T.chute];
  const th = [T.math + 0.12, T.math + 0.37, T.math + 0.62, T.h100, T.h162];
  const fh = [0.5, 0.5, 0.5, T.h100_fin - T.h100, T.h162_fin - T.h162];
  const H = 260;
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 540, z: 1.06 },
    { t: T.math - 0.3, x: 960, y: 560, z: 1.0, d: 1.0 },
    { t: T.chute - 0.3, x: 1260, y: 640, z: 1.1, d: 1.0 }, // y 700 : les intitulés de colonnes montaient dans l’en-tête
    { t: T.h162_fin + 1.0, x: 960, y: 560, z: 1.0, d: 1.4 },
  ]);
  // Pendant le zoom sur le graphique, le titre et la colonne de gauche s'effacent : le bord les couperait.
  const horsZoom = 1 - prog(s, T.chute - 0.3, 0.4) * (1 - prog(s, T.h162_fin + 1.0, 0.8));
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: horsZoom }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        {/* Même intensité ressentie : une perte de 10 000 F, un gain de 22 500 F */}
        <div style={{ position: 'absolute', left: 220, top: 640, display: 'flex', alignItems: 'flex-end', gap: 50, opacity: horsZoom }}>
          {[
            { v: p.perte, c: C.rouge, l: 'perdre', t: T.perdre, f: T.perdre_fin },
            { v: p.gain, c: C.teal, l: 'gagner', t: T.gagner, f: T.gagner_fin },
          ].map(({ v, c, l, t, f }) => {
            const pv = prog(s, t, f - t, E_ENTREE);
            return (
              <div key={l} style={{ textAlign: 'center', opacity: prog(s, t - 0.1, 0.3) }}>
                <div style={texte(34, 800, c)}>
                  <Compteur s={s} t={t} d={f - t} valeur={v} /> F
                </div>
                <div style={{ width: 150, height: (v / p.gain) * H * pv, background: c, borderRadius: '12px 12px 0 0', marginTop: 10 }} />
                <div style={{ ...texte(26, 700), marginTop: 10 }}>{l}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 220, top: 380, width: 600, opacity: horsZoom }}>
          <Apparition s={s} t={T.rapport} dy={10}>
            <div style={texte(96, 800)}>× {fr(p.rapport, 2)}</div>
            <div style={{ ...texte(26, 600, C.gris), marginTop: 4 }}>une perte pèse autant qu’un gain 2,25 fois plus grand</div>
          </Apparition>
        </div>

        {/* Après une baisse, la hausse nécessaire pour revenir au départ */}
        <div style={{ position: 'absolute', left: AXE - 1.5, top: Y0 - 20, width: 3, height: PAS * 5 + 10, background: C.encre, opacity: prog(s, T.math - 0.2, 0.4) }} />
        <div style={{ position: 'absolute', left: AXE - 230, top: Y0 - 60, width: 210, textAlign: 'right', ...texte(22, 700, C.rouge), opacity: prog(s, T.math - 0.2, 0.4) }}>baisse subie</div>
        <div style={{ position: 'absolute', left: AXE + 20, top: Y0 - 60, ...texte(22, 700, C.teal), opacity: prog(s, T.math - 0.2, 0.4) }}>hausse nécessaire</div>
        {lignes.map((l, i) => {
          const y = Y0 + i * PAS;
          const pb = prog(s, tl[i], 0.4, E_ENTREE);
          const dernier = i === lignes.length - 1;
          const ph = dernier ? valeurCompteur(s, th[i], fh[i], 1) : prog(s, th[i], fh[i], E_ENTREE);
          return (
            <React.Fragment key={i}>
              <div style={{ position: 'absolute', left: AXE - Math.abs(l.baisse) * K * pb, top: y, width: Math.abs(l.baisse) * K * pb, height: 52, background: C.rouge, borderRadius: '10px 0 0 10px' }} />
              <div style={{ position: 'absolute', right: 1920 - (AXE - Math.abs(l.baisse) * K * pb) + 14, top: y + 6, ...texte(32, 800, C.rouge), opacity: pb, whiteSpace: 'nowrap', textAlign: 'right' }}>
                −{fr(Math.abs(l.baisse), dernier ? 2 : 0)} %
              </div>
              <div style={{ position: 'absolute', left: AXE, top: y, width: l.hausse * K * ph, height: 52, background: C.teal, borderRadius: '0 10px 10px 0' }} />
              <div style={{ position: 'absolute', left: AXE + l.hausse * K * ph + 14, top: y + 6, opacity: prog(s, th[i], 0.3), whiteSpace: 'nowrap' }}>
                <span style={texte(32, 800, C.teal)}>
                  +<Compteur s={s} t={th[i]} d={fh[i]} valeur={l.hausse} dec={1} /> %
                </span>
              </div>
              {l.note && (
                <div style={{ position: 'absolute', right: 1920 - AXE + 14, top: y + 54, ...texte(20, 600, C.gris), opacity: pb, whiteSpace: 'nowrap' }}>{l.note}</div>
              )}
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: AXE - 300, top: Y0 + PAS * 5 + 20 }}>
          <Apparition s={s} t={T.math + 0.8}>
            <div style={texte(22, 600, C.gris)}>{p.formule}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.rapport}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
export const DispositionConfiance: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const d = p.disposition;
  const c = p.confiance;
  const BASE = 900;
  const K = 20;
  const barres = [
    { v: c.actifs, l: 'ménages les plus actifs, après frais', col: C.rouge, t: T.actifs, f: T.actifs_fin },
    { v: c.marche, l: 'marché, même période', col: C.encre, t: T.marche, f: T.marche_fin },
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 540, z: 1.05 },
    // x 1000 / zoom 1,03 : la carte de gauche garde 136 px de marge (à 1100, 33 px seulement) ; elle recule.
    { t: T.exces - 0.3, x: 1000, y: 560, z: 1.03, d: 1.1 },
    { t: T.marche_fin + 1.0, x: 960, y: 560, z: 1.0, d: 1.4 },
  ]);
  const recul = prog(s, T.exces, 0.5) * (1 - prog(s, T.marche_fin + 1.0, 0.8));
  const ecart = Number(c.ecart.replace(/[^\d,]/g, '').replace(',', '.'));
  if (Math.abs(c.marche - c.actifs - ecart) > 0.05) throw new Error(`fond-l6 : écart ${c.ecart} ≠ ${c.marche} − ${c.actifs}`);
  const yHaut = BASE - Math.max(c.actifs, c.marche) * K;
  const yBas = BASE - Math.min(c.actifs, c.marche) * K;
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>Deux biais qui se mesurent</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 320, width: 720, opacity: 1 - 0.5 * recul }}>
          <Apparition s={s} t={T.disposition}>
            <Carte style={{ minHeight: 520 }}>
              <div style={texte(42, 800)}>{d.nom}</div>
              <div style={{ ...texte(24, 600, C.gris), marginTop: 6 }}>{d.etude}</div>
              <div style={{ ...texte(32, 700, C.rouge), marginTop: 34, opacity: prog(s, T.demie, 0.4) }}>{d.constat}</div>
              <div style={{ ...texte(30, 600), marginTop: 22, opacity: prog(s, T.suite, 0.4) }}>{d.suite}</div>
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 1020, top: 320, width: 700 }}>
          <Apparition s={s} t={T.exces}>
            <div style={texte(42, 800)}>{c.nom}</div>
            <div style={{ ...texte(24, 600, C.gris), marginTop: 6 }}>{c.etude}</div>
          </Apparition>
        </div>
        {barres.map((b, i) => {
          const pb = prog(s, b.t, b.f - b.t, E_ENTREE);
          const x = 1060 + i * 300;
          return (
            <React.Fragment key={b.l}>
              <div style={{ position: 'absolute', left: x, top: BASE - b.v * K * pb, width: 190, height: b.v * K * pb, background: b.col, borderRadius: '14px 14px 0 0' }} />
              <div style={{ position: 'absolute', left: x - 40, width: 270, top: BASE - b.v * K - 64, textAlign: 'center', opacity: prog(s, b.t + 0.2, 0.4) }}>
                <div style={texte(44, 800, b.col)}>
                  <Compteur s={s} t={b.t} d={b.f - b.t} valeur={b.v} dec={1} /> %
                </div>
              </div>
              <div style={{ position: 'absolute', left: x - 40, width: 270, top: BASE + 14, textAlign: 'center', ...texte(22, 600, C.gris), opacity: prog(s, b.t, 0.4) }}>{b.l}</div>
            </React.Fragment>
          );
        })}
        {/* L'écart en accolade à droite des barres : au-dessus de la barre rouge, il chevauchait la noire. */}
        <div style={{ position: 'absolute', left: 1250, top: yBas - 1, width: 1572 - 1250, height: 0, borderTop: `2px dashed ${C.rouge}`, opacity: 0.6 * prog(s, T.marche_fin + 0.2, 0.4) }} />
        <div style={{ position: 'absolute', left: 1572, top: yHaut, height: yBas - yHaut, width: 14, borderTop: `3px solid ${C.rouge}`, borderRight: `3px solid ${C.rouge}`, borderBottom: `3px solid ${C.rouge}`, boxSizing: 'border-box', opacity: prog(s, T.marche_fin + 0.2, 0.4) }} />
        <div style={{ position: 'absolute', left: 1600, top: (yHaut + yBas) / 2 - 52, opacity: prog(s, T.marche_fin + 0.2, 0.4) }}>
          <div style={texte(22, 700, C.gris)}>Écart</div>
          <div style={texte(32, 800, C.rouge)}>{c.ecart}</div>
          <div style={texte(22, 700, C.rouge)}>par an</div>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const Recence: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const periodes: { label: string; valeur: number }[] = p.periodes;
  const X0 = 700;
  const K = 40; // à 48, « 18,9 % / an » touchait le bord droit pendant le zoom
  const Y = [380, 520, 660];
  const tp = [T.p0, T.p1, T.p2];
  const fp = [T.p0_fin, T.p1_fin, T.p2_fin];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.03 },
    { t: T.p1 - 0.3, x: 960, y: 560, z: 1.06, d: 1.2 },
    { t: T.histoires, x: 960, y: 580, z: 1.0, d: 1.4 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>BRVM Composite, progression annuelle moyenne</div>
            <div style={{ ...texte(52), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
        </div>
        {periodes.map((pe, i) => {
          const pb = prog(s, tp[i], fp[i] - tp[i], E_ENTREE);
          return (
            <React.Fragment key={pe.label}>
              <div style={{ position: 'absolute', left: 200, top: Y[i] + 4, width: 460 }}>
                <Apparition s={s} t={tp[i] - 0.2} dy={10}>
                  <div style={texte(34, 700)}>{pe.label}</div>
                </Apparition>
              </div>
              <div style={{ position: 'absolute', left: X0, top: Y[i], width: Math.max(pe.valeur * K * pb, pb > 0 ? 8 : 0), height: 64, background: i === 0 ? C.teal : C.encre, borderRadius: '0 12px 12px 0' }} />
              <div style={{ position: 'absolute', left: X0 + pe.valeur * K * pb + 18, top: Y[i] + 6, opacity: prog(s, tp[i] + 0.2, 0.4), whiteSpace: 'nowrap' }}>
                <span style={texte(44, 800, i === 0 ? C.teal : C.encre)}>
                  <Compteur s={s} t={tp[i]} d={fp[i] - tp[i]} valeur={pe.valeur} dec={1} /> % / an
                </span>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, right: 200, top: 820 }}>
          <Apparition s={s} t={T.histoires}>
            <div style={texte(44, 800)}>Trois histoires opposées pour un seul indice.</div>
          </Apparition>
          <Apparition s={s} t={T.lecon} style={{ marginTop: 14 }}>
            <div style={texte(36, 700, C.teal)}>{p.lecon}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.p0}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const Ltcm: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const ts = [T.s0, T.s1, T.s2];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.04 },
    { t: T.s0 - 0.3, x: 760, y: 600, z: 1.08, d: 1.0 },
    // x 1000 / 1,04 : les trois cartes (200 → 1718) tiennent entières ; à 1180 / 1,06 la première était coupée.
    { t: T.s2 - 0.3, x: 1000, y: 600, z: 1.04, d: 1.0 },
    { t: T.lecon - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.s0 - 0.3, 0.4) * (1 - prog(s, T.lecon - 0.2, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>Un cas documenté</div>
            <div style={{ ...texte(52), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.nobel} dy={10} style={{ marginTop: 16 }}>
            <div style={{ display: 'inline-block', padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${C.encre}`, ...texte(26, 700) }}>{p.nobel}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 440, display: 'flex', gap: 30 }}>
          {p.stats.map((st: { valeur: string; nombre?: number; label: string; detail: string }, i: number) => (
            <Apparition key={st.label} s={s} t={ts[i]} dy={18}>
              <Carte style={{ width: 486, minHeight: 280 }}>
                <div style={texte(24, 700, C.gris)}>{st.label}</div>
                <div style={{ ...texte(64, 800, C.rouge), marginTop: 10 }}>
                  {st.nombre !== undefined ? (
                    <>
                      Près de <Compteur s={s} t={T.s0} d={T.s0_fin - T.s0} valeur={st.nombre} /> %
                    </>
                  ) : (
                    st.valeur
                  )}
                </div>
                <div style={{ ...texte(24, 600), marginTop: 12 }}>{st.detail}</div>
              </Carte>
            </Apparition>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 200, right: 200, top: 820 }}>
          <Apparition s={s} t={T.lecon}>
            <div style={{ padding: '22px 32px', borderRadius: 20, background: C.encre, ...texte(36, 700, C.creme) }}>{p.lecon}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.s0}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const Dejouer: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[0, 1, 2, 3, 4].map((i) => ({ i, t: `i${i}` }))}
    fin={{ t: 'fin', texte: 'On ne se débarrasse pas d’un biais : on l’empêche de décider à sa place' }}
  />
);
