// Publie la vidéo finale Academy + Avatar dans le bucket R2 PRIVÉ (R2_BUCKET_PRIVE)
// sous `academy-videos/<slug>/lecon-<numero>.mp4` et `.jpg` (video/academyR2.mjs).
//
// Usage : node avatar-publie.mjs <id> [--sans-habillage]
// Assemble automatiquement `out/avatar-<id>-corps.mp4` avec l'habillage officiel
// WESTBOURSE (intro + outro) s'il est présent, encode web (< 50 Mo) et publie.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { configAcademyR2, envoyerAcademy } from '../video/academyR2.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const sansHabillage = args.includes('--sans-habillage');
if (!id || !/^[a-z0-9_-]+$/.test(id)) {
  console.error('Usage : node avatar-publie.mjs <id> [--sans-habillage]   (ex. n1-l6)');
  process.exit(1);
}

const plan = JSON.parse(readFileSync(new URL(`./avatar/${id}.json`, import.meta.url), 'utf8'));
if (!plan.slug || !Number.isInteger(plan.numero)) {
  console.error(`avatar/${id}.json doit porter « slug » et « numero ».`);
  process.exit(1);
}

const RACINE = fileURLToPath(new URL('..', import.meta.url));
const envLocal = [`${RACINE}video/.env.local`, `${RACINE}frontend/.env.local`]
  .filter((f) => existsSync(f))
  .map((f) => readFileSync(f, 'utf8').replace(/^\uFEFF/, ''))
  .join('\n');

const lire = (...cles) => {
  for (const k of cles) {
    if (process.env[k]) return process.env[k].trim();
    const m = envLocal.match(new RegExp(`^${k}=(.*)$`, 'm'));
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
};

const { config: R2, erreur } = configAcademyR2(lire);
if (erreur) {
  console.error(erreur);
  process.exit(1);
}

const corps = fileURLToPath(new URL(`./out/avatar-${id}-corps.mp4`, import.meta.url));
const source = fileURLToPath(new URL(`./out/avatar-${id}.mp4`, import.meta.url));
const web = fileURLToPath(new URL(`./out/avatar-${id}-web.mp4`, import.meta.url));
const affiche = fileURLToPath(new URL(`./out/avatar-${id}.jpg`, import.meta.url));
const assembleScript = fileURLToPath(new URL('../video/habillage/render.mjs', import.meta.url));

if (!sansHabillage && existsSync(corps)) {
  if (!existsSync(source) || statSync(corps).mtimeMs > statSync(source).mtimeMs) {
    console.log(`Assemblage habillage officiel WESTBOURSE (intro + ${id} + outro)…`);
    execFileSync('node', [assembleScript, 'assemble', corps, source], { stdio: 'inherit' });
  }
}

if (!existsSync(source)) {
  console.error(`Rendu absent : ${source}`);
  process.exit(1);
}

const PLAFOND = 50 * 1024 * 1024;
const SEUIL_DIRECT = 48 * 1024 * 1024;
const corpsDejaAssemble = !sansHabillage && existsSync(corps) && statSync(source).size <= SEUIL_DIRECT;

if (corpsDejaAssemble) {
  copyFileSync(source, web);
  console.log(`Fichier assemblé déjà optimisé (${(statSync(web).size / 1e6).toFixed(2)} Mo) → réencodage ignoré.`);
} else if (!existsSync(web) || statSync(web).mtimeMs < statSync(source).mtimeMs) {
  execFileSync(
    'ffmpeg',
    [
      '-v', 'error', '-y', '-i', source,
      '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '25', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', web,
    ],
    { stdio: 'inherit' },
  );
}
execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', '12', '-i', source, '-frames:v', '1', '-q:v', '3', affiche], {
  stdio: 'inherit',
});

const envoyer = async (fichier, chemin, type) => {
  const octets = readFileSync(fichier);
  if (octets.length > PLAFOND) {
    throw new Error(`${chemin} : ${(octets.length / 1e6).toFixed(1)} Mo dépasse 50 Mo`);
  }
  await envoyerAcademy(R2, chemin, octets, type);
  console.log(`envoyé  ${chemin}  ${(octets.length / 1e6).toFixed(2)} Mo`);
};

await envoyer(affiche, `${plan.slug}/lecon-${plan.numero}.jpg`, 'image/jpeg');
await envoyer(web, `${plan.slug}/lecon-${plan.numero}.mp4`, 'video/mp4');
console.log(`Publiée : /formations/academy/${plan.slug}?lecon=${plan.numero}`);
