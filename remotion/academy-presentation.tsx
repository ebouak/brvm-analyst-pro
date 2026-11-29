import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  type CalculateMetadataFunction,
} from 'remotion';
import { MONO, SANS, SERIF } from './polices';
import { THEMES } from './seance-modeles/theme';
import { Fond } from './seance-modeles/elements';
import { DUREE_SIGNATURE, Signature } from './seance-modeles/signature';
import { Sfx } from './seance-modeles/ecrits';
// @ts-ignore — module JS partagé avec le script de sous-titres (.srt)
import { decouper } from './academy/soustitres.mjs';

/**
 * Présentation de la WestBourse Academy, 60-75 s, 16:9 et 9:16.
 *
 * Même source pour les deux formats : academy/presentation.json (voix) +
 * public/academy/presentation/*.png (captures RÉELLES de l'Academy, prises par
 * academy/capture-*.cjs sur le serveur local avec un compte de test).
 * Jingle : la signature WESTBOURSE (modèle verre) et son carillon, au début ET
 * à la fin, comme sur la vidéo de séance.
 *
 * HONNÊTETÉ : les chiffres affichés sont ceux comptés dans academy_courses
 * (voir le commentaire de presentation.json) ; chaque capture est un écran réel
 * du produit ; le nom du titulaire du certificat est masqué à la capture.
 * Aucun prix, aucune promesse de gain, aucun nombre d'élèves.
 */

const FPS = 30;
const TH = THEMES.verre;
const SIG = DUREE_SIGNATURE;
/** Captures 2880×1620 : on ne montre jamais les 140 px du bas (bandeau cookies, pastille du serveur de dev). */
const NAT: [number, number] = [2880, 1480];
const DEBUT_VOIX = 5;
const EASE = Easing.bezier(0.16, 1, 0.3, 1);
const BLANC = '#F1F5F6';
const OR = '#E9C46A';
const TURQ = '#3FE0CB';
const VERT = '#4ADE80';
/** Niveau de la musique sous la voix (réglé à la mesure, voir academy-presentation.mjs). */
const MUSIQUE = 0.62;

type Rect = { x: number; y: number; w: number; h: number };
type Shot = {
  src: string;
  /** Taille de la capture (px). */
  nat?: [number, number];
  /** Centre de la zone montrée (px source) et sa largeur, en 16:9 puis en 9:16. */
  c: [number, number];
  wl: number;
  wp: number;
  acces?: 'offert' | 'premium';
  hl?: Rect;
  poids?: number;
};
type SceneDef = {
  id: string;
  grand?: string;
  titre: string;
  chips: string[];
  shots: Shot[];
};

const SHOTS = {
  hub: { src: 'hub.png', c: [1440, 800], wl: 2200, wp: 1500 },
  niveaux: { src: 'hub-b.png', c: [1710, 730], wl: 1750, wp: 1250 },
};

const SCENES: SceneDef[] = [
  {
    id: 'hook',
    titre: 'Apprenez la BRVM avec les vraies données.',
    chips: ['WestBourse Academy'],
    shots: [{ src: 'hub.png', c: [1440, 800], wl: 2200, wp: 1500 }],
  },
  {
    id: 'niveaux',
    grand: '4 niveaux',
    titre: '42 leçons, plus de 10 heures de cours.',
    chips: ['Initiation', 'Analyse fondamentale', 'Analyse technique', 'Expert'],
    shots: [{ src: 'hub-b.png', c: [1710, 730], wl: 1750, wp: 1250 }],
  },
  {
    id: 'formats',
    titre: 'Texte, vidéo, présentation, fiche mémo.',
    chips: ['Texte premium', 'Vidéo avec présentatrice', 'Mode présentation', 'Fiche mémo imprimable'],
    shots: [
      { src: 'notes.png', c: [1380, 600], wl: 1750, wp: 1100, acces: 'offert', poids: 1.2 },
      { src: 'presentation.png', c: [1330, 770], wl: 2100, wp: 1500, poids: 1.2 },
      { src: 'fiche.png', c: [1720, 840], wl: 1300, wp: 1000, acces: 'offert', poids: 1.2 },
    ],
  },
  {
    id: 'donnees',
    titre: 'Des chiffres réels, datés, sourcés.',
    chips: ['Comptes publiés de Sonatel', 'Société Générale Côte d’Ivoire', 'Cours de la BRVM'],
    shots: [
      { src: 'cas.png', c: [1720, 880], wl: 1250, wp: 950, acces: 'offert' },
      { src: 'banque-cascade.png', c: [1560, 920], wl: 1500, wp: 1100, acces: 'premium' },
    ],
  },
  {
    id: 'simulateurs',
    grand: '69',
    titre: 'simulateurs interactifs.',
    chips: ['Dividende net', 'PER', 'Valorisation', 'Banque sous tension'],
    shots: [
      { src: 'dividende.png', c: [1720, 960], wl: 1300, wp: 1000, acces: 'offert', hl: { x: 980, y: 1090, w: 1500, h: 520 } },
      { src: 'per.png', c: [1720, 560], wl: 1300, wp: 1000, acces: 'premium' },
      { src: 'labo.png', c: [1720, 960], wl: 1300, wp: 1000, acces: 'premium' },
      { src: 'banque-labo.png', c: [1720, 940], wl: 1300, wp: 1000, acces: 'premium' },
    ],
  },
  {
    id: 'exercices',
    titre: 'Exercices et mises en situation.',
    chips: ['Enquête de l’analyste', 'Calcul pas à pas', 'Vérifiez votre réponse'],
    shots: [
      { src: 'enquete.png', c: [1720, 1040], wl: 1300, wp: 1000, acces: 'premium', hl: { x: 1560, y: 540, w: 900, h: 1020 } },
      { src: 'per-pas.png', c: [1720, 900], wl: 1300, wp: 1000, acces: 'premium' },
    ],
  },
  {
    id: 'quiz',
    grand: '326',
    titre: 'questions de quiz, correction expliquée.',
    chips: ['Une bonne réponse, une explication', 'À chaque leçon'],
    shots: [
      { src: 'quiz-avant.png', c: [1710, 600], wl: 1300, wp: 1000, acces: 'offert' },
      { src: 'quiz-apres.png', c: [1710, 600], wl: 1300, wp: 1000, acces: 'offert', hl: { x: 1044, y: 327, w: 1344, h: 103 } },
    ],
  },
  {
    id: 'revision',
    titre: 'Réviser, noter, progresser.',
    chips: ['Flashcards', 'Notes', 'Objectif du jour', 'Progression'],
    shots: [
      { src: 'flashcards.png', c: [1440, 520], wl: 1150, wp: 900 },
      { src: 'notes.png', c: [640, 420], wl: 1200, wp: 900 },
    ],
  },
  {
    id: 'examen',
    grand: '20 questions',
    titre: 'par niveau. Seuil de réussite : 70 %.',
    chips: ['Certificat vérifiable en ligne', 'Ajouter à LinkedIn'],
    shots: [
      { src: 'examen.png', c: [1440, 600], wl: 1300, wp: 1000, acces: 'premium', hl: { x: 866, y: 570, w: 1148, h: 40 }, poids: 1 },
      { src: 'certificat-public.png', nat: [2000, 1700], c: [1000, 940], wl: 1700, wp: 1700, poids: 1.3 },
    ],
  },
  {
    id: 'offre',
    titre: 'La leçon 1 est offerte.',
    chips: ['Niveau 1, leçon 1 : offerte', 'Cas Sonatel : offert avec un compte gratuit', 'Parcours complet : Premium'],
    shots: [{ src: 'catalogue.png', c: [1440, 1180], wl: 2300, wp: 1500 }],
  },
  { id: 'fin', titre: 'WestBourse Academy', chips: [], shots: [] },
];

type Plan = { durees: Record<string, number>; sections: { scenes: { id: string; voix: string }[] }[] };
type Props = { format: '16x9' | '9x16'; plan: Plan | null };

const duree = (plan: Plan, id: string) => Math.ceil((plan.durees[id] + (id === 'fin' ? 1.5 : 0.35)) * FPS);
const voix = (plan: Plan, id: string) => plan.sections.flatMap((s) => s.scenes).find((s) => s.id === id)!.voix;

export const calculerPresentation: CalculateMetadataFunction<Props> = async ({ props }) => {
  const plan = (await (await fetch(staticFile('academy/presentation/plan.json'))).json()) as Plan;
  const total = SIG + SCENES.reduce((a, s) => a + duree(plan, s.id), 0) + SIG;
  return { durationInFrames: total, props: { ...props, plan } };
};

const clampRect = (cx: number, cy: number, w: number, asp: number, nat: [number, number]) => {
  const ww = Math.min(w, nat[0], nat[1] * asp);
  const h = ww / asp;
  return { x: Math.min(Math.max(cx - ww / 2, 0), nat[0] - ww), y: Math.min(Math.max(cy - h / 2, 0), nat[1] - h), w: ww, h };
};

function Fenetre({ s, l, d, W, H }: { s: Shot; l: boolean; d: number; W: number; H: number }) {
  const f = useCurrentFrame();
  const nat = s.nat ?? NAT;
  const asp = W / H;
  const wFin = l ? s.wl : Math.min(nat[1] * asp, s.wl * 1.12);
  const k = interpolate(f, [0, d], [0, 1], { easing: Easing.inOut(Easing.cubic), extrapolateRight: 'clamp' });
  const r = clampRect(s.c[0], s.c[1] - 60 * (1 - k), wFin * (1.28 - 0.28 * k), asp, nat);
  const sc = W / r.w;
  const entree = interpolate(f, [0, 9], [0, 1], { easing: EASE, extrapolateRight: 'clamp' });
  const h = s.hl;
  const pulse = h ? interpolate(f, [d * 0.35, d * 0.35 + 12], [0, 1], { easing: EASE, extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  return (
    <div
      style={{
        position: 'absolute', inset: 0, borderRadius: 26, overflow: 'hidden', background: '#fff',
        opacity: entree, transform: `translateX(${(1 - entree) * 70}px) scale(${0.97 + 0.03 * entree})`,
        boxShadow: '0 40px 90px rgba(0,0,0,.55), 0 0 0 1.5px rgba(255,255,255,.16)',
      }}
    >
      <div style={{ position: 'absolute', left: 0, top: 0, width: nat[0], height: nat[1], transformOrigin: '0 0', transform: `scale(${sc}) translate(${-r.x}px, ${-r.y}px)` }}>
        <Img src={staticFile(`academy/presentation/${s.src}`)} style={{ width: nat[0], height: nat[1], objectFit: 'none', objectPosition: '0 0', display: 'block' }} />
        {h && (
          <>
            {/* assombrit tout sauf l'élément surligné (quatre bandes : pas d'ombre géante, qui fait sauter le tramage) */}
            {([
              [0, 0, nat[0], Math.max(0, h.y - 10)],
              [0, h.y + h.h + 10, nat[0], Math.max(0, nat[1] - (h.y + h.h + 10))],
              [0, h.y - 10, Math.max(0, h.x - 14), h.h + 20],
              [h.x + h.w + 14, h.y - 10, Math.max(0, nat[0] - (h.x + h.w + 14)), h.h + 20],
            ] as [number, number, number, number][]).map(([x, y, w, hh], i) => (
              <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: hh, background: `rgba(3,7,11,${0.2 * pulse})` }} />
            ))}
            <div
              style={{
                position: 'absolute', left: h.x - 14, top: h.y - 10, width: h.w + 28, height: h.h + 20, borderRadius: 18,
                border: `${6 / sc * 1.6}px solid ${TURQ}`, opacity: pulse,
              }}
            />
          </>
        )}
      </div>
      {s.acces && (
        <div
          style={{
            position: 'absolute', top: 18, right: 18, padding: '8px 18px', borderRadius: 999, fontFamily: SANS, fontWeight: 700, fontSize: l ? 25 : 28,
            letterSpacing: '.02em',
            background: s.acces === 'premium' ? 'rgba(14,20,26,.92)' : 'rgba(11,38,26,.92)',
            color: s.acces === 'premium' ? OR : VERT,
            border: `1.5px solid ${s.acces === 'premium' ? OR : VERT}`,
            opacity: interpolate(f, [8, 20], [0, 1], { extrapolateRight: 'clamp' }),
          }}
        >
          {s.acces === 'premium' ? 'Premium' : 'Offert'}
        </div>
      )}
    </div>
  );
}

function Chip({ texte, a, l }: { texte: string; a: number; l: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f - a, fps, config: { damping: 16, stiffness: 150 } });
  return (
    <div
      style={{
        opacity: k, transform: `translateY(${(1 - k) * 26}px) scale(${0.9 + 0.1 * k})`, transformOrigin: '0 50%',
        padding: l ? '12px 24px' : '14px 28px', borderRadius: 999, fontFamily: SANS, fontWeight: 600, fontSize: l ? 30 : 36, color: BLANC,
        background: 'rgba(255,255,255,.08)', border: '1.5px solid rgba(63,224,203,.55)', backdropFilter: 'blur(8px)', maxWidth: l ? 560 : 900, lineHeight: 1.15,
      }}
    >
      {texte}
    </div>
  );
}

function Scene({ def, plan, l }: { def: SceneDef; plan: Plan; l: boolean }) {
  const f = useCurrentFrame();
  const d = duree(plan, def.id);
  const dv = plan.durees[def.id] * FPS;
  const W = l ? 1130 : 960;
  const H = l ? 770 : 900;
  const tot = def.shots.reduce((a, s) => a + (s.poids ?? 1), 0);
  let cum = 0;
  const tr = def.shots.map((s) => {
    const a = Math.round((cum / tot) * d);
    cum += s.poids ?? 1;
    return { s, a, b: Math.round((cum / tot) * d) };
  });
  const tIn = interpolate(f, [0, 14], [0, 1], { easing: EASE, extrapolateRight: 'clamp' });
  const tOut = interpolate(f, [d - 6, d], [1, 0], { extrapolateLeft: 'clamp' });
  const nChips = def.chips.length;
  return (
    <AbsoluteFill style={{ opacity: tOut }}>
      <div
        style={{
          position: 'absolute', left: l ? 90 : 90, top: l ? 120 : 110, width: l ? 560 : 900,
          opacity: tIn, transform: `translateY(${(1 - tIn) * 30}px)`,
        }}
      >
        {def.grand && (
          <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: Math.min(l ? 112 : 128, (l ? 560 : 900) / (def.grand.length * 0.62)), lineHeight: 1, color: TURQ, marginBottom: l ? 10 : 8, whiteSpace: 'nowrap' }}>{def.grand}</div>
        )}
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: l ? (def.grand ? 56 : 70) : def.grand ? 66 : 80, lineHeight: 1.08, color: BLANC }}>{def.titre}</div>
      </div>
      <div
        style={{
          position: 'absolute', left: l ? 90 : 90, top: l ? 560 : 1345, width: l ? 560 : 900, display: 'flex', flexWrap: 'wrap', gap: 12,
          flexDirection: l ? 'column' : 'row', alignItems: 'flex-start',
        }}
      >
        {def.chips.map((c, i) => (
          <Chip key={c} texte={c} l={l} a={DEBUT_VOIX + Math.round(((i + 0.6) / (nChips + 0.6)) * dv * 0.9)} />
        ))}
      </div>
      <div style={{ position: 'absolute', left: l ? 700 : 60, top: l ? 80 : 420, width: W, height: H }}>
        {tr.map(({ s, a, b }, i) => (
          <Sequence key={i} from={a} durationInFrames={Math.max(1, i === tr.length - 1 ? d - a : b - a + 10)} layout="none">
            <div style={{ position: 'absolute', inset: 0 }}>
              <Fenetre s={s} l={l} d={b - a + 10} W={W} H={H} />
            </div>
          </Sequence>
        ))}
      </div>
    </AbsoluteFill>
  );
}

function Sous({ plan, starts, l }: { plan: Plan; starts: number[]; l: boolean }) {
  const f = useCurrentFrame();
  let texte = '';
  SCENES.forEach((def, i) => {
    const a = starts[i] + DEBUT_VOIX;
    const dv = plan.durees[def.id] * FPS;
    const morceaux: string[] = decouper(voix(plan, def.id));
    const car = morceaux.reduce((x: number, m: string) => x + m.length, 0);
    let t0 = a;
    morceaux.forEach((m) => {
      const t1 = t0 + (m.length / car) * dv;
      if (f >= t0 - 1 && f < t1 + 3) texte = m;
      t0 = t1;
    });
  });
  if (!texte) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: l ? 62 : 190, display: 'flex', justifyContent: 'center', padding: l ? '0 200px' : '0 70px' }}>
      <div
        style={{
          fontFamily: SANS, fontWeight: 600, fontSize: l ? 40 : 50, lineHeight: 1.22, color: BLANC, textAlign: 'center', padding: l ? '12px 30px' : '16px 34px',
          borderRadius: 18, background: 'rgba(3,7,11,.72)', backdropFilter: 'blur(6px)', textWrap: 'balance' as never,
        }}
      >
        {texte}
      </div>
    </div>
  );
}

function CarteFinale({ l, d }: { l: boolean; d: number }) {
  const f = useCurrentFrame();
  const k = interpolate(f, [0, 16], [0, 1], { easing: EASE, extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', opacity: k * interpolate(f, [d - 6, d], [1, 0], { extrapolateLeft: 'clamp' }) }}>
      <div style={{ textAlign: 'center', transform: `translateY(${(1 - k) * 30}px)`, padding: '0 60px' }}>
        <div style={{ fontFamily: SERIF, fontWeight: 600, fontSize: l ? 124 : 112, color: BLANC, lineHeight: 1.05 }}>WestBourse Academy</div>
        <div style={{ marginTop: 34, fontFamily: MONO, fontWeight: 700, fontSize: l ? 56 : 50, color: TURQ }}>westbourse.com/formations</div>
        <div style={{ marginTop: 56, fontFamily: SANS, fontWeight: 500, fontSize: l ? 34 : 38, color: '#A7B6BD' }}>Information, pas un conseil en investissement.</div>
      </div>
    </AbsoluteFill>
  );
}

export default function AcademyPresentation({ format, plan }: Props) {
  const { durationInFrames } = useVideoConfig();
  if (!plan) return null;
  const l = format === '16x9';
  const starts: number[] = [];
  let c = SIG;
  SCENES.forEach((s) => {
    starts.push(c);
    c += duree(plan, s.id);
  });
  const finScenes = c;
  // La musique entre avec la première scène, s'efface avant la signature finale.
  const volMusique = (fr: number) => interpolate(fr + SIG - 6, [SIG - 6, SIG + 20, finScenes - 40, finScenes + 6], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) * MUSIQUE;
  return (
    <AbsoluteFill style={{ background: TH.fond }}>
      <Sequence from={SIG - 8} durationInFrames={finScenes - SIG + 16} layout="none">
        <Fond th={TH} />
      </Sequence>
      <Sequence from={0} durationInFrames={SIG}>
        <Signature th={TH} />
      </Sequence>
      <Sfx nom="carillon" a={30} volume={0.5} />
      {SCENES.map((def, i) => (
        <Sequence key={def.id} from={starts[i]} durationInFrames={duree(plan, def.id)}>
          {def.id === 'fin' ? <CarteFinale l={l} d={duree(plan, def.id)} /> : <Scene def={def} plan={plan} l={l} />}
          <Sequence from={DEBUT_VOIX} layout="none">
            <Audio src={staticFile(`academy/presentation/${def.id}.mp3`)} volume={1} />
          </Sequence>
          <Sfx nom="souffle" a={-0} volume={0.2} />
          {(def.grand || def.id === 'examen') && <Sfx nom="impact" a={DEBUT_VOIX + 4} volume={0.22} />}
          {def.id === 'examen' && <Sfx nom="scintille" a={Math.round(duree(plan, def.id) * 0.62)} volume={0.2} />}
          {def.shots.slice(1).map((s, j) => {
            const tot = def.shots.reduce((a, x) => a + (x.poids ?? 1), 0);
            const cum = def.shots.slice(0, j + 1).reduce((a, x) => a + (x.poids ?? 1), 0);
            return <Sfx key={s.src} nom="tic" a={Math.round((cum / tot) * duree(plan, def.id))} volume={0.2} />;
          })}
        </Sequence>
      ))}
      <Sous plan={plan} starts={starts} l={l} />
      <Sequence from={finScenes} durationInFrames={durationInFrames - finScenes}>
        <Signature th={TH} />
      </Sequence>
      <Sfx nom="montee" a={finScenes - 30} volume={0.22} />
      <Sfx nom="carillon" a={finScenes + 30} volume={0.5} />
      <Sequence from={SIG - 6} layout="none">
        <Audio src={staticFile('academy/presentation/musique.wav')} volume={volMusique} />
      </Sequence>
    </AbsoluteFill>
  );
}
