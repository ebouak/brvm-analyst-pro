// Assemble une leçon Fondations : corps rendu par Remotion, encadré des jingles officiels
// WESTBOURSE (ouverture + fin), sous-titres WebVTT et affiche.
//   node remotion/fondations/assemble.mjs fond-l8 [--corps-existant]
//
// Préalables : node remotion/fondations/prep.mjs <id>  puis  python -P remotion/fondations/audio.py <id>
// Sortie : video/out/fondations/<id>/<id>-final.mp4 (+ .vtt, -poster.jpg), plafond 50 Mo (R2).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const REMOTION = path.resolve(ICI, '..');
const RACINE = path.resolve(REMOTION, '..');
const ASSETS = process.env.WESTBOURSE_ASSETS_ROOT ? path.resolve(process.env.WESTBOURSE_ASSETS_ROOT) : RACINE;
const FPS = 30;
const PLAFOND = 50 * 1024 * 1024;

const id = process.argv[2];
if (!id || !/^fond-l\d+$/.test(id)) {
  console.error('Usage : node remotion/fondations/assemble.mjs fond-l8 [--corps-existant]');
  process.exit(1);
}
const garderCorps = process.argv.includes('--corps-existant');
const TL_PATH = path.join(REMOTION, 'public', 'fondations', id, 'timeline.json');
const MIX = path.join(REMOTION, 'public', 'fondations', id, 'mix.wav');
for (const f of [TL_PATH, MIX]) {
  if (!fs.existsSync(f)) {
    console.error(`Introuvable : ${f} (lancer prep.mjs puis audio.py)`);
    process.exit(1);
  }
}
const tl = JSON.parse(fs.readFileSync(TL_PATH, 'utf8'));
// FONDATIONS_SORTIE : dossier de sortie hors de OneDrive (les gros rendus dans un dossier synchronisé
// ont fait réserver jusqu'à 32 Go de mémoire à OneDrive). Défaut : video/out/fondations.
const OUT = path.join(process.env.FONDATIONS_SORTIE ? path.resolve(process.env.FONDATIONS_SORTIE) : path.join(RACINE, 'video', 'out', 'fondations'), id);
fs.mkdirSync(OUT, { recursive: true });

const duree = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());
function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`ffmpeg a échoué (${r.status})`);
}
function jingle(nom) {
  const candidats = [path.join(RACINE, 'video', 'out', 'habillage', nom), path.join(ASSETS, 'video', 'out', 'habillage', nom)];
  const trouve = candidats.find((c) => fs.existsSync(c));
  if (!trouve) throw new Error(`Jingle WESTBOURSE introuvable (${nom}). Vérifié : ${candidats.join(' | ')}`);
  return trouve;
}

// 1. Corps
const corps = path.join(OUT, `${id}-corps.mp4`);
if (!garderCorps || !fs.existsSync(corps)) {
  // Props par fichier : sous Windows, le shell mange les guillemets d'un JSON passé en ligne.
  const props = path.join(OUT, 'props.json');
  fs.writeFileSync(props, JSON.stringify({ lecon: id, debut: null, fin: null, tl: null }));
  // Dossier public copié HORS de OneDrive : un fichier « à la demande » de OneDrive est vu comme un lien
  // symbolique, que le bundler de Remotion tente de recréer (EPERM). La copie lit le contenu réel.
  const pubRendu = process.env.FONDATIONS_PUBLIC || path.join(os.tmpdir(), 'wb-fondations-public');
  fs.rmSync(pubRendu, { recursive: true, force: true });
  const src = path.join(REMOTION, 'public', 'fondations');
  for (const rel of ['Geist-latin.woff2', id, '_sons']) {
    fs.cpSync(path.join(src, rel), path.join(pubRendu, 'fondations', rel), { recursive: true, dereference: true });
  }
  console.log(`Rendu Remotion du corps (${tl.duree.toFixed(1)} s)…`);
  const r = spawnSync(
    'npx',
    ['remotion', 'render', 'index.ts', 'fondations', `"${corps}"`, '--codec', 'h264', '--crf', '18', '--concurrency', process.env.CONCURRENCE || '6', `--props="${props}"`, `--public-dir="${pubRendu}"`],
    { cwd: REMOTION, stdio: 'inherit', shell: process.platform === 'win32' },
  );
  if (r.status !== 0) throw new Error('Rendu Remotion en échec');
}
const dCorps = duree(corps);
if (Math.abs(dCorps - tl.duree) > 0.2) throw new Error(`Corps de ${dCorps.toFixed(2)} s, attendu ${tl.duree.toFixed(2)} s`);

// 2. Ouverture + corps + fin
// Ouverture AU TITRE DE LA LEÇON. intro.mp4 porte « Qui fait quoi sur le marché de l'UMOA · Leçon 0 » :
// jamais de repli vers lui (les anciennes versions L1/L5/L8 l'affichaient par erreur).
let intro;
try {
  intro = jingle(`intro-${id}.mp4`);
} catch {
  throw new Error(
    `Ouverture intro-${id}.mp4 absente. La produire : node video/habillage/render.mjs full intro ` +
      `--titre "${tl.plan.titre}" --module "Leçon ${tl.plan.numero}" --nom ${id}`,
  );
}
const outro = jingle('outro.mp4');
const final = path.join(OUT, `${id}-final.mp4`);
// Les jingles sont à −22 LUFS (crête déjà à −1 dB) et le corps à −17 : +3 dB derrière un limiteur
// les amène vers −19, juste sous la voix, sans saut de volume à la jonction.
const remonte = ',volume=3dB,alimiter=limit=0.89:attack=1:release=60:level=disabled';
const filtre =
  [0, 1, 2]
    .map(
      (k) =>
        `[${k}:v]fps=${FPS},scale=1920:1080,format=yuv420p,setsar=1[v${k}];` +
        `[${k}:a]aresample=48000,aformat=channel_layouts=stereo${k === 1 ? '' : remonte}[a${k}]`,
    )
    .join(';') + ';[v0][a0][v1][a1][v2][a2]concat=n=3:v=1:a=1[v][a]';
for (const crf of ['21', '24', '27']) {
  ffmpeg(['-i', intro, '-i', corps, '-i', outro, '-filter_complex', filtre, '-map', '[v]', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', crf, '-profile:v', 'high', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', final]);
  if (fs.statSync(final).size <= PLAFOND) break;
  console.log(`  ${(fs.statSync(final).size / 1048576).toFixed(1)} Mo > 50 Mo : nouvel encodage plus compressé`);
}
if (fs.statSync(final).size > PLAFOND) throw new Error('Plafond de 50 Mo dépassé même compressé');
const dIntro = duree(intro);

// 3. Sous-titres (la voix est déjà alignée mot à mot)
const fmt = (sec) => {
  const ms = Math.max(0, Math.round(sec * 1000));
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};
const lignes = ['WEBVTT', ''];
for (const sc of tl.scenes) {
  let bloc = [];
  let long = 0;
  const vider = () => {
    if (!bloc.length) return;
    lignes.push(`${fmt(bloc[0].a + dIntro - 0.03)} --> ${fmt(bloc[bloc.length - 1].b + dIntro + 0.12)}`, bloc.map((w) => w.m).join(' '), '');
    bloc = [];
    long = 0;
  };
  for (const w of sc.mots) {
    if (bloc.length && (long + w.m.length + 1 > 60 || bloc.length >= 9)) vider();
    bloc.push(w);
    long += w.m.length + 1;
  }
  vider();
}
fs.writeFileSync(path.join(OUT, `${id}-final.vtt`), lignes.join('\n'), 'utf8');

// 4. Affiche : l'image du temps fort, juste après son arrivée
const fort = tl.cues.find((c) => c.impact);
const tAffiche = dIntro + (fort ? fort.t + (fort.duree ?? 0) + 0.8 : 3);
ffmpeg(['-ss', tAffiche.toFixed(2), '-i', final, '-frames:v', '1', '-q:v', '2', path.join(OUT, `${id}-poster.jpg`)]);

console.log(
  `${id} : ${duree(final).toFixed(1)} s (ouverture ${dIntro.toFixed(1)} s + corps ${dCorps.toFixed(1)} s + fin), ` +
    `${(fs.statSync(final).size / 1048576).toFixed(1)} Mo → ${path.relative(RACINE, final)}`,
);
