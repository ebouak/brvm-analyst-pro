// Prépare les voix off, alignements mot-à-mot et (avec `--omnihuman`) les vidéos
// d'avatar IA OmniHuman 1.5 (via `belt`) pour la composition Remotion `academy-avatar`.
//
// Usage :
//   node avatar-genere.mjs <id>               -> voix ElevenLabs + alignement + estimation coût OmniHuman
//   node avatar-genere.mjs <id> --omnihuman   -> génère les .mp4 OmniHuman 1.5 (cache SHA-256 par scène)
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLE, VOIX } from './voix-elevenlabs.mjs';
import { genererSfxPourPlan } from './avatar-sfx.mjs';

const args = process.argv.slice(2);
const id = args.find((a) => !a.startsWith('--'));
const runOmni = args.includes('--omnihuman');

if (!id || !/^[a-z0-9_-]+$/.test(id)) {
  console.error('Usage : node avatar-genere.mjs <id> [--omnihuman]');
  process.exit(1);
}
if (!CLE) {
  console.error('ELEVENLABS_API_KEY absente de remotion/.env.local');
  process.exit(1);
}

const ICI = path.dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = path.join(ICI, 'avatar', `${id}.json`);
if (!existsSync(SOURCE_PATH)) {
  console.error(`Source introuvable : ${SOURCE_PATH}`);
  process.exit(1);
}

const src = JSON.parse(readFileSync(SOURCE_PATH, 'utf8'));
const OUT_REL = `avatar/${id}`;
const OUT_DIR = path.join(ICI, 'public', OUT_REL);
const CACHE_DIR = path.join(ICI, 'avatar', '.cache', id);
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(CACHE_DIR, { recursive: true });

const MODEL_VERSION = 'bytedance/omnihuman-1-5@3jbxhba2';
const empPath = path.join(OUT_DIR, 'empreintes.json');
const empreintes = existsSync(empPath) ? JSON.parse(readFileSync(empPath, 'utf8')) : {};

async function resoudreVoix(cfg) {
  const preferred = cfg?.voiceId;
  if (!preferred) return VOIX;
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': CLE } });
    if (r.ok) {
      const data = await r.json();
      if ((data.voices ?? []).some((v) => v.voice_id === preferred)) return preferred;
    }
  } catch { /* repli */ }
  return cfg?.fallbackVoiceId || VOIX;
}

async function tts(voiceId, texte, mp3Path) {
  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': CLE, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({
      text: texte,
      model_id: 'eleven_multilingual_v2',
      voice_settings: { stability: 0.45, similarity_boost: 0.80, style: 0.25, speed: 1.03, use_speaker_boost: true },
    }),
  });
  if (!r.ok) throw new Error(`ElevenLabs ${r.status} : ${(await r.text()).slice(0, 220)}`);
  writeFileSync(mp3Path, Buffer.from(await r.arrayBuffer()));
}

function alignementProportionnel(texte, duree) {
  const words = texte.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length));
  const sum = weights.reduce((a, b) => a + b, 0);
  let cur = 0.05;
  const usable = Math.max(0.3, duree - 0.1);
  return words.map((w, i) => {
    const dt = (weights[i] / sum) * usable;
    const row = { m: w, a: +cur.toFixed(3), b: +(cur + dt).toFixed(3) };
    cur += dt;
    return row;
  });
}

async function aligner(mp3Path, texte, duree) {
  const form = new FormData();
  form.append('file', new Blob([readFileSync(mp3Path)], { type: 'audio/mpeg' }), path.basename(mp3Path));
  form.append('text', texte);
  const r = await fetch('https://api.elevenlabs.io/v1/forced-alignment', {
    method: 'POST',
    headers: { 'xi-api-key': CLE },
    body: form,
  });
  if (!r.ok) return alignementProportionnel(texte, duree);
  const j = await r.json();
  const mots = (j.words ?? [])
    .filter((w) => /[\p{L}\p{N}]/u.test(w.text))
    .map((w) => ({ m: w.text.trim(), a: +w.start.toFixed(3), b: +w.end.toFixed(3) }));
  return mots.length ? mots : alignementProportionnel(texte, duree);
}

const sha256 = (bufOrStr) => createHash('sha256').update(bufOrStr).digest('hex').slice(0, 16);

function extraireUrlVideo(resData) {
  const candidats = [
    resData?.output?.video,
    resData?.video,
    resData?.data?.video,
    resData?.result?.output?.video,
    resData?.outputs?.video,
  ];
  for (const c of candidats) {
    if (typeof c === 'string' && c.trim()) return c.trim();
    if (c && typeof c === 'object') {
      const u = c.url ?? c.uri ?? c.path;
      if (typeof u === 'string' && u.trim()) return u.trim();
    }
  }
  return null;
}

async function telechargerAvecRetry(url, destPath, essais = 3) {
  for (let i = 1; i <= essais; i++) {
    try {
      const dl = await fetch(url);
      if (!dl.ok) throw new Error(`HTTP ${dl.status}`);
      writeFileSync(destPath, Buffer.from(await dl.arrayBuffer()));
      return;
    } catch (err) {
      if (i === essais) throw err;
      console.warn(`  [RETRY ${i}/${essais}] téléchargement vidéo : ${err.message}`);
      await new Promise((r) => setTimeout(r, 1500 * i));
    }
  }
}

const voiceId = await resoudreVoix(src.voice);
const avatarImgAbs = path.join(ICI, 'public', src.avatarImage);
if (!existsSync(avatarImgAbs)) {
  console.error(`Portrait de référence introuvable : ${avatarImgAbs}`);
  process.exit(1);
}
const avatarImgHash = sha256(readFileSync(avatarImgAbs));

console.log(`Avatar Remotion · id=${id} · voix=${voiceId} · mode=${runOmni ? 'VOIX + OMNIHUMAN 1.5' : 'VOIX + APERÇU (sans appel payant)'}`);

let totalAvatarSec = 0;
const scenesTropLongues = [];
const scenesOut = [];

for (const sc of src.scenes) {
  const mp3Rel = `${OUT_REL}/${sc.id}.mp3`;
  const mp3Abs = path.join(ICI, 'public', mp3Rel);
  const motsAbs = path.join(OUT_DIR, `${sc.id}.mots.json`);
  const voiceKey = `${voiceId}\n${sc.voix}`;
  const vHash = sha256(voiceKey);
  const reuseVoice = existsSync(mp3Abs) && existsSync(motsAbs) && empreintes[`v_${sc.id}`] === vHash;

  if (!reuseVoice) {
    await tts(voiceId, sc.voix, mp3Abs);
  }
  const duree = Number(
    execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', mp3Abs])
      .toString()
      .trim(),
  );
  let mots;
  if (!reuseVoice) {
    mots = await aligner(mp3Abs, sc.voix, duree);
    writeFileSync(motsAbs, JSON.stringify(mots));
    empreintes[`v_${sc.id}`] = vHash;
    writeFileSync(empPath, JSON.stringify(empreintes, null, 2));
  } else {
    mots = JSON.parse(readFileSync(motsAbs, 'utf8'));
  }

  let avatarFramesDir = null;
  let avatarFrameCount = null;
  if (sc.mode !== 'slide_only') {
    if (duree > 15.0) {
      if (runOmni) throw new Error(`Scène avatar « ${sc.id} » trop longue (${duree.toFixed(2)} s > 15,0 s max recommandé par OmniHuman 1.5). Raccourcissez son texte.`);
      scenesTropLongues.push(`« ${sc.id} » ${duree.toFixed(2)} s`);
    }
    totalAvatarSec += duree;
    const mp4Cache = path.join(CACHE_DIR, `${sc.id}.mp4`);
    const framesRel = `${OUT_REL}/frames/${sc.id}`;
    const framesAbs = path.join(ICI, 'public', framesRel);
    const aHash = sha256(`${MODEL_VERSION}\n${avatarImgHash}\n${vHash}`);
    const existingFrames = existsSync(framesAbs) ? readdirSync(framesAbs).filter((f) => f.endsWith('.jpg')).length : 0;
    const reuseVideo = existsSync(mp4Cache) && existingFrames > 0 && empreintes[`a_${sc.id}`] === aHash;

    const extraireFrames = () => {
      rmSync(framesAbs, { recursive: true, force: true });
      mkdirSync(framesAbs, { recursive: true });
      execFileSync(
        'ffmpeg',
        ['-v', 'error', '-y', '-i', mp4Cache, '-vf', 'scale=1280:-2,fps=30', '-q:v', '3', path.join(framesAbs, '%04d.jpg')],
        { stdio: 'inherit' },
      );
      return readdirSync(framesAbs).filter((f) => f.endsWith('.jpg')).length;
    };

    if (reuseVideo) {
      avatarFramesDir = framesRel;
      avatarFrameCount = existingFrames;
      console.log(`  [AVATAR] ${sc.id.padEnd(12)} ${duree.toFixed(2)} s · ${existingFrames} frames en cache`);
    } else if (existsSync(mp4Cache) && empreintes[`a_${sc.id}`] === aHash) {
      avatarFramesDir = framesRel;
      avatarFrameCount = extraireFrames();
      console.log(`  [AVATAR] ${sc.id.padEnd(12)} ${duree.toFixed(2)} s · ${avatarFrameCount} frames extraites du cache`);
    } else if (runOmni) {
      const inputJsonPath = path.join(OUT_DIR, `${sc.id}.omni.input.json`);
      const resultJsonPath = path.join(OUT_DIR, `${sc.id}.omni.result.json`);
      const canReuseResult =
        existsSync(resultJsonPath) &&
        existsSync(inputJsonPath) &&
        (() => {
          try {
            const prevInput = JSON.parse(readFileSync(inputJsonPath, 'utf8'));
            return prevInput?._hash === aHash;
          } catch { return false; }
        })() &&
        Boolean(extraireUrlVideo(JSON.parse(readFileSync(resultJsonPath, 'utf8'))));

      if (!canReuseResult) {
        writeFileSync(
          inputJsonPath,
          JSON.stringify({ _hash: aHash, audio: mp3Abs, image: avatarImgAbs, mask_index: 0 }, null, 2),
        );
        empreintes[`i_${sc.id}`] = aHash;
        writeFileSync(empPath, JSON.stringify(empreintes, null, 2));
        for (let essai = 1; essai <= 2; essai++) {
          console.log(`  [OMNIHUMAN] ${sc.id} (${duree.toFixed(2)} s) → appel ${MODEL_VERSION} (essai ${essai}/2)…`);
          execFileSync(
            'belt',
            ['app', 'run', MODEL_VERSION, '--input', inputJsonPath, '--save', resultJsonPath, '--json'],
            { stdio: 'inherit' },
          );
          const check = JSON.parse(readFileSync(resultJsonPath, 'utf8'));
          if (extraireUrlVideo(check)) break;
          console.warn(`  [WARN] ${sc.id} sans vidéo (${check?.error || check?.status_text || 'échec'})`);
          if (essai < 2) await new Promise((r) => setTimeout(r, 8000));
        }
      } else {
        console.log(`  [REPRISE] ${sc.id} → URL vidéo déjà présente dans ${path.basename(resultJsonPath)}`);
      }
      const resData = JSON.parse(readFileSync(resultJsonPath, 'utf8'));
      const videoUrl = extraireUrlVideo(resData);
      if (!videoUrl) {
        throw new Error(`Réponse OmniHuman sans URL vidéo pour ${sc.id} (${resultJsonPath})`);
      }
      if (/^https?:\/\//i.test(videoUrl)) {
        await telechargerAvecRetry(videoUrl, mp4Cache, 4);
      } else if (existsSync(videoUrl)) {
        writeFileSync(mp4Cache, readFileSync(videoUrl));
      } else {
        throw new Error(`Chemin ou URL vidéo invalide pour ${sc.id} : ${videoUrl}`);
      }
      avatarFramesDir = framesRel;
      avatarFrameCount = extraireFrames();
      empreintes[`a_${sc.id}`] = aHash;
      writeFileSync(empPath, JSON.stringify(empreintes, null, 2));
      console.log(`  [AVATAR] ${sc.id.padEnd(12)} ${avatarFrameCount} frames extraites → ${framesRel}`);
    } else {
      console.log(`  [APERÇU] ${sc.id.padEnd(12)} ${duree.toFixed(2)} s · image de référence (lancer --omnihuman pour animer)`);
    }
  } else {
    console.log(`  [SLIDE]  ${sc.id.padEnd(12)} ${duree.toFixed(2)} s · voix seule`);
  }

  scenesOut.push({
    id: sc.id,
    mode: sc.mode,
    badge: sc.badge ?? null,
    titre: sc.titre,
    voix: sc.voix,
    duree: +duree.toFixed(3),
    audioFile: mp3Rel,
    avatarVideo: null,
    avatarFramesDir,
    avatarFrameCount,
    mots,
    contenu: sc.contenu ?? null,
  });
}

writeFileSync(empPath, JSON.stringify(empreintes, null, 2));
const planOut = {
  id: src.id,
  slug: src.slug,
  numero: src.numero,
  titreCours: src.titreCours,
  bandeau: src.bandeau,
  presentateur: src.presentateur,
  avatarImage: src.avatarImage,
  scenes: scenesOut,
};
const planPath = path.join(OUT_DIR, 'plan.json');
writeFileSync(planPath, JSON.stringify(planOut, null, 2));
genererSfxPourPlan(id);

console.log(`Plan écrit → ${planPath}`);
console.log(`Durée avatar totale : ${totalAvatarSec.toFixed(1)} s · Coût estimé OmniHuman 1.5 (~0,12 $/s) : ~${(totalAvatarSec * 0.12).toFixed(2)} $`);

if (scenesTropLongues.length) console.log(`ATTENTION scènes > 15 s (OmniHuman refusera) : ${scenesTropLongues.join(', ')}`);
