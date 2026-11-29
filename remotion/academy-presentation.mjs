// Finition de la vidéo de présentation de l'Academy, après `remotion render` :
//   1. sous-titres .srt (même découpage et mêmes instants que l'incrustation) ;
//   2. mixage final à -14 LUFS, crête <= -1 dBTP (loudnorm en deux passes, linéaire) ;
//   3. planche de contact.
//
//   npx remotion render index.ts academy-presentation out/raw-16x9.mp4 --codec h264 --crf 18
//   npx remotion render index.ts academy-presentation-9x16 out/raw-9x16.mp4 --codec h264 --crf 18
//   node academy-presentation.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { decouper } from './academy/soustitres.mjs';

const FPS = 30, SIG = 66, DEBUT_VOIX = 5;
const plan = JSON.parse(readFileSync(new URL('./public/academy/presentation/plan.json', import.meta.url), 'utf8'));
const scenes = plan.sections.flatMap((s) => s.scenes);
const duree = (id) => Math.ceil((plan.durees[id] + (id === 'fin' ? 1.5 : 0.35)) * FPS);

const tc = (f) => {
  const ms = Math.round((f / FPS) * 1000);
  const p = (n, l = 2) => String(n).padStart(l, '0');
  return `${p(Math.floor(ms / 3600000))}:${p(Math.floor(ms / 60000) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}`;
};
let c = SIG, n = 1, srt = '';
const milieux = [];
for (const s of scenes) {
  const dv = plan.durees[s.id] * FPS;
  const morceaux = decouper(s.voix);
  const car = morceaux.reduce((x, m) => x + m.length, 0);
  let t0 = c + DEBUT_VOIX;
  for (const m of morceaux) {
    const t1 = t0 + (m.length / car) * dv;
    srt += `${n++}\n${tc(t0)} --> ${tc(t1)}\n${m}\n\n`;
    t0 = t1;
  }
  milieux.push(c + Math.round(duree(s.id) * 0.62));
  c += duree(s.id);
}
const total = c + SIG;
for (const fmt of ['16x9', '9x16']) writeFileSync(new URL(`./out/academy-presentation-${fmt}.srt`, import.meta.url), srt);
console.log(`durée ${(total / FPS).toFixed(1)} s (${total} images), ${n - 1} sous-titres`);

const dossier = new URL('./out/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
for (const fmt of ['16x9', '9x16']) {
  const src = `${dossier}raw-${fmt}.mp4`, dst = `${dossier}academy-presentation-${fmt}.mp4`;
  const mesure = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', src, '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const m = JSON.parse((mesure + '').match(/\{[\s\S]*\}/)[0]);
  const af = `loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true,alimiter=limit=0.89:level=false`;
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', src, '-c:v', 'copy', '-af', af, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', dst]);
  console.log(`${fmt} : entrée ${m.input_i} LUFS / ${m.input_tp} dBTP -> ${dst}`);
}
// planche de contact : une image par scène + les deux signatures
const instants = [30, ...milieux, total - 40];
const entrees = instants.flatMap((f) => ['-ss', (f / FPS).toFixed(2), '-i', `${dossier}academy-presentation-16x9.mp4`]);
const fc = instants.map((_, i) => `[${i}:v]scale=640:-1[v${i}]`).join(';') + ';' + instants.map((_, i) => `[v${i}]`).join('') + `xstack=inputs=${instants.length}:fill=black:layout=${instants.map((_, i) => `${(i % 4) * 640}_${Math.floor(i / 4) * 360}`).join('|')}`;
execFileSync('ffmpeg', ['-y', '-v', 'error', ...entrees, '-filter_complex', fc, '-frames:v', '1', `${dossier}academy-presentation-planche.jpg`]);
console.log('planche de contact écrite');
