// Voix off d'une leçon Academy : une piste par scène, puis le plan complet
// (sections, scènes, durées mesurées) dans public/academy/<lecon>/plan.json,
// que lit la composition academy-lecon. Copie aussi les logos référencés
// (frontend/public) dans public/academy/_assets, d'où la vidéo les lit.
//
// Même moteur que ecosysteme-voix.mjs : ElevenLabs (voix de l'auteur) dès que
// la clé est dans remotion/.env.local, sinon edge-tts Denise. Si ElevenLabs est
// demandé mais indisponible, le script échoue au lieu de changer de voix en
// silence. Une piste dont le texte et le moteur n'ont pas changé n'est pas
// régénérée (empreinte dans voix.json) : retoucher une phrase ne refacture
// pas toute la leçon.
//
// Usage :
//   node academy-voix.mjs n1-l1            moteur auto
//   node academy-voix.mjs n1-l1 --denise   forcer la voix de synthèse

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLE, VOIX, synthetiser } from './voix-elevenlabs.mjs';

const lecon = process.argv.slice(2).find((a) => !a.startsWith('--'));
if (!lecon || !/^[a-z0-9-]+$/.test(lecon)) {
  console.error('Usage : node academy-voix.mjs <lecon>   (ex. n1-l1)');
  process.exit(1);
}

const moteur = process.argv.includes('--denise') ? 'denise' : CLE ? 'elevenlabs' : 'denise';
if (moteur === 'elevenlabs' && !VOIX) {
  console.error('ELEVENLABS_VOICE_ID absent de remotion/.env.local — lancer `node ecosysteme-voix.mjs --lister`.');
  process.exit(1);
}

const plan = JSON.parse(readFileSync(new URL(`./academy/${lecon}.json`, import.meta.url), 'utf8'));
const dossier = fileURLToPath(new URL(`./public/academy/${lecon}/`, import.meta.url));
mkdirSync(dossier, { recursive: true });

// Logos : tout champ « logo » / « logos » pointe vers frontend/public.
const sourcePublic = fileURLToPath(new URL('../frontend/public/', import.meta.url));
const assets = fileURLToPath(new URL('./public/academy/_assets/', import.meta.url));
const chemins = new Set();
JSON.stringify(plan, (k, v) => {
  if (k === 'logo' && typeof v === 'string') chemins.add(v);
  if (k === 'logos' && Array.isArray(v)) v.forEach((x) => chemins.add(x));
  return v;
});
for (const c of chemins) {
  if (!existsSync(sourcePublic + c)) { console.error(`logo introuvable : frontend/public/${c}`); process.exit(1); }
  mkdirSync(dirname(assets + c), { recursive: true });
  copyFileSync(sourcePublic + c, assets + c);
}
console.log(`${chemins.size} logos copiés`);

// Autres fichiers lus par la vidéo (portrait, manifeste des extraits) : chemins
// relatifs à la racine du dépôt, copiés tels quels dans public/academy/_assets/.
const racineDepot = fileURLToPath(new URL('../', import.meta.url));
for (const c of plan.fichiers ?? []) {
  if (!existsSync(racineDepot + c)) { console.error(`fichier introuvable : ${c}`); process.exit(1); }
  mkdirSync(dirname(assets + c), { recursive: true });
  copyFileSync(racineDepot + c, assets + c);
}
if (plan.fichiers?.length) console.log(`${plan.fichiers.length} fichiers copiés`);

/** Enveloppe de volume (0..1, 10 mesures par seconde) : le halo de la présentatrice suit la voix réelle. */
function enveloppe(mp3) {
  const sortie = execFileSync('ffmpeg', ['-v', 'error', '-i', mp3, '-af',
    'aresample=16000,asetnsamples=n=1600:p=0,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=-',
    '-f', 'null', '-'], { maxBuffer: 1 << 26 }).toString();
  const db = [...sortie.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)].map((m) => (m[1] === '-inf' ? -90 : Number(m[1])));
  // -50 dB (silence) → 0 ; -14 dB (voix pleine) → 1
  return db.map((d) => Math.round(Math.min(1, Math.max(0, (d + 50) / 36)) * 100) / 100);
}

const empreintes = existsSync(`${dossier}voix.json`) ? JSON.parse(readFileSync(`${dossier}voix.json`, 'utf8')) : {};
console.log(`leçon ${lecon} · moteur : ${moteur === 'elevenlabs' ? 'ElevenLabs (votre voix)' : 'edge-tts Denise'}`);
const durees = {};
const enveloppes = {};
for (const s of plan.sections.flatMap((x) => x.scenes)) {
  const mp3 = `${dossier}${s.id}.mp3`;
  const empreinte = createHash('sha256').update(`${moteur}\n${plan.debitTts ? `${plan.voixTts}\n${plan.debitTts}\n` : ''}${s.voix}`).digest('hex').slice(0, 16);
  const neuf = !(existsSync(mp3) && empreintes[s.id] === empreinte);
  if (neuf) {
    if (moteur === 'elevenlabs') await synthetiser(s.voix, mp3);
    else execFileSync('python', ['-m', 'edge_tts', '--voice', plan.voixTts, '--rate', plan.debitTts ?? '+2%', '--text', s.voix, '--write-media', mp3], { stdio: 'pipe' });
    empreintes[s.id] = empreinte;
  }
  durees[s.id] = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3]).toString());
  if (plan.presentateur) enveloppes[s.id] = enveloppe(mp3);
  console.log(`${s.id.padEnd(16)} ${durees[s.id].toFixed(2)} s${neuf ? '' : '  (inchangée)'}`);
}
writeFileSync(`${dossier}voix.json`, JSON.stringify(empreintes, null, 2));
writeFileSync(`${dossier}plan.json`, JSON.stringify({ ...plan, id: lecon, moteur, durees, ...(plan.presentateur ? { enveloppes } : {}) }, null, 2));
const total = Object.values(durees).reduce((a, d) => a + d, 0);
console.log(`total ${Math.floor(total / 60)} min ${Math.round(total % 60)} s de voix`);
