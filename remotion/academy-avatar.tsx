import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  type CalculateMetadataFunction,
} from 'remotion';
import { MONO, SANS, SERIF } from './polices';
import { C, FPS, Logo } from './ecosysteme';

/**
 * Composition Remotion 16:9 (1920x1080) pour leçons Academy avec Avatar vidéo IA
 * généré par OmniHuman 1.5 (`avatar-genere.mjs`) + bruitages synchronisés (`avatar-sfx.mjs`).
 */

export type Mot = { m: string; a: number; b: number };
export type Cue = { t: number; type: string; step?: number; label?: string };

export type ContenuSplit =
  | {
      type: 'kpis';
      titre: string;
      sousTitre?: string;
      items: { valeur: string; label: string; detail?: string; accent?: string }[];
      note?: string;
    }
  | {
      type: 'points';
      titre: string;
      sousTitre?: string;
      items: { tag: string; texte: string }[];
      note?: string;
    }
  | {
      type: 'barres';
      titre: string;
      sousTitre?: string;
      items: { label: string; pct: number; valeur: string; couleur?: string }[];
      note?: string;
    }
  | {
      type: 'duel';
      titre: string;
      gauche: { badge: string; valeur: string; detail: string };
      droite: { badge: string; valeur: string; detail: string };
      conclusion?: string;
    }
  | {
      type: 'browser_hero';
      prompt: string;
      url: string;
      badgeCard: string;
      titre: string;
      chips: string[];
      stat: { label: string; valeur: string };
    }
  | {
      type: 'pipeline';
      titre: string;
      sousTitre?: string;
      items: { tag: string; titre?: string; texte: string }[];
      note?: string;
    }
  | {
      type: 'checklist_app';
      url: string;
      badgeCard: string;
      titre: string;
      items: { tag: string; texte: string; couleur?: string }[];
      sceau?: { titre: string; sousTitre: string; detail: string };
    }
  | {
      type: 'order_duel';
      titre: string;
      gauche: { badge: string; valeur: string; prixCible?: string; detail: string };
      droite: { badge: string; valeur: string; prixFluctuants?: string[]; detail: string };
      conclusion?: string;
    }
  | {
      type: 'calculator_kpis';
      titre: string;
      sousTitre?: string;
      items: { cible: number; prefixe?: string; suffixe?: string; label: string; detail?: string; accent?: string }[];
      pctTitres?: number;
      pctFrais?: number;
      note?: string;
    }
  | {
      type: 'alerts_grid';
      titre: string;
      items: { tag: string; titre?: string; texte: string }[];
      note?: string;
    }
  | {
      type: 'summary_deck';
      titre: string;
      items: { tag: string; texte: string }[];
      note?: string;
    }
  | {
      type: 'cta_browser';
      badgeCard?: string;
      url: string;
      titre: string;
      cartes: { badge: string; titre: string; detail: string }[];
      bouton: string;
      note?: string;
    };

export type SceneAvatar = {
  id: string;
  mode: 'split_top_bottom' | 'avatar_full' | 'avatar_split' | 'slide_only';
  badge?: string;
  titre: string;
  voix: string;
  duree: number;
  audioFile?: string | null;
  sfxFile?: string | null;
  cues?: Cue[];
  avatarVideo?: string | null;
  avatarFramesDir?: string | null;
  avatarFrameCount?: number | null;
  mots?: Mot[];
  contenu?: ContenuSplit | null;
};

export type PlanAvatar = {
  id: string;
  slug?: string;
  numero?: number;
  titreCours: string;
  bandeau: string;
  presentateur: { nom: string; role: string };
  avatarImage: string;
  scenes: SceneAvatar[];
};

export type AvatarProps = { id: string; plan: PlanAvatar | null };

const RESPIRATION = 0.5;
const QUEUE_FIN = 1.0;

const HAUT_H = 564;
const BAS_H = 1080 - HAUT_H;

const PALETTE = {
  papier: '#F3F0E6',
  encre: '#0B1016',
  ardoise: '#334155',
  grisClair: '#94A3B8',
  teal: '#16B6A4',
  tealDoux: '#E0F7F4',
  tealFonce: '#0F766E',
  nuit: '#04070B',
  rouge: '#DC2626',
  rougeDoux: '#FEE2E2',
  ambre: '#D97706',
  ambreDoux: '#FEF3C7',
};

const framesScene = (s: SceneAvatar, isLast: boolean) =>
  Math.max(45, Math.ceil((s.duree + RESPIRATION + (isLast ? QUEUE_FIN : 0)) * FPS));

export const calculerAvatar: CalculateMetadataFunction<AvatarProps> = async ({ props }) => {
  const plan = (await (await fetch(staticFile(`avatar/${props.id}/plan.json`))).json()) as PlanAvatar;
  const total = plan.scenes.reduce((acc, s, idx) => acc + framesScene(s, idx === plan.scenes.length - 1), 0);
  return { durationInFrames: total, props: { ...props, plan } };
};

// ── Helpers synchronisation cues / animations ───────────────────────────────
function frameStep(cues: Cue[] | undefined, stepIdx: number, fallbackSec: number): number {
  const hit = cues?.find((c) => c.step === stepIdx);
  return Math.round((hit ? hit.t : fallbackSec) * FPS);
}

function frameLabel(cues: Cue[] | undefined, label: string, fallbackSec: number): number {
  const hit = cues?.find((c) => c.label === label);
  return Math.round((hit ? hit.t : fallbackSec) * FPS);
}

function Shockwave({ triggerFrame, color = PALETTE.teal, size = 140 }: { triggerFrame: number; color?: string; size?: number }) {
  const f = useCurrentFrame();
  const dt = f - triggerFrame;
  if (dt < 0 || dt > 18) return null;
  const p = dt / 18;
  const sc = interpolate(p, [0, 1], [0.4, 1.9]);
  const op = interpolate(p, [0, 0.25, 1], [0, 0.85, 0]);
  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        top: '50%',
        width: size,
        height: size,
        marginLeft: -size / 2,
        marginTop: -size / 2,
        borderRadius: '50%',
        border: `4px solid ${color}`,
        transform: `scale(${sc})`,
        opacity: op,
        pointerEvents: 'none',
      }}
    />
  );
}

// ── Normalisation phonétique des sous-titres ────────────────────────────────
const normClean = (s: string) => s.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
const suffixPunct = (s: string) => s.match(/[^\p{L}\p{N}]+$/u)?.[0] ?? '';

function normaliserMots(mots: Mot[]): Mot[] {
  const out: Mot[] = [];
  for (let i = 0; i < mots.length; i++) {
    const seq = (len: number) => (i + len <= mots.length ? mots.slice(i, i + len).map((x) => normClean(x.m)) : []);
    const s7Str = seq(7).join(' ');
    if (
      s7Str === 'a m f u m o a' ||
      s7Str === "l'a m f u m o a" ||
      s7Str === 'l’a m f u m o a' ||
      s7Str === 'la m f u m o a'
    ) {
      const pref = s7Str.startsWith('a ') ? '' : "l'";
      out.push({ m: `${pref}AMF-UMOA${suffixPunct(mots[i + 6].m)}`, a: mots[i].a, b: mots[i + 6].b });
      i += 6;
      continue;
    }
    const s3 = seq(3);
    if (s3.join(' ') === 's g i') {
      out.push({ m: `SGI${suffixPunct(mots[i + 2].m)}`, a: mots[i].a, b: mots[i + 2].b });
      i += 2;
      continue;
    }
    if (s3[0] === 'westbourse' && s3[1] === 'point' && s3[2] === 'com') {
      out.push({ m: `westbourse.com${suffixPunct(mots[i + 2].m)}`, a: mots[i].a, b: mots[i + 2].b });
      i += 2;
      continue;
    }
    const s2 = seq(2);
    if (s2.join(' ') === 'u moa' || s2.join(' ') === 'u m o a') {
      out.push({ m: `UEMOA${suffixPunct(mots[i + 1].m)}`, a: mots[i].a, b: mots[i + 1].b });
      i += 1;
      continue;
    }
    out.push(mots[i]);
  }
  return out;
}

const MOTS_ACCENT = new Set(['SGI', 'BRVM', 'AMF-UMOA', "L'AMF-UMOA", 'WESTBOURSE', 'WESTBOURSE.COM', 'LIMITÉ', 'MIEUX', 'FCFA', 'FRAIS', 'QUIZ', 'ERREUR', 'CONSEIL']);

function LogoEncre({ taille = 28 }: { taille?: number }) {
  return (
    <svg width={taille} height={taille * 0.78} viewBox="6 4 122 90" style={{ overflow: 'visible' }}>
      <path d="M16 24 L40 82 L58 48 L76 82" fill="none" stroke={PALETTE.encre} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M76 82 L100 33" fill="none" stroke={PALETTE.teal} strokeWidth={13} strokeLinecap="round" />
      <polygon points="110,12 117,40 86,28" fill={PALETTE.teal} />
    </svg>
  );
}

function CompteurPilule({ index, total, progress }: { index: number; total: number; progress: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: f, fps, config: { damping: 12, stiffness: 170 } });
  const r = 11;
  const circ = 2 * Math.PI * r;
  const targetRatio = Math.min(1, (index + Math.max(0.15, progress)) / total);
  const label = String(index + 1).padStart(2, '0');
  const totStr = String(total).padStart(2, '0');

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 11,
        background: '#FFFFFF',
        border: '1.5px solid rgba(11,16,22,0.10)',
        borderRadius: 999,
        padding: '7px 20px 7px 14px',
        boxShadow: '0 8px 24px rgba(11,16,22,0.10)',
        transform: `scale(${interpolate(pop, [0, 1], [0.85, 1])})`,
      }}
    >
      <svg width={28} height={28} viewBox="0 0 28 28" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={14} cy={14} r={r} fill="none" stroke="#E2E8F0" strokeWidth={3.5} />
        <circle cx={14} cy={14} r={r} fill="none" stroke={PALETTE.teal} strokeWidth={3.5} strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - targetRatio)} />
      </svg>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 5, fontFamily: MONO, fontSize: 20, overflow: 'hidden', height: 26 }}>
        <span style={{ fontWeight: 800, color: PALETTE.encre, display: 'inline-block', transform: `translateY(${interpolate(pop, [0, 1], [18, 0])}px)`, opacity: pop }}>
          {label}
        </span>
        <span style={{ fontWeight: 600, color: PALETTE.grisClair }}>/ {totStr}</span>
      </div>
    </div>
  );
}

function SousTitres({ mots, tSec, split, bas }: { mots: Mot[]; tSec: number; split?: boolean; bas?: boolean }) {
  const cleanMots = React.useMemo(() => normaliserMots(mots), [mots]);
  if (!cleanMots.length) return null;

  const chunks: Mot[][] = [];
  let cur: Mot[] = [];
  let chars = 0;
  const maxWords = split ? 3 : 6;
  const maxChars = split ? 22 : 34;

  for (const w of cleanMots) {
    if (cur.length > 0 && (cur.length >= maxWords || chars + w.m.length + 1 > maxChars)) {
      chunks.push(cur);
      cur = [];
      chars = 0;
    }
    cur.push(w);
    chars += w.m.length + 1;
  }
  if (cur.length) chunks.push(cur);

  const actif = chunks.find((c) => tSec >= c[0].a - 0.06 && tSec <= c[c.length - 1].b + 0.16);
  if (!actif) return null;

  if (split) {
    return (
      <div style={{ position: 'absolute', left: 0, right: 0, top: bas ? 936 : HAUT_H, transform: 'translateY(-50%)', display: 'flex', justifyContent: 'center', pointerEvents: 'none', zIndex: 35 }}>
        <div
          style={{
            background: '#0B1016',
            border: '2px solid rgba(255,255,255,0.20)',
            borderRadius: 14,
            padding: '10px 28px',
            boxShadow: '0 14px 34px rgba(0,0,0,0.52)',
            display: 'flex',
            alignItems: 'center',
            gap: 26,
          }}
        >
          {actif.map((w, idx) => {
            const isWord = tSec >= w.a - 0.03 && tSec <= w.b + 0.07;
            const bare = w.m.replace(/[^\p{L}\p{N}.-]/gu, '').toUpperCase();
            const isKey = MOTS_ACCENT.has(bare);
            return (
              <span
                key={`${idx}-${w.m}`}
                style={{
                  fontFamily: SANS,
                  fontSize: 36,
                  fontWeight: 800,
                  letterSpacing: '0.02em',
                  lineHeight: 1.08,
                  color: isWord ? (isKey ? '#2DD4BF' : '#FFFFFF') : '#8B94A5',
                  transform: isWord ? 'scale(1.04)' : 'scale(1)',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                }}
              >
                {w.m.toUpperCase()}
              </span>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div style={{ position: 'absolute', left: 0, right: 0, bottom: 42, display: 'flex', justifyContent: 'center', pointerEvents: 'none', padding: '0 80px' }}>
      <div style={{ background: 'rgba(10, 14, 22, 0.92)', border: '1.5px solid rgba(255,255,255,0.14)', borderRadius: 18, padding: '14px 28px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '10px 14px' }}>
        {actif.map((w, idx) => {
          const isWord = tSec >= w.a - 0.03 && tSec <= w.b + 0.06;
          return (
            <span key={`${idx}-${w.m}`} style={{ fontFamily: SANS, fontSize: 38, fontWeight: 800, color: isWord ? '#F3CF56' : C.blanc }}>
              {w.m}
            </span>
          );
        })}
      </div>
    </div>
  );
}

const FENETRE_STYLE: React.CSSProperties = {
  background: '#FFFFFF',
  borderRadius: 24,
  border: '2px solid rgba(11,16,22,0.09)',
  boxShadow: '0 24px 52px rgba(15,23,42,0.12), 0 6px 14px rgba(15,23,42,0.05)',
  boxSizing: 'border-box',
};

function ChromeMac({ url, badge }: { url: string; badge?: string }) {
  return (
    <div style={{ height: 44, borderBottom: '1.5px solid rgba(11,16,22,0.07)', padding: '0 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#FAF9F5', borderTopLeftRadius: 22, borderTopRightRadius: 22 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#F43F5E' }} />
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#F59E0B' }} />
        <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#10B981' }} />
      </div>
      <div style={{ fontFamily: MONO, fontSize: 14, fontWeight: 600, color: PALETTE.ardoise, background: '#EDE9DE', borderRadius: 999, padding: '4px 20px' }}>{url}</div>
      {badge ? (
        <span style={{ fontFamily: MONO, fontSize: 13, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, borderRadius: 999, padding: '4px 14px' }}>{badge}</span>
      ) : (
        <div style={{ width: 42 }} />
      )}
    </div>
  );
}

// ── 1. Scène 1 : browser_hero (clavier, onde de choc PRÊT, pilules XXL) ──────
function SceneBrowserHero({ c, cues }: { c: Extract<ContenuSplit, { type: 'browser_hero' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tReady = frameLabel(cues, 'ready', 2.1);
  const tC0 = frameStep(cues, 0, 3.8);
  const tC1 = frameStep(cues, 1, 5.6);
  const tC2 = frameStep(cues, 2, 7.4);
  const tBadge = frameLabel(cues, 'badge', 8.2);

  const barIn = spring({ frame: f, fps, config: { damping: 14, stiffness: 160 } });
  const winIn = spring({ frame: Math.max(0, f - 28), fps, config: { damping: 13, stiffness: 140 } });
  const readyPop = spring({ frame: Math.max(0, f - tReady), fps, config: { damping: 10, stiffness: 180 } });
  const badgeSlam = spring({ frame: Math.max(0, f - tBadge), fps, config: { damping: 11, stiffness: 170 } });

  const chars = Math.min(c.prompt.length, Math.floor(interpolate(f, [4, 34], [0, c.prompt.length], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  const loaded = f >= tReady;
  const spinDeg = (f * 14) % 360;
  const chipTimes = [tC0, tC1, tC2];

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <div
        style={{
          ...FENETRE_STYLE,
          width: 780,
          height: 60,
          borderRadius: 18,
          padding: '0 24px',
          display: 'flex',
          alignItems: 'center',
          gap: 16,
          transform: `translateY(${interpolate(barIn, [0, 1], [-22, 0])}px) scale(${interpolate(barIn, [0, 1], [0.92, 1])})`,
          opacity: barIn,
        }}
      >
        <div style={{ width: 32, height: 32, borderRadius: 9, background: PALETTE.encre, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Logo taille={20} />
        </div>
        <span style={{ fontFamily: SANS, fontSize: 27, fontWeight: 700, color: PALETTE.encre }}>
          {c.prompt.slice(0, chars)}
          <span style={{ display: 'inline-block', width: 3, height: 26, background: PALETTE.teal, marginLeft: 4, verticalAlign: 'middle', opacity: Math.floor(f / 9) % 2 === 0 ? 1 : 0 }} />
        </span>
      </div>

      <div
        style={{
          position: 'relative',
          width: 1180,
          transform: `translateY(${interpolate(winIn, [0, 1], [32, 0])}px) scale(${interpolate(winIn, [0, 1], [0.94, 1])})`,
          opacity: winIn,
        }}
      >
        <div style={{ ...FENETRE_STYLE, overflow: 'hidden' }}>
          <ChromeMac url={c.url} badge={c.badgeCard} />
          <div style={{ padding: '24px 38px 26px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 32 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontFamily: SERIF, fontSize: 48, fontWeight: 700, color: PALETTE.encre, lineHeight: 1.1 }}>{c.titre}</div>
              <div style={{ display: 'flex', gap: 14, marginTop: 20 }}>
                {c.chips.map((chip, idx) => {
                  const cp = spring({ frame: Math.max(0, f - chipTimes[idx]), fps, config: { damping: 11, stiffness: 175 } });
                  const active = f >= chipTimes[idx] && (idx === 2 || f < chipTimes[idx + 1]);
                  return (
                    <span
                      key={chip}
                      style={{
                        fontFamily: MONO,
                        fontSize: 20,
                        fontWeight: 800,
                        color: active ? '#FFFFFF' : PALETTE.encre,
                        background: active ? PALETTE.teal : '#F1EFE7',
                        border: `2px solid ${active ? PALETTE.tealFonce : 'rgba(11,16,22,0.10)'}`,
                        borderRadius: 999,
                        padding: '10px 22px',
                        transform: `translateY(${interpolate(cp, [0, 1], [18, 0])}px) scale(${active ? 1.07 : 1})`,
                        opacity: cp,
                      }}
                    >
                      {chip}
                    </span>
                  );
                })}
              </div>
            </div>

            <div
              style={{
                position: 'relative',
                width: 230,
                padding: '20px 18px',
                borderRadius: 18,
                background: loaded ? PALETTE.tealDoux : '#F8FAFC',
                border: `2.5px solid ${loaded ? PALETTE.teal : 'rgba(11,16,22,0.10)'}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                transform: `scale(${loaded ? interpolate(readyPop, [0, 1], [1.22, 1]) : 1})`,
              }}
            >
              <Shockwave triggerFrame={tReady} color={PALETTE.teal} size={170} />
              {loaded ? (
                <svg width={40} height={40} viewBox="0 0 32 32">
                  <circle cx={16} cy={16} r={14} fill={PALETTE.teal} />
                  <path d="M10 16.5 L14.2 20.5 L22.5 12" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <svg width={40} height={40} viewBox="0 0 32 32" style={{ transform: `rotate(${spinDeg}deg)` }}>
                  <circle cx={16} cy={16} r={12} fill="none" stroke="#CBD5E1" strokeWidth={3.5} />
                  <path d="M16 4 A12 12 0 0 1 28 16" fill="none" stroke={PALETTE.encre} strokeWidth={3.5} strokeLinecap="round" />
                </svg>
              )}
              <span style={{ fontFamily: MONO, fontSize: 16, fontWeight: 800, color: loaded ? PALETTE.tealFonce : PALETTE.ardoise }}>
                {loaded ? 'PRÊT !' : 'CHARGEMENT…'}
              </span>
            </div>
          </div>
        </div>

        <div
          style={{
            ...FENETRE_STYLE,
            position: 'absolute',
            right: 28,
            bottom: -42,
            padding: '10px 26px',
            borderRadius: 16,
            background: PALETTE.encre,
            border: '2px solid rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            transform: `scale(${interpolate(badgeSlam, [0, 1], [1.4, 1])})`,
            opacity: badgeSlam,
          }}
        >
          <span style={{ fontFamily: SANS, fontSize: 17, fontWeight: 700, color: '#CBD5E1' }}>{c.stat.label}</span>
          <span style={{ fontFamily: MONO, fontSize: 25, fontWeight: 800, color: '#2DD4BF' }}>{c.stat.valeur}</span>
        </div>
      </div>
    </div>
  );
}

// ── 2. Scène 2 : pipeline (comète + zoom spotlight + bandeau dynamique géant)
function ScenePipeline({ c, cues }: { c: Extract<ContenuSplit, { type: 'pipeline' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stepF = [
    frameStep(cues, 0, 3.2),
    frameStep(cues, 1, 5.2),
    frameStep(cues, 2, 7.0),
    frameStep(cues, 3, 8.4),
  ];

  let activeIdx = -1;
  for (let i = 0; i < 4; i++) if (f >= stepF[i]) activeIdx = i;

  const cometRatio =
    activeIdx < 0
      ? 0
      : Math.min(1, interpolate(f, [stepF[0], stepF[3]], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }));

  const activeStep = activeIdx >= 0 ? c.items[activeIdx] : null;
  const activeBannerSpring = activeIdx >= 0 ? spring({ frame: Math.max(0, f - stepF[activeIdx]), fps, config: { damping: 14, stiffness: 160 } }) : 0;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, maxWidth: 1640, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: '0 24px' }}>
        <div style={{ fontFamily: SERIF, fontSize: 42, fontWeight: 700, color: PALETTE.encre }}>{c.titre}</div>
        {c.sousTitre ? <div style={{ fontFamily: MONO, fontSize: 18, fontWeight: 700, color: PALETTE.tealFonce }}>{c.sousTitre}</div> : null}
      </div>

      <div style={{ position: 'relative', width: '100%' }}>
        <svg width="100%" height={16} viewBox="0 0 1200 16" style={{ position: 'absolute', top: 64, left: 0, pointerEvents: 'none' }}>
          <line x1={140} y1={8} x2={1060} y2={8} stroke="rgba(11,16,22,0.12)" strokeWidth={6} strokeLinecap="round" />
          <line x1={140} y1={8} x2={140 + 920 * cometRatio} y2={8} stroke={PALETTE.teal} strokeWidth={6} strokeLinecap="round" />
          {activeIdx >= 0 ? <circle cx={140 + 920 * cometRatio} cy={8} r={8} fill="#0F766E" /> : null}
        </svg>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 24, position: 'relative', zIndex: 2 }}>
          {c.items.map((et, idx) => {
            const enterP = spring({ frame: Math.max(0, f - idx * 7), fps, config: { damping: 14, stiffness: 140 } });
            const isActive = idx === activeIdx;
            const isDone = activeIdx > idx;
            const hitP = f >= stepF[idx] ? spring({ frame: f - stepF[idx], fps, config: { damping: 10, stiffness: 180 } }) : 0;
            const cardScale = isActive ? interpolate(hitP, [0, 1], [1.2, 1.09]) : 1;

            return (
              <div
                key={et.tag}
                style={{
                  ...FENETRE_STYLE,
                  position: 'relative',
                  padding: '24px 26px',
                  borderWidth: isActive ? 3 : 2,
                  borderColor: isActive ? PALETTE.teal : isDone ? 'rgba(22,182,164,0.45)' : 'rgba(11,16,22,0.08)',
                  background: isActive ? '#FFFFFF' : isDone ? '#F7FCFB' : '#FAF9F5',
                  opacity: activeIdx >= 0 && !isActive && !isDone ? 0.65 * enterP : enterP,
                  transform: `translateY(${interpolate(enterP, [0, 1], [24, 0])}px) scale(${cardScale})`,
                }}
              >
                <Shockwave triggerFrame={stepF[idx]} color={PALETTE.teal} size={150} />
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
                  <span style={{ fontFamily: MONO, fontSize: 32, fontWeight: 800, color: isActive ? PALETTE.teal : isDone ? PALETTE.tealFonce : PALETTE.grisClair }}>
                    {et.tag}
                  </span>
                  {isDone ? (
                    <span style={{ width: 32, height: 32, borderRadius: '50%', background: PALETTE.teal, color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontSize: 18, fontWeight: 800 }}>
                      ✓
                    </span>
                  ) : null}
                </div>
                <div style={{ fontFamily: SANS, fontSize: 28, fontWeight: 800, color: PALETTE.encre, lineHeight: 1.15 }}>
                  {et.titre ?? et.texte}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bandeau spotlight géant changeant en direct */}
      <div style={{ display: 'flex', justifyContent: 'center', minHeight: 62 }}>
        {activeStep ? (
          <div
            style={{
              background: PALETTE.encre,
              color: '#FFFFFF',
              borderRadius: 999,
              padding: '13px 34px',
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              boxShadow: '0 14px 30px rgba(11,16,22,0.22)',
              transform: `translateY(${interpolate(activeBannerSpring, [0, 1], [16, 0])}px)`,
              opacity: activeBannerSpring,
            }}
          >
            <span style={{ fontFamily: MONO, fontSize: 18, fontWeight: 800, color: '#2DD4BF' }}>ÉTAPE {activeStep.tag}</span>
            <span style={{ fontFamily: SANS, fontSize: 24, fontWeight: 700, color: '#FFFFFF' }}>{activeStep.texte}</span>
          </div>
        ) : (
          <div style={{ fontFamily: SANS, fontSize: 21, fontWeight: 600, color: PALETTE.ardoise, alignSelf: 'center' }}>{c.note}</div>
        )}
      </div>
    </div>
  );
}

// ── 3. Scène 3 : checklist_app (lignes géantes + bouclier radar AMF-UMOA) ────
function SceneChecklistApp({ c, cues }: { c: Extract<ContenuSplit, { type: 'checklist_app' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cardIn = spring({ frame: f, fps, config: { damping: 14, stiffness: 150 } });
  const stepF = [
    frameStep(cues, 0, 4.7),
    frameStep(cues, 1, 7.6),
    frameStep(cues, 2, 9.7),
    frameStep(cues, 3, 11.6),
  ];

  let checkedCount = 0;
  let activeIdx = -1;
  for (let i = 0; i < c.items.length; i++) {
    if (f >= stepF[i]) {
      checkedCount++;
      activeIdx = i;
    }
  }
  const rotDeg = (f * 1.4) % 360;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 38 }}>
      <div
        style={{
          ...FENETRE_STYLE,
          width: 1120,
          overflow: 'hidden',
          transform: `translateX(${interpolate(cardIn, [0, 1], [-28, 0])}px)`,
          opacity: cardIn,
        }}
      >
        <ChromeMac url={c.url} badge={c.badgeCard} />
        <div style={{ padding: '18px 28px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {c.items.map((it, idx) => {
            const rp = spring({ frame: Math.max(0, f - idx * 6), fps, config: { damping: 15, stiffness: 140 } });
            const isChecked = f >= stepF[idx];
            const isActive = idx === activeIdx;
            const hitScale = isActive ? spring({ frame: f - stepF[idx], fps, config: { damping: 11, stiffness: 180 } }) : 1;

            return (
              <div
                key={it.tag}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                  background: isActive ? '#ECFEFF' : isChecked ? '#F8FAFC' : '#FAF9F5',
                  border: `2px solid ${isActive ? PALETTE.teal : isChecked ? 'rgba(22,182,164,0.35)' : 'rgba(11,16,22,0.07)'}`,
                  borderRadius: 16,
                  padding: '13px 22px',
                  transform: `translateX(${interpolate(rp, [0, 1], [18, 0])}px) scale(${isActive ? interpolate(hitScale, [0, 1], [1.06, 1.03]) : 1})`,
                  opacity: rp,
                }}
              >
                <div style={{ width: 40, height: 40, borderRadius: 11, background: it.couleur ?? PALETTE.teal, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {isChecked ? (
                    <svg width={22} height={22} viewBox="0 0 20 20"><path d="M5 10.5L8.5 14L15.5 6.5" fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" /></svg>
                  ) : (
                    <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 800, color: '#FFFFFF' }}>{idx + 1}</span>
                  )}
                </div>
                <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 800, color: PALETTE.encre, width: 290, flexShrink: 0 }}>{it.tag}</span>
                <span style={{ fontFamily: SANS, fontSize: 24, fontWeight: 700, color: PALETTE.ardoise, flex: 1 }}>{it.texte}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bouclier radar animé AMF-UMOA + score 0/4 .. 4/4 */}
      <div
        style={{
          ...FENETRE_STYLE,
          width: 400,
          padding: '28px 26px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 12,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div style={{ position: 'relative', width: 116, height: 116, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width={116} height={116} viewBox="0 0 116 116" style={{ position: 'absolute', transform: `rotate(${rotDeg}deg)` }}>
            <circle cx={58} cy={58} r={52} fill="none" stroke={PALETTE.teal} strokeWidth={2.5} strokeDasharray="10 8" opacity={0.65} />
          </svg>
          <div style={{ width: 82, height: 82, borderRadius: 24, background: PALETTE.encre, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width={44} height={44} viewBox="0 0 24 24" fill="none">
              <path d="M12 3L4 6.5V12C4 16.8 7.4 21 12 22C16.6 21 20 16.8 20 12V6.5L12 3Z" stroke={PALETTE.teal} strokeWidth={2.2} fill="rgba(22,182,164,0.20)" />
              <path d="M8.5 12.2L10.8 14.5L15.5 9.5" stroke="#FFFFFF" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          {activeIdx >= 0 ? <Shockwave triggerFrame={stepF[activeIdx]} color={PALETTE.teal} size={130} /> : null}
        </div>
        <div style={{ fontFamily: MONO, fontSize: 44, fontWeight: 800, color: PALETTE.teal, lineHeight: 1 }}>
          {checkedCount} / {c.items.length}
        </div>
        {c.sceau ? (
          <>
        <div style={{ fontFamily: MONO, fontSize: 22, fontWeight: 800, color: PALETTE.encre }}>{c.sceau.titre}</div>
        <div style={{ fontFamily: MONO, fontSize: 15, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, borderRadius: 999, padding: '6px 16px' }}>
          {c.sceau.sousTitre}
        </div>
        <div style={{ fontFamily: MONO, fontSize: 15, fontWeight: 600, color: PALETTE.ardoise }}>{c.sceau.detail}</div>
          </>
        ) : null}
      </div>
    </div>
  );
}

// ── 4. Scène 4 : order_duel (vraies courbes boursières animées + cadenas) ───
function SceneOrderDuel({ c, cues }: { c: Extract<ContenuSplit, { type: 'order_duel' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tLim = frameLabel(cues, 'limit', 2.4);
  const tLock = frameLabel(cues, 'lock', 3.6);
  const tMieux = frameLabel(cues, 'mieux', 5.6);
  const tSpike = frameLabel(cues, 'spike', 6.5);

  const pG = spring({ frame: Math.max(0, f - 4), fps, config: { damping: 14, stiffness: 150 } });
  const pD = spring({ frame: Math.max(0, f - 16), fps, config: { damping: 14, stiffness: 150 } });

  const limDraw = interpolate(f, [Math.max(8, tLim - 15), tLock + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const mieuxDraw = interpolate(f, [Math.max(20, tMieux - 12), tSpike + 18], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  const locked = f >= tLock;
  const spiked = f >= tSpike;
  const shakeX = f >= tSpike && f <= tSpike + 10 ? Math.sin((f - tSpike) * 2.2) * (6 * (1 - (f - tSpike) / 10)) : 0;

  const prix = c.droite.prixFluctuants ?? ['10 000 F', '10 450 F', '10 950 F'];
  const idxPrix = f < tMieux ? 0 : f < tSpike ? 1 : 2;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16, maxWidth: 1580, margin: '0 auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 32 }}>
        {/* COURS LIMITÉ + courbe bloquée sous plafond */}
        <div
          style={{
            ...FENETRE_STYLE,
            position: 'relative',
            padding: '22px 28px',
            borderWidth: 3,
            borderColor: locked ? PALETTE.teal : 'rgba(22,182,164,0.35)',
            transform: `translateY(${interpolate(pG, [0, 1], [24, 0])}px) scale(${locked ? 1.02 : 1})`,
            opacity: pG,
          }}
        >
          <Shockwave triggerFrame={tLock} color={PALETTE.teal} size={180} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 800, color: '#FFFFFF', background: PALETTE.teal, borderRadius: 999, padding: '7px 18px' }}>
              {c.gauche.badge}
            </span>
            <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, borderRadius: 12, padding: '6px 16px' }}>
              {locked ? '🔒 ' : ''}
              {c.gauche.prixCible ?? 'MAX 10 000 F'}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 18 }}>
            <div>
              <div style={{ fontFamily: SERIF, fontSize: 36, fontWeight: 700, color: PALETTE.encre }}>{c.gauche.valeur}</div>
              <div style={{ fontFamily: SANS, fontSize: 22, fontWeight: 700, color: PALETTE.ardoise, marginTop: 4 }}>{c.gauche.detail}</div>
            </div>
            <svg width={240} height={88} viewBox="0 0 240 88">
              <line x1={6} y1={28} x2={234} y2={28} stroke={PALETTE.teal} strokeWidth={2.5} strokeDasharray="6 5" />
              <path
                d="M10 72 L65 54 L125 31 L180 30 L230 30"
                fill="none"
                stroke={PALETTE.tealFonce}
                strokeWidth={4.5}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - limDraw}
              />
            </svg>
          </div>
        </div>

        {/* AU MIEUX + courbe qui dérape à la hausse */}
        <div
          style={{
            ...FENETRE_STYLE,
            position: 'relative',
            padding: '22px 28px',
            borderWidth: 3,
            borderColor: spiked ? PALETTE.rouge : 'rgba(220,38,38,0.28)',
            transform: `translate(${shakeX}px, ${interpolate(pD, [0, 1], [24, 0])}px)`,
            opacity: pD,
          }}
        >
          <Shockwave triggerFrame={tSpike} color={PALETTE.rouge} size={180} />
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontFamily: MONO, fontSize: 17, fontWeight: 800, color: '#FFFFFF', background: PALETTE.encre, borderRadius: 999, padding: '7px 18px' }}>
              {c.droite.badge}
            </span>
            <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 800, color: PALETTE.rouge, background: PALETTE.rougeDoux, borderRadius: 12, padding: '6px 16px' }}>
              {spiked ? '▲ ' : ''}
              {prix[idxPrix]}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 18 }}>
            <div>
              <div style={{ fontFamily: SERIF, fontSize: 36, fontWeight: 700, color: PALETTE.encre }}>{c.droite.valeur}</div>
              <div style={{ fontFamily: SANS, fontSize: 22, fontWeight: 700, color: PALETTE.ardoise, marginTop: 4 }}>{c.droite.detail}</div>
            </div>
            <svg width={240} height={88} viewBox="0 0 240 88">
              <line x1={6} y1={62} x2={234} y2={62} stroke="#CBD5E1" strokeWidth={2} strokeDasharray="5 5" />
              <path
                d="M10 64 L75 56 L145 34 L228 10"
                fill="none"
                stroke={PALETTE.rouge}
                strokeWidth={4.5}
                strokeLinecap="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={1 - mieuxDraw}
              />
            </svg>
          </div>
        </div>
      </div>

      {c.conclusion ? (
        <div style={{ alignSelf: 'center', fontFamily: MONO, fontSize: 20, fontWeight: 800, color: '#FFFFFF', background: PALETTE.encre, borderRadius: 999, padding: '11px 30px', boxShadow: '0 10px 24px rgba(11,16,22,0.18)' }}>
          {c.conclusion}
        </div>
      ) : null}
    </div>
  );
}

// ── 5. Scène 5 : calculator_kpis (chiffres XXL animés + punch 202 000 F) ────
// Nombre au format français : autant de décimales que la cible, virgule décimale, espace insécable (milliers).
const decimalesDe = (n: number) => {
  const m = String(n).match(/\.(\d+)$/);
  return m ? m[1].length : 0;
};
const fmtNum = (n: number, decimales = 0) => {
  const [ent, dec] = n.toFixed(decimales).split('.');
  const milliers = ent.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return dec ? `${milliers},${dec}` : milliers;
};

function SceneCalculatorKpis({ c, cues }: { c: Extract<ContenuSplit, { type: 'calculator_kpis' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stepF = [
    frameStep(cues, 0, 1.4),
    frameStep(cues, 1, 3.8),
    frameStep(cues, 2, 5.4),
  ];
  const barP = spring({ frame: Math.max(0, f - stepF[1]), fps, config: { damping: 16, stiffness: 100 } });

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 18, maxWidth: 1580, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 700, color: PALETTE.encre }}>{c.titre}</div>
        {c.sousTitre ? <div style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: PALETTE.tealFonce }}>{c.sousTitre}</div> : null}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 26 }}>
        {c.items.map((it, idx) => {
          const p = spring({ frame: Math.max(0, f - Math.max(0, stepF[idx] - 10)), fps, config: { damping: 13, stiffness: 150 } });
          const countP = interpolate(f, [Math.max(4, stepF[idx] - 10), stepF[idx] + 10], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
          const val = fmtNum(it.cible * countP, decimalesDe(it.cible));
          const isTotal = idx === 2 && f >= stepF[2];
          const totalPop = isTotal ? spring({ frame: f - stepF[2], fps, config: { damping: 10, stiffness: 180 } }) : 1;

          return (
            <div
              key={it.label}
              style={{
                ...FENETRE_STYLE,
                position: 'relative',
                padding: '22px 26px',
                borderTop: `6px solid ${it.accent ?? PALETTE.teal}`,
                borderColor: isTotal ? PALETTE.teal : 'rgba(11,16,22,0.09)',
                transform: `translateY(${interpolate(p, [0, 1], [22, 0])}px) scale(${isTotal ? interpolate(totalPop, [0, 1], [1.14, 1.05]) : 1})`,
                opacity: p,
              }}
            >
              {idx === 2 ? <Shockwave triggerFrame={stepF[2]} color={PALETTE.teal} size={180} /> : null}
              <div style={{ fontFamily: MONO, fontSize: 50, fontWeight: 800, color: it.accent ?? PALETTE.encre, lineHeight: 1.05 }}>
                {it.prefixe ?? ''}
                {val}
                {it.suffixe ?? ''}
              </div>
              <div style={{ fontFamily: SANS, fontSize: 25, fontWeight: 800, color: PALETTE.encre, marginTop: 10 }}>{it.label}</div>
              {it.detail ? <div style={{ fontFamily: SANS, fontSize: 19, fontWeight: 600, color: PALETTE.ardoise, marginTop: 4 }}>{it.detail}</div> : null}
            </div>
          );
        })}
      </div>

      {c.pctTitres != null && c.pctFrais != null ? (
      <div style={{ ...FENETRE_STYLE, padding: '14px 26px', borderRadius: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontFamily: MONO, fontSize: 17, fontWeight: 800 }}>
          <span style={{ color: PALETTE.tealFonce }}>Titres : {c.pctTitres} %</span>
          <span style={{ color: PALETTE.ambre }}>Frais SGI + marché : ~{c.pctFrais} %</span>
        </div>
        <div style={{ height: 14, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden', display: 'flex' }}>
          <div style={{ height: '100%', width: `${(c.pctTitres ?? 0) * barP}%`, background: PALETTE.teal }} />
          <div style={{ height: '100%', width: `${Math.max(3, c.pctFrais ?? 0) * barP}%`, background: '#F59E0B' }} />
        </div>
      </div>
      ) : null}
    </div>
  );
}

// ── 6. Scène 6 : alerts_grid (3 énormes cartes avec impact + vibration) ─────
function SceneAlertsGrid({ c, cues }: { c: Extract<ContenuSplit, { type: 'alerts_grid' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stepF = [
    frameStep(cues, 0, 2.5),
    frameStep(cues, 1, 5.1),
    frameStep(cues, 2, 7.6),
  ];
  const tRule = frameLabel(cues, 'rule', 8.6);
  const ruleIn = spring({ frame: Math.max(0, f - tRule), fps, config: { damping: 12, stiffness: 170 } });

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 22, maxWidth: 1620, margin: '0 auto' }}>
      <div style={{ fontFamily: SERIF, fontSize: 42, fontWeight: 700, color: PALETTE.encre, textAlign: 'center' }}>{c.titre}</div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 26 }}>
        {c.items.map((pt, idx) => {
          const hit = f >= stepF[idx];
          const p = spring({ frame: Math.max(0, f - stepF[idx]), fps, config: { damping: 11, stiffness: 185 } });
          const shake = hit && f <= stepF[idx] + 9 ? Math.sin((f - stepF[idx]) * 2.4) * (7 * (1 - (f - stepF[idx]) / 9)) : 0;

          return (
            <div
              key={pt.tag}
              style={{
                ...FENETRE_STYLE,
                position: 'relative',
                padding: '26px 28px',
                borderWidth: 3,
                borderColor: hit ? PALETTE.rouge : 'rgba(11,16,22,0.08)',
                transform: `translateX(${shake}px) scale(${hit ? interpolate(p, [0, 1], [1.22, 1]) : 0.92})`,
                opacity: hit ? 1 : 0.28,
              }}
            >
              <Shockwave triggerFrame={stepF[idx]} color={PALETTE.rouge} size={150} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <span style={{ fontFamily: MONO, fontSize: 16, fontWeight: 800, color: PALETTE.rouge, background: PALETTE.rougeDoux, borderRadius: 999, padding: '6px 14px' }}>
                  {pt.tag}
                </span>
                <div style={{ width: 40, height: 40, borderRadius: '50%', background: hit ? PALETTE.rouge : '#E2E8F0', color: '#FFFFFF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, fontSize: 20, fontWeight: 800 }}>
                  ✕
                </div>
              </div>
              <div style={{ fontFamily: SERIF, fontSize: 32, fontWeight: 700, color: PALETTE.encre, lineHeight: 1.15 }}>{pt.titre ?? pt.texte}</div>
              <div style={{ fontFamily: SANS, fontSize: 22, fontWeight: 600, color: PALETTE.ardoise, marginTop: 8 }}>{pt.texte}</div>
            </div>
          );
        })}
      </div>

      {c.note ? (
        <div style={{ alignSelf: 'center', fontFamily: MONO, fontSize: 20, fontWeight: 800, color: '#FFFFFF', background: PALETTE.encre, borderRadius: 999, padding: '12px 34px', transform: `scale(${interpolate(ruleIn, [0, 1], [1.25, 1])})`, opacity: ruleIn }}>
          {c.note}
        </div>
      ) : null}
    </div>
  );
}

// ── 7. Scène 7 : summary_deck (jauge géante par paliers + tampons verts) ────
function SceneSummaryDeck({ c, cues }: { c: Extract<ContenuSplit, { type: 'summary_deck' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const stepF = [
    frameStep(cues, 0, 2.2),
    frameStep(cues, 1, 4.9),
    frameStep(cues, 2, 7.5),
    frameStep(cues, 3, 9.7),
  ];

  let pct = 0;
  for (let i = 0; i < 4; i++) if (f >= stepF[i]) pct += 25;

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14, maxWidth: 1480, margin: '0 auto' }}>
      <div style={{ ...FENETRE_STYLE, padding: '24px 32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontFamily: SERIF, fontSize: 38, fontWeight: 700, color: PALETTE.encre }}>{c.titre}</div>
          <span style={{ fontFamily: MONO, fontSize: 22, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, borderRadius: 999, padding: '6px 18px' }}>
            {pct} % VALIDÉ
          </span>
        </div>
        <div style={{ height: 10, borderRadius: 999, background: '#E2E8F0', overflow: 'hidden', marginBottom: 18 }}>
          <div style={{ height: '100%', width: `${pct}%`, background: PALETTE.teal, borderRadius: 999 }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          {c.items.map((it, idx) => {
            const stamped = f >= stepF[idx];
            const p = spring({ frame: Math.max(0, f - stepF[idx]), fps, config: { damping: 11, stiffness: 180 } });
            return (
              <div
                key={it.tag}
                style={{
                  position: 'relative',
                  background: stamped ? '#F0FDFA' : '#FAF9F5',
                  border: `2px solid ${stamped ? PALETTE.teal : 'rgba(11,16,22,0.08)'}`,
                  borderRadius: 16,
                  padding: '16px 22px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 16,
                  transform: `scale(${stamped ? interpolate(p, [0, 1], [1.08, 1]) : 0.96})`,
                  opacity: stamped ? 1 : 0.45,
                }}
              >
                <Shockwave triggerFrame={stepF[idx]} color={PALETTE.teal} size={120} />
                <span style={{ fontFamily: MONO, fontSize: 16, fontWeight: 800, color: '#FFFFFF', background: stamped ? PALETTE.teal : PALETTE.ardoise, borderRadius: 999, padding: '7px 14px', flexShrink: 0 }}>
                  {it.tag}
                </span>
                <span style={{ fontFamily: SANS, fontSize: 22, fontWeight: 700, color: PALETTE.encre }}>{it.texte}</span>
              </div>
            );
          })}
        </div>
      </div>
      {c.note ? <div style={{ textAlign: 'center', fontFamily: SANS, fontSize: 17, fontWeight: 600, color: PALETTE.ardoise }}>{c.note}</div> : null}
    </div>
  );
}

// ── 8. Scène 8 : cta_browser (hover cartes + curseur traversant + clic onde)
function SceneCtaBrowser({ c, cues }: { c: Extract<ContenuSplit, { type: 'cta_browser' }>; cues?: Cue[] }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t0 = frameStep(cues, 0, 3.2);
  const t1 = frameStep(cues, 1, 5.2);
  const tClick = frameLabel(cues, 'cta', 7.2);

  const cardIn = spring({ frame: f, fps, config: { damping: 14, stiffness: 150 } });
  const cursorGlide = spring({ frame: Math.max(0, f - Math.max(30, tClick - 32)), fps, config: { damping: 14, stiffness: 110 } });
  const pressed = f >= tClick && f <= tClick + 10;
  const clicked = f >= tClick;

  const cursorX = interpolate(cursorGlide, [0, 1], [260, 22]);
  const cursorY = interpolate(cursorGlide, [0, 1], [150, 14]);
  const cardTimes = [t0, t1];

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14 }}>
      <div style={{ ...FENETRE_STYLE, width: 1240, overflow: 'hidden', transform: `translateY(${interpolate(cardIn, [0, 1], [24, 0])}px)`, opacity: cardIn }}>
        <ChromeMac url={c.url} badge={c.badgeCard ?? 'LEÇON 6 · PRATIQUE'} />
        <div style={{ padding: '24px 36px 28px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontFamily: SERIF, fontSize: 40, fontWeight: 700, color: PALETTE.encre }}>{c.titre}</div>
            <div style={{ position: 'relative' }}>
              <Shockwave triggerFrame={tClick} color={PALETTE.teal} size={170} />
              <div
                style={{
                  fontFamily: SANS,
                  fontSize: 22,
                  fontWeight: 800,
                  color: '#FFFFFF',
                  background: pressed || clicked ? PALETTE.tealFonce : PALETTE.encre,
                  borderRadius: 999,
                  padding: '14px 30px',
                  boxShadow: '0 12px 26px rgba(11,16,22,0.22)',
                  transform: `scale(${pressed ? 0.92 : clicked ? 1.04 : 1})`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <span style={{ width: 11, height: 11, borderRadius: '50%', background: '#2DD4BF' }} />
                {c.bouton}
              </div>
              <svg width={32} height={32} viewBox="0 0 24 24" style={{ position: 'absolute', right: 10, bottom: -10, transform: `translate(${cursorX}px, ${cursorY}px)`, opacity: f >= Math.max(24, tClick - 36) ? 1 : 0, pointerEvents: 'none' }}>
                <path d="M5 3L19 12L12 14L9 20L5 3Z" fill="#FFFFFF" stroke={PALETTE.encre} strokeWidth={2.2} strokeLinejoin="round" />
              </svg>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 22 }}>
            {c.cartes.map((card, idx) => {
              const active = f >= cardTimes[idx] && f < tClick;
              const pop = spring({ frame: Math.max(0, f - cardTimes[idx]), fps, config: { damping: 12, stiffness: 170 } });
              return (
                <div
                  key={card.titre}
                  style={{
                    position: 'relative',
                    background: active ? '#F0FDFA' : '#FAF9F5',
                    border: `2.5px solid ${active ? PALETTE.teal : 'rgba(11,16,22,0.09)'}`,
                    borderRadius: 18,
                    padding: '20px 26px',
                    transform: `translateY(${active ? -6 : 0}px) scale(${active ? interpolate(pop, [0, 1], [1.06, 1.02]) : 1})`,
                  }}
                >
                  <Shockwave triggerFrame={cardTimes[idx]} color={PALETTE.teal} size={130} />
                  <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, borderRadius: 999, padding: '5px 12px' }}>
                    {card.badge}
                  </span>
                  <div style={{ fontFamily: SANS, fontSize: 27, fontWeight: 800, color: PALETTE.encre, marginTop: 10 }}>{card.titre}</div>
                  <div style={{ fontFamily: SANS, fontSize: 20, fontWeight: 600, color: PALETTE.ardoise, marginTop: 4 }}>{card.detail}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      {c.note ? <div style={{ fontFamily: SANS, fontSize: 17, fontWeight: 600, color: PALETTE.ardoise }}>{c.note}</div> : null}
    </div>
  );
}

// ── Portrait fixe : pastille ronde d'Amina, coin bas droit (contenu plein cadre) ──
function PastilleAmina({ scene, avatarImage, nom }: { scene: SceneAvatar; avatarImage: string; nom: string }) {
  const f = useCurrentFrame();
  const tS = f / FPS;
  const parle = (scene.mots ?? []).some((w) => tS >= w.a - 0.04 && tS <= w.b + 0.14);
  const prog = Math.min(1, tS / Math.max(1, scene.duree));
  const respire = 1 + Math.sin(f * 0.06) * 0.006;
  const D = 240;
  const FX = 478;
  const FY = 150;
  const S = 1.2 * (1 + prog * 0.04) * respire;
  const amp = parle ? 0.55 + 0.45 * Math.abs(Math.sin(f * 0.22)) : 0;
  const prenom = nom.split('·')[0].trim();
  return (
    <>
      <div style={{ position: 'absolute', right: 64, bottom: 76, width: D, height: D, zIndex: 30 }}>
        <div
          style={{
            position: 'absolute',
            inset: -(10 + amp * 9),
            borderRadius: '50%',
            border: `${3 + amp * 3}px solid rgba(22,182,164,${0.25 + amp * 0.5})`,
            opacity: parle ? 1 : 0,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            overflow: 'hidden',
            border: `${parle ? 6 : 4}px solid ${PALETTE.teal}`,
            boxSizing: 'border-box',
            boxShadow: '0 14px 34px rgba(11,16,22,0.28)',
            background: PALETTE.nuit,
          }}
        >
          <div style={{ position: 'absolute', left: D / 2 - FX, top: D / 2 - FY, width: 920, height: 516, transform: `scale(${S})`, transformOrigin: `${FX}px ${FY}px` }}>
            <Img src={staticFile(avatarImage)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 35%' }} />
          </div>
        </div>
      </div>
      <div style={{ position: 'absolute', right: 64, bottom: 34, width: D, textAlign: 'center', fontFamily: SANS, fontSize: 18, fontWeight: 800, color: PALETTE.encre, zIndex: 30 }}>{prenom} · Journaliste</div>
    </>
  );
}

// ── Moitié basse studio sans couture pour `split_top_bottom` ─────────────────
function BasAvatar({ scene, avatarImage, nom, role, badge, isSpeaking }: { scene: SceneAvatar; avatarImage: string; nom: string; role: string; badge?: string | null; isSpeaking: boolean }) {
  const f = useCurrentFrame();
  // Portrait fixe (aucun clip animé pour cette scène) : poussée lente + parallaxe, respiration
  // légère, et indicateur de voix piloté par l'alignement mot à mot (aucun mouvement de lèvres).
  const portraitFixe = !scene.avatarFramesDir;
  const tS = f / FPS;
  const parle = portraitFixe
    ? (scene.mots ?? []).some((w) => tS >= w.a - 0.04 && tS <= w.b + 0.14)
    : isSpeaking;
  const dureeSc = Math.max(1, scene.duree);
  const prog = Math.min(1, tS / dureeSc);
  const sens = Array.from(scene.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 2 === 0 ? 1 : -1;
  const pousse = 1.03 + prog * 0.05;
  const derive = sens * (prog - 0.5) * 22;
  const respire = 1 + Math.sin(f * 0.06) * 0.006;
  const lueur = parle ? 0.55 + 0.25 * Math.abs(Math.sin(f * 0.22)) : 0;
  const frameNum = Math.min(scene.avatarFrameCount ?? 1, Math.max(1, f + 1));
  const frameSrc = scene.avatarFramesDir && scene.avatarFrameCount ? staticFile(`${scene.avatarFramesDir}/${String(frameNum).padStart(4, '0')}.jpg`) : staticFile(avatarImage);

  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: HAUT_H, height: BAS_H, background: PALETTE.nuit, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 920, transform: 'translateX(-50%)', overflow: 'hidden' }}>
        <Img
          src={frameSrc}
          style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 35%', transform: scene.avatarFramesDir ? undefined : `translateX(${derive}px) scale(${pousse * respire})`, transformOrigin: '50% 38%' }}
        />
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 190, background: `linear-gradient(to right, ${PALETTE.nuit} 10%, transparent 100%)` }} />
        <div style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 190, background: `linear-gradient(to left, ${PALETTE.nuit} 10%, transparent 100%)` }} />
      </div>

      <div style={{ position: 'absolute', left: 52, bottom: 30, display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 999, padding: '5px 14px', alignSelf: 'flex-start' }}>
          <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16B6A4', boxShadow: portraitFixe && parle ? `0 0 0 4px rgba(22,182,164,${lueur * 0.5}), 0 0 14px 4px rgba(22,182,164,${lueur})` : undefined }} />
          <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 700, letterSpacing: '0.1em', color: '#E2E8F0' }}>STUDIO WESTBOURSE</span>
        </div>
        <div style={{ fontFamily: SANS, fontSize: 22, fontWeight: 800, color: '#FFFFFF' }}>{nom}</div>
        <div style={{ fontFamily: MONO, fontSize: 13, color: '#56D7FD', letterSpacing: '0.06em' }}>{role}</div>
      </div>

      <div style={{ position: 'absolute', right: 52, bottom: 30, display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 5, height: 26 }}>
          {[0.4, 0.85, 0.65, 1.0, 0.55].map((amp, i) => {
            const h = (portraitFixe ? parle : isSpeaking) ? 8 + Math.abs(Math.sin(f * 0.28 + i * 1.3)) * 18 * amp : 6;
            return <span key={i} style={{ width: 4, height: h, borderRadius: 4, background: PALETTE.teal }} />;
          })}
        </div>
        {badge ? <div style={{ fontFamily: MONO, fontSize: 13, fontWeight: 700, letterSpacing: '0.1em', color: '#94A3B8' }}>{badge}</div> : null}
      </div>
    </div>
  );
}

// ── Routeur de contenu animé ────────────────────────────────────────────────
function ContenuHaut({ scene }: { scene: SceneAvatar }) {
  const c = scene.contenu;
  if (!c) return null;
  switch (c.type) {
    case 'browser_hero':
      return <SceneBrowserHero c={c} cues={scene.cues} />;
    case 'pipeline':
      return <ScenePipeline c={c} cues={scene.cues} />;
    case 'checklist_app':
      return <SceneChecklistApp c={c} cues={scene.cues} />;
    case 'order_duel':
      return <SceneOrderDuel c={c} cues={scene.cues} />;
    case 'calculator_kpis':
      return <SceneCalculatorKpis c={c} cues={scene.cues} />;
    case 'alerts_grid':
      return <SceneAlertsGrid c={c} cues={scene.cues} />;
    case 'summary_deck':
      return <SceneSummaryDeck c={c} cues={scene.cues} />;
    case 'cta_browser':
      return <SceneCtaBrowser c={c} cues={scene.cues} />;
    default:
      return null;
  }
}

// ── Scène individuelle + RGB Chromatic Glitch Transition ────────────────────
function SceneBloc({ scene, plan, sceneIdx, totalScenes }: { scene: SceneAvatar; plan: PlanAvatar; sceneIdx: number; totalScenes: number }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tSec = f / fps;
  const isSpeaking = tSec <= scene.duree;
  const fixe = !scene.avatarFramesDir;
  // Scène de suite (contenu identique à la précédente) : état final d'emblée, sans animation d'entrée.
  const precedente = sceneIdx > 0 ? plan.scenes[sceneIdx - 1] : null;
  const suite = !!precedente && !!scene.contenu && JSON.stringify(precedente.contenu) === JSON.stringify(scene.contenu);
  const progress = Math.min(1, tSec / Math.max(1, scene.duree));

  // Transition RGB Chromatic Split Glitch sur les 6 premières frames (scènes 2..8)
  const isGlitch = sceneIdx > 0 && f < 6 && !suite;
  const glitchOff = isGlitch ? (6 - f) * 4.5 : 0;
  const entryPunch = sceneIdx > 0 && f < 7 && !suite ? interpolate(f, [0, 6], [1.045, 1]) : 1;

  return (
    <AbsoluteFill style={{ background: PALETTE.nuit }}>
      {scene.audioFile ? <Audio src={staticFile(scene.audioFile)} volume={1.0} /> : null}
      {scene.sfxFile ? <Audio src={staticFile(scene.sfxFile)} volume={0.92} /> : null}

      {/* Moitié haute papier crème */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: fixe ? 1080 : HAUT_H, background: PALETTE.papier, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 78% 72% at 50% 42%, rgba(255,255,255,0.92) 0%, transparent 76%)' }} />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundImage: 'radial-gradient(rgba(11,16,22,0.06) 1.3px, transparent 1.3px)',
            backgroundSize: '32px 32px',
            backgroundPosition: `0 ${-f * 0.25}px`,
          }}
        />

        {/* En-tête haut */}
        <div style={{ position: 'relative', height: 64, padding: '12px 52px 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', zIndex: 5 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: 420 }}>
            <LogoEncre taille={28} />
            <span style={{ fontFamily: MONO, fontSize: 15, fontWeight: 700, letterSpacing: '0.14em', color: PALETTE.encre }}>{plan.bandeau}</span>
          </div>

          <CompteurPilule index={sceneIdx} total={totalScenes} progress={progress} />

          <div style={{ width: 420, display: 'flex', justifyContent: 'flex-end' }}>
            {scene.badge ? (
              <span style={{ fontFamily: MONO, fontSize: 14, fontWeight: 800, color: PALETTE.tealFonce, background: PALETTE.tealDoux, border: '1.5px solid rgba(22,182,164,0.30)', borderRadius: 999, padding: '6px 16px' }}>
                {scene.badge}
              </span>
            ) : null}
          </div>
        </div>

        {/* Contenu principal avec punch d'entrée */}
        <div style={{ position: 'relative', height: fixe ? 690 : HAUT_H - 76, padding: '4px 56px 18px', zIndex: 4, boxSizing: 'border-box', transform: fixe ? `scale(${entryPunch * 1.1})` : `scale(${entryPunch})`, transformOrigin: fixe ? '50% 0%' : undefined }}>
          {suite ? (
            <Sequence from={-3000} layout="none">
              <ContenuHaut scene={scene} />
            </Sequence>
          ) : (
            <ContenuHaut scene={scene} />
          )}
        </div>

        {/* Tranches RGB Chromatic Split Glitch à l'ouverture de la scène */}
        {isGlitch ? (
          <>
            <div style={{ position: 'absolute', top: 68, left: glitchOff, right: -glitchOff, height: 155, borderTop: '3px solid rgba(0,240,255,0.75)', borderBottom: '3px solid rgba(255,42,95,0.75)', background: 'rgba(0,240,255,0.08)', zIndex: 25, pointerEvents: 'none' }} />
            <div style={{ position: 'absolute', top: 270, left: -glitchOff * 1.2, right: glitchOff * 1.2, height: 135, borderTop: '3px solid rgba(255,42,95,0.75)', background: 'rgba(255,42,95,0.08)', zIndex: 25, pointerEvents: 'none' }} />
          </>
        ) : null}
      </div>

      {/* Moitié basse studio sans couture */}
      {fixe ? <PastilleAmina scene={scene} avatarImage={plan.avatarImage} nom={plan.presentateur.nom} /> : <BasAvatar scene={scene} avatarImage={plan.avatarImage} nom={plan.presentateur.nom} role={plan.presentateur.role} badge={scene.badge} isSpeaking={isSpeaking} />}

      {/* Coupure blanche + scanline glitch */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: HAUT_H - 1.5,
          display: fixe ? 'none' : undefined,
          height: isGlitch ? 6 : 3,
          background: isGlitch ? '#2DD4BF' : 'linear-gradient(90deg, rgba(255,255,255,0.35) 0%, #FFFFFF 18%, #FFFFFF 82%, rgba(255,255,255,0.35) 100%)',
          boxShadow: '0 2px 10px rgba(0,0,0,0.32)',
          zIndex: 28,
        }}
      />

      <SousTitres mots={scene.mots ?? []} tSec={tSec} split bas={fixe} />
    </AbsoluteFill>
  );
}

export default function AcademyAvatar({ plan }: AvatarProps) {
  if (!plan) return null;
  let cur = 0;
  return (
    <AbsoluteFill style={{ background: '#04070B', overflow: 'hidden' }}>
      {plan.scenes.map((scene, idx) => {
        const dur = framesScene(scene, idx === plan.scenes.length - 1);
        const from = cur;
        cur += dur;
        return (
          <Sequence key={scene.id} from={from} durationInFrames={dur}>
            <SceneBloc scene={scene} plan={plan} sceneIdx={idx} totalScenes={plan.scenes.length} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
}
