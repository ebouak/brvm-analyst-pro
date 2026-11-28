import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from 'remotion';
import { MONO, SANS, SERIF } from './polices';
import { C, FPS, t } from './ecosysteme';
import {
  Ambiance,
  Badge,
  Balayage,
  Cadre,
  Chapitre,
  Entre,
  Fin,
  Habillage,
  Ouverture,
  Pieges,
  TYPES,
  Titre,
  asset,
  dureeScene,
  panneau,
  quand,
  type G,
  type PlanLecon,
  type SceneA,
} from './academy-lecon';

/**
 * Une leçon Academy présentée par une professeure, 16:9 : la scène occupe le
 * cadre, réduite à 84 % ; la présentatrice tient le coin bas-droit, dans un
 * carré, devant un micro de studio.
 *
 * HONNÊTETÉ : le portrait est une photo fixe. Rien ne mime les lèvres : la
 * présentatrice « parle » par un halo et des barres de niveau qui suivent le
 * VOLUME RÉEL de la voix (enveloppe mesurée par ffmpeg dans academy-voix.mjs).
 * Les documents montrés sont les extraits authentiques du communiqué Sonatel ;
 * leurs zones viennent du manifeste généré depuis le PDF lui-même.
 */

type Zone = { x: number; y: number; largeur: number; hauteur: number };
type ExtraitManifeste = { largeur: number; hauteur: number; annotations: (Zone & { id: string })[] };
type PlanPresentateur = PlanLecon & {
  presentateur: { portrait: string; role: string };
  enveloppes: Record<string, number[]>;
  /** Posé par academy-avatars.mjs quand les 14 vidéos parlantes (ElevenLabs Avatars) sont vérifiées. */
  avatars?: boolean;
};
type Props = { lecon: string; plan: PlanPresentateur | null; extraits: Record<string, ExtraitManifeste> | null };

const ECHELLE = 0.84;
const MANIFESTE = 'frontend/lib/academy/cas/sonatel-2025.extraits.json';

const scenes = (plan: PlanLecon) => plan.sections.flatMap((x) => x.scenes.map((s) => ({ s, sec: x })));

export const calculerPresentateur: CalculateMetadataFunction<Props> = async ({ props }) => {
  const plan = (await (await fetch(staticFile(`academy/${props.lecon}/plan.json`))).json()) as PlanPresentateur;
  const manifeste = (await (await fetch(staticFile(`academy/_assets/${MANIFESTE}`))).json()) as { extraits: Record<string, ExtraitManifeste> };
  const total = scenes(plan).reduce((a, { s }) => a + dureeScene(plan, s), 0);
  return { durationInFrames: total, props: { ...props, plan, extraits: manifeste.extraits } };
};

type GP = G & { extraits: Record<string, ExtraitManifeste> };

// ── Pièces : quatre vignettes authentiques ─────────────────────────────────
function Pieces({ s, dv, teinte }: GP) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pieces: { titre: string; detail: string; logo: string; mot: string }[] = s.pieces;
  return (
    <>
      <Titre>{s.titre}</Titre>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 260, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 30 }}>
        {pieces.map((p) => {
          const k = spring({ frame: f - quand(s, dv, p.mot, 0, 6), fps, config: { damping: 15, stiffness: 120 } });
          return (
            <div key={p.titre} style={{ ...panneau(teinte), display: 'flex', gap: 26, padding: 22, alignItems: 'center', opacity: k, transform: `translateY(${(1 - k) * 50}px) scale(${0.92 + 0.08 * k})` }}>
              <div style={{ width: 300, height: 170, borderRadius: 12, overflow: 'hidden', background: '#fff', flexShrink: 0, boxShadow: '0 10px 30px rgba(0,0,0,.45)' }}>
                <Img src={asset(p.logo)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top left' }} />
              </div>
              <div>
                <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 600, lineHeight: 1.1 }}>{p.titre}</div>
                <div style={{ fontSize: 26, color: C.gris, marginTop: 10, lineHeight: 1.35 }}>{p.detail}</div>
              </div>
            </div>
          );
        })}
      </div>
      <Entre debut={quand(s, dv, 'vrais documents')} style={{ position: 'absolute', left: 90, top: 780 }}>
        <Badge teinte={teinte}>DOCUMENTS AUTHENTIQUES · COMMUNIQUÉ SONATEL 2025</Badge>
      </Entre>
    </>
  );
}

// ── Document : l'extrait réel, ses lignes éclairées quand la voix les nomme ──
function Document({ s, dv, teinte, extraits }: GP) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const m = extraits[s.extrait as string];
  if (!m) throw new Error(`Extrait absent du manifeste : ${s.extrait}`);
  const notes: { id: string; titre: string; valeur: string; mot: string }[] = s.annotations;
  const zones = notes.map((n) => {
    const z = m.annotations.find((a) => a.id === n.id);
    if (!z) throw new Error(`Annotation absente du manifeste : ${n.id}`);
    return z;
  });
  const debuts = notes.map((n) => quand(s, dv, n.mot, 0, 6));
  const L = 1060;
  const H = Math.round((L * m.hauteur) / m.largeur);
  const grand = H > 520;
  // Caméra : sur un document haut, on se rapproche de la ligne nommée.
  let cy = 50;
  zones.forEach((z, i) => {
    const centre = z.y + z.hauteur / 2;
    const prec = i === 0 ? 50 : zones[i - 1].y + zones[i - 1].hauteur / 2;
    cy += (centre - prec) * t(f, debuts[i], debuts[i] + 20);
  });
  const zoom = grand ? 1 + 0.32 * t(f, debuts[0], debuts[0] + 20) : 1;
  const visible = Math.min(H, 640);
  const decalage = grand ? Math.min(0, Math.max(visible - H * zoom, visible / 2 - (cy / 100) * H * zoom)) : 0;
  return (
    <>
      <Titre>{s.titre}</Titre>
      <div style={{ position: 'absolute', left: 90, top: 250, width: L, height: visible, borderRadius: 16, overflow: 'hidden', background: '#fff', boxShadow: `0 30px 80px rgba(0,0,0,.55), 0 0 0 1px ${teinte}55`, opacity: t(f, 2, 14) }}>
        <div style={{ position: 'absolute', left: 0, top: decalage, width: L * zoom, height: H * zoom, transformOrigin: 'top left' }}>
          <Img src={asset(s.logo)} style={{ width: '100%', height: '100%' }} />
          {zones.map((z, i) => {
            const p = t(f, debuts[i], debuts[i] + 12);
            const actif = i === debuts.filter((d) => d <= f).length - 1;
            return (
              <div key={notes[i].id} style={{ position: 'absolute', left: `${z.x}%`, top: `${z.y}%`, width: `${z.largeur}%`, height: `${z.hauteur}%`, transformOrigin: 'left', transform: `scaleX(${p})`, background: actif ? `${teinte}40` : `${teinte}1c`, boxShadow: actif ? `0 0 0 3px ${teinte}, 0 0 24px ${teinte}` : `0 0 0 1px ${teinte}88`, borderRadius: 4 }} />
            );
          })}
        </div>
      </div>
      <Entre debut={4} style={{ position: 'absolute', left: 90, top: 250 + visible + 16 }}>
        <div style={{ fontSize: 19, color: C.sourd }}>Extrait authentique du communiqué de résultats de Sonatel, publié le 16 février 2026</div>
      </Entre>
      <div style={{ position: 'absolute', left: 1190, right: 90, top: 250, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {notes.map((n, i) => {
          const k = spring({ frame: f - debuts[i], fps, config: { damping: 15, stiffness: 130 } });
          return (
            <div key={n.id} style={{ ...panneau(teinte, true), padding: '18px 22px', opacity: k, transform: `translateX(${(1 - k) * 60}px)` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <span style={{ width: 38, height: 38, borderRadius: '50%', background: teinte, color: C.fond, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 20, fontWeight: 700 }}>{i + 1}</span>
                <span style={{ fontSize: 26, fontWeight: 600 }}>{n.titre}</span>
              </div>
              <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 700, marginTop: 10, color: C.blanc }}>{n.valeur}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}

// ── Cascade : du point de départ au point d'arrivée ─────────────────────────
function Cascade({ s, dv, teinte }: GP) {
  const f = useCurrentFrame();
  const etapes: { libelle: string; valeur: number; nature: 'total' | 'variation'; mot: string }[] = s.etapes;
  let courant = 0;
  const seg = etapes.map((e) => {
    const a = e.nature === 'total' ? 0 : courant;
    const b = e.nature === 'total' ? e.valeur : courant + e.valeur;
    courant = b;
    return [a, b] as const;
  });
  const max = Math.max(...seg.flat().map(Math.abs));
  const fmt = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  return (
    <>
      <Titre>{s.titre}</Titre>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 250, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {etapes.map((e, i) => {
          const d = quand(s, dv, e.mot, 0, 6);
          const p = t(f, d, d + 20);
          const [a, b] = seg[i];
          const couleur = e.nature === 'total' ? C.blanc : e.valeur < 0 ? '#ff8f5c' : teinte;
          return (
            <div key={e.libelle} style={{ display: 'grid', gridTemplateColumns: '560px 1fr 230px', gap: 24, alignItems: 'center', opacity: t(f, d - 4, d + 8) }}>
              <div style={{ fontSize: 27, fontWeight: e.nature === 'total' ? 700 : 400, color: e.nature === 'total' ? C.blanc : C.gris, lineHeight: 1.25 }}>{e.libelle}</div>
              <div style={{ position: 'relative', height: 34, borderRadius: 6, background: `${C.bord}` }}>
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: `${(Math.min(a, b) / max) * 100}%`, width: `${(Math.abs(b - a) / max) * 100 * p}%`, borderRadius: 6, background: couleur, boxShadow: `0 0 16px ${couleur}88` }} />
              </div>
              <div style={{ fontFamily: MONO, fontSize: 32, fontWeight: 700, textAlign: 'right', color: couleur }}>
                {e.nature === 'variation' && e.valeur > 0 ? '+' : ''}{fmt(e.valeur)}
              </div>
            </div>
          );
        })}
      </div>
      <Entre debut={quand(s, dv, etapes[etapes.length - 1].mot, 0, -10)} style={{ position: 'absolute', left: 90, right: 90, top: 880 }}>
        <div style={{ fontSize: 21, color: '#F0B23A', lineHeight: 1.4 }}>{s.note}</div>
      </Entre>
    </>
  );
}

// ── Ordre de lecture ────────────────────────────────────────────────────────
function Ordre({ s, dv, teinte }: GP) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const etapes: { titre: string; detail: string; mot: string }[] = s.etapes;
  return (
    <>
      <Titre>{s.titre}</Titre>
      <div style={{ position: 'absolute', left: 90, right: 90, top: 250, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {etapes.map((e, i) => {
          const k = spring({ frame: f - quand(s, dv, e.mot, 0, 6), fps, config: { damping: 15, stiffness: 130 } });
          return (
            <div key={e.titre} style={{ display: 'flex', alignItems: 'center', gap: 28, opacity: k, transform: `translateX(${(1 - k) * 70}px)` }}>
              <div style={{ width: 84, height: 84, borderRadius: '50%', border: `4px solid ${teinte}`, background: i === 0 ? teinte : C.fond, color: i === 0 ? C.fond : teinte, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: MONO, fontSize: 38, fontWeight: 700, flexShrink: 0, boxShadow: `0 0 24px ${teinte}55` }}>{i + 1}</div>
              <div style={{ ...panneau(teinte, i === 0), padding: '16px 26px', flex: 1 }}>
                <div style={{ fontFamily: SERIF, fontSize: 36, fontWeight: 600 }}>
                  {e.titre}
                  {i === 0 && <span style={{ marginLeft: 18, fontFamily: MONO, fontSize: 18, letterSpacing: '.18em', color: teinte }}>À LIRE EN PREMIER</span>}
                </div>
                <div style={{ fontSize: 24, color: C.gris, marginTop: 6 }}>{e.detail}</div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

const GABARITS: Record<string, (g: GP) => React.ReactElement> = {
  ouverture: Ouverture, chapitre: Chapitre, pieces: Pieces, document: Document, cascade: Cascade, ordre: Ordre, pieges: Pieges, fin: Fin,
};

// ── La présentatrice : un carré, un micro de studio, la voix réelle ─────────
function Micro() {
  return (
    <svg width={150} height={210} viewBox="0 0 150 210" style={{ position: 'absolute', left: -62, bottom: -40, filter: 'drop-shadow(0 12px 18px rgba(0,0,0,.6))' }}>
      <defs>
        <linearGradient id="metal" x1="0" x2="1">
          <stop offset="0" stopColor="#1c2328" />
          <stop offset=".45" stopColor="#5d6b74" />
          <stop offset="1" stopColor="#151b1f" />
        </linearGradient>
        <pattern id="grille" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#20282d" />
          <circle cx="3" cy="3" r="1.3" fill="#6f7d86" />
        </pattern>
      </defs>
      {/* bras articulé */}
      <path d="M8 205 L52 150 L70 118" stroke="#2b343a" strokeWidth={9} strokeLinecap="round" fill="none" />
      <circle cx={52} cy={150} r={7} fill="#3a454c" />
      {/* suspension */}
      <ellipse cx={86} cy={96} rx={40} ry={14} fill="none" stroke="#39434a" strokeWidth={4} />
      {/* corps du micro */}
      <rect x={60} y={20} width={52} height={104} rx={26} fill="url(#metal)" />
      <rect x={64} y={24} width={44} height={56} rx={22} fill="url(#grille)" />
      <rect x={60} y={80} width={52} height={6} fill="#0f1417" />
    </svg>
  );
}

type Depart = { id: string; from: number; teinte: string };

function Presentatrice({ plan, departs }: { plan: PlanPresentateur; departs: Depart[] }) {
  const f = useCurrentFrame();
  const courante = [...departs].reverse().find((d) => d.from <= f) ?? departs[0];
  const local = f - courante.from;
  const env = plan.enveloppes[courante.id] ?? [];
  const i = Math.floor((local / FPS) * 10);
  const niveau = env.length ? (env[Math.max(0, i - 1)] ?? 0) * 0.25 + (env[i] ?? 0) * 0.5 + (env[i + 1] ?? 0) * 0.25 : 0;
  const teinte = courante.teinte;
  const respiration = 1 + 0.006 * Math.sin(f / 22);
  const TAILLE = 320;
  return (
    <div style={{ position: 'absolute', right: 50, bottom: 92, width: TAILLE, opacity: t(f, 0, 14) }}>
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'flex-end' }}>
        <span style={{ whiteSpace: 'nowrap', fontFamily: SANS, fontSize: 21, color: C.gris }}>{plan.presentateur.role}</span>
      </div>
      {plan.avatars && (
        <div style={{ marginBottom: 10, display: 'flex', justifyContent: 'flex-end' }}>
          <span style={{ whiteSpace: 'nowrap', fontFamily: SANS, fontSize: 17, color: C.sourd }}>Présentatrice et voix générées par IA</span>
        </div>
      )}
      <div style={{ position: 'relative', width: TAILLE, height: TAILLE, borderRadius: 24, overflow: 'hidden', border: `3px solid ${teinte}`, boxShadow: `0 0 ${18 + 46 * niveau}px ${teinte}${niveau > 0.05 ? 'aa' : '55'}, 0 24px 60px rgba(0,0,0,.6)` }}>
        <Img src={asset(plan.presentateur.portrait)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%', transform: `scale(${respiration * 1.08})` }} />
        {/* Avatar parlant : une vidéo par scène, MUETTE (le son reste la piste calée), qui
            s'arrête avec la voix ; la photo, dessous, couvre la respiration de fin de scène. */}
        {plan.avatars &&
          departs.map((d) => (
            <Sequence key={d.id} from={d.from} durationInFrames={Math.max(1, Math.floor((plan.durees[d.id] ?? 0) * FPS))} layout="none">
              <OffthreadVideo muted src={staticFile(`academy/${plan.id}/avatar/${d.id}.mp4`)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: '50% 22%' }} />
            </Sequence>
          ))}
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, rgba(3,12,20,.75), transparent 45%)' }} />
        {/* Barres de niveau : la voix réelle, rien d'autre */}
        <div style={{ position: 'absolute', right: 16, bottom: 16, display: 'flex', alignItems: 'flex-end', gap: 4, height: 34 }}>
          {[0.55, 0.85, 1, 0.75, 0.5].map((k, j) => (
            <div key={j} style={{ width: 6, borderRadius: 3, background: teinte, height: `${Math.max(12, Math.min(100, niveau * k * 120 + (niveau > 0.05 ? 8 * Math.sin(f / 3 + j) : 0)))}%`, opacity: 0.9 }} />
          ))}
        </div>
      </div>
      <Micro />
    </div>
  );
}

export default function AcademyPresentateur({ plan, extraits }: Props) {
  if (!plan || !extraits) return <AbsoluteFill style={{ background: C.fond }} />;
  let debut = 0;
  const departs: Depart[] = [];
  const sequences = scenes(plan).map(({ s, sec }) => {
    const teinte = (TYPES[sec.type] ?? TYPES.definition).teinte;
    const duree = dureeScene(plan, s);
    const from = debut;
    debut += duree;
    departs.push({ id: s.id, from, teinte });
    const Gabarit = GABARITS[s.gabarit];
    if (!Gabarit) throw new Error(`Gabarit inconnu : ${s.gabarit} (scène ${s.id})`);
    return (
      <Sequence key={s.id} from={from} durationInFrames={duree} name={s.id}>
        <Audio src={staticFile(`academy/${plan.id}/${s.id}.mp3`)} />
        <Ambiance teinte={teinte} />
        <Cadre duree={duree}>
          <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, transform: `scale(${ECHELLE})`, transformOrigin: 'top left' }}>
            <Habillage plan={plan} sec={sec} rang={sec.scenes.indexOf(s)} nb={sec.scenes.length} teinte={teinte} duree={duree} />
            <Gabarit s={s as SceneA} dv={plan.durees[s.id]} teinte={teinte} plan={plan} sec={sec} extraits={extraits} />
          </div>
        </Cadre>
        <Balayage teinte={teinte} />
      </Sequence>
    );
  });
  return (
    <AbsoluteFill style={{ background: C.fond, color: C.blanc, fontFamily: SANS }}>
      {sequences}
      <Presentatrice plan={plan} departs={departs} />
    </AbsoluteFill>
  );
}
