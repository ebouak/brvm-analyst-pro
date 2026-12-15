import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, recul, Source, texte } from '../ui';
import { Cartes, Liste, MotBarre } from './generiques';

function extrait(source: string, re: RegExp, quoi: string): RegExpExecArray {
  const m = re.exec(source);
  if (!m) throw new Error(`Plan : ${quoi} introuvable dans « ${source.slice(0, 80)}… »`);
  return m;
}
const nombre = (x: string) => Number(x.replace(/[\s ]/g, '').replace(',', '.'));

/** Courbe d'illustration (pas des données) : toujours étiquetée comme telle à l'écran. */
const Illustration: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <div style={{ position: 'absolute', left: x, top: y, ...texte(18, 600, C.gris) }}>Illustration, pas des données</div>
);

/* ------------------------------------------------------------------ scène 1 */
export const CoutCerveau: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const m = extrait(p.texte, /rapporté (\d+,\d) % par an, mais que les épargnants n’ont perçu que (\d+,\d) %/, 'rendements Morningstar');
  const fonds = nombre(m[1]);
  const epargnants = nombre(m[2]);
  const ecart: number = p.compteur.valeur;
  if (Math.abs(epargnants - fonds - ecart) > 1e-9) throw new Error(`cout_cerveau : ${epargnants} − ${fonds} ≠ ${ecart}`);
  extrait(p.texte, /sur dix ans/, 'durée de l’étude');
  const fin1 = T.etude - 0.35;
  const K = 52; // px par point de %
  const BASE = 860;
  const barres = [
    { x: 1150, v: fonds, c: C.encre, nom: 'ce que les fonds ont rapporté', t: T.morningstar },
    { x: 1430, v: epargnants, c: C.gris, nom: 'ce que les épargnants ont perçu', t: T.morningstar + 0.35 },
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 500, z: 1.08 },
    { t: T.etude - 0.3, x: 960, y: 540, z: 1.0, d: 1.0 },
    // Poussée légère : le titre (x 200) et le crochet (x 1645) restent dans le cadre.
    { t: T.ecart - 0.3, x: 1000, y: 560, z: 1.03, d: 1.0 },
    { t: T.cupidite - 0.5, x: 800, y: 620, z: 1.06, d: 1.0 },
    { t: T.peur + 1.4, x: 960, y: 560, z: 1.0, d: 1.2 },
  ]);
  // Courbe d'illustration : on achète au sommet par cupidité, on vend au creux par peur.
  const pts = Array.from({ length: 61 }, (_, i) => {
    const u = i / 60;
    return [200 + u * 640, 690 - Math.sin(u * Math.PI * 2 - 0.4) * 90 - u * 20];
  });
  const sommet = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
  const creux = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
  const trace = prog(s, T.cupidite - 0.5, 1.2);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 250 }}>
          <Apparition s={s} t={T.ennemi} sortie={fin1}>
            <div style={recul(s, T.emotions, 0.35)}>
              <div style={texte(76)}>L’ennemi n°1 de votre portefeuille ?</div>
            </div>
          </Apparition>
          <div style={{ marginTop: 40 }}>
            <Apparition s={s} t={T.marche} sortie={fin1}>
              <span style={{ position: 'relative', display: 'inline-block', ...texte(88, 700, C.gris) }}>
                le marché
                <Rature s={s} t={T.barre_marche} epaisseur={9} />
              </span>
            </Apparition>
          </div>
          <Apparition s={s} t={T.emotions} sortie={fin1} style={{ marginTop: 20 }}>
            <div style={texte(130)}>vos émotions.</div>
          </Apparition>
        </div>

        <div style={{ position: 'absolute', left: 200, top: 250 }}>
          <Apparition s={s} t={T.etude}>
            <div style={texte(30, 700, C.teal)}>Morningstar · Mind the Gap 2025</div>
            <div style={{ ...texte(52), marginTop: 10 }}>Sur dix ans, l’écart de comportement</div>
          </Apparition>
        </div>
        {barres.map((b, i) => {
          const pb = prog(s, b.t, 0.8, E_ENTREE);
          if (pb <= 0) return null;
          const h = b.v * K;
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: 'absolute',
                  left: b.x,
                  top: BASE - h,
                  width: 170,
                  height: h,
                  borderRadius: '14px 14px 0 0',
                  background: b.c,
                  transform: `scaleY(${pb})`,
                  transformOrigin: 'bottom',
                }}
              />
              <div style={{ position: 'absolute', left: b.x - 40, width: 250, top: BASE - h - 66, textAlign: 'center', opacity: prog(s, b.t + 0.5, 0.4) }}>
                <div style={texte(44, 800, b.c)}>{fr(b.v, 1)} %</div>
              </div>
              <div style={{ position: 'absolute', left: b.x - 50, width: 270, top: BASE + 14, textAlign: 'center', opacity: prog(s, b.t + 0.3, 0.4) }}>
                <div style={texte(22, 600, C.gris)}>{b.nom}</div>
              </div>
            </React.Fragment>
          );
        })}
        <div
          style={{
            position: 'absolute',
            left: barres[1].x + 190,
            top: BASE - fonds * K,
            height: (fonds - epargnants) * K,
            width: 22,
            borderTop: `3px solid ${C.rouge}`,
            borderBottom: `3px solid ${C.rouge}`,
            borderRight: `3px solid ${C.rouge}`,
            opacity: prog(s, T.ecart, 0.4),
          }}
        />
        <div style={{ position: 'absolute', left: 1210, top: 240, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.ecart - 0.05} d={0.3} dy={8}>
            <div style={texte(64, 800, C.rouge)}>
              <Compteur s={s} t={T.ecart} d={T.ecart_fin - T.ecart} valeur={ecart} dec={1} /> point
            </div>
            <div style={texte(28, 600, C.rouge)}>chaque année</div>
          </Apparition>
        </div>

        {trace > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
            <polyline
              points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
              fill="none"
              stroke={C.encre}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={`${trace} 1`}
            />
            {[
              { pt: sommet, t: T.cupidite },
              { pt: creux, t: T.peur },
            ].map(({ pt, t }, i) => (
              <circle key={i} cx={pt[0]} cy={pt[1]} r={14 * prog(s, t, 0.3)} fill={C.rouge} />
            ))}
          </svg>
        )}
        {trace > 0 && <Illustration x={200} y={800} />}
        <div style={{ position: 'absolute', left: sommet[0] - 20, top: sommet[1] - 70, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.cupidite + 0.1} dy={10}>
            <div style={texte(30, 700)}>la cupidité fait acheter trop haut</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: creux[0] - 120, top: creux[1] + 26, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.peur + 0.1} dy={10}>
            <div style={texte(30, 700)}>la peur fait vendre au plus bas</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
type Point = { label: string; date: string; valeur: number; affiche: string; ton?: string };

/** Année décimale d'une date du plan (« 26 août 2025 », « 2020 (…) », « Cycle 2016 »). */
const MOIS: Record<string, number> = {
  janvier: 0, février: 1, mars: 2, avril: 3, mai: 4, juin: 5, juillet: 6, août: 7, septembre: 8, octobre: 9, novembre: 10, décembre: 11,
};
function annee(date: string): number {
  const complet = /(\d{1,2})\s+([a-zéû]+)\s+(\d{4})/i.exec(date);
  if (complet && MOIS[complet[2].toLowerCase()] !== undefined) {
    return Number(complet[3]) + (MOIS[complet[2].toLowerCase()] + Number(complet[1]) / 31) / 12;
  }
  const an = /(\d{4})/.exec(date);
  if (!an) throw new Error(`cycle_brvm : date illisible « ${date} »`);
  return Number(an[1]) + 0.5; // année seule : placée au milieu de l'année
}

/** Le cycle réel du BRVM Composite : 4 clôtures officielles, axe du temps proportionnel. */
export const CycleBrvm: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const points: Point[] = p.points;
  if (points.length !== 4) throw new Error('cycle_brvm : 4 points attendus');
  const baisse = nombre(extrait(points[1].date, /([−-]\s?\d+,\d+)\s?%/, 'baisse')[1].replace('−', '-'));
  const calc = (points[1].valeur / points[0].valeur - 1) * 100;
  if (Math.abs(calc - baisse) > 0.01) throw new Error(`cycle_brvm : baisse ${baisse} ≠ ${calc.toFixed(2)}`);
  const A0 = 2015;
  const A1 = 2027.5;
  const X0 = 260;
  const X1 = 1700;
  const BASE = 880;
  const K = 560 / 520;
  const px = (a: number) => X0 + ((a - A0) / (A1 - A0)) * (X1 - X0);
  const py = (v: number) => BASE - v * K;
  const P = points.map((pt) => ({ ...pt, x: px(annee(pt.date)), y: py(pt.valeur) }));
  const segs = [
    { a: P[0], b: P[1], t0: T.recul, t1: T.creux_fin },
    { a: P[1], b: P[2], t0: T.attente, t1: T.attente_fin },
    { a: P[2], b: P[3], t0: T.expansion, t1: T.expansion_fin },
  ];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.0 },
    { t: T.recul - 0.2, x: 880, y: 600, z: 1.12, d: 1.2 },
    { t: T.attente - 0.2, x: 1080, y: 580, z: 1.04, d: 1.2 },
    { t: T.expansion - 0.2, x: 1280, y: 520, z: 1.06, d: 1.0 },
    { t: T.decembre + 1.0, x: 960, y: 540, z: 1.0, d: 1.4 },
  ]);
  const etiquettes = [T.sommet, T.creux_pts, T.repasse, T.decembre];
  // Le titre s'efface pendant les plans rapprochés (il passerait sous l'en-tête) et revient au plan large final.
  const vuTitre = 1 - prog(s, T.recul - 0.2, 0.5) * (1 - prog(s, T.decembre + 1.0, 0.8));
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 140, width: 1500, opacity: vuTitre }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(30, 700, C.teal)}>BRVM Composite</div>
            <div style={{ ...texte(52), marginTop: 10 }}>{p.titre}</div>
          </Apparition>
        </div>
        {[2016, 2018, 2020, 2022, 2024, 2026].map((a, i) => (
          <div
            key={a}
            style={{
              position: 'absolute',
              left: px(a),
              top: BASE + 18,
              transform: 'translateX(-50%)',
              ...texte(22, 600, C.gris),
              opacity: prog(s, T.titre + 0.3 + i * 0.06, 0.4),
            }}
          >
            {a}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: X0,
            top: BASE,
            width: X1 - X0,
            height: 3,
            background: C.encre,
            transform: `scaleX(${prog(s, T.titre + 0.2, 0.9)})`,
            transformOrigin: 'left',
          }}
        />
        <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
          {/* le sommet de 2016 : la ligne qu'il a fallu neuf ans pour repasser */}
          <line
            x1={P[0].x}
            y1={P[0].y}
            x2={P[0].x + (P[2].x - P[0].x) * prog(s, T.attente, 1.2)}
            y2={P[0].y}
            stroke={C.encre}
            strokeWidth={2}
            strokeDasharray="10 10"
            opacity={0.5 * prog(s, T.attente, 0.3)}
          />
          {segs.map(({ a, b, t0, t1 }, i) => {
            const u = prog(s, t0, Math.max(0.3, t1 - t0), E_ENTREE);
            if (u <= 0) return null;
            return (
              <line
                key={i}
                x1={a.x}
                y1={a.y}
                x2={a.x + (b.x - a.x) * u}
                y2={a.y + (b.y - a.y) * u}
                stroke={i === 0 ? C.rouge : i === 1 ? C.encre : C.teal}
                strokeWidth={6}
                strokeLinecap="round"
              />
            );
          })}
          {P.map((pt, i) => (
            <circle key={i} cx={pt.x} cy={pt.y} r={11 * prog(s, etiquettes[i] - (i === 0 ? 0 : 0.2), 0.3)} fill={i === 1 ? C.rouge : i === 3 ? C.teal : C.encre} />
          ))}
        </svg>
        {P.map((pt, i) => {
          const dessous = i === 1;
          return (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: pt.x,
                top: dessous ? pt.y + 24 : pt.y - 96,
                transform: `translateX(${i === 3 ? '-100%' : '-50%'})`,
                textAlign: i === 3 ? 'right' : 'center',
                whiteSpace: 'nowrap',
              }}
            >
              <Apparition s={s} t={etiquettes[i]} dy={10}>
                <div style={texte(36, 800, i === 1 ? C.rouge : i === 3 ? C.teal : C.encre)}>{pt.affiche}</div>
                <div style={texte(22, 600, C.gris)}>{pt.date.replace(/\s*\([^)]*\)/, '')}</div>
              </Apparition>
            </div>
          );
        })}
        <div style={{ position: 'absolute', left: (P[0].x + P[2].x) / 2, top: P[0].y - 54, transform: 'translateX(-50%)' }}>
          <Apparition s={s} t={T.repasse + 0.3} dy={8}>
            <div style={texte(30, 700)}>neuf ans d’attente</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 980, top: 330, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.creux - 0.1} d={0.3} dy={10} sortie={T.attente}>
            <div
              style={{
                ...texte(150, 800, C.rouge),
                transform: `scale(${s >= T.creux_fin ? 1 + 0.035 * (1 - prog(s, T.creux_fin, 0.5)) : 1})`,
                transformOrigin: 'left center',
              }}
            >
              <Compteur s={s} t={T.creux} d={T.creux_fin - T.creux} valeur={baisse} dec={2} /> %
            </div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: X0, top: BASE + 64 }}>
          <Apparition s={s} t={T.recul}>
            <div style={texte(20, 500, C.gris)}>Tracé simplifié : quatre clôtures officielles reliées par des segments</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.titre + 0.6}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
type BarreS = { label: string; detail: string; valeur: number; affiche: string; ton?: string };

/** Automne 2026 : −18,4 %, dont −8,0 % en une semaine, puis +7,1 % en quatre séances. */
export const SecousseNovembre: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const barres: BarreS[] = p.barres;
  if (barres.length !== 3) throw new Error('secousse_novembre : 3 barres attendues');
  const signes = barres.map((b) => (b.affiche.trim().startsWith('+') ? 1 : -1));
  const AXE = 960;
  const K = 30;
  const Y = [420, 610, 800];
  const temps = [T.b1, T.b2, T.b3];
  const fins = [T.b1_fin, T.b2_fin, T.b3_fin];
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.0 },
    // Le titre court sur deux lignes jusqu'à x 1650 : zoom léger, caméra haute (titre sous l'en-tête sinon).
    { t: T.b1 - 0.3, x: 900, y: 540, z: 1.04, d: 1.0 },
    { t: T.b3 - 0.3, x: 1000, y: 550, z: 1.04, d: 1.0 },
    { t: T.panique - 0.2, x: 960, y: 580, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 150, width: 1520 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.periode} style={{ marginTop: 12 }}>
            <div style={texte(28, 600, C.gris)}>{p.sousTitre}</div>
          </Apparition>
        </div>
        <div
          style={{
            position: 'absolute',
            left: AXE - 1.5,
            top: 380,
            width: 3,
            height: 520,
            background: C.encre,
            transform: `scaleY(${prog(s, T.periode, 0.6)})`,
            transformOrigin: 'top',
          }}
        />
        {barres.map((b, i) => {
          const pb = prog(s, temps[i], fins[i] - temps[i], E_ENTREE);
          const w = b.valeur * K * pb;
          const neg = signes[i] < 0;
          const col = neg ? (i === 0 ? C.rouge : C.encre) : C.teal;
          return (
            <React.Fragment key={i}>
              <div style={{ position: 'absolute', left: neg ? AXE + 30 : 200, top: Y[i] - 6, width: 700, textAlign: neg ? 'left' : 'right' }}>
                <Apparition s={s} t={temps[i] - 0.3} dy={12}>
                  <div style={texte(30, 700)}>{b.label}</div>
                  <div style={{ ...texte(20, 500, C.gris), marginTop: 4 }}>{b.detail}</div>
                </Apparition>
              </div>
              {pb > 0 && (
                <div
                  style={{
                    position: 'absolute',
                    top: Y[i] + 76,
                    height: 58,
                    left: neg ? AXE - w : AXE,
                    width: w,
                    background: col,
                    borderRadius: neg ? '10px 0 0 10px' : '0 10px 10px 0',
                  }}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  top: Y[i] + 76,
                  height: 58,
                  display: 'flex',
                  alignItems: 'center',
                  ...(neg ? { right: 1920 - (AXE - w) + 18 } : { left: AXE + w + 18 }),
                  opacity: prog(s, temps[i] + 0.2, 0.4),
                }}
              >
                <span style={texte(44, 800, col)}>
                  {neg ? '−' : '+'}
                  <Compteur s={s} t={temps[i]} d={fins[i] - temps[i]} valeur={b.valeur} dec={1} /> %
                </span>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: AXE + 380, top: Y[1] + 150 }}>
          {prog(s, T.panique, 0.3) > 0 && (
            <div
              style={{
                padding: '10px 24px',
                border: `5px solid ${C.rouge}`,
                borderRadius: 12,
                ...texte(40, 800, C.rouge),
                textTransform: 'uppercase',
                opacity: prog(s, T.panique, 0.3),
                transform: `rotate(-6deg) scale(${1.5 - 0.5 * prog(s, T.panique, 0.3)})`,
                whiteSpace: 'nowrap',
              }}
            >
              Vendu au plus bas
            </div>
          )}
        </div>
      </Plateau>
      <Source s={s} t={T.titre + 0.6}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const NewtonNasdaq: React.FC<SceneProps> = (props) => (
  <Cartes
    {...props}
    titre={props.p.titre}
    source={props.p.source}
    cartes={[
      { i: 0, t: 'newton', tc: 'livres' },
      { i: 1, t: 'nasdaq', tc: 'moins', sous: 'De 5 048,62 points le 10 mars 2000', ts: 'euphorie' },
      { i: 2, t: 'quinze' },
    ]}
  />
);

/* ------------------------------------------------------------------ scène 5 */
/** Zéro ordre impulsif ; une baisse n'est une perte qu'une fois vendue ; la seule question à poser. */
export const BalancierEmotion: React.FC<SceneProps> = ({ s, sc }) => {
  const T = sc.temps;
  const cam = camera(s, [
    { t: sc.debut, x: 720, y: 470, z: 1.08 },
    // « 0 ordre impulsif » (x 200) et la courbe (y 300) ne doivent ni sortir du cadre ni passer sous l'en-tête.
    { t: T.vendez - 0.3, x: 1000, y: 500, z: 1.04, d: 1.0 },
    { t: T.question - 0.3, x: 960, y: 590, z: 1.04, d: 1.0 },
    { t: T.metier + 1.0, x: 960, y: 560, z: 1.0, d: 1.2 },
  ]);
  // Illustration : le cours recule puis remonte en partie ; tant qu'on ne vend pas, rien n'est perdu.
  const pts = Array.from({ length: 51 }, (_, i) => {
    const u = i / 50;
    return [1000 + u * 720, 360 + Math.sin(Math.min(1, u * 1.15) * Math.PI) * 170 - u * 30];
  });
  const creux = pts.reduce((a, b) => (b[1] > a[1] ? b : a));
  const trace = prog(s, T.vendez, 1.4);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 230 }}>
          <Apparition s={s} t={T.regle} sortie={T.question - 0.4}>
            <div style={texte(30, 700, C.teal)}>Une règle simple</div>
          </Apparition>
          <Apparition s={s} t={T.zero}>
            <div style={recul(s, T.question, 0.35)}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 28 }}>
                <div style={texte(300)}>0</div>
                <div style={texte(64)}>ordre impulsif</div>
              </div>
              <div style={{ ...texte(36, 500, C.gris), marginTop: -10 }}>pendant une séance agitée</div>
            </div>
          </Apparition>
        </div>

        {trace > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
            <line x1={1000} y1={360} x2={1720} y2={360} stroke={C.encre} strokeWidth={2} strokeDasharray="10 10" opacity={0.35} />
            <polyline
              points={pts.map(([x, y]) => `${x},${y}`).join(' ')}
              fill="none"
              stroke={C.encre}
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              pathLength={1}
              strokeDasharray={`${trace} 1`}
            />
          </svg>
        )}
        {trace > 0 && <Illustration x={1000} y={300} />}
        <div style={{ position: 'absolute', left: creux[0] - 120, top: creux[1] + 22, whiteSpace: 'nowrap' }}>
          <Apparition s={s} t={T.fluctuation} dy={10}>
            <div style={texte(40, 800, C.teal)}>une fluctuation</div>
          </Apparition>
          <div style={{ marginTop: 6 }}>
            <MotBarre s={s} t={T.perte - 0.2} tb={T.perte + 0.4} taille={34}>
              une perte réalisée
            </MotBarre>
          </div>
        </div>

        <div style={{ position: 'absolute', left: 200, top: 700, width: 1520 }}>
          <Apparition s={s} t={T.question}>
            <div style={texte(64)}>Qu’est-ce qui a réellement changé ?</div>
          </Apparition>
          <div style={{ display: 'flex', gap: 18, marginTop: 28 }}>
            {(
              [
                [T.comptes, 'les comptes'],
                [T.metier, 'le métier'],
              ] as [number, string][]
            ).map(([t, txt]) => (
              <Apparition key={txt} s={s} t={t} dy={14}>
                <div style={{ padding: '14px 28px', borderRadius: 999, border: `3px solid ${C.encre}`, ...texte(36, 700) }}>{txt}</div>
              </Apparition>
            ))}
          </div>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const SyntheseL5: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[0, 1, 2, 3, 4].map((i) => ({ i, t: `i${i}` }))}
    fin={{ t: 'fin', texte: 'Reconnaître l’émotion, puis décider avec méthode' }}
  />
);
