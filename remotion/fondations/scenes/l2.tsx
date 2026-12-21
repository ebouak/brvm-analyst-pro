import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_CAMERA, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, recul, Source, texte, valeurCompteur } from '../ui';

/* Leçon 2 — L'épargne de précaution. Tout chiffre affiché vient du plan fond-l2, lui-même
   vérifié contre la leçon publiée ; les égalités (formule, progression) sont recontrôlées ici. */

export const Carte: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div
    style={{
      background: '#FBF8F1',
      border: '1.5px solid rgba(11,16,22,.08)',
      borderRadius: 22,
      boxShadow: '0 1px 0 rgba(11,16,22,.04), 0 24px 48px -30px rgba(11,16,22,.35)',
      padding: '24px 30px',
      boxSizing: 'border-box',
      ...style,
    }}
  >
    {children}
  </div>
);

export const Coche: React.FC<{ oui: boolean; taille?: number }> = ({ oui, taille = 40 }) => (
  <svg width={taille} height={taille} viewBox="0 0 40 40" style={{ flex: 'none' }}>
    <circle cx="20" cy="20" r="19" fill={oui ? C.teal : C.rouge} />
    {oui ? (
      <path d="M11 21 L17.5 27 L29 13" stroke={C.creme} strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    ) : (
      <path d="M13 13 L27 27 M27 13 L13 27" stroke={C.creme} strokeWidth={4.5} strokeLinecap="round" />
    )}
  </svg>
);

/* ------------------------------------------------------------------ scène 1 */
export const ReserveImprevus: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const f = p.formule;
  if ((f.besoins + f.remboursements) * f.mois !== f.resultat) throw new Error('reserve_imprevus : formule fausse');
  const fin1 = T.besoins - 0.45;
  const cam = camera(s, [
    { t: sc.debut, x: 700, y: 520, z: 1.08 },
    // La liste des imprévus (x 200, estompée) reste à distance du bord gauche.
    { t: T.reserve - 0.3, x: 1040, y: 520, z: 1.04, d: 1.0 },
    { t: fin1, x: 960, y: 520, z: 1.0, d: 0.9 },
    { t: T.compteur_fin, x: 960, y: 560, z: 1.06, d: 1.8 },
  ]);
  const imprevus: [string, number][] = [
    [p.imprevus[0], T.panne],
    [p.imprevus[1], T.hospitalisation],
    [p.imprevus[2], T.perte],
  ];
  const termes: [string, string, number][] = [
    [`${fr(f.besoins)} F`, 'de besoins', T.besoins],
    [`${fr(f.remboursements)} F`, 'de remboursements', T.remb],
    [`${f.mois} mois`, 'de réserve', T.mois],
  ];
  const coup = s >= T.compteur_fin ? 1 + 0.035 * (1 - prog(s, T.compteur_fin, 0.5)) : 1;
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 260 }}>
          {imprevus.map(([m, t]) => (
            <Apparition key={m} s={s} t={t} sortie={fin1} style={{ marginBottom: 6 }}>
              <div style={recul(s, T.reserve, 0.3)}>
                <div style={texte(96)}>{m}</div>
              </div>
            </Apparition>
          ))}
        </div>
        {/* « Une perte de revenu. » finit vers x 1082 : la colonne de droite démarre plus loin pour ne pas le toucher. */}
        <div style={{ position: 'absolute', left: 1150, top: 300, width: 680 }}>
          <Apparition s={s} t={T.reserve} sortie={fin1}>
            <div style={texte(30, 700, C.teal)}>L’épargne de précaution</div>
            <div style={{ ...texte(56), marginTop: 8 }}>la réserve qui paie l’imprévu</div>
          </Apparition>
          {/* Pastilles empilées, sur une ligne chacune : côte à côte, elles se tassaient sur deux lignes. */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 14, marginTop: 26 }}>
            {(
              [
                [T.sans_emprunter, 'sans emprunter'],
                [T.sans_vendre, 'sans vendre vos placements'],
              ] as [number, string][]
            ).map(([t, x]) => (
              <Apparition key={x} s={s} t={t} sortie={fin1} dy={12}>
                <div style={{ padding: '10px 22px', borderRadius: 999, border: `2.5px solid ${C.teal}`, ...texte(28, 700, C.teal), whiteSpace: 'nowrap' }}>{x}</div>
              </Apparition>
            ))}
          </div>
          <Apparition s={s} t={T.repere} sortie={fin1} style={{ marginTop: 40 }}>
            <div style={texte(110, 800, C.teal)}>{p.repere.valeur}</div>
            <div style={{ ...texte(32, 600, C.gris), marginTop: 4 }}>{p.repere.detail.toLowerCase()}</div>
          </Apparition>
        </div>

        {/* La formule, terme par terme, puis le résultat */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 300, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 26 }}>
          {termes.map(([v, l, t], i) => (
            <React.Fragment key={l}>
              {i > 0 && (
                <Apparition s={s} t={t - 0.15} dy={0}>
                  <div style={texte(72, 700, C.gris)}>{i === 1 ? '+' : '×'}</div>
                </Apparition>
              )}
              {/* Parenthèses : sans elles, « a + b × c » se lit a + (b × c), et le résultat paraît faux. */}
              {i === 0 && (
                <Apparition s={s} t={t} dy={0}>
                  <div style={texte(120, 300, C.gris)}>(</div>
                </Apparition>
              )}
              <Apparition s={s} t={t} dy={18}>
                <Carte style={{ minWidth: 300, textAlign: 'center' }}>
                  <div style={texte(56)}>{v}</div>
                  <div style={{ ...texte(24, 600, C.gris), marginTop: 6 }}>{l}</div>
                </Carte>
              </Apparition>
              {i === 1 && (
                <Apparition s={s} t={t} dy={0}>
                  <div style={texte(120, 300, C.gris)}>)</div>
                </Apparition>
              )}
            </React.Fragment>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 560, textAlign: 'center' }}>
          <Apparition s={s} t={T.compteur - 0.1} d={0.3} dy={10}>
            <div style={{ ...texte(36, 700, C.gris), marginBottom: 6 }}>{f.nom}</div>
            <div style={{ ...texte(170, 800, C.teal), transform: `scale(${coup})` }}>
              <Compteur s={s} t={T.compteur} d={T.compteur_fin - T.compteur} valeur={f.resultat} /> F
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
type Plage = { label: string; min: number; max: number | null; affiche: string };

export const CombienMois: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const plages: Plage[] = p.plages;
  const note = /ils portent sur les dépenses ESSENTIELLES \(besoins et remboursements\), pas sur le revenu total\./.exec(p.note);
  if (!note) throw new Error('combien_mois : note introuvable dans le plan');
  const X0 = 640;
  const X1 = 1700;
  const K = (X1 - X0) / 12;
  const Y0 = 360;
  const PAS = 125;
  const temps = [T.p0, T.p1, T.p2, T.p3];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.03 },
    // Plafond y 545 (zoom 1,06) : plus bas, le titre (y 170) remonterait sous l'en-tête.
    { t: T.p2 - 0.4, x: 1000, y: 545, z: 1.06, d: 1.6 },
    { t: T.p3 + 1.4, x: 960, y: 560, z: 1.0, d: 1.4 },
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
        {[0, 3, 6, 9, 12].map((m, i) => (
          <React.Fragment key={m}>
            <div style={{ position: 'absolute', left: X0 + m * K, top: Y0 - 30, width: 2, height: PAS * 4 + 10, background: C.trait, opacity: prog(s, T.titre + 0.3 + i * 0.06, 0.4) }} />
            <div style={{ position: 'absolute', left: X0 + m * K, top: Y0 + PAS * 4 - 6, transform: 'translateX(-50%)', ...texte(22, 600, C.gris), opacity: prog(s, T.titre + 0.3 + i * 0.06, 0.4) }}>
              {m === 0 ? '0' : `${m} mois`}
            </div>
          </React.Fragment>
        ))}
        {plages.map((pl, i) => {
          const y = Y0 + i * PAS;
          const pb = prog(s, temps[i] + 0.15, 0.7, E_ENTREE);
          const ouverte = pl.max === null;
          const xa = X0 + pl.min * K;
          const xb = X0 + (ouverte ? 12 : (pl.max as number)) * K;
          const point = pl.max === pl.min;
          return (
            <React.Fragment key={pl.label}>
              <div style={{ position: 'absolute', left: 200, top: y - 4, width: 400 }}>
                <Apparition s={s} t={temps[i]} dy={12}>
                  <div style={texte(27, 700)}>{pl.label}</div>
                </Apparition>
              </div>
              {pb > 0 &&
                (point ? (
                  <div style={{ position: 'absolute', left: xa - 16, top: y + 2, width: 32, height: 32, borderRadius: 16, background: C.encre, transform: `scale(${pb})` }} />
                ) : (
                  <div
                    style={{
                      position: 'absolute',
                      left: xa,
                      top: y + 4,
                      height: 28,
                      width: (xb - xa) * pb,
                      borderRadius: 14,
                      background: ouverte ? `linear-gradient(90deg, ${C.encre} 55%, rgba(11,16,22,0))` : C.encre,
                    }}
                  />
                ))}
              <div style={{ position: 'absolute', left: point ? xa + 30 : xa + 14, top: y - 40, opacity: prog(s, temps[i] + 0.5, 0.4) }}>
                <div style={texte(30, 800, C.teal)}>{pl.affiche}</div>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: Y0 + PAS * 4 + 50, width: 1500 }}>
          <Apparition s={s} t={T.p3 + 0.8}>
            <div style={texte(24, 500, C.gris)}>Repères pédagogiques : {note[0]}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
type Support = { label: string; verdict: 'oui' | 'non'; pourquoi: string; baisse?: number };

export const OuGarder: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const supports: Support[] = p.supports;
  const tc = [T.c0, T.c1, T.c2];
  const ts = [T.s0, T.s1, T.s2, T.s3];
  const W = 740;
  const H = 190;
  const pos = (k: number) => ({ x: 200 + (k % 2) * (W + 40), y: 470 + Math.floor(k / 2) * (H + 30) });
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 500, z: 1.04 },
    // Titre (y 170) et grille de cartes (x 205 → 1719) toujours entiers dans le cadre.
    { t: T.s0 - 0.3, x: 960, y: 545, z: 1.04, d: 1.0 },
    { t: T.s3 - 0.3, x: 1040, y: 545, z: 1.06, d: 1.0 },
    { t: T.baisse + 2.0, x: 960, y: 580, z: 1.0, d: 1.4 },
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
        <div style={{ position: 'absolute', left: 200, top: 320, display: 'flex', gap: 16 }}>
          {p.criteres.map((c: string, i: number) => (
            <Apparition key={c} s={s} t={tc[i]} dy={12}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 24px 12px 14px', borderRadius: 999, border: `2.5px solid ${C.encre}` }}>
                <div style={{ width: 36, height: 36, borderRadius: 18, background: C.encre, display: 'flex', alignItems: 'center', justifyContent: 'center', ...texte(20, 800, C.creme) }}>
                  {i + 1}
                </div>
                <div style={texte(28, 700)}>{c}</div>
              </div>
            </Apparition>
          ))}
        </div>
        {supports.map((su, k) => {
          const pc = prog(s, ts[k], 0.5);
          if (pc <= 0) return null;
          const oui = su.verdict === 'oui';
          return (
            <div
              key={su.label}
              style={{
                position: 'absolute',
                left: pos(k).x,
                top: pos(k).y,
                width: W,
                height: H,
                opacity: pc,
                transform: `translateY(${(1 - pc) * 24}px)`,
                filter: pc < 1 ? `blur(${(1 - pc) * 8}px)` : undefined,
              }}
            >
              <Carte style={{ height: '100%', display: 'flex', gap: 24, alignItems: 'center' }}>
                <Coche oui={oui} taille={56} />
                <div style={{ flex: 1 }}>
                  <div style={texte(34, 800)}>{su.label}</div>
                  <div style={{ ...texte(24, 500, oui ? C.teal : C.gris), marginTop: 8 }}>{su.pourquoi}</div>
                </div>
                {su.baisse !== undefined && (
                  <div style={{ ...texte(64, 800, C.rouge), opacity: prog(s, T.baisse, 0.3), whiteSpace: 'nowrap' }}>
                    <Compteur s={s} t={T.baisse} d={1.2} valeur={su.baisse} dec={2} /> %
                  </div>
                )}
              </Carte>
            </div>
          );
        })}
      </Plateau>
      <Source s={s} t={T.baisse}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
type Evenement = { date: string; affiche: string; texte: string };

export const CoteIvoire2011: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const evs: Evenement[] = p.evenements;
  const jour = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86400000;
  const D0 = jour('2011-01-10');
  const D1 = jour('2011-05-12');
  const X0 = 240;
  const X1 = 1680;
  const px = (d: string) => X0 + ((jour(d) - D0) / (D1 - D0)) * (X1 - X0);
  const AXE = 560;
  const te = [T.e0, T.e1, T.e2];
  const bande = prog(s, T.semaines, T.semaines_fin - T.semaines, E_ENTREE);
  const xa = px(evs[1].date);
  const xb = px(evs[2].date);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.04 },
    // La frise (x 238 → 1675) et la carte « 80 % des actifs » (x 206) restent dans le cadre.
    { t: T.e0 - 0.3, x: 880, y: 560, z: 1.06, d: 1.0 },
    { t: T.e2 - 0.3, x: 1000, y: 560, z: 1.06, d: 1.2 },
    { t: T.lecon - 0.3, x: 960, y: 600, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.e0 - 0.3, 0.4) * (1 - prog(s, T.lecon - 0.3, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>Un cas documenté</div>
            <div style={{ ...texte(56), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: X0, top: AXE, width: X1 - X0, height: 3, background: C.encre, transform: `scaleX(${prog(s, T.titre + 0.2, 1.0)})`, transformOrigin: 'left' }} />
        {['2011-02-01', '2011-03-01', '2011-04-01', '2011-05-01'].map((d, i) => (
          <div key={d} style={{ position: 'absolute', left: px(d), top: AXE + 14, transform: 'translateX(-50%)', ...texte(20, 600, C.gris), opacity: prog(s, T.titre + 0.4 + i * 0.08, 0.4) }}>
            {['février', 'mars', 'avril', 'mai'][i]}
          </div>
        ))}
        {bande > 0 && (
          <div style={{ position: 'absolute', left: xa, top: AXE - 34, width: (xb - xa) * bande, height: 68, background: 'rgba(194,65,45,.14)', borderRadius: 8 }} />
        )}
        <div style={{ position: 'absolute', left: (xa + xb) / 2, top: AXE - 96, transform: 'translateX(-50%)', whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.semaines + 0.4} dy={10}>
            <div style={texte(44, 800, C.rouge)}>≈ 10 semaines</div>
          </Apparition>
        </div>
        {evs.map((e, i) => {
          const x = px(e.date);
          const haut = i !== 1;
          return (
            <React.Fragment key={e.date}>
              <div style={{ position: 'absolute', left: x - 12, top: AXE - 10, width: 24, height: 24, borderRadius: 12, background: i === 2 ? C.teal : C.encre, transform: `scale(${prog(s, te[i], 0.35)})` }} />
              <div style={{ position: 'absolute', left: x, top: haut ? AXE - 150 : AXE + 120, transform: `translateX(${i === 2 ? '-80%' : '-20%'})`, width: 340 }}>
                <Apparition s={s} t={te[i]} dy={haut ? 14 : -14}>
                  <div style={texte(30, 800, i === 2 ? C.teal : C.encre)}>{e.affiche}</div>
                  <div style={{ ...texte(24, 600), marginTop: 4 }}>{e.texte}</div>
                </Apparition>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: 200, top: 790, display: 'flex', gap: 30, alignItems: 'stretch', width: 1520 }}>
          <Apparition s={s} t={T.stat} dy={16}>
            <Carte style={{ width: 600 }}>
              <div style={texte(52, 800, C.rouge)}>{p.stat.valeur}</div>
              <div style={{ ...texte(24, 600, C.gris), marginTop: 4 }}>{p.stat.detail}</div>
            </Carte>
          </Apparition>
          <Apparition s={s} t={T.lecon} dy={16}>
            <div style={{ height: '100%', display: 'flex', alignItems: 'center', gap: 18, padding: '0 34px', borderRadius: 22, background: C.teal, boxSizing: 'border-box', minHeight: 130 }}>
              <Coche oui taille={44} />
              <div style={{ ...texte(34, 700, C.creme), maxWidth: 700 }}>{p.lecon}</div>
            </div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.stat}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const Inflation: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const vals: number[] = p.valeurs;
  const annees: string[] = p.annees;
  const BASE = 820;
  const K = 52;
  const X = (i: number) => 260 + i * 200;
  const BW = 130;
  const ta = [T.a0, T.a1, T.a2, T.a3];
  const fa = [T.a0_fin ?? T.a0 + 0.6, T.a1_fin ?? T.a1 + 0.6, T.a2_fin ?? T.a2 + 0.6, T.a3 + 0.5];
  const { depart, arrivee } = p.pouvoir;
  const part = valeurCompteur(s, T.pouvoir, T.pouvoir_fin - T.pouvoir, arrivee / depart, 1);
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 540, z: 1.04 },
    { t: T.a0 - 0.3, x: 640, y: 600, z: 1.1, d: 1.0 },
    // Le graphique de gauche (x 218) reste visible pendant la carte du pouvoir d'achat (jusqu'à x 1747).
    { t: T.cent_mille - 0.3, x: 1000, y: 560, z: 1.05, d: 1.1 },
    { t: T.prix, x: 960, y: 560, z: 1.0, d: 1.4 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.a0 - 0.3, 0.4) * (1 - prog(s, T.prix, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>Inflation annuelle moyenne, UEMOA</div>
            <div style={{ ...texte(56), marginTop: 8 }}>{p.titre}</div>
          </Apparition>
        </div>
        {/* La cible de la BCEAO, 1 % à 3 % */}
        <div
          style={{
            position: 'absolute',
            left: 220,
            width: 4 * 200 + 10,
            top: BASE - p.cible.max * K,
            height: (p.cible.max - p.cible.min) * K,
            background: 'rgba(22,182,164,.16)',
            borderTop: `2px dashed ${C.teal}`,
            borderBottom: `2px dashed ${C.teal}`,
            opacity: prog(s, T.a0 - 0.2, 0.5),
          }}
        />
        <div style={{ position: 'absolute', left: 230, top: BASE + 60, display: 'flex', alignItems: 'center', gap: 12, opacity: prog(s, T.a0, 0.5) }}>
          <div style={{ width: 34, height: 18, background: 'rgba(22,182,164,.16)', borderTop: `2px dashed ${C.teal}`, borderBottom: `2px dashed ${C.teal}` }} />
          <div style={texte(22, 700, C.teal)}>{p.cible.texte}</div>
        </div>
        <div style={{ position: 'absolute', left: 220, top: BASE, width: 4 * 200 + 10, height: 3, background: C.encre, opacity: prog(s, T.titre + 0.3, 0.5) }} />
        {vals.map((v, i) => {
          const pv = prog(s, ta[i], Math.max(0.3, fa[i] - ta[i]), E_ENTREE);
          const h = v * K * pv;
          return (
            <React.Fragment key={annees[i]}>
              <div style={{ position: 'absolute', left: X(i), top: BASE - h, width: BW, height: h, borderRadius: '12px 12px 0 0', background: v > p.cible.max ? C.rouge : C.encre }} />
              <div style={{ position: 'absolute', left: X(i) - 20, width: BW + 40, top: BASE - v * K - 56, textAlign: 'center', opacity: prog(s, ta[i] + 0.2, 0.4) }}>
                <div style={texte(38, 800, v > p.cible.max ? C.rouge : C.encre)}>{fr(v, 1)} %</div>
              </div>
              <div style={{ position: 'absolute', left: X(i), width: BW, top: BASE + 14, textAlign: 'center', ...texte(24, 700, C.gris), opacity: prog(s, T.titre + 0.4, 0.4) }}>{annees[i]}</div>
            </React.Fragment>
          );
        })}

        {/* Le pouvoir d'achat de 100 000 F, fin 2021 → fin 2024 */}
        <div style={{ position: 'absolute', left: 1120, top: 380, width: 640 }}>
          <Apparition s={s} t={T.cent_mille}>
            <div style={texte(28, 700, C.gris)}>Pouvoir d’achat de 100 000 F gardés depuis fin 2021</div>
            <div style={{ ...texte(110, 800, s >= T.pouvoir ? C.rouge : C.encre), marginTop: 10 }}>
              <Compteur s={s} t={T.pouvoir} d={T.pouvoir_fin - T.pouvoir} valeur={arrivee} depart={depart} /> F
            </div>
            <div style={{ marginTop: 18, height: 34, width: 600, borderRadius: 17, background: C.creme2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${part * 100}%`, borderRadius: 17, background: s >= T.pouvoir ? C.rouge : C.encre }} />
            </div>
            <div style={{ ...texte(24, 600, C.gris), marginTop: 10, opacity: prog(s, T.pouvoir_fin, 0.5) }}>fin 2024</div>
          </Apparition>
          <Apparition s={s} t={T.prix} style={{ marginTop: 40 }}>
            <div style={texte(40, 800, C.teal)}>Pour la réserve : le prix de la sécurité</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.a0}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const PasAPas: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const { versement, objectif, mois } = p.progression;
  if (Math.ceil(objectif / versement) !== mois) throw new Error(`pas_a_pas : ${objectif} / ${versement} ≠ ${mois} mois`);
  const te = [T.e0, T.e1, T.e2, T.e3];
  const u = prog(s, T.versement, T.versement_fin - T.versement, E_CAMERA);
  const m = Math.round(u * mois);
  const montant = Math.min(m * versement, objectif);
  const cam = camera(s, [
    // Deux colonnes d'étapes (x 200 → 1721) : la seconde ne doit pas sortir à droite.
    { t: sc.debut, x: 930, y: 520, z: 1.04 },
    { t: T.versement - 0.3, x: 960, y: 640, z: 1.04, d: 1.0 },
    { t: T.fin - 0.2, x: 960, y: 560, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500, opacity: 1 - prog(s, T.versement - 0.3, 0.4) * (1 - prog(s, T.fin - 0.2, 0.8)) }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(56)}>{p.titre}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 300, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '22px 40px', width: 1520 }}>
          {p.etapes.map((e: string, i: number) => (
            <Apparition key={e} s={s} t={te[i]} dy={14}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <div style={{ width: 52, height: 52, borderRadius: 26, background: C.teal, display: 'flex', alignItems: 'center', justifyContent: 'center', ...texte(24, 800, C.creme), flex: 'none' }}>
                  {String(i + 1).padStart(2, '0')}
                </div>
                <div style={texte(36, 700)}>{e}</div>
              </div>
            </Apparition>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 200, top: 560, width: 1520 }}>
          <Apparition s={s} t={T.versement - 0.1}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <div style={texte(32, 700)}>{fr(versement)} F par mois</div>
              <div style={texte(32, 700, C.gris)}>
                objectif <span style={{ color: C.encre }}>{fr(objectif)} F</span>
              </div>
            </div>
            <div style={{ marginTop: 16, height: 56, borderRadius: 28, background: C.creme2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${(montant / objectif) * 100}%`, borderRadius: 28, background: C.teal }} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 16 }}>
              <div style={texte(64, 800, C.teal)}>{fr(montant)} F</div>
              <div style={{ ...texte(64, 800), fontVariantNumeric: 'tabular-nums' }}>{m} mois</div>
            </div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 860, textAlign: 'center' }}>
          <Apparition s={s} t={T.fin}>
            <div style={texte(64, 800)}>{p.conclusion}</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};
