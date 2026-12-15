// Voix off d'une leçon Fondations (ElevenLabs) + alignement forcé mot à mot.
//   node remotion/fondations/voix.mjs fond-l2
//
// Lit ELEVENLABS_API_KEY et ELEVENLABS_VOICE_ID (env, remotion/.env.local ou
// WESTBOURSE_ASSETS_ROOT/remotion/.env.local). Même voix et mêmes réglages que les leçons
// 1, 5 et 8. Une scène dont le texte n'a pas changé n'est jamais régénérée (empreinte).
//
// DIFFÉRENCE VOULUE avec video/kinetic-grid/voix.mjs : si l'alignement forcé échoue, on
// ÉCHOUE au lieu d'estimer les instants. La chorégraphie se cale sur ces instants : une
// estimation désynchroniserait l'image sans que rien ne le signale.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../..');
const ASSETS = process.env.WESTBOURSE_ASSETS_ROOT ? path.resolve(process.env.WESTBOURSE_ASSETS_ROOT) : RACINE;
// Voix « dynamique » (demande de l'exploitant, 2026-12-15) : débit plus vif, plus d'expressivité,
// plus de variations d'intonation. Même voix, même modèle. Changer un réglage régénère tout
// (il entre dans l'empreinte de chaque scène).
const VITESSE = 1.12;
const REGLAGES = { stability: 0.28, similarity_boost: 0.8, style: 0.65, speed: VITESSE, use_speaker_boost: true };

const id = process.argv[2];
if (!id || !/^fond-l\d+$/.test(id)) {
  console.error('Usage : node remotion/fondations/voix.mjs fond-l2');
  process.exit(1);
}

function lireEnv(...fichiers) {
  const map = {};
  for (const f of fichiers) {
    if (!fs.existsSync(f)) continue;
    for (const ligne of fs.readFileSync(f, 'utf8').replace(/^﻿/, '').split(/\r?\n/)) {
      const m = ligne.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let v = m[2].trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (!(m[1] in map)) map[m[1]] = v;
    }
  }
  return (k) => process.env[k]?.trim() || map[k] || '';
}
const env = lireEnv(path.join(RACINE, 'remotion', '.env.local'), path.join(ASSETS, 'remotion', '.env.local'));
const CLE = env('ELEVENLABS_API_KEY');
const VOIX = env('ELEVENLABS_VOICE_ID');
if (!CLE || !VOIX) {
  console.error('ELEVENLABS_API_KEY ou ELEVENLABS_VOICE_ID absente (remotion/.env.local).');
  process.exit(1);
}

const plan = JSON.parse(fs.readFileSync(path.join(ICI, 'plans', `${id}.json`), 'utf8'));
const OUT = path.join(RACINE, 'video', 'out', 'fondations', id, 'voix');
fs.mkdirSync(OUT, { recursive: true });
const EMP = path.join(OUT, 'empreintes.json');
const empreintes = fs.existsSync(EMP) ? JSON.parse(fs.readFileSync(EMP, 'utf8')) : {};

async function synthese(texte, mp3) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOIX}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': CLE, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: texte,
      model_id: 'eleven_multilingual_v2',
      voice_settings: REGLAGES,
    }),
  });
  if (!r.ok) throw new Error(`ElevenLabs synthèse HTTP ${r.status} : ${(await r.text()).slice(0, 200)}`);
  fs.writeFileSync(mp3, Buffer.from(await r.arrayBuffer()));
}

async function aligner(mp3, texte) {
  const form = new FormData();
  form.append('file', new Blob([fs.readFileSync(mp3)], { type: 'audio/mpeg' }), path.basename(mp3));
  form.append('text', texte);
  const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', { method: 'POST', headers: { 'xi-api-key': CLE }, body: form });
  if (!r.ok) throw new Error(`ElevenLabs alignement HTTP ${r.status} : ${(await r.text()).slice(0, 200)}`);
  const j = await r.json();
  const mots = (j.words ?? [])
    .filter((w) => /[\p{L}\p{N}]/u.test(w.text))
    .map((w) => ({ m: w.text.trim(), a: +w.start.toFixed(3), b: +w.end.toFixed(3) }));
  if (!mots.length) throw new Error('Alignement vide');
  return mots;
}

const duree = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

const ordre = [];
const durees = {};
let total = 0;
for (const sc of plan.scenes) {
  ordre.push(sc.id);
  const mp3 = path.join(OUT, `${sc.id}.mp3`);
  const js = path.join(OUT, `${sc.id}.json`);
  const emp = createHash('sha256').update(`${VOIX}\n${JSON.stringify(REGLAGES)}\n${sc.voix}`).digest('hex').slice(0, 16);
  if (!(fs.existsSync(mp3) && fs.existsSync(js) && empreintes[sc.id] === emp)) {
    await synthese(sc.voix, mp3);
    const mots = await aligner(mp3, sc.voix);
    fs.writeFileSync(js, JSON.stringify(mots, null, 1));
    empreintes[sc.id] = emp;
    console.log(`  [neuve]  ${sc.id.padEnd(20)} ${duree(mp3).toFixed(1)} s, ${mots.length} mots`);
  } else {
    console.log(`  [cache]  ${sc.id}`);
  }
  durees[sc.id] = +duree(mp3).toFixed(3);
  total += durees[sc.id];
}
fs.writeFileSync(EMP, JSON.stringify(empreintes, null, 1));
fs.writeFileSync(path.join(OUT, 'ordre.json'), JSON.stringify(ordre, null, 1));
fs.writeFileSync(path.join(OUT, 'durees.json'), JSON.stringify(durees, null, 1));
console.log(`${id} : voix ${Math.floor(total / 60)} min ${Math.round(total % 60)} s → ${path.relative(RACINE, OUT)}`);
