// Avatars parlants d'une leçon présentée (composition academy-presentateur).
//
// Les vidéos sont générées À LA MAIN dans ElevenLabs Avatars (pas d'API à ce jour) à
// partir du portrait et des pistes de voix DÉJÀ calées (video/out/<lecon>/pour-elevenlabs,
// voir son LISEZ-MOI). Ce script les vérifie et les range :
//   - un MP4 par scène, nommé <nn>-<scene>.mp4 ;
//   - sa durée doit suivre celle de la voix (±0,6 s), sinon il a été généré sur une
//     autre piste : refus, plutôt qu'une bouche décalée sur toute la scène ;
//   - copié dans public/academy/<lecon>/avatar/<scene>.mp4, puis plan.json reçoit
//     « avatars: true » (la composition lit alors la vidéo, muette : le son reste la piste).
// Une scène sans MP4 fait échouer le script : pas de vidéo à moitié animée.
//
// Usage : node academy-avatars.mjs n2-l1 [dossier]   (défaut : ../video/out/<lecon>/pour-elevenlabs)

import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const [lecon, dossierArg] = process.argv.slice(2);
if (!lecon || !/^[a-z0-9-]+$/.test(lecon)) {
  console.error('Usage : node academy-avatars.mjs <lecon> [dossier]');
  process.exit(1);
}
const public_ = fileURLToPath(new URL(`./public/academy/${lecon}/`, import.meta.url));
const dossier = dossierArg ?? fileURLToPath(new URL(`../video/out/${lecon}/pour-elevenlabs/`, import.meta.url));
const plan = JSON.parse(readFileSync(`${public_}plan.json`, 'utf8'));
const duree = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

mkdirSync(`${public_}avatar/`, { recursive: true });
const erreurs = [];
let n = 0;
for (const s of plan.sections.flatMap((x) => x.scenes)) {
  n++;
  const nom = `${String(n).padStart(2, '0')}-${s.id}.mp4`;
  const source = `${dossier}/${nom}`;
  if (!existsSync(source)) { erreurs.push(`manquant : ${nom}`); continue; }
  const dv = duree(source);
  const da = plan.durees[s.id];
  if (Math.abs(dv - da) > 0.6) { erreurs.push(`${nom} : ${dv.toFixed(1)} s pour une voix de ${da.toFixed(1)} s (mauvaise piste ?)`); continue; }
  copyFileSync(source, `${public_}avatar/${s.id}.mp4`);
  console.log(`${nom.padEnd(24)} ${dv.toFixed(1)} s  ok`);
}
if (erreurs.length) {
  console.error(`\n${erreurs.length} problème(s), rien n'est activé :\n  ${erreurs.join('\n  ')}`);
  process.exit(1);
}
writeFileSync(`${public_}plan.json`, JSON.stringify({ ...plan, avatars: true }, null, 2));
console.log(`\n${n} avatars rangés ; la composition les utilise.`);
