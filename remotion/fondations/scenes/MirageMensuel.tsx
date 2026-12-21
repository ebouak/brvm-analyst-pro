import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_CAMERA, E_SORTIE, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, recul, texte } from '../ui';

/**
 * Leçon 8, scène 1 — « 10 % par mois ne font pas 120 %, mais 213,8 % par an ».
 * Quatre temps, chacun sur la voix : la promesse (3 mots barrés), le calcul naïf (barré),
 * le vrai chiffre (le seul temps fort de la leçon), la mécanique de Ponzi jusqu'à la chute.
 * Chiffres : plan fond-l8 (compteur 213,8 ; « 120 % » du titre ; 1,10^12 − 1 du texte).
 */
export const MirageMensuel: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const valeur: number = p.compteur.valeur;
  const cam = camera(s, [
    { t: sc.debut, x: 620, y: 520, z: 1.1 },
    { t: T.beaucoup, x: 650, y: 530, z: 1.05, d: 6 },
    { t: T.dix - 0.5, x: 1270, y: 520, z: 1.06, d: 1.1 },
    { t: T.compteur - 0.45, x: 960, y: 540, z: 1.0, d: 0.7 },
    { t: T.compteur_fin, x: 960, y: 530, z: 1.07, d: 1.8 },
    { t: T.ponzi - 0.1, x: 960, y: 560, z: 1.0, d: 1.0 },
    { t: T.nouveaux - 0.4, x: 1010, y: 600, z: 1.05, d: 1.6 },
    { t: T.chute, x: 1000, y: 580, z: 1.0, d: 0.7 },
  ]);

  // ---- 1. La promesse
  const promesse: [string, number][] = [
    ['Beaucoup.', T.beaucoup],
    ['Vite.', T.vite],
    ['Sans risque.', T.risque],
  ];

  // ---- 3. Le compteur, puis sa place de « mémoire » en haut à gauche
  const atterri = s >= T.compteur_fin;
  const coup = atterri ? 1 + 0.035 * (1 - prog(s, T.compteur_fin, 0.5)) : 1;
  const m = prog(s, T.ponzi - 0.1, 0.9, E_CAMERA);
  const cx = 960 + (340 - 960) * m;
  const cy = 470 + (300 - 470) * m;
  const echelle = (1 - 0.72 * m) * coup;

  // ---- 4. La pyramide : 1, 2, 4, 8 blocs ; les anciens en haut, les nouveaux en bas
  const RANGS = [1, 2, 4, 8];
  const BW = 104;
  const BH = 58;
  const GAP = 10;
  const PX = 1150;
  const PY = 470;
  const blocs = RANGS.flatMap((n, r) =>
    Array.from({ length: n }, (_, k) => {
      const largeur = n * BW + (n - 1) * GAP;
      return { r, k, x: PX - largeur / 2 + k * (BW + GAP), y: PY + r * (BH + GAP) };
    }),
  );
  const contour = (b: { r: number; k: number }) => prog(s, T.ponzi + 0.45 + b.r * 0.08 + b.k * 0.012, 0.35);
  const rempli = (b: { r: number }) =>
    b.r === 0 ? prog(s, T.premiers, 0.4) : prog(s, T.nouveaux + (3 - b.r) * 0.14, 0.4);
  const chute = (b: { r: number; k: number }) => {
    const t0 = T.chute + 0.15 + (3 - b.r) * 0.12 + b.k * 0.025;
    const f = prog(s, t0, 0.75, E_SORTIE);
    const sens = b.k % 2 ? 1 : -1;
    return {
      dy: f * 560,
      rot: f * sens * (5 + ((b.k * 7 + b.r * 3) % 9)),
      op: 1 - prog(s, t0 + 0.45, 0.3),
    };
  };
  const finLabels = prog(s, T.chute, 0.3);
  const haut = blocs[0];
  const flux = Array.from({ length: 8 }, (_, i) => {
    const src = blocs[7 + ((i * 5) % 8)];
    const t0 = T.paie + i * 0.13;
    const f = prog(s, t0, 0.75, E_CAMERA);
    const vis = f > 0 && f < 1 ? 1 : 0;
    return {
      x: src.x + BW / 2 + (haut.x + BW / 2 - (src.x + BW / 2)) * f,
      y: src.y + BH / 2 + (haut.y + BH / 2 - (src.y + BH / 2)) * f,
      vis: vis * (1 - finLabels),
    };
  });

  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        {/* 1. Beaucoup. Vite. Sans risque. — barrés sur « n'existe pas » */}
        <div style={{ position: 'absolute', left: 200, top: 250 }}>
          {promesse.map(([mot, t], i) => (
            <Apparition key={mot} s={s} t={t} sortie={T.dix - 0.55} style={{ marginBottom: 8 }}>
              <div style={recul(s, T.rature + 0.6 + i * 0.08, 0.3)}>
                <span style={{ position: 'relative', display: 'inline-block', ...texte(150) }}>
                  {mot}
                  <Rature s={s} t={T.rature + i * 0.12} epaisseur={12} />
                </span>
              </div>
            </Apparition>
          ))}
        </div>

        {/* 2. 10 % par mois… ce n'est pas 120 % par an */}
        <div style={{ position: 'absolute', left: 1010, top: 330 }}>
          <Apparition s={s} t={T.dix} sortie={T.compteur - 0.5}>
            <div style={texte(210)}>10 %</div>
            <div style={{ ...texte(44, 600, C.gris), marginTop: 6 }}>par mois, promis</div>
          </Apparition>
          <Apparition s={s} t={T.cent_vingt} sortie={T.compteur - 0.5} style={{ marginTop: 54 }}>
            <span style={{ position: 'relative', display: 'inline-block', ...texte(76, 700, C.gris) }}>
              120 % par an ?
              <Rature s={s} t={T.barre_120} epaisseur={8} />
            </span>
          </Apparition>
          <Apparition s={s} t={T.barre_120 + 0.35} sortie={T.compteur - 0.5} style={{ marginTop: 26 }}>
            <div style={texte(44, 600)}>
              Intérêts composés : <span style={{ fontVariantNumeric: 'tabular-nums' }}>1,10¹² − 1</span>
            </div>
          </Apparition>
        </div>

        {/* 3. 213,8 % par an — le vrai chiffre */}
        <div
          style={{
            position: 'absolute',
            left: cx,
            top: cy,
            transform: `translate(-50%, -50%) scale(${echelle})`,
            textAlign: 'center',
            whiteSpace: 'nowrap',
          }}
        >
          <Apparition s={s} t={T.compteur - 0.12} d={0.3} dy={10}>
            <div style={texte(290, 800, C.rouge)}>
              <Compteur s={s} t={T.compteur} d={T.compteur_fin - T.compteur} valeur={valeur} dec={1} /> %
            </div>
            <div style={{ ...texte(64, 700, C.rouge), marginTop: 4 }}>par an</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 690, textAlign: 'center' }}>
          <Apparition s={s} t={T.compteur_fin + 0.2} sortie={T.ponzi - 0.2}>
            <div style={texte(40, 500, C.gris)}>10 % par mois, gains réinvestis, pendant douze mois</div>
          </Apparition>
        </div>

        {/* 4. Ponzi, 1920 : l'argent des nouveaux paie les anciens, jusqu'à la chute */}
        <div style={{ position: 'absolute', left: 200, top: 400, opacity: 1 - finLabels * 0.5 }}>
          <Apparition s={s} t={T.ponzi + 0.25}>
            <div style={texte(72)}>Ponzi, 1920</div>
            <div style={{ ...texte(36, 500, C.gris), marginTop: 10 }}>la même mécanique, encore aujourd’hui</div>
          </Apparition>
          <Apparition s={s} t={T.reel} style={{ marginTop: 70 }}>
            <div
              style={{
                display: 'inline-block',
                position: 'relative',
                padding: '18px 26px',
                border: `3px dashed ${C.grisClair}`,
                borderRadius: 14,
                ...texte(34, 600, C.encre2),
              }}
            >
              Investissement réel
              <Rature s={s} t={T.reel + 0.15} epaisseur={7} y="50%" />
            </div>
          </Apparition>
        </div>
        {blocs.map((b) => {
          const c = contour(b);
          const f = rempli(b);
          const ch = chute(b);
          if (c <= 0) return null;
          return (
            <div
              key={`${b.r}-${b.k}`}
              style={{
                position: 'absolute',
                left: b.x,
                top: b.y,
                width: BW,
                height: BH,
                borderRadius: 10,
                border: '2.5px dashed rgba(11,16,22,.32)',
                opacity: c * ch.op,
                transform: `translateY(${ch.dy}px) rotate(${ch.rot}deg)`,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: -2.5,
                  borderRadius: 10,
                  background: b.r === 0 ? C.encre : C.encre2,
                  opacity: f * (b.r === 0 ? 1 : 0.55),
                  transform: `scale(${0.85 + 0.15 * f})`,
                }}
              />
            </div>
          );
        })}
        {flux.map((d, i) =>
          d.vis ? (
            <div
              key={i}
              style={{
                position: 'absolute',
                left: d.x - 9,
                top: d.y - 9,
                width: 18,
                height: 18,
                borderRadius: 9,
                background: C.rouge,
                opacity: d.vis,
              }}
            />
          ) : null,
        )}
        <div style={{ position: 'absolute', left: PX + BW / 2 + 28, top: PY + 6, opacity: 1 - finLabels }}>
          <Apparition s={s} t={T.premiers + 0.15} dy={0}>
            <div style={texte(34, 600)}>les premiers « gains »</div>
          </Apparition>
        </div>
        <div
          style={{
            position: 'absolute',
            right: 1920 - (PX - (8 * BW + 7 * GAP) / 2) + 28,
            top: PY + 3 * (BH + GAP) + 10,
            opacity: 1 - finLabels,
          }}
        >
          <Apparition s={s} t={T.nouveaux + 0.3} dy={0}>
            <div style={texte(34, 600)}>les nouveaux venus</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};
