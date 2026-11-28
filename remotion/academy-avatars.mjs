// Avatars parlants d'une leçon présentée (composition academy-presentateur).
//
// ElevenLabs Avatars n'a pas d'API : les vidéos se font À LA MAIN dans l'application, une
// piste de voix par génération, moins d'une minute chacune. Pour limiter les allers-retours,
// les scènes sont regroupées en BLOCS de moins de 55 s ; ce script reconnaît ensuite chaque
// vidéo rendue et la redécoupe en un clip par scène.
//
//   node academy-avatars.mjs <lecon> blocs             prépare video/out/<lecon>/pour-elevenlabs/blocs/
//   node academy-avatars.mjs <lecon> ajouter <mp4>…    reconnaît, recadre, découpe ; met à jour avatar/liste.json
//   node academy-avatars.mjs <lecon> etat              scènes avec et sans avatar
//
// Reconnaissance par la VOIX, jamais par le nom du fichier : le rythme parole/silence de la
// vidéo (pas de 10 ms) est comparé à celui de chaque bloc et de chaque scène. ElevenLabs
// retraite le son (la forme d'onde ne se compare plus), pas le rythme : les pauses tombent
// aux mêmes instants. Il faut un accord d'au moins 90 % ET que la référence couvre presque
// toute la parole de la vidéo, sinon refus : une bouche calée sur une autre phrase serait
// pire qu'une photo fixe.
// Le cadre de la présentatrice est retrouvé dans l'image (une composition ElevenLabs la pose
// entre deux bandes noires) en la comparant au portrait d'origine, puis recadré au format de
// ce portrait : la photo, qui reste dessous en fin de scène, prend le relais sans saut.
// Une voix régénérée change de durée : la composition écarte alors l'avatar périmé.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const [lecon, commande, ...videos] = process.argv.slice(2);
if (!lecon || !/^[a-z0-9-]+$/.test(lecon) || !['blocs', 'ajouter', 'etat'].includes(commande) || (commande === 'ajouter' && !videos.length)) {
  console.error('Usage : node academy-avatars.mjs <lecon> blocs | ajouter <video.mp4>… | etat');
  process.exit(1);
}

const racine = fileURLToPath(new URL('../', import.meta.url));
const public_ = fileURLToPath(new URL(`./public/academy/${lecon}/`, import.meta.url));
const dossierBlocs = fileURLToPath(new URL(`../video/out/${lecon}/pour-elevenlabs/blocs/`, import.meta.url));
const dossierAvatars = `${public_}avatar/`;
const fichierListe = `${dossierAvatars}liste.json`;
const plan = JSON.parse(readFileSync(`${public_}plan.json`, 'utf8'));
const scenes = plan.sections.flatMap((x) => x.scenes.map((s) => s.id));
const liste = existsSync(fichierListe) ? JSON.parse(readFileSync(fichierListe, 'utf8')) : {};
// Même règle que la composition (academy-presentateur.tsx, calculerPresentateur).
const valide = (id) => !!liste[id] && Math.abs(liste[id].duree - plan.durees[id]) < 0.05 && existsSync(`${dossierAvatars}${id}.mp4`);

const MAX_BLOC = 55; // secondes ; la génération ElevenLabs plafonne sous la minute
const SR = 16000;
const PAS = 160; // 10 ms à 16 kHz
const ACCORD_MIN = 0.9;
const COUVERTURE_MIN = 0.95;
const MARGE_FIN = 60; // la vidéo peut couper jusqu'à 0,6 s de silence final
const LARGEUR_CLIP = 640; // le carré fait 320 px à l'écran : deux fois sa largeur

const ffprobe = (f, champs) => execFileSync('ffprobe', ['-v', 'error', ...champs, '-of', 'csv=p=0', f]).toString().trim();
const duree = (f) => Number(ffprobe(f, ['-show_entries', 'format=duration']));

/** Son mono 16 kHz, en échantillons. */
function pcm(f) {
  const b = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vn', '-ac', '1', '-ar', String(SR), '-f', 's16le', '-'], { maxBuffer: 1 << 30 });
  const a = new Int16Array(b.length >> 1);
  for (let i = 0; i < a.length; i++) a[i] = b.readInt16LE(2 * i);
  return a;
}

/** Parole (1) ou silence (0) par pas de 10 ms, seuil relatif au niveau de la voix (ElevenLabs renormalise). */
function rythme(a) {
  const n = Math.floor(a.length / PAS);
  const db = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = 0; j < PAS; j++) {
      const v = a[i * PAS + j] / 32768;
      s += v * v;
    }
    db[i] = 10 * Math.log10(s / PAS + 1e-12);
  }
  const tri = Float64Array.from(db).sort();
  const seuil = tri[Math.floor(tri.length * 0.95)] - 28;
  return Uint8Array.from(db, (v) => (v > seuil ? 1 : 0));
}

/** Meilleur décalage k (en pas) tel que ref[i] ≈ video[k + i]. */
function aligner(video, ref) {
  const totalParole = video.reduce((a, v) => a + v, 0);
  let meilleur = { accord: -1, couverture: 0, k: 0 };
  for (let k = 0; k + ref.length - MARGE_FIN <= video.length; k++) {
    const fin = Math.min(ref.length, video.length - k);
    let accord = 0;
    let parole = 0;
    for (let i = 0; i < fin; i++) {
      if (video[k + i] === ref[i]) accord++;
      parole += video[k + i];
    }
    const score = accord / fin;
    if (score > meilleur.accord) meilleur = { accord: score, couverture: totalParole ? parole / totalParole : 0, k };
  }
  return meilleur;
}

/**
 * Cadre de la présentatrice dans l'image. Les bandes d'une composition ElevenLabs sont d'un
 * noir pur (moyenne de colonne ≈ 0) quand le fond du studio, très sombre, reste vers 9 : un
 * seuil par pixel (cropdetect) confond les deux, une moyenne par colonne et par ligne non.
 * Le cadre trouvé doit avoir le format du portrait de la leçon et lui RESSEMBLER
 * (corrélation normalisée, insensible aux retouches de luminosité) : une autre
 * présentatrice, ou un autre avatar, est refusée.
 */
function cadre(video, t) {
  const [fw, fh] = ffprobe(video, ['-select_streams', 'v:0', '-show_entries', 'stream=width,height']).split(',').map(Number);
  const gris = (args) => execFileSync('ffmpeg', ['-v', 'error', ...args, '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { maxBuffer: 1 << 28 });
  const pleine = gris(['-ss', t.toFixed(3), '-i', video, '-frames:v', '1']);
  const colonnes = Array.from({ length: fw }, (_, x) => { let s = 0; for (let y = 0; y < fh; y++) s += pleine[y * fw + x]; return s / fh; });
  const lignes = Array.from({ length: fh }, (_, y) => { let s = 0; for (let x = 0; x < fw; x++) s += pleine[y * fw + x]; return s / fw; });
  const bornes = (v) => [v.findIndex((m) => m > 4), v.length - 1 - [...v].reverse().findIndex((m) => m > 4)];
  const [x0, x1] = bornes(colonnes);
  const [y0, y1] = bornes(lignes);
  if (x0 < 0 || y0 < 0) throw new Error(`${basename(video)} : image noire à ${t.toFixed(2)} s, cadre introuvable`);
  const pair = (v) => Math.floor(v / 2) * 2;
  const [w, h, x, y] = [pair(x1 - x0 + 1), pair(y1 - y0 + 1), x0, y0];
  const portrait = `${racine}${plan.presentateur.portrait}`;
  const [pw, ph] = ffprobe(portrait, ['-show_entries', 'stream=width,height']).split(',').map(Number);
  if (Math.abs(w / h - pw / ph) > 0.02) throw new Error(`${basename(video)} : cadre ${w}x${h}, pas au format du portrait (${pw}x${ph})`);
  const [wr, hr] = [Math.round(w / 4), Math.round(h / 4)];
  const image = gris(['-ss', t.toFixed(3), '-i', video, '-frames:v', '1', '-vf', `crop=${w}:${h}:${x}:${y},scale=${wr}:${hr}`]);
  const ref = gris(['-i', portrait, '-vf', `scale=${wr}:${hr}`]);
  const n = wr * hr;
  const moy = (b) => { let s = 0; for (let i = 0; i < n; i++) s += b[i]; return s / n; };
  const [mi, mr] = [moy(image), moy(ref)];
  let [cov, vi, vr] = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const [a, b] = [image[i] - mi, ref[i] - mr];
    cov += a * b;
    vi += a * a;
    vr += b * b;
  }
  const ressemblance = cov / Math.sqrt(vi * vr + 1e-9);
  if (ressemblance < 0.6) throw new Error(`${basename(video)} : la présentatrice ne ressemble pas au portrait de la leçon (corrélation ${ressemblance.toFixed(2)})`);
  return { w, h, x, y, ressemblance };
}

/** Références comparables : chaque bloc préparé, et chaque scène seule. */
function references() {
  const refs = [];
  const fichierBlocs = `${dossierBlocs}blocs.json`;
  if (existsSync(fichierBlocs)) {
    for (const b of JSON.parse(readFileSync(fichierBlocs, 'utf8'))) {
      const f = `${dossierBlocs}${b.nom}.mp3`;
      if (existsSync(f)) refs.push({ nom: b.nom, scenes: b.scenes, debuts: b.debuts, rythme: rythme(pcm(f)) });
    }
  }
  for (const id of scenes) refs.push({ nom: id, scenes: [id], debuts: [0], rythme: rythme(pcm(`${public_}${id}.mp3`)) });
  return refs;
}

function ajouter() {
  mkdirSync(dossierAvatars, { recursive: true });
  const refs = references();
  let echecs = 0;
  for (const video of videos) {
    const nom = basename(video);
    if (!existsSync(video)) { console.error(`${nom} : introuvable`); echecs++; continue; }
    const rv = rythme(pcm(video));
    const essais = refs
      .filter((r) => r.rythme.length - MARGE_FIN <= rv.length)
      .map((r) => ({ r, ...aligner(rv, r.rythme) }))
      .filter((e) => e.accord >= ACCORD_MIN && e.couverture >= COUVERTURE_MIN)
      .sort((a, b) => b.accord - a.accord);
    if (!essais.length) {
      console.error(`${nom} : aucune piste de la leçon ne correspond à sa voix (accord ≥ ${ACCORD_MIN * 100} % exigé). Rien n'est ajouté.`);
      echecs++;
      continue;
    }
    const { r, accord, couverture, k } = essais[0];
    const decalage = (k * PAS) / SR;
    const dv = duree(video);
    const c = cadre(video, decalage + 0.2);
    console.log(`${nom} → ${r.nom} : accord ${(accord * 100).toFixed(1)} %, couverture ${(couverture * 100).toFixed(0)} %, voix à ${decalage.toFixed(2)} s, cadre ${c.w}x${c.h} en (${c.x}, ${c.y}), ressemblance au portrait ${c.ressemblance.toFixed(2)}`);
    r.scenes.forEach((id, i) => {
      const debut = decalage + r.debuts[i];
      const d = plan.durees[id];
      const manque = debut + d - dv;
      if (manque > 0.6) { console.error(`  ${id} : la vidéo s'arrête ${manque.toFixed(1)} s trop tôt, scène ignorée`); echecs++; return; }
      const filtres = [`crop=${c.w}:${c.h}:${c.x}:${c.y}`, `scale=${LARGEUR_CLIP}:-2`, ...(manque > 0 ? [`tpad=stop_mode=clone:stop_duration=${(manque + 0.1).toFixed(2)}`] : [])];
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-ss', debut.toFixed(3), '-i', video, '-t', d.toFixed(3), '-vf', filtres.join(','), '-an', '-r', '30', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${dossierAvatars}${id}.mp4`]);
      liste[id] = { duree: d, source: nom, reference: r.nom, decalage: Number(debut.toFixed(3)), accord: Number(accord.toFixed(3)), cadre: `${c.w}:${c.h}:${c.x}:${c.y}` };
      console.log(`  ${id.padEnd(14)} ${d.toFixed(2)} s  ok`);
    });
    writeFileSync(fichierListe, JSON.stringify(liste, null, 2));
  }
  etat();
  if (echecs) process.exit(1);
}

function blocs() {
  const restantes = scenes.filter((id) => !valide(id));
  if (!restantes.length) { console.log('Toutes les scènes ont leur avatar : aucun bloc à préparer.'); return; }
  const groupes = [];
  for (const id of restantes) {
    const g = groupes.at(-1);
    const contigu = g && scenes.indexOf(g.at(-1)) === scenes.indexOf(id) - 1;
    if (g && contigu && g.reduce((a, s) => a + plan.durees[s], 0) + plan.durees[id] <= MAX_BLOC) g.push(id);
    else groupes.push([id]);
  }
  mkdirSync(dossierBlocs, { recursive: true });
  for (const f of readdirSync(dossierBlocs)) if (/^bloc-\d+\.mp3$/.test(f)) rmSync(`${dossierBlocs}${f}`);
  const manifeste = groupes.map((g, n) => {
    const nom = `bloc-${n + 1}`;
    const entrees = g.flatMap((id) => ['-i', `${public_}${id}.mp3`]);
    const filtre = `${g.map((_, i) => `[${i}:a]`).join('')}concat=n=${g.length}:v=0:a=1`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', ...entrees, '-filter_complex', filtre, '-c:a', 'libmp3lame', '-q:a', '2', `${dossierBlocs}${nom}.mp3`]);
    const debuts = [];
    let t = 0;
    for (const id of g) { debuts.push(Number(t.toFixed(4))); t += pcm(`${public_}${id}.mp3`).length / SR; }
    return { nom, scenes: g, debuts, duree: Number(t.toFixed(2)) };
  });
  writeFileSync(`${dossierBlocs}blocs.json`, JSON.stringify(manifeste, null, 2));
  writeFileSync(
    `${dossierBlocs}LISEZ-MOI.txt`,
    [
      `Avatars parlants — ${lecon} — ${manifeste.length} génération(s) au lieu de ${restantes.length}`,
      '',
      'Chaque bloc enchaîne plusieurs scènes et dure moins d\'une minute.',
      'Pour CHAQUE bloc, dans ElevenLabs > Avatars :',
      '  1. Présentatrice : la même que pour les vidéos déjà faites (../portrait.png la montre).',
      '     Une autre présentatrice serait refusée à l’intégration.',
      '  2. Audio : importer le fichier bloc-N.mp3 (UN seul par génération), sans le remplacer',
      '     par une voix ElevenLabs.',
      '  3. Mêmes réglages que la vidéo d’intro, générer.',
      '  4. Télécharger la vidéo. Le nom importe peu : la voix suffit à la reconnaître,',
      '     et un fond noir autour de la présentatrice est retiré automatiquement.',
      '',
      'Ne pas régénérer la voix dans ElevenLabs : c\'est elle qui cale les documents.',
      'Les vidéos peuvent rester dans Téléchargements. Dire ensuite « avatars prêts ».',
      '',
      ...manifeste.map((b) => `${b.nom}.mp3  ${b.duree.toFixed(1)} s  ${b.scenes.join(', ')}`),
      '',
    ].join('\r\n'),
  );
  for (const b of manifeste) console.log(`${b.nom}.mp3  ${b.duree.toFixed(1).padStart(5)} s  ${b.scenes.join(', ')}`);
  console.log(`\n${manifeste.length} bloc(s) dans ${dossierBlocs}`);
}

function etat() {
  const faites = scenes.filter(valide);
  console.log(`\nAvatars : ${faites.length}/${scenes.length}`);
  for (const id of scenes) console.log(`  ${valide(id) ? '✓' : '·'} ${id.padEnd(14)} ${plan.durees[id].toFixed(2)} s${valide(id) ? `  (${liste[id].source})` : ''}`);
}

({ blocs, ajouter, etat })[commande]();
