import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, prog } from '../theme';
import { Apparition, camera, Fond, Plateau, Source, texte } from '../ui';
import { Cartes, Liste } from './generiques';

/** Leçon 8, scène 3 — ICC Services (Bénin, 2010) et MMM (Nigeria, 2016). */
export const IccMmm: React.FC<SceneProps> = (props) => (
  <Cartes
    {...props}
    titre={props.p.titre}
    source={props.p.source}
    cartes={[
      { i: 0, t: 'benin', tc: 'icc160' },
      { i: 1, t: 'deposants', sous: 'soit près de 5 % du PIB béninois de 2010', ts: 'pib' },
      { i: 2, t: 'nigeria', tc: 'mmm30' },
      { i: 3, t: 'gel', tc: 'date', tampon: { t: 'gel', texte: 'Comptes gelés' } },
    ]}
  />
);

/** Leçon 8, scène 5 — les sept drapeaux rouges, puis « un seul suffit ». */
export const SeptDrapeaux: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="drapeau"
    items={[0, 1, 2, 3, 4, 5, 6].map((i) => ({ i, t: `d${i + 1}` }))}
    focus={{ t: 'un_seul', texte: 'Un seul suffit.' }}
    tampon={{ t: 'arret', texte: 'Refusez' }}
    fin={{ t: 'verifier', texte: 'Vérifier l’agrément AMF-UMOA avant tout versement' }}
  />
);

/**
 * Leçon 8, scène 4 — les nouveaux masques : les messages arrivent comme dans une conversation,
 * puis la règle tombe. Les intitulés des bulles sont les mots mêmes de la voix.
 */
const BULLES: [string, string][] = [
  ['robots', 'Robots de trading'],
  ['forex', 'Forex'],
  ['crypto', 'Cryptos exclusives'],
  ['vip', 'Groupes VIP'],
];

export const HabillagesModernes: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const cam = camera(s, [
    { t: sc.debut, x: 640, y: 560, z: 1.12 },
    // Les bulles (x 200) restent dans le cadre, estompées, pendant que la règle s'affiche à droite.
    { t: T.principe - 0.4, x: 1020, y: 560, z: 1.04, d: 1.1 },
    { t: T.recoit + 1.6, x: 980, y: 560, z: 1.0, d: 1.4 },
  ]);
  const arrivees = BULLES.map(([k]) => T[k]);
  const recul = prog(s, T.principe, 0.6);
  const BH = 92;
  const GAP = 20;
  const BAS = 760;
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 250, display: 'flex', gap: 14, opacity: 1 - 0.6 * recul }}>
          {['WhatsApp', 'Telegram'].map((x, k) => (
            <Apparition key={x} s={s} t={T.canaux + k * 0.12} dy={12}>
              <div style={{ padding: '10px 22px', borderRadius: 999, border: `2px solid ${C.encre}`, ...texte(26, 700) }}>{x}</div>
            </Apparition>
          ))}
        </div>
        {BULLES.map(([k, txt], i) => {
          const pa = prog(s, arrivees[i], 0.45);
          if (pa <= 0) return null;
          // Chaque nouvelle bulle pousse les précédentes vers le haut, comme une conversation.
          const pousse = arrivees.filter((_, j) => j > i).reduce((acc, a) => acc + prog(s, a, 0.45, E_ENTREE), 0);
          return (
            <div
              key={k}
              style={{
                position: 'absolute',
                left: 200,
                top: BAS - pousse * (BH + GAP),
                height: BH,
                display: 'flex',
                alignItems: 'center',
                padding: '0 34px',
                borderRadius: '28px 28px 28px 8px',
                background: '#FBF8F1',
                border: '1.5px solid rgba(11,16,22,.08)',
                boxShadow: '0 18px 36px -24px rgba(11,16,22,.4)',
                opacity: pa * (1 - 0.65 * recul),
                transform: `translateY(${(1 - pa) * 40}px) scale(${0.94 + 0.06 * pa})`,
                transformOrigin: 'left bottom',
              }}
            >
              <div style={texte(40, 700)}>{txt}</div>
            </div>
          );
        })}

        <div style={{ position: 'absolute', left: 1000, top: 330, width: 760 }}>
          <Apparition s={s} t={T.principe}>
            <div style={texte(30, 700, C.teal)}>Un principe absolu</div>
            <div style={{ ...texte(64), marginTop: 10 }}>Un courtier légitime…</div>
          </Apparition>
          {(
            [
              [T.demarche, 'ne vous démarche jamais en message privé'],
              [T.recoit, 'ne reçoit jamais votre épargne sur le mobile money personnel d’un individu'],
            ] as [number, string][]
          ).map(([t, txt]) => (
            <Apparition key={txt} s={s} t={t} style={{ marginTop: 34 }}>
              <div style={{ display: 'flex', gap: 22, alignItems: 'flex-start' }}>
                <svg width={46} height={46} viewBox="0 0 46 46" style={{ flex: 'none', marginTop: 4 }}>
                  <circle cx="23" cy="23" r="21" fill={C.rouge} />
                  <path d="M15 15 L31 31 M31 15 L15 31" stroke={C.creme} strokeWidth={5} strokeLinecap="round" />
                </svg>
                <div style={texte(40, 700)}>{txt}</div>
              </div>
            </Apparition>
          ))}
        </div>
      </Plateau>
      <Source s={s} t={T.principe}>
        {p.source}
      </Source>
    </>
  );
};
