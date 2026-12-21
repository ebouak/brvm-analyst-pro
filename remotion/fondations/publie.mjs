// Publie une ou plusieurs leçons Fondations dans le bucket R2 PRIVÉ de l'Academy, sous
// `academy-videos/<slug>/lecon-<numero>.mp4` et `.jpg` (mêmes clés que les versions précédentes,
// qu'elles remplacent). À lancer à la main, après relecture des vidéos.
//   node remotion/fondations/publie.mjs fond-l1 fond-l5 fond-l8
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { configAcademyR2, envoyerAcademy } from '../../video/academyR2.mjs';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../..');
const ASSETS = process.env.WESTBOURSE_ASSETS_ROOT ? path.resolve(process.env.WESTBOURSE_ASSETS_ROOT) : RACINE;
const PLAFOND = 50 * 1024 * 1024;

const ids = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!ids.length || ids.some((x) => !/^fond-l\d+$/.test(x))) {
  console.error('Usage : node remotion/fondations/publie.mjs fond-l1 [fond-l5 fond-l8]');
  process.exit(1);
}

const envTexte = [path.join(RACINE, 'video', '.env.local'), path.join(ASSETS, 'video', '.env.local'), path.join(RACINE, 'frontend', '.env.local'), path.join(ASSETS, 'frontend', '.env.local')]
  .filter((f) => fs.existsSync(f))
  .map((f) => fs.readFileSync(f, 'utf8').replace(/^﻿/, ''))
  .join('\n');
const lire = (...cles) => {
  for (const k of cles) {
    if (process.env[k]) return process.env[k].trim();
    const m = envTexte.match(new RegExp(`^${k}=(.*)$`, 'm'));
    if (m) return m[1].trim().replace(/^["']|["']$/g, '');
  }
  return '';
};
const { config: R2, erreur } = configAcademyR2(lire);
if (erreur) {
  console.error(erreur);
  process.exit(1);
}

for (const id of ids) {
  const plan = JSON.parse(fs.readFileSync(path.join(ICI, 'plans', `${id}.json`), 'utf8'));
  if (!plan.slug || !Number.isInteger(plan.numero)) throw new Error(`plans/${id}.json doit définir slug et numero`);
  const dir = path.join(process.env.FONDATIONS_SORTIE ? path.resolve(process.env.FONDATIONS_SORTIE) : path.join(RACINE, 'video', 'out', 'fondations'), id);
  const mp4 = path.join(dir, `${id}-final.mp4`);
  const jpg = path.join(dir, `${id}-poster.jpg`);
  if (!fs.existsSync(mp4) || !fs.existsSync(jpg)) throw new Error(`Rendu manquant pour ${id} : lancer assemble.mjs`);
  const video = fs.readFileSync(mp4);
  if (video.length > PLAFOND) throw new Error(`${id} : ${(video.length / 1e6).toFixed(1)} Mo dépasse le plafond de 50 Mo`);
  const base = `${plan.slug}/lecon-${plan.numero}`;
  await envoyerAcademy(R2, `${base}.jpg`, fs.readFileSync(jpg), 'image/jpeg');
  await envoyerAcademy(R2, `${base}.mp4`, video, 'video/mp4');
  console.log(`publiée  ${base}.mp4  ${(video.length / 1048576).toFixed(1)} Mo → /formations/academy/${plan.slug}?lecon=${plan.numero}`);
}
