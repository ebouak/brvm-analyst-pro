// Prépare une leçon Fondations pour Remotion : copie les voix, cale chaque temps
// de la chorégraphie sur le mot réellement prononcé, écrit timeline.json.
//   node remotion/fondations/prep.mjs fond-l8
//
// La voix est l'horloge. Un temps dont la phrase est introuvable dans
// l'alignement fait ÉCHOUER la préparation : jamais d'instant deviné.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const REMOTION = path.resolve(ICI, '..');
const RACINE = path.resolve(REMOTION, '..');

const id = process.argv[2];
if (!id || !/^fond-l\d+$/.test(id)) {
  console.error('Usage : node remotion/fondations/prep.mjs fond-l8');
  process.exit(1);
}

export const FPS = 30;
const AVANT = 0.6; // la scène s'installe avant la première parole
const APRES = 1.1; // respiration après la dernière parole

// Voix : celles de voix.mjs (video/out/fondations/<id>/voix), sinon celles déjà produites par
// l'ancien moteur pour les leçons 1, 5 et 8 (video/out/kinetic-grid/<id>/voix).
const VOIX = process.env.FONDATIONS_VOIX
  ? path.resolve(process.env.FONDATIONS_VOIX)
  : [path.join(RACINE, 'video', 'out', 'fondations', id, 'voix'), path.join(RACINE, 'video', 'out', 'kinetic-grid', id, 'voix')].find((d) =>
      fs.existsSync(path.join(d, 'ordre.json')),
    ) ?? path.join(RACINE, 'video', 'out', 'fondations', id, 'voix');
const PLAN = path.join(ICI, 'plans', `${id}.json`);
const CHORE = path.join(ICI, 'lecons', `${id}.json`);
const PUB = path.join(REMOTION, 'public', 'fondations', id);

for (const f of [VOIX, PLAN, CHORE]) {
  if (!fs.existsSync(f)) {
    console.error(`Introuvable : ${f}`);
    process.exit(1);
  }
}

const lire = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const plan = lire(PLAN);
const chore = lire(CHORE);
const ordre = lire(path.join(VOIX, 'ordre.json'));
const durees = lire(path.join(VOIX, 'durees.json'));

/** Un mot tel que la voix le prononce, sans casse, accents ni ponctuation. */
export const normaliser = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9'\- ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Instant (s, depuis le début de la voix) du premier mot de `phrase`, n-ième occurrence. */
export function trouver(mots, phrase, n = 1) {
  const cible = normaliser(phrase).split(' ');
  const toks = mots.map((w) => normaliser(w.m));
  let vu = 0;
  for (let i = 0; i + cible.length <= toks.length; i++) {
    if (cible.every((c, k) => toks[i + k] === c)) {
      vu += 1;
      if (vu === n) return mots[i].a;
    }
  }
  return null;
}

const ids = plan.scenes.map((s) => s.id);
if (JSON.stringify(ids) !== JSON.stringify(ordre)) {
  console.error(`Ordre des scènes différent entre le plan et les voix :\n plan  ${ids}\n voix  ${ordre}`);
  process.exit(1);
}

fs.mkdirSync(path.join(PUB, 'voix'), { recursive: true });
const scenes = [];
const cues = [];
const erreurs = [];
let t = 0;
for (const sid of ordre) {
  const mots = lire(path.join(VOIX, `${sid}.json`));
  const dv = durees[sid];
  fs.copyFileSync(path.join(VOIX, `${sid}.mp3`), path.join(PUB, 'voix', `${sid}.mp3`));
  const debut = t;
  const voixDebut = debut + AVANT;
  const fin = voixDebut + dv + APRES;
  const temps = {};
  for (const b of chore.scenes[sid] ?? []) {
    const a = trouver(mots, b.quand, b.n ?? 1);
    if (a === null) {
      erreurs.push(`${sid} · ${b.id} : « ${b.quand} » introuvable dans la voix`);
      continue;
    }
    const abs = +(voixDebut + a + (b.decal ?? 0)).toFixed(3);
    temps[b.id] = abs;
    if (b.duree) temps[`${b.id}_fin`] = +(abs + b.duree).toFixed(3);
    if (b.son) cues.push({ t: abs, son: b.son, ...(b.duree ? { duree: b.duree } : {}), ...(b.impact ? { impact: true } : {}) });
  }
  if (debut > 0) cues.push({ t: +debut.toFixed(3), son: 'transition' });
  scenes.push({
    id: sid,
    debut: +debut.toFixed(3),
    fin: +fin.toFixed(3),
    voix: { debut: +voixDebut.toFixed(3), duree: dv, src: `fondations/${id}/voix/${sid}.mp3` },
    temps,
    mots: mots.map((w) => ({ m: w.m, a: +(voixDebut + w.a).toFixed(3), b: +(voixDebut + w.b).toFixed(3) })),
  });
  t = fin;
}
if (erreurs.length) {
  console.error(`Chorégraphie non calée (${erreurs.length}) :\n  ${erreurs.join('\n  ')}`);
  process.exit(1);
}
cues.push({ t: +(t - 0.5).toFixed(3), son: 'fin' });
cues.sort((a, b) => a.t - b.t);

const timeline = { id, fps: FPS, duree: +t.toFixed(3), tonalite: chore.tonalite ?? 'majeur', scenes, cues, plan };
fs.writeFileSync(path.join(PUB, 'timeline.json'), JSON.stringify(timeline, null, 1));

// Police de l'habillage (Geist, OFL), servie depuis public/.
const geist = path.join(RACINE, 'video', 'habillage', 'Geist-latin.woff2');
fs.copyFileSync(geist, path.join(REMOTION, 'public', 'fondations', 'Geist-latin.woff2'));

console.log(
  `${id} : ${scenes.length} scènes, ${t.toFixed(1)} s, ${Object.values(chore.scenes).flat().length} temps calés, ${cues.length} bruitages → ${path.relative(RACINE, PUB)}/timeline.json`,
);
