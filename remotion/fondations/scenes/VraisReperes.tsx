import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, texte } from '../ui';

/**
 * Leçon 8, scène 2 — « Comparer toute promesse à ce que l'économie réelle produit ».
 * Une seule échelle pour les trois barres (0 → 220 %) : la caméra s'approche pour qu'on
 * voie seulement les 3,1 % de la BRVM et les 14 % du plafond d'usure, puis recule pendant
 * que la promesse de 213,8 % traverse l'écran. Chiffres et libellés : plan fond-l8.
 */
type Barre = { label: string; detail: string; valeur: number; affiche: string; ton: string };

const X0 = 220;
const X1 = 1700;
const MAX = 220;
const K = (X1 - X0) / MAX;
const RANG_Y = [430, 580, 730];

export const VraisReperes: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const barres: Barre[] = p.barres;
  if (barres.length !== 3) throw new Error(`vrais_reperes : 3 barres attendues, ${barres.length} dans le plan`);
  const couleur = [C.teal, C.encre, C.rouge];
  const departs = [T.brvm, T.usure, T.promesse];
  const fins = [T.brvm_fin, T.usure_fin, T.promesse_fin];
  const libelles = [T.axe + 0.5, T.usure - 1.1, T.promesse - 1.3];

  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.0 },
    { t: T.brvm - 1.3, x: 600, y: 700, z: 1.5, d: 1.3 },
    { t: T.usure - 1.6, x: 600, y: 715, z: 1.5, d: 1.0 },
    { t: T.promesse - 0.25, x: 960, y: 580, z: 1.0, d: 1.7 },
    { t: T.question, x: 960, y: 560, z: 1.03, d: 2.0 },
  ]);

  // Graduation qui atteint le bord du cadre pendant le zoom : effacée plutôt que coupée.
  const dansCadre = (lx: number) => {
    const droite = 960 + (lx - cam.x) * cam.z + 40 * cam.z;
    return Math.min(1, Math.max(0, (1820 - droite) / 40));
  };

  // « −29,1 % en 2018 » : lu dans le détail du plan, jamais saisi ici.
  const creux = /([−-]\s?\d+,\d+\s?%)\s+en\s+(\d{4})/.exec(barres[0].detail);

  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        {/* Le titre s'efface pendant le zoom (il glisserait sous l'en-tête) et revient caméra posée. */}
        <div style={{ position: 'absolute', left: X0, top: 170, opacity: 1 - prog(s, T.brvm - 1.3, 0.4) * (1 - prog(s, T.promesse + 0.6, 0.5)) }}>
          <Apparition s={s} t={T.intro}>
            <div style={texte(64)}>Démasquer un mirage :</div>
          </Apparition>
          <Apparition s={s} t={T.titre}>
            <div style={texte(64, 800, C.teal)}>face aux vrais chiffres.</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', right: 1920 - X1, top: 170, textAlign: 'right' }}>
          <Apparition s={s} t={T.question}>
            <div style={texte(88, 800, C.rouge)}>Sans risque ?</div>
          </Apparition>
        </div>

        {/* Axe unique, 0 → 220 % */}
        {[0, 50, 100, 150, 200].map((v, i) => {
          const o = prog(s, T.axe + 0.15 + i * 0.07, 0.4);
          return (
            <React.Fragment key={v}>
              <div
                style={{
                  position: 'absolute',
                  left: X0 + v * K,
                  top: 410,
                  width: 2,
                  height: 450,
                  background: C.trait,
                  opacity: o,
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: X0 + v * K,
                  top: 878,
                  transform: 'translateX(-50%)',
                  ...texte(24, 600, C.gris),
                  opacity: o * dansCadre(X0 + v * K),
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {v} %
              </div>
            </React.Fragment>
          );
        })}
        <div
          style={{
            position: 'absolute',
            left: X0,
            top: 860,
            width: X1 - X0,
            height: 3,
            background: C.encre,
            transform: `scaleX(${prog(s, T.axe, 0.9)})`,
            transformOrigin: 'left center',
          }}
        />

        {barres.map((b, i) => {
          const y = RANG_Y[i];
          const pousse = prog(s, departs[i], fins[i] - departs[i]);
          const w = b.valeur * K * pousse;
          const dedans = b.valeur * K > 420;
          return (
            <React.Fragment key={b.label}>
              <div style={{ position: 'absolute', left: X0, top: y }}>
                <Apparition s={s} t={libelles[i]} dy={16}>
                  <div style={texte(34, 700, i === 2 ? C.rouge : C.encre)}>{b.label}</div>
                  <div style={{ ...texte(24, 500, C.gris), marginTop: 6 }}>{b.detail}</div>
                </Apparition>
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: X0,
                  top: y + 84,
                  height: 46,
                  width: Math.max(w, pousse > 0 ? 6 : 0),
                  background: couleur[i],
                  borderRadius: '0 8px 8px 0',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  top: y + 84,
                  height: 46,
                  display: 'flex',
                  alignItems: 'center',
                  ...(dedans ? { left: X0, width: w, justifyContent: 'flex-end', paddingRight: 18 } : { left: X0 + w + 18 }),
                  opacity: prog(s, departs[i] + 0.15, 0.4),
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={texte(40, 800, dedans ? C.creme : couleur[i])}>
                  <Compteur s={s} t={departs[i]} d={fins[i] - departs[i]} valeur={b.valeur} dec={1} /> % / an
                </span>
              </div>
            </React.Fragment>
          );
        })}
        {creux && (
          <div style={{ position: 'absolute', left: X0 + 290, top: RANG_Y[0] + 88 }}>
            <Apparition s={s} t={T.creux} dy={12}>
              <div
                style={{
                  ...texte(28, 700, C.rouge),
                  padding: '6px 16px',
                  border: `2.5px solid ${C.rouge}`,
                  borderRadius: 999,
                  whiteSpace: 'nowrap',
                }}
              >
                {creux[2]} : {creux[1].replace('-', '−')}
              </div>
            </Apparition>
          </div>
        )}
      </Plateau>
      <div
        style={{
          position: 'absolute',
          left: 88,
          bottom: 46,
          ...texte(20, 500, C.gris),
          opacity: prog(s, T.axe + 0.5, 0.6),
        }}
      >
        Sources : {p.source}
      </div>
    </>
  );
};
