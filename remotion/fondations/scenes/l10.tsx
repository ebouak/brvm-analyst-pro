import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Source, texte } from '../ui';
import { Liste } from './generiques';
import { Carte } from './l2';

/* Leçon 10 — Vos droits en tant qu'investisseur. Intitulés et chiffres : plan fond-l10, vérifié
 * contre la leçon publiée. Repères généraux : ni les textes officiels ni l'avis d'un avocat. */

const verifie = (cond: boolean, msg: string) => {
  if (!cond) throw new Error(`fond-l10 : ${msg}`);
};

const Coche: React.FC<{ couleur?: string; taille?: number }> = ({ couleur = C.creme, taille = 34 }) => (
  <svg width={taille} height={taille} viewBox="0 0 34 34" style={{ flex: 'none' }}>
    <path d="M6 18 L14 26 L28 8" stroke={couleur} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* ------------------------------------------------------------------ scène 1 */
export const Gendarme: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const missions: { verbe: string; detail: string }[] = p.missions;
  verifie(missions.length === 4 && p.pays === 8, 'quatre missions et huit pays attendus');
  const ta = [T.a0, T.a1, T.a2, T.a3];
  const passage = prog(s, T.date, 0.9);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 520, z: 1.04 },
    { t: T.a0 - 0.4, x: 960, y: 560, z: 1.02, d: 1.1 },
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
        <div style={{ position: 'absolute', left: 200, top: 280, display: 'flex', alignItems: 'center', gap: 14, opacity: prog(s, T.huit, 0.3) }}>
          {Array.from({ length: p.pays }, (_, i) => {
            const k = prog(s, T.huit + (i / p.pays) * (T.huit_fin - T.huit), 0.3, E_ENTREE);
            return <div key={i} style={{ width: 26, height: 26, borderRadius: 13, background: C.teal, opacity: k, transform: `scale(${0.5 + 0.5 * k})` }} />;
          })}
          <div style={{ ...texte(30, 700), marginLeft: 12 }}>{p.pays} pays de l’UEMOA</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 370, display: 'flex', alignItems: 'center', gap: 28 }}>
          <Apparition s={s} t={T.crepmf} dy={10}>
            <div style={{ padding: '14px 26px', borderRadius: 16, border: `2.5px solid ${C.grisClair}`, ...texte(36, 800, passage > 0.5 ? C.gris : C.encre) }}>{p.avant}</div>
          </Apparition>
          <div style={{ width: 260, opacity: prog(s, T.date - 0.2, 0.3) }}>
            <div style={{ height: 4, width: 260 * passage, background: C.teal, borderRadius: 2 }} />
            <div style={{ ...texte(24, 700, C.teal), marginTop: 10, whiteSpace: 'nowrap' }}>{p.date}</div>
          </div>
          <div style={{ opacity: passage, transform: `translateX(${(1 - passage) * 24}px)`, padding: '14px 26px', borderRadius: 16, background: C.teal, ...texte(36, 800, C.creme) }}>{p.apres}</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 500, width: 1500 }}>
          <Apparition s={s} t={T.mission} dy={12}>
            <div style={texte(36, 700)}>
              Sa mission : <span style={{ color: C.teal }}>{p.mission.charAt(0).toLowerCase() + p.mission.slice(1)}</span>
            </div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 620, display: 'flex', gap: 30 }}>
          {missions.map((m, i) => (
            <Apparition key={m.verbe} s={s} t={ta[i]} dy={18}>
              <Carte style={{ width: 352, height: 210 }}>
                <div style={texte(40, 800, C.encre)}>{m.verbe}</div>
                <div style={{ ...texte(22, 600, C.gris), marginTop: 12 }}>{m.detail}</div>
              </Carte>
            </Apparition>
          ))}
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
export const SixDroits: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[0, 1, 2, 3, 4, 5].map((i) => ({ i, t: `i${i}` }))}
    fin={{ t: 'fin', texte: props.p.fin }}
  />
);

/* ------------------------------------------------------------------ scène 3 */
const Titre: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: 132, height: 78, borderRadius: 10, background: '#FBF8F1', border: `2.5px solid ${C.teal}`, boxSizing: 'border-box', padding: '12px 14px' }}>
    <div style={{ height: 6, width: 70, background: C.teal, borderRadius: 3 }} />
    <div style={{ height: 5, width: 96, background: 'rgba(22,182,164,.35)', borderRadius: 3, marginTop: 10 }} />
    <div style={{ height: 5, width: 84, background: 'rgba(22,182,164,.35)', borderRadius: 3, marginTop: 8 }} />
  </div>
);

export const Conservation: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const BW = 560;
  const BH = 380;
  const BY = 330;
  const GX = 200;
  const DX = 1160;
  const glisse = prog(s, T.dc, T.dc_fin - T.dc);
  const chute = prog(s, T.defaut, 0.8, E_ENTREE);
  const nouvelle = prog(s, T.transfert, T.transfert_fin - T.transfert);
  const restent = prog(s, T.restent, 0.5);
  // Les titres attendent entre les deux boîtes, puis entrent au Dépositaire central.
  const tx = 840 + glisse * (DX + 120 - 840);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.04 },
    { t: T.defaut - 0.3, x: 960, y: 560, z: 1.02, d: 1.0 },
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
        {/* la SGI : présente, puis défaillante, puis remplacée */}
        <div
          style={{
            position: 'absolute',
            left: GX,
            top: BY,
            width: BW,
            height: BH,
            borderRadius: 24,
            border: `3px solid ${chute > 0.3 ? C.rouge : C.encre2}`,
            background: 'rgba(11,16,22,.04)',
            boxSizing: 'border-box',
            padding: '24px 28px',
            opacity: prog(s, T.meles, 0.5) * (1 - 0.65 * chute) * (1 - nouvelle),
            transform: `translateY(${chute * 50}px) rotate(${chute * 6}deg)`,
            transformOrigin: 'bottom left',
          }}
        >
          <div style={texte(30, 800, chute > 0.3 ? C.rouge : C.encre)}>{chute > 0.3 ? p.defaut : p.sgi}</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginTop: 26 }}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} style={{ width: 150, height: 80, borderRadius: 10, background: 'rgba(11,16,22,.10)' }} />
            ))}
          </div>
        </div>
        <div style={{ position: 'absolute', left: GX, top: BY, width: BW, height: BH, borderRadius: 24, border: `3px solid ${C.teal}`, boxSizing: 'border-box', padding: '24px 28px', opacity: nouvelle, background: 'rgba(22,182,164,.05)' }}>
          <div style={texte(30, 800, C.teal)}>{p.transfert}</div>
        </div>
        {/* le Dépositaire central */}
        <div
          style={{
            position: 'absolute',
            left: DX,
            top: BY,
            width: BW,
            height: BH,
            borderRadius: 24,
            border: `3px solid ${C.teal}`,
            boxSizing: 'border-box',
            padding: '24px 28px',
            opacity: prog(s, T.dc - 0.2, 0.5),
            background: `rgba(22,182,164,${0.05 + 0.07 * restent})`,
          }}
        >
          <div style={texte(30, 800, C.teal)}>{p.dcbr}</div>
          <div style={{ ...texte(26, 700, C.teal), position: 'absolute', left: 28, bottom: 26, opacity: restent }}>{p.restent}</div>
        </div>
        <div style={{ position: 'absolute', left: GX + BW + 20, top: BY - 10, width: DX - GX - BW - 40, height: BH + 20, display: 'flex', justifyContent: 'center', opacity: prog(s, T.separes, 0.4) }}>
          <div style={{ width: 0, height: '100%', borderLeft: `3px dashed ${C.encre2}` }} />
        </div>
        <div style={{ position: 'absolute', left: GX + BW, width: DX - GX - BW, top: BY + BH + 30, textAlign: 'center', ...texte(26, 700), opacity: prog(s, T.separes, 0.4) }}>séparés</div>
        {nouvelle > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0 }}>
            <line x1={DX} y1={BY + BH / 2} x2={DX - (DX - GX - BW) * nouvelle} y2={BY + BH / 2} stroke={C.teal} strokeWidth={4} strokeDasharray="12 10" />
          </svg>
        )}
        <div style={{ opacity: prog(s, T.titres, 0.45), transform: `translateY(${(1 - prog(s, T.titres, 0.45)) * 20}px)` }}>
          {[0, 1, 2].map((i) => (
            <Titre key={i} x={tx + (i % 2) * 150 - (glisse > 0.5 ? 0 : 60)} y={BY + 90 + i * 62 - (glisse > 0.5 ? 0 : 20)} />
          ))}
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
export const Litige: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const etapes: { titre: string; detail: string }[] = p.etapes;
  verifie(etapes.length === 5, 'cinq étapes attendues');
  const te = [T.e0, T.e1, T.e2, T.e3, T.e4];
  const BAS = 880;
  const SW = 300;
  const X = (i: number) => 200 + i * SW;
  const haut = (i: number) => 780 - i * 80;
  const deux = prog(s, T.plupart, 0.6);
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.03 },
    // y plafonné à 545 : plus bas, le titre (y 170) passerait sous l'en-tête.
    { t: T.e0 - 0.3, x: 800, y: 545, z: 1.06, d: 1.0 },
    { t: T.e2 - 0.3, x: 960, y: 545, z: 1.04, d: 1.1 },
    { t: T.e4 - 0.3, x: 1000, y: 545, z: 1.05, d: 1.1 },
    { t: T.plupart - 0.3, x: 960, y: 540, z: 1.0, d: 1.2 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre - 0.4}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
          <Apparition s={s} t={T.titre} dy={10} style={{ marginTop: 8 }}>
            <div style={texte(26, 600, C.gris)}>{p.exemple}</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 340, width: 900 }}>
          <Apparition s={s} t={T.trace} dy={10} sortie={T.plupart - 0.4}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, ...texte(26, 700, C.rouge) }}>
              <svg width={34} height={34} viewBox="0 0 34 34">
                <path d="M9 4 C6 4 4 7 5 11 C8 21 13 26 23 29 C27 30 30 28 30 25 L30 22 L24 19 L21 22 C17 20 14 17 12 13 L15 10 L12 4 Z" fill="none" stroke={C.rouge} strokeWidth={2.6} strokeLinejoin="round" />
                <line x1="4" y1="30" x2="30" y2="4" stroke={C.rouge} strokeWidth={3} strokeLinecap="round" />
              </svg>
              {p.trace}
            </div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 200, top: 330, width: 1500 }}>
          <Apparition s={s} t={T.plupart} dy={10}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '14px 24px', borderRadius: 16, background: C.teal, ...texte(28, 700, C.creme) }}>
              <Coche taille={28} />
              {p.regle}
            </div>
          </Apparition>
        </div>
        {etapes.map((e, i) => {
          const k = prog(s, te[i], 0.45, E_ENTREE);
          if (k <= 0) return null;
          const premiere = i < 2;
          const teinte = premiere ? C.teal : C.encre2;
          const attenue = premiere ? 1 : 1 - 0.55 * deux;
          return (
            <React.Fragment key={e.titre}>
              <div
                style={{
                  position: 'absolute',
                  left: X(i),
                  top: haut(i) + (1 - k) * 40,
                  width: SW - 12,
                  height: BAS - haut(i),
                  background: teinte,
                  opacity: (0.25 + 0.75 * k) * attenue,
                  borderRadius: '12px 12px 0 0',
                }}
              />
              <div style={{ position: 'absolute', left: X(i) + 18, top: haut(i) + 16, ...texte(30, 800, C.creme), opacity: k * attenue }}>{i + 1}</div>
              <div style={{ position: 'absolute', left: X(i), top: haut(i) - 108, width: SW - 20, opacity: k * attenue, transform: `translateY(${(1 - k) * 14}px)` }}>
                <div style={texte(27, 800, premiere ? C.teal : C.encre)}>{e.titre}</div>
                <div style={{ ...texte(20, 600, C.gris), marginTop: 4 }}>{e.detail}</div>
              </div>
            </React.Fragment>
          );
        })}
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 5 */
export const Recuperer: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const icc = p.icc;
  const md = p.madoff;
  const part = icc.rendu_md / icc.collecte_md;
  // « À peine plus d'un vingtième des sommes collectées » (leçon) : à vérifier, pas à supposer.
  verifie(part > 1 / 20 && part < 1 / 15, `${icc.rendu_md} / ${icc.collecte_md} n'est pas « à peine plus d'un vingtième »`);
  const BAS = 830;
  const HMAX = 340;
  const hRendu = HMAX * part * prog(s, T.rendu, 0.6, E_ENTREE);
  const hCollecte = HMAX * prog(s, T.collecte, T.collecte_fin - T.collecte, E_ENTREE);
  const R = 110;
  const arc = (md.taux_pct / 100) * prog(s, T.taux, T.taux_fin - T.taux);
  const a = arc * 2 * Math.PI;
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.03 },
    { t: T.benin - 0.3, x: 780, y: 545, z: 1.05, d: 1.0 },
    { t: T.madoff - 0.4, x: 960, y: 550, z: 1.0, d: 1.1 },
  ]);
  // Quand Madoff entre, la colonne ICC recule (un zoom la couperait au bord) ; elle revient pour la conclusion.
  const iccRecul = prog(s, T.madoff, 0.6) * (1 - prog(s, T.amont, 0.6));
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 170, width: 1500 }}>
          <Apparition s={s} t={T.titre}>
            <div style={texte(52)}>{p.titre}</div>
          </Apparition>
        </div>
        {/* ICC Services */}
        <div style={{ opacity: 1 - 0.6 * iccRecul }}>
        <div style={{ position: 'absolute', left: 200, top: 290, width: 720 }}>
          <Apparition s={s} t={T.benin} dy={12}>
            <div style={texte(36, 800)}>{icc.label}</div>
          </Apparition>
          <Apparition s={s} t={T.deposants} dy={10} style={{ marginTop: 6 }}>
            <div style={texte(26, 600, C.gris)}>{fr(icc.deposants)} déposants ont reçu au total</div>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 220, top: BAS - hCollecte, width: 200, height: hCollecte, background: C.encre2, borderRadius: '12px 12px 0 0' }} />
        <div style={{ position: 'absolute', left: 110, width: 420, top: BAS - HMAX - 46, textAlign: 'center', whiteSpace: 'nowrap', ...texte(28, 800), opacity: prog(s, T.collecte_fin - 0.3, 0.4) }}>{icc.collecte}</div>
        <div style={{ position: 'absolute', left: 500, top: BAS - hRendu, width: 200, height: hRendu, background: C.teal, borderRadius: '8px 8px 0 0' }} />
        <div style={{ position: 'absolute', left: 470, width: 260, top: BAS - HMAX * part - 104, textAlign: 'center', opacity: prog(s, T.rendu, 0.4) }}>
          <div style={texte(48, 800, C.teal)}>
            <Compteur s={s} t={T.rendu} d={T.rendu_fin - T.rendu} valeur={icc.rendu_md} dec={1} /> Md
          </div>
          <div style={texte(22, 700, C.teal)}>FCFA rendus</div>
        </div>
        <div style={{ position: 'absolute', left: 200, top: BAS, width: 560, height: 3, background: C.encre, opacity: prog(s, T.rendu - 0.3, 0.4) }} />
        <div style={{ position: 'absolute', left: 200, top: BAS + 16, width: 700, ...texte(22, 600, C.gris), opacity: prog(s, T.collecte_fin, 0.5) }}>
          À peine plus d’un vingtième des sommes collectées
        </div>
        </div>
        {/* Madoff */}
        <div style={{ position: 'absolute', left: 1040, top: 290, width: 680 }}>
          <Apparition s={s} t={T.madoff} dy={14}>
            <Carte style={{ height: 540 }}>
              <div style={texte(34, 800)}>{md.label} : le meilleur cas possible</div>
              <div style={{ ...texte(56, 800), marginTop: 16, opacity: prog(s, T.recupere, 0.4) }}>{md.recupere}</div>
              <div style={{ ...texte(22, 600, C.gris), opacity: prog(s, T.recupere, 0.4) }}>récupérés ou obtenus par accord</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 30, marginTop: 22 }}>
                <svg width={2 * R + 24} height={2 * R + 24} viewBox={`${-R - 12} ${-R - 12} ${2 * R + 24} ${2 * R + 24}`} style={{ flex: 'none', opacity: prog(s, T.taux - 0.2, 0.3) }}>
                  <circle r={R} fill="none" stroke="rgba(11,16,22,.10)" strokeWidth={18} />
                  {arc > 0 && (
                    <path
                      d={`M 0 ${-R} A ${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${R * Math.sin(a)} ${-R * Math.cos(a)}`}
                      fill="none"
                      stroke={C.teal}
                      strokeWidth={18}
                      strokeLinecap="round"
                    />
                  )}
                </svg>
                <div style={{ opacity: prog(s, T.taux, 0.3) }}>
                  <div style={texte(22, 700, C.gris)}>au moins</div>
                  <div style={texte(64, 800, C.teal)}>
                    <Compteur s={s} t={T.taux} d={T.taux_fin - T.taux} valeur={md.taux_pct} dec={1} /> %
                  </div>
                  <div style={texte(22, 700, C.gris)}>de sa créance, pour chaque victime reconnue</div>
                </div>
              </div>
              <div style={{ ...texte(21, 600, C.gris), marginTop: 16, opacity: prog(s, T.ans, 0.4) }}>{md.detail}</div>
            </Carte>
          </Apparition>
        </div>
        <div style={{ position: 'absolute', left: 1040, top: 870, width: 760 }}>
          <Apparition s={s} t={T.amont}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, padding: '14px 24px', borderRadius: 16, background: C.teal, ...texte(26, 700, C.creme) }}>
              <Coche taille={26} />
              {p.conclusion}
            </div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.benin}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 6 */
export const SourcesFiables: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const sources: { nom: string; quoi: string }[] = p.sources;
  verifie(sources.length === 5, 'cinq sources attendues');
  const ts = [T.s0, T.s1, T.s2, T.s3, T.s4];
  const rumeur: string = p.rumeur;
  const coupe = rumeur.indexOf('c’est une rumeur');
  verifie(coupe > 0, 'la phrase sur la rumeur a changé');
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.04 },
    { t: T.rumeur - 0.4, x: 960, y: 560, z: 1.0, d: 1.2 },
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
          {sources.map((x, i) => {
            const k = prog(s, ts[i], 0.4);
            const nous = i === 4;
            return (
              <div
                key={x.nom}
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 28,
                  padding: '14px 0',
                  borderBottom: i < 4 ? '1.5px solid rgba(11,16,22,.08)' : 'none',
                  opacity: k * (1 - 0.5 * prog(s, T.rumeur, 0.5)),
                  transform: `translateX(${(1 - k) * 26}px)`,
                }}
              >
                <div style={{ width: 420, flex: 'none', ...texte(34, 800, nous ? C.teal : C.encre) }}>{x.nom}</div>
                <div style={texte(24, 600, C.gris)}>{x.quoi}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: 200, top: 720, width: 1520 }}>
          <Apparition s={s} t={T.rumeur - 0.6} dy={10}>
            <div style={texte(30, 700)}>
              {rumeur.slice(0, coupe)}
              <span style={{ color: C.rouge }}>{rumeur.slice(coupe)}</span>
            </div>
          </Apparition>
          <Apparition s={s} t={T.fin} dy={14} style={{ marginTop: 34 }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 22, padding: '20px 34px', borderRadius: 20, background: C.teal, ...texte(42, 800, C.creme) }}>
              <Coche />
              {p.fin}
            </div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};
