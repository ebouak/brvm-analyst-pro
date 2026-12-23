/**
 * Composition Remotion du parcours en quatre niveaux (/formations).
 *
 * Lue par <Player> (ParcoursDefilant) et pilotée par le DÉFILEMENT : chaque
 * image correspond à une position de lecture, rien ne joue tout seul.
 *
 * Règles :
 *  - schémas, pas de données : aucune valeur financière n'est dessinée. Le
 *    graphique du niveau 3 est un tracé de démonstration, et il le dit ;
 *  - couleurs = jetons du site (`--color-*`), donc juste en clair comme en
 *    sombre ;
 *  - `compact` (lecteur étroit, mobile) : textes plus grands, libellés
 *    secondaires masqués, pour rester lisible une fois l'image réduite.
 */
import type { ReactNode } from 'react';
import { AbsoluteFill, Easing, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import { Award, Briefcase, Check, FileText, Landmark, ShieldCheck, User, type LucideIcon } from 'lucide-react';
import { ETAPES_PARCOURS, IMAGES_PAR_SCENE, SEUIL_EXAMEN_POURCENT } from '@/lib/formations/parcoursNiveaux';

export const LARGEUR_PARCOURS = 960;
export const HAUTEUR_PARCOURS = 800;

export interface PropsParcours {
  compact: boolean;
  // Remotion exige un objet indexable pour les props d'entrée.
  [cle: string]: unknown;
}

const C = (jeton: string, alpha = 1) => `rgb(var(--color-${jeton}) / ${alpha})`;
const SORTIE = Easing.bezier(0.16, 1, 0.3, 1);
const REBOND = Easing.bezier(0.34, 1.4, 0.64, 1);

/** 0 → 1 entre deux images, adouci, borné. */
const entre = (f: number, debut: number, fin: number) =>
  interpolate(f, [debut, fin], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: SORTIE });

/** Apparition avec un léger dépassement (peut excéder 1 un instant). */
const pop = (f: number, debut: number) =>
  interpolate(f, [debut, debut + 14], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: REBOND });

/** Taille de texte : agrandie en mode compact. */
const taille = (n: number, compact: boolean) => (compact ? Math.round(n * 1.42) : n);

// ── Habillage commun ───────────────────────────────────────────────────────

function Fond() {
  const masque = 'radial-gradient(90% 80% at 50% 45%, black 30%, transparent 85%)';
  return (
    <AbsoluteFill
      style={{
        background: `radial-gradient(110% 70% at 85% 0%, ${C('accent', 0.13)}, transparent 62%), radial-gradient(80% 60% at 0% 100%, ${C('purple', 0.08)}, transparent 70%), ${C('surface')}`,
      }}
    >
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${C('border', 0.45)} 1px, transparent 1px), linear-gradient(90deg, ${C('border', 0.45)} 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
          maskImage: masque,
          WebkitMaskImage: masque,
        }}
      />
    </AbsoluteFill>
  );
}

/** Quatre segments en haut à droite : où en est le parcours. */
function Progression() {
  const f = useCurrentFrame();
  return (
    <div style={{ position: 'absolute', top: 60, right: 56, display: 'flex', gap: 8 }}>
      {ETAPES_PARCOURS.map((e, i) => {
        const p = entre(f, i * IMAGES_PAR_SCENE + 4, (i + 1) * IMAGES_PAR_SCENE - 18);
        return (
          <div key={e.cle} style={{ width: 52, height: 6, borderRadius: 3, background: C('border-strong', 0.8), overflow: 'hidden' }}>
            <div style={{ width: `${p * 100}%`, height: '100%', background: C('accent') }} />
          </div>
        );
      })}
    </div>
  );
}

function Entete({ index, titre, compact }: { index: number; titre: string; compact: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: f - 2, fps, config: { damping: 200 } });
  return (
    // En compact, le titre grandit moins que le reste : il doit tenir au-dessus
    // des schémas, qui commencent vers y = 140.
    <div style={{ position: 'absolute', top: compact ? 34 : 44, left: 56, opacity: p, transform: `translateY(${(1 - p) * 12}px)` }}>
      <div style={{ color: C('accent-ink'), fontSize: compact ? 26 : 22, fontWeight: 600 }}>Niveau {index + 1}</div>
      <div className="font-display" style={{ color: C('ivory'), fontSize: compact ? 46 : 42, lineHeight: 1.1, marginTop: 4 }}>
        {titre}
      </div>
    </div>
  );
}

/** Fondu enchaîné entre scènes (aucun au tout début ni à la toute fin). */
function Plan({ index, children }: { index: number; children: ReactNode }) {
  const f = useCurrentFrame();
  const dernier = index === ETAPES_PARCOURS.length - 1;
  const arrivee = index === 0 ? 1 : entre(f, 0, 12);
  const depart = dernier ? 0 : entre(f, IMAGES_PAR_SCENE - 12, IMAGES_PAR_SCENE);
  return (
    <AbsoluteFill style={{ opacity: Math.min(arrivee, 1 - depart), transform: `translateY(${(1 - arrivee) * 18 - depart * 18}px)` }}>
      {children}
    </AbsoluteFill>
  );
}

function Pastille({ icone: Icone, actif }: { icone: LucideIcon; actif: number }) {
  return (
    <div
      style={{
        width: 104,
        height: 104,
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: C('elevated'),
        border: `2px solid ${C('accent', 0.25 + actif * 0.75)}`,
        boxShadow: `0 0 ${18 + actif * 34}px ${C('accent', 0.08 + actif * 0.32)}`,
        color: actif > 0.5 ? C('accent-ink') : C('ivory', 0.85),
      }}
    >
      <Icone size={44} strokeWidth={1.6} aria-hidden />
    </div>
  );
}

// ── Niveau 1 : le chemin d'un ordre ────────────────────────────────────────

const ACTEURS: { nom: string; role: string; icone: LucideIcon }[] = [
  { nom: 'Vous', role: 'vous décidez', icone: User },
  { nom: 'SGI', role: 'transmet l’ordre', icone: Briefcase },
  { nom: 'BRVM', role: 'confronte les ordres', icone: Landmark },
  { nom: 'DC/BR', role: 'règle et livre', icone: ShieldCheck },
];

function SceneOrdre({ compact }: { compact: boolean }) {
  const f = useCurrentFrame();
  const xs = [140, 373, 606, 840];
  const y = 320;
  const r = 52;
  const trajet = entre(f, 46, 76);
  const xOrdre = interpolate(trajet, [0, 1], [xs[0], xs[3]]);
  const ordreVisible = entre(f, 42, 46) * (1 - entre(f, 78, 84));
  const carte = entre(f, 74, 88);

  return (
    <AbsoluteFill>
      <Entete index={0} titre="Le chemin d’un ordre" compact={compact} />
      <svg width={LARGEUR_PARCOURS} height={HAUTEUR_PARCOURS} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        {xs.slice(0, -1).map((x, i) => {
          const p = entre(f, 14 + i * 10, 32 + i * 10);
          return (
            <line
              key={x}
              x1={x + r + 8}
              y1={y}
              x2={xs[i + 1] - r - 8}
              y2={y}
              stroke={C('accent', 0.55)}
              strokeWidth={3}
              strokeLinecap="round"
              pathLength={1}
              strokeDasharray="1"
              strokeDashoffset={1 - p}
            />
          );
        })}
      </svg>
      {ACTEURS.map((a, i) => {
        const p = pop(f, 6 + i * 10);
        const proche = ordreVisible * Math.max(0, 1 - Math.abs(xOrdre - xs[i]) / 90);
        const atteint = i === 0 ? ordreVisible : entre(f, 44 + i * 10, 50 + i * 10);
        return (
          <div
            key={a.nom}
            style={{
              position: 'absolute',
              left: xs[i] - 90,
              top: y - r,
              width: 180,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              opacity: Math.min(1, p),
              transform: `scale(${0.7 + p * 0.3})`,
            }}
          >
            <Pastille icone={a.icone} actif={Math.max(proche, atteint * 0.6)} />
            <div style={{ marginTop: 18, color: C('ivory'), fontSize: taille(28, compact), fontWeight: 600 }}>{a.nom}</div>
            {!compact && <div style={{ marginTop: 4, color: C('muted'), fontSize: 20 }}>{a.role}</div>}
          </div>
        );
      })}
      {/* L'ordre qui voyage. */}
      <div
        style={{
          position: 'absolute',
          left: xOrdre - 11,
          top: y - 11,
          width: 22,
          height: 22,
          borderRadius: '50%',
          background: C('accent'),
          boxShadow: `0 0 0 8px ${C('accent', 0.18)}, 0 0 36px ${C('accent', 0.7)}`,
          opacity: ordreVisible,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: xOrdre - 80,
          top: y - 96,
          width: 160,
          textAlign: 'center',
          color: C('accent-ink'),
          fontSize: taille(20, compact),
          fontWeight: 600,
          opacity: ordreVisible,
        }}
      >
        votre ordre
      </div>
      {/* Arrivée : les titres sont inscrits sur le compte. */}
      <div
        style={{
          position: 'absolute',
          left: 230,
          top: 540,
          width: 500,
          padding: '22px 26px',
          borderRadius: 22,
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          background: C('elevated', 0.92),
          border: `1px solid ${C('up', 0.45)}`,
          opacity: carte,
          transform: `translateY(${(1 - carte) * 30}px)`,
        }}
      >
        <div style={{ width: 52, height: 52, borderRadius: 14, background: C('up', 0.15), color: C('up'), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Check size={30} strokeWidth={2.4} aria-hidden />
        </div>
        <div>
          <div style={{ color: C('ivory'), fontSize: taille(26, compact), fontWeight: 600 }}>Compte-titres</div>
          {!compact && <div style={{ color: C('muted'), fontSize: 20, marginTop: 2 }}>les titres sont inscrits à votre nom</div>}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ── Niveau 2 : lire les comptes ────────────────────────────────────────────

const LIGNES_DOC = [0.92, 0.7, 0.84, 0.6, 0.88, 0.74, 0.5, 0.82, 0.66, 0.9, 0.58];
const RATIOS = [
  { nom: 'PER', sens: 'prix ÷ bénéfice' },
  { nom: 'P/B', sens: 'prix ÷ fonds propres' },
  { nom: 'ROE', sens: 'bénéfice ÷ fonds propres' },
];

function SceneComptes({ compact }: { compact: boolean }) {
  const f = useCurrentFrame();
  const doc = entre(f, 4, 20);
  const base = 500;
  const sommet = base - 320;
  const barres = [
    { nom: 'Chiffre d’affaires', x: 440, haut: 320, couleur: 'accent', p: entre(f, 20, 36) },
    { nom: 'Charges', x: 610, haut: 200, couleur: 'down', p: entre(f, 32, 48) },
    { nom: 'Résultat net', x: 780, haut: 120, couleur: 'up', p: entre(f, 44, 60) },
  ];
  return (
    <AbsoluteFill>
      <Entete index={1} titre="Lire les comptes" compact={compact} />
      {/* Le document annoté. */}
      <div
        style={{
          position: 'absolute',
          left: 56,
          top: 170,
          width: 300,
          height: 470,
          borderRadius: 20,
          padding: 26,
          background: C('elevated', 0.95),
          border: `1px solid ${C('border-strong')}`,
          opacity: doc,
          transform: `translateY(${(1 - doc) * 40}px) rotate(${(1 - doc) * -3}deg)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, color: C('ivory'), fontSize: taille(22, compact), fontWeight: 600 }}>
          <span style={{ color: C('accent-ink'), display: 'flex' }}>
            <FileText size={26} strokeWidth={1.7} aria-hidden />
          </span>
          Rapport annuel
        </div>
        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 15 }}>
          {LIGNES_DOC.map((l, i) => {
            const surligne = i === 3 ? entre(f, 30, 44) : i === 7 ? entre(f, 42, 56) : 0;
            return (
              <div key={i} style={{ position: 'relative', height: 12 }}>
                <div style={{ position: 'absolute', top: 0, left: 0, height: 12, width: `${l * 100}%`, borderRadius: 6, background: C('muted', 0.28) }} />
                {surligne > 0 && (
                  <div
                    style={{
                      position: 'absolute',
                      left: -6,
                      top: -6,
                      height: 24,
                      width: `calc(${l * 100 * surligne}% + 12px)`,
                      borderRadius: 7,
                      background: C('accent', 0.22),
                      border: `1.5px solid ${C('accent', 0.7)}`,
                    }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
      {/* La cascade : ce que l'entreprise garde. */}
      <svg width={LARGEUR_PARCOURS} height={HAUTEUR_PARCOURS} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <line x1={410} x2={904} y1={base} y2={base} stroke={C('border-strong')} strokeWidth={2} />
        {barres.map((b, i) => {
          const h = b.haut * b.p;
          // Les charges partent du sommet du chiffre d'affaires et descendent.
          const yHaut = b.couleur === 'down' ? sommet : base - h;
          const suivante = barres[i + 1];
          return (
            <g key={b.nom}>
              <rect x={b.x} y={yHaut} width={110} height={h} rx={10} fill={C(b.couleur, b.couleur === 'down' ? 0.55 : 0.85)} />
              {suivante && (
                <line
                  x1={b.x + 110}
                  x2={b.x + 170}
                  y1={i === 0 ? sommet : base - 120}
                  y2={i === 0 ? sommet : base - 120}
                  stroke={C('muted', 0.55)}
                  strokeWidth={2}
                  strokeDasharray="6 6"
                  opacity={suivante.p}
                />
              )}
            </g>
          );
        })}
      </svg>
      {barres.map((b) => (
        <div
          key={b.nom}
          style={{
            position: 'absolute',
            left: b.x - 30,
            top: base + 14,
            width: 170,
            textAlign: 'center',
            color: C('ivory', 0.9),
            fontSize: taille(20, compact),
            lineHeight: 1.2,
            opacity: b.p,
          }}
        >
          {b.nom}
        </div>
      ))}
      {/* Les ratios. */}
      <div style={{ position: 'absolute', left: 410, top: compact ? 640 : 610, width: 494, display: 'flex', gap: 14 }}>
        {RATIOS.map((r, i) => {
          const p = pop(f, 60 + i * 6);
          return (
            <div
              key={r.nom}
              style={{
                flex: 1,
                padding: '16px 14px',
                borderRadius: 16,
                background: C('bg', 0.55),
                border: `1px solid ${C('accent', 0.35)}`,
                opacity: Math.min(1, p),
                transform: `translateY(${(1 - p) * 20}px)`,
              }}
            >
              <div style={{ color: C('accent-ink'), fontSize: taille(26, compact), fontWeight: 700 }}>{r.nom}</div>
              {!compact && <div style={{ color: C('muted'), fontSize: 17, marginTop: 4, lineHeight: 1.25 }}>{r.sens}</div>}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
}

// ── Niveau 3 : lire un graphique ───────────────────────────────────────────

/** Tracé de DÉMONSTRATION, déterministe : aucune valeur de marché. */
const BOUGIES = (() => {
  const n = 24;
  const clotures = Array.from({ length: n }, (_, i) => 100 + 11 * Math.sin(i / 3.1) + i * 0.85 + 3.5 * Math.sin(i * 1.7));
  return clotures.map((c, i) => {
    const o = i === 0 ? c - 2 : clotures[i - 1];
    return { o, c, h: Math.max(o, c) + 1.5 + Math.abs(Math.sin(i * 2.3)) * 3, b: Math.min(o, c) - 1.5 - Math.abs(Math.cos(i * 1.9)) * 3 };
  });
})();
const MOYENNE = BOUGIES.map((_, i) => {
  const fenetre = BOUGIES.slice(Math.max(0, i - 4), i + 1);
  return fenetre.reduce((s, x) => s + x.c, 0) / fenetre.length;
});
const RSI = BOUGIES.map((_, i) => {
  let hausse = 0;
  let baisse = 0;
  for (const x of BOUGIES.slice(Math.max(1, i - 5), i + 1)) {
    const d = x.c - x.o;
    if (d > 0) hausse += d;
    else baisse -= d;
  }
  return hausse + baisse === 0 ? 50 : (100 * hausse) / (hausse + baisse);
});
const PRIX_MIN = Math.min(...BOUGIES.map((x) => x.b));
const PRIX_MAX = Math.max(...BOUGIES.map((x) => x.h));

function SceneGraphique({ compact }: { compact: boolean }) {
  const f = useCurrentFrame();
  const g = 56;
  const d = 904;
  const pas = (d - g - 40) / BOUGIES.length;
  const xDe = (i: number) => g + 20 + pas * i + pas / 2;
  const yPrix = (v: number) => 160 + ((PRIX_MAX - v) / (PRIX_MAX - PRIX_MIN)) * 280;
  const yRsi = (v: number) => 494 + ((100 - v) / 100) * 122;
  const chemin = (pts: number[], y: (v: number) => number) =>
    pts.map((v, i) => `${i === 0 ? 'M' : 'L'}${xDe(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const moyenne = entre(f, 40, 64);
  const rsi = entre(f, 54, 78);
  const note = entre(f, 76, 90);
  const panneau = entre(f, 0, 10);

  return (
    <AbsoluteFill>
      <Entete index={2} titre="Lire un graphique" compact={compact} />
      {!compact && (
        <div
          style={{
            position: 'absolute',
            right: 56,
            top: 98,
            padding: '6px 12px',
            borderRadius: 999,
            border: `1px solid ${C('border-strong')}`,
            color: C('muted'),
            fontSize: 16,
            opacity: panneau,
          }}
        >
          tracé de démonstration, pas un cours réel
        </div>
      )}
      <svg width={LARGEUR_PARCOURS} height={HAUTEUR_PARCOURS} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        <rect x={g} y={140} width={d - g} height={320} rx={18} fill={C('bg', 0.35)} stroke={C('border')} opacity={panneau} />
        <rect x={g} y={480} width={d - g} height={150} rx={18} fill={C('bg', 0.35)} stroke={C('border')} opacity={panneau} />
        {BOUGIES.map((b, i) => {
          const p = entre(f, 4 + i * 1.6, 10 + i * 1.6);
          const hausse = b.c >= b.o;
          const couleur = hausse ? C('up') : C('down');
          const x = xDe(i);
          const yo = yPrix(b.o);
          const yc = yPrix(b.c);
          const corps = Math.max(3, Math.abs(yc - yo));
          return (
            <g key={i} opacity={p} transform={`translate(0 ${(1 - p) * 10})`}>
              <line x1={x} x2={x} y1={yPrix(b.h)} y2={yPrix(b.b)} stroke={couleur} strokeWidth={2} />
              <rect x={x - pas * 0.28} y={(yo + yc) / 2 - corps / 2} width={pas * 0.56} height={corps} rx={2} fill={couleur} fillOpacity={hausse ? 0.85 : 0.75} />
            </g>
          );
        })}
        <path d={chemin(MOYENNE, yPrix)} fill="none" stroke={C('accent')} strokeWidth={3.5} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - moyenne} />
        {[70, 30].map((s) => (
          <line key={s} x1={g + 16} x2={d - 16} y1={yRsi(s)} y2={yRsi(s)} stroke={C('muted', 0.5)} strokeDasharray="5 7" strokeWidth={1.5} opacity={rsi} />
        ))}
        <path d={chemin(RSI, yRsi)} fill="none" stroke={C('purple')} strokeWidth={3} strokeLinejoin="round" pathLength={1} strokeDasharray="1" strokeDashoffset={1 - rsi} />
      </svg>
      <div style={{ position: 'absolute', left: g + 20, top: 152, color: C('accent-ink'), fontSize: taille(20, compact), fontWeight: 600, opacity: moyenne }}>
        moyenne mobile
      </div>
      <div style={{ position: 'absolute', left: g + 20, top: 488, color: C('purple'), fontSize: taille(20, compact), fontWeight: 600, opacity: rsi }}>
        RSI
      </div>
      {!compact && (
        <>
          <div style={{ position: 'absolute', right: 76, top: yRsi(70) - 26, color: C('muted'), fontSize: 16, opacity: rsi }}>surachat</div>
          <div style={{ position: 'absolute', right: 76, top: yRsi(30) + 4, color: C('muted'), fontSize: 16, opacity: rsi }}>survente</div>
        </>
      )}
      <div
        style={{
          position: 'absolute',
          left: g,
          top: 656,
          width: d - g,
          padding: '18px 24px',
          borderRadius: 18,
          background: C('elevated', 0.95),
          border: `1px solid ${C('warn', 0.45)}`,
          color: C('ivory'),
          fontSize: taille(21, compact),
          lineHeight: 1.35,
          opacity: note,
          transform: `translateY(${(1 - note) * 24}px)`,
        }}
      >
        {compact
          ? 'Tracé de démonstration. Mesuré sur la BRVM : une figure n’est pas une prévision.'
          : 'Mesuré sur l’historique de la BRVM : aucune figure de bougies ne fait nettement mieux qu’une séance quelconque.'}
      </div>
    </AbsoluteFill>
  );
}

// ── Niveau 4 : les rouages du marché ───────────────────────────────────────

// La première case (72 px de haut) commence à y = 152 : le titre finit vers y = 121.
const INSTITUTIONS = [
  { nom: 'AMF-UMOA', role: 'régulateur', x: 480, y: 188, debut: 4 },
  { nom: 'BRVM', role: 'la Bourse', x: 270, y: 288, debut: 12 },
  { nom: 'DC/BR', role: 'dépositaire central', x: 690, y: 288, debut: 16 },
  { nom: 'SGI', role: 'intermédiaires agréés', x: 480, y: 388, debut: 22 },
];
const LIENS: [number, number][] = [
  [0, 1],
  [0, 2],
  [1, 3],
  [2, 3],
];
/** Les étapes de la leçon « La procédure d'introduction à la BRVM ». */
const ETAPES_IPO = [
  { nom: 'Préparation', cle: true },
  { nom: 'Note d’information', cle: false },
  { nom: 'Visa AMF-UMOA', cle: true },
  { nom: 'Souscription', cle: false },
  { nom: 'Allocation', cle: false },
  { nom: 'Première cotation', cle: true },
];

function SceneRouages({ compact }: { compact: boolean }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frise = entre(f, 40, 66);
  const certif = spring({ frame: f - 74, fps, config: { damping: 13, mass: 0.7 } });
  const certifVisible = Math.min(1, certif);
  const xIpo = (i: number) => 110 + i * 148;
  const yIpo = 548;

  return (
    <AbsoluteFill>
      <Entete index={3} titre="Les rouages du marché" compact={compact} />
      <svg width={LARGEUR_PARCOURS} height={HAUTEUR_PARCOURS} style={{ position: 'absolute', inset: 0 }} aria-hidden>
        {LIENS.map(([a, b]) => {
          const A = INSTITUTIONS[a];
          const B = INSTITUTIONS[b];
          const p = entre(f, B.debut, B.debut + 14);
          return (
            <line key={`${a}-${b}`} x1={A.x} y1={A.y + 36} x2={B.x} y2={B.y - 36} stroke={C('accent', 0.45)} strokeWidth={2.5} pathLength={1} strokeDasharray="1" strokeDashoffset={1 - p} />
          );
        })}
        <line x1={xIpo(0)} x2={xIpo(ETAPES_IPO.length - 1)} y1={yIpo} y2={yIpo} stroke={C('border-strong')} strokeWidth={3} strokeLinecap="round" opacity={entre(f, 34, 42)} />
        <line x1={xIpo(0)} x2={xIpo(0) + (xIpo(ETAPES_IPO.length - 1) - xIpo(0)) * frise} y1={yIpo} y2={yIpo} stroke={C('accent')} strokeWidth={4} strokeLinecap="round" />
      </svg>
      {INSTITUTIONS.map((inst) => {
        const p = pop(f, inst.debut);
        return (
          <div
            key={inst.nom}
            style={{
              position: 'absolute',
              left: inst.x - 135,
              top: inst.y - 36,
              width: 270,
              height: 72,
              borderRadius: 18,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: C('elevated', 0.95),
              border: `1px solid ${inst.nom === 'AMF-UMOA' ? C('accent', 0.6) : C('border-strong')}`,
              opacity: Math.min(1, p),
              transform: `scale(${0.8 + p * 0.2})`,
            }}
          >
            <div style={{ color: C('ivory'), fontSize: taille(24, compact), fontWeight: 600 }}>{inst.nom}</div>
            {!compact && <div style={{ color: C('muted'), fontSize: 17 }}>{inst.role}</div>}
          </div>
        );
      })}
      <div style={{ position: 'absolute', left: 56, top: yIpo - 64, color: C('muted'), fontSize: taille(19, compact), opacity: entre(f, 34, 44) }}>
        Une introduction en bourse
      </div>
      {ETAPES_IPO.map((e, i) => {
        const atteinte = entre(f, 40 + i * 4.4, 44 + i * 4.4);
        const visa = e.nom.startsWith('Visa');
        const montre = !compact || e.cle;
        const allume = atteinte > 0.5;
        return (
          <div key={e.nom} style={{ position: 'absolute', left: xIpo(i) - 72, top: yIpo - 13, width: 144, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                width: 26,
                height: 26,
                borderRadius: '50%',
                transform: `scale(${visa ? 1.15 : 0.9})`,
                background: allume ? C('accent') : C('surface'),
                border: `3px solid ${allume ? C('accent') : C('border-strong')}`,
                boxShadow: visa && allume ? `0 0 24px ${C('accent', 0.7)}` : 'none',
                opacity: entre(f, 34, 42),
              }}
            />
            {montre && (
              <div
                style={{
                  marginTop: 12,
                  textAlign: 'center',
                  color: visa ? C('accent-ink') : C('ivory', 0.88),
                  fontWeight: visa ? 700 : 500,
                  fontSize: taille(17, compact),
                  lineHeight: 1.2,
                  opacity: (0.35 + atteinte * 0.65) * entre(f, 34, 42),
                }}
              >
                {e.nom}
              </div>
            )}
          </div>
        );
      })}
      <div
        style={{
          position: 'absolute',
          left: 150,
          top: 664,
          width: 660,
          padding: '20px 26px',
          borderRadius: 22,
          display: 'flex',
          alignItems: 'center',
          gap: 20,
          background: `linear-gradient(120deg, ${C('accent', 0.16)}, ${C('elevated', 0.95)} 60%)`,
          border: `1px solid ${C('accent', 0.55)}`,
          opacity: certifVisible,
          transform: `translateY(${(1 - certifVisible) * 26}px) scale(${0.92 + certif * 0.08})`,
        }}
      >
        <div style={{ width: 58, height: 58, borderRadius: '50%', background: C('accent', 0.18), color: C('accent-ink'), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Award size={32} strokeWidth={1.8} aria-hidden />
        </div>
        <div>
          <div style={{ color: C('ivory'), fontSize: taille(24, compact), fontWeight: 600 }}>Un examen à chaque niveau</div>
          {!compact && (
            <div style={{ color: C('muted'), fontSize: 19, marginTop: 2 }}>
              réussi à {SEUIL_EXAMEN_POURCENT} % : un certificat vérifiable en ligne
            </div>
          )}
        </div>
      </div>
    </AbsoluteFill>
  );
}

// ── Assemblage ─────────────────────────────────────────────────────────────

const SCENES = [SceneOrdre, SceneComptes, SceneGraphique, SceneRouages];

export function ScenesParcours({ compact }: PropsParcours) {
  return (
    <AbsoluteFill style={{ overflow: 'hidden' }}>
      <Fond />
      {SCENES.map((Scene, i) => (
        <Sequence key={ETAPES_PARCOURS[i].cle} from={i * IMAGES_PAR_SCENE} durationInFrames={IMAGES_PAR_SCENE}>
          <Plan index={i}>
            <Scene compact={compact} />
          </Plan>
        </Sequence>
      ))}
      <Progression />
    </AbsoluteFill>
  );
}
