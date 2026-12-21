import React from 'react';
import type { SceneProps } from '../Fondations';
import { C, E_ENTREE, E_SORTIE, fr, prog } from '../theme';
import { Apparition, camera, Compteur, Fond, Plateau, Rature, recul, Source, texte, valeurCompteur } from '../ui';
import { Cartes, Liste } from './generiques';

/** Un extrait du plan, vérifié : le rendu échoue plutôt que d'afficher une phrase absente du plan. */
function extrait(source: string, re: RegExp, quoi: string): RegExpExecArray {
  const m = re.exec(source);
  if (!m) throw new Error(`Plan : ${quoi} introuvable dans « ${source.slice(0, 80)}… »`);
  return m;
}

/* ------------------------------------------------------------------ scène 1 */
const MOIS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const INITIALES = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** 500 F par jour, une année : un calendrier de 365 jours se remplit au rythme du compteur. */
export const FuiteInvisible: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const valeur: number = p.compteur.valeur;
  const parJour = Number(extrait(p.legendeicone, /(\d+)\s*FCFA\s*\/\s*JOUR/i, 'montant quotidien')[1]);
  if (parJour * 365 !== valeur) throw new Error(`fuite_invisible : ${parJour} × 365 ≠ ${valeur}`);
  extrait(p.texte, /quinze mille francs par mois/, '15 000 F par mois');
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 520, z: 1.1 },
    { t: T.grille - 0.3, x: 1000, y: 510, z: 1.0, d: 1.2 },
    { t: T.compteur_fin, x: 1080, y: 530, z: 1.05, d: 1.6 },
    { t: T.ocde - 0.25, x: 960, y: 540, z: 1.0, d: 0.9 },
    { t: T.plan, x: 960, y: 600, z: 1.06, d: 2.2 },
  ]);
  const part = valeurCompteur(s, T.compteur, T.compteur_fin - T.compteur, 1);
  const remplis = Math.round(365 * part);
  const fin1 = T.ocde - 0.5; // la première partie s'efface pour l'OCDE
  const D = 22;
  const G = 4;
  const GX = 1010;
  const GY = 290;
  let jour = 0;
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 220 }}>
          <Apparition s={s} t={T.question} sortie={fin1}>
            <div style={recul(s, T.cinq_cents, 0.3)}>
              <div style={texte(84)}>Où va votre argent ?</div>
            </div>
          </Apparition>
          <Apparition s={s} t={T.cinq_cents} sortie={fin1} style={{ marginTop: 50 }}>
            <div style={texte(190)}>{fr(parJour)} F</div>
            <div style={{ ...texte(40, 600, C.gris), marginTop: 8 }}>par jour, sans y penser</div>
          </Apparition>
        </div>

        {/* 365 jours, un mois par ligne */}
        <div style={{ position: 'absolute', left: GX - 46, top: GY, opacity: prog(s, T.grille, 0.5) * (1 - prog(s, fin1, 0.4, E_SORTIE)) }}>
          {MOIS.map((nj, m) => (
            <div key={m} style={{ display: 'flex', alignItems: 'center', height: D + G }}>
              <div style={{ width: 46, ...texte(18, 700, C.gris) }}>{INITIALES[m]}</div>
              {Array.from({ length: nj }, (_, d) => {
                jour += 1;
                const plein = jour <= remplis;
                const apparu = prog(s, T.grille + m * 0.04, 0.35);
                return (
                  <div
                    key={d}
                    style={{
                      width: D - 6,
                      height: D - 6,
                      margin: 3 + G / 2 - 2,
                      borderRadius: 4,
                      background: plein ? C.rouge : 'transparent',
                      border: plein ? 'none' : '1.5px solid rgba(11,16,22,.22)',
                      boxSizing: 'border-box',
                      opacity: apparu,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
        <div style={{ position: 'absolute', left: GX, top: GY + 12 * (D + G) + 40, opacity: 1 - prog(s, fin1, 0.4, E_SORTIE) }}>
          <Apparition s={s} t={T.compteur - 0.1} d={0.3} dy={10}>
            <div
              style={{
                ...texte(130, 800, C.rouge),
                transform: `scale(${s >= T.compteur_fin ? 1 + 0.035 * (1 - prog(s, T.compteur_fin, 0.5)) : 1})`,
                transformOrigin: 'left center',
              }}
            >
              <Compteur s={s} t={T.compteur} d={T.compteur_fin - T.compteur} valeur={valeur} /> F
            </div>
          </Apparition>
          <Apparition s={s} t={T.an} style={{ marginTop: 6 }}>
            <div style={texte(40, 700)}>
              en un an <span style={{ color: C.gris, fontWeight: 500 }}>· soit {fr(parJour * 30)} F par mois</span>
            </div>
          </Apparition>
        </div>

        {/* L'OCDE, puis : un plan, pas une privation */}
        <div style={{ position: 'absolute', left: 0, right: 0, top: 280, textAlign: 'center' }}>
          <Apparition s={s} t={T.ocde}>
            <div style={texte(28, 700, C.teal)}>OCDE</div>
            <div style={{ ...texte(64), marginTop: 10 }}>Le budget, première compétence financière</div>
          </Apparition>
          <div style={{ marginTop: 70 }}>
            <Apparition s={s} t={T.privation - 0.2}>
              <span style={{ position: 'relative', display: 'inline-block', ...texte(64, 700, C.gris) }}>
                Une privation ?
                <Rature s={s} t={T.privation + 0.35} epaisseur={8} />
              </span>
            </Apparition>
          </div>
          <Apparition s={s} t={T.plan} style={{ marginTop: 26 }}>
            <div style={texte(150, 800, C.teal)}>Un plan.</div>
          </Apparition>
          <Apparition s={s} t={T.plan + 0.7} style={{ marginTop: 18 }}>
            <div style={texte(38, 500, C.gris)}>qui décide à l’avance de la mission de chaque franc</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 2 */
/** Quatre marches, dans l'ordre ; sauter une marche oblige à revendre au pire moment. */
export const OrdreFondations: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const cartes: { tag: string; chiffre: string; titre: string }[] = p.cartes;
  if (cartes.length !== 4) throw new Error('ordre_fondations : 4 marches attendues');
  const X0 = 300;
  const W = 330;
  const GAP = 16;
  const HT = [170, 290, 410, 530];
  const BASE = 960;
  const temps = [T.m1, T.m2, T.m3, T.m4];
  const cam = camera(s, [
    { t: sc.debut, x: 760, y: 560, z: 1.06 },
    { t: T.m1 - 0.3, x: 560, y: 720, z: 1.15, d: 0.9 },
    { t: T.m2 - 0.3, x: 840, y: 660, z: 1.12, d: 0.9 },
    // L'escalier court de x 300 à 1668 : au-delà de x ≈ 1110 (zoom 1,1), la marche 01 sortirait du cadre.
    { t: T.m3 - 0.3, x: 1050, y: 620, z: 1.1, d: 0.9 },
    { t: T.m4 - 0.3, x: 1080, y: 600, z: 1.1, d: 0.9 },
    { t: T.saut - 0.3, x: 960, y: 560, z: 1.0, d: 1.1 },
  ]);
  const saute = prog(s, T.saut, 0.6);
  const cx = (k: number) => X0 + k * (W + GAP) + W / 2;
  const trace = prog(s, T.saut + 0.1, 0.8);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 150, width: 1500 }}>
          <Apparition s={s} t={T.titre} sortie={T.m1 - 0.45}>
            <div style={texte(56)}>{p.titre}</div>
          </Apparition>
        </div>
        {cartes.map((c, k) => {
          const pm = prog(s, temps[k], 0.6, E_ENTREE);
          if (pm <= 0) return null;
          const h = HT[k];
          const derniere = k === 3;
          const passee = k === 1 ? 1 - 0.6 * saute : 1;
          return (
            <React.Fragment key={k}>
              <div
                style={{
                  position: 'absolute',
                  left: X0 + k * (W + GAP),
                  top: BASE - h,
                  width: W,
                  height: h,
                  borderRadius: '16px 16px 0 0',
                  background: derniere ? C.teal : C.encre,
                  transform: `scaleY(${pm})`,
                  transformOrigin: 'bottom',
                  opacity: passee,
                }}
              />
              <div style={{ position: 'absolute', left: X0 + k * (W + GAP) + 6, top: BASE - h - 158, width: W - 12, opacity: passee }}>
                <Apparition s={s} t={temps[k] + 0.15} dy={14}>
                  <div style={texte(22, 700, C.gris)}>{c.tag.replace('MARCHE', 'Marche')}</div>
                  <div style={{ ...texte(46, 800, derniere ? C.teal : C.encre), marginTop: 4 }}>{c.chiffre}</div>
                  <div style={{ ...texte(27, 600), marginTop: 6 }}>{c.titre}</div>
                </Apparition>
              </div>
            </React.Fragment>
          );
        })}
        {trace > 0 && (
          <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, overflow: 'visible' }}>
            <path
              d={`M ${cx(0)} ${BASE - HT[0] - 175} Q ${cx(1)} 250 ${cx(2)} ${BASE - HT[2] - 175}`}
              fill="none"
              stroke={C.rouge}
              strokeWidth={6}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray={`${trace} 1`}
            />
          </svg>
        )}
        <div style={{ position: 'absolute', left: cx(1) - 260, top: 200, width: 520, textAlign: 'center' }}>
          <Apparition s={s} t={T.saut + 0.4}>
            <div style={texte(38, 800, C.rouge)}>Sauter une marche</div>
          </Apparition>
          <Apparition s={s} t={T.pire}>
            <div style={{ ...texte(32, 600, C.rouge), marginTop: 6 }}>= revendre au pire moment</div>
          </Apparition>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scène 3 */
type Etape = { label: string; detail: string; valeur: number; affiche: string; ton?: string };

/** Le budget d'Awa en cascade : une seule échelle, du revenu net au reste à épargner. */
export const CascadeAwa: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const etapes: Etape[] = p.etapes;
  if (etapes.length !== 6) throw new Error('cascade_awa : 6 étapes attendues');
  const somme = etapes.slice(0, 5).reduce((a, e) => a + e.valeur, 0);
  if (somme !== etapes[5].valeur) throw new Error(`cascade_awa : la cascade ne retombe pas sur le reste (${somme} ≠ ${etapes[5].valeur})`);
  const besoins = extrait(p.conclusion, /(\d{1,3}(?:[\s ]\d{3})+)\s*FCFA\s*\((\d+,\d+\s*%)\)/, 'besoins');
  const K = 500 / etapes[0].valeur; // une seule échelle pour toutes les barres
  const BASE = 900;
  const X = (i: number) => 240 + i * 250;
  const BW = 160;
  const temps = [T.revenu, T.besoins, T.besoins + 0.5, T.envies, T.credit, T.reste];
  const durees = [T.revenu_fin - T.revenu, 0.5, 0.5, 0.5, 0.5, 0.7];
  let niveau = 0;
  const barres = etapes.map((e, i) => {
    let haut: number;
    let h: number;
    let vers: 'haut' | 'bas';
    if (i === 0) {
      niveau = e.valeur;
      haut = BASE - e.valeur * K;
      h = e.valeur * K;
      vers = 'haut';
    } else if (i === 5) {
      haut = BASE - e.valeur * K;
      h = e.valeur * K;
      vers = 'haut';
    } else {
      haut = BASE - niveau * K;
      h = -e.valeur * K;
      niveau += e.valeur;
      vers = 'bas';
    }
    return { e, haut, h, vers };
  });
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 540, z: 1.0 },
    { t: T.revenu - 0.3, x: 520, y: 600, z: 1.12, d: 1.0 },
    { t: T.besoins - 0.3, x: 760, y: 560, z: 1.08, d: 0.9 },
    // La barre du revenu (x 237) reste dans le cadre pendant toute la cascade.
    { t: T.envies - 0.3, x: 1000, y: 620, z: 1.06, d: 0.9 },
    { t: T.reste - 0.3, x: 1040, y: 640, z: 1.05, d: 0.9 },
    { t: T.pct + 1.0, x: 960, y: 560, z: 1.0, d: 1.4 },
  ]);
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: 200, top: 150, opacity: 1 - prog(s, T.revenu - 0.3, 0.4) * (1 - prog(s, T.pct + 1.0, 0.8)) }}>
          <Apparition s={s} t={T.awa}>
            <div style={texte(56)}>Le budget d’Awa</div>
            <div style={{ ...texte(28, 600, C.gris), marginTop: 8 }}>{p.formule}</div>
          </Apparition>
        </div>
        {barres.map(({ e, haut, h, vers }, i) => {
          const pb = prog(s, temps[i], durees[i], E_ENTREE);
          if (pb <= 0) return null;
          const reste = i === 5;
          const couleur = i === 0 ? C.encre : reste ? C.teal : C.grisClair;
          const etiquetteEnBas = vers === 'bas';
          return (
            <React.Fragment key={i}>
              {i > 0 && i < 5 && (
                <div
                  style={{
                    position: 'absolute',
                    left: X(i - 1) + BW,
                    top: haut,
                    width: 250 - BW,
                    borderTop: '2px dashed rgba(11,16,22,.25)',
                    opacity: pb,
                  }}
                />
              )}
              <div
                style={{
                  position: 'absolute',
                  left: X(i),
                  top: haut,
                  width: BW,
                  height: h,
                  borderRadius: 10,
                  background: couleur,
                  transform: `scaleY(${pb})`,
                  transformOrigin: vers === 'haut' ? 'bottom' : 'top',
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: X(i) - 30,
                  width: BW + 60,
                  textAlign: 'center',
                  top: etiquetteEnBas ? haut + h + 16 : haut - 104,
                  opacity: prog(s, temps[i] + durees[i] * 0.6, 0.4),
                }}
              >
                <div style={texte(32, 800, reste ? C.teal : C.encre)}>{e.affiche}</div>
                <div style={{ ...texte(22, 700), marginTop: 4 }}>{e.label}</div>
                {!reste && <div style={{ ...texte(18, 500, C.gris), marginTop: 2 }}>{e.detail}</div>}
              </div>
            </React.Fragment>
          );
        })}
        {/* Les deux premières dépenses forment les « besoins essentiels » de la voix */}
        <div
          style={{
            position: 'absolute',
            left: X(1),
            width: X(2) + BW - X(1),
            top: barres[1].haut - 64,
            opacity: prog(s, T.besoins + 1.05, 0.4),
            textAlign: 'center',
          }}
        >
          <div style={{ ...texte(24, 700), whiteSpace: 'nowrap' }}>
            Besoins : {besoins[1]} F · {besoins[2]}
          </div>
          <div style={{ marginTop: 8, height: 12, borderTop: `3px solid ${C.encre}`, borderLeft: `3px solid ${C.encre}`, borderRight: `3px solid ${C.encre}` }} />
        </div>
        <div style={{ position: 'absolute', left: X(5) + BW - 520, top: barres[5].haut - 240, width: 520, textAlign: 'right' }}>
          <Apparition s={s} t={T.pct}>
            <div style={texte(64, 800, C.teal)}>{etapes[5].detail}</div>
          </Apparition>
        </div>
      </Plateau>
      <Source s={s} t={T.awa + 0.6}>
        {p.source}
      </Source>
    </>
  );
};

/* ------------------------------------------------------------------ scène 4 */
type Barre = { label: string; valeur: number; affiche: string; ton?: string };

/** 50 / 30 / 20 sur une seule barre, les enveloppes, puis se payer en premier. */
export const TroisMethodes: React.FC<SceneProps> = ({ s, sc, p }) => {
  const T = sc.temps;
  const barres: Barre[] = p.barres;
  const total = barres.reduce((a, b) => a + b.valeur, 0);
  if (total !== 100) throw new Error(`trois_methodes : la répartition fait ${total} %, pas 100 %`);
  const note = extrait(p.note, /^Repère popularisé par Elizabeth Warren \(2005\) sur le revenu net/, 'note Warren')[0];
  const clason = extrait(p.source, /Clason \(1926\)/, 'Clason 1926')[0];
  const X0 = 200;
  const L = 1520;
  const couleurs = [C.encre, C.gris, C.teal];
  const temps = [T.r50, T.r30, T.r20];
  let x = X0;
  const segs = barres.map((b, i) => {
    const w = (b.valeur / 100) * L;
    const seg = { b, x, w, c: couleurs[i], t: temps[i] };
    x += w;
    return seg;
  });
  const cam = camera(s, [
    { t: sc.debut, x: 960, y: 500, z: 1.04 },
    { t: T.r50 - 0.3, x: 960, y: 470, z: 1.0, d: 1.0 },
    // La barre 50/30/20 occupe x 200 → 1720 et le titre y 150 : poussée légère, sans rien couper.
    { t: T.enveloppes - 0.3, x: 900, y: 540, z: 1.05, d: 1.0 },
    { t: T.premier - 0.3, x: 1020, y: 540, z: 1.05, d: 1.0 },
    { t: T.virement + 2.0, x: 960, y: 600, z: 1.0, d: 1.4 },
  ]);
  const flux = ['Revenu', 'Épargne', 'Dépenses'];
  return (
    <>
      <Fond cam={cam} />
      <Plateau cam={cam}>
        <div style={{ position: 'absolute', left: X0, top: 150, width: 1500 }}>
          <Apparition s={s} t={T.trois}>
            <div style={texte(46)}>{p.titre}</div>
          </Apparition>
        </div>
        {segs.map(({ b, x: sx, w, c, t }, i) => {
          const ps = prog(s, t, 0.5, E_ENTREE);
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  position: 'absolute',
                  left: sx,
                  top: 330,
                  width: w - (i < 2 ? 6 : 0),
                  height: 110,
                  borderRadius: i === 0 ? '16px 0 0 16px' : i === 2 ? '0 16px 16px 0' : 0,
                  background: c,
                  transform: `scaleX(${ps})`,
                  transformOrigin: 'left',
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: 28,
                  boxSizing: 'border-box',
                }}
              >
                <span style={{ ...texte(52, 800, C.creme), opacity: prog(s, t + 0.25, 0.3) }}>{b.affiche}</span>
              </div>
              <div style={{ position: 'absolute', left: sx, top: 462, width: w - 20 }}>
                <Apparition s={s} t={T.labels + i * 0.15} dy={12}>
                  <div style={texte(28, 700, i === 2 ? C.teal : C.encre)}>{b.label}</div>
                </Apparition>
              </div>
            </React.Fragment>
          );
        })}
        <div style={{ position: 'absolute', left: X0, top: 520 }}>
          <Apparition s={s} t={T.labels + 0.6}>
            <div style={texte(22, 500, C.gris)}>{note}</div>
          </Apparition>
        </div>

        <div style={{ position: 'absolute', left: X0, top: 640, width: 740 }}>
          <div style={{ display: 'flex', gap: 18 }}>
            {[0, 1, 2].map((k) => (
              <Apparition key={k} s={s} t={T.enveloppes + k * 0.14} dy={20}>
                <svg width={130} height={88} viewBox="0 0 130 88">
                  <rect x="2" y="2" width="126" height="84" rx="10" fill="#FBF8F1" stroke={C.encre} strokeWidth={3} />
                  <path d="M4 6 L65 50 L126 6" fill="none" stroke={C.encre} strokeWidth={3} strokeLinejoin="round" />
                </svg>
              </Apparition>
            ))}
          </div>
          <Apparition s={s} t={T.enveloppes + 0.3} style={{ marginTop: 22 }}>
            <div style={texte(44)}>Les enveloppes</div>
            <div style={{ ...texte(28, 500, C.gris), marginTop: 6 }}>plafonner les dépenses en espèces</div>
          </Apparition>
        </div>

        <div style={{ position: 'absolute', left: 1020, top: 640, width: 720 }}>
          <Apparition s={s} t={T.premier}>
            <div style={texte(60, 800, C.teal)}>Se payer en premier</div>
            <div style={{ ...texte(24, 500, C.gris), marginTop: 6 }}>{clason}</div>
          </Apparition>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 30 }}>
            {flux.map((f, k) => {
              const pf = prog(s, T.virement + k * 0.35, 0.4);
              return (
                <React.Fragment key={f}>
                  {k > 0 && (
                    <svg width={46} height={24} viewBox="0 0 46 24" style={{ opacity: pf }}>
                      <path d="M2 12 H38 M30 4 L40 12 L30 20" fill="none" stroke={C.encre} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                  <div
                    style={{
                      padding: '12px 22px',
                      borderRadius: 14,
                      background: k === 1 ? C.teal : 'transparent',
                      border: `2.5px solid ${k === 1 ? C.teal : C.encre}`,
                      ...texte(30, 700, k === 1 ? C.creme : C.encre),
                      opacity: pf,
                      transform: `translateY(${(1 - pf) * 14}px)`,
                    }}
                  >
                    {f}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </Plateau>
    </>
  );
};

/* ------------------------------------------------------------------ scènes 5 et 6 */
export const RealitesUemoa: React.FC<SceneProps> = (props) => (
  <Cartes
    {...props}
    titre={props.p.titre}
    source={props.p.source}
    cartes={[0, 1, 2, 3].map((i) => ({ i, t: `c${i + 1}` }))}
  />
);

export const SyntheseL1: React.FC<SceneProps> = (props) => (
  <Liste
    {...props}
    titre={props.p.titre}
    puce="numero"
    items={[
      { i: 0, t: 'i0', detail: 'gain' },
      { i: 1, t: 'i1' },
      { i: 2, t: 'i2' },
    ]}
    fin={{ t: 'fin', texte: 'Le simulateur de la leçon calcule votre reste à épargner' }}
  />
);
