// Synthétise les bruitages (SFX) synchronisés aux mots-clés + une nappe rythmée
// discrète (Fa majeur, 120 BPM, harmonisée avec l'habillage WESTBOURSE) pour chaque
// scène d'un `plan.json` Remotion `academy-avatar`.
//
// Usage : node avatar-sfx.mjs <id>
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const SR = 48000;
const RESPIRATION = 0.5;
const QUEUE_FIN = 1.0;

function seededRng(seed0 = 20261127) {
  let s = seed0 | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

const normWord = (w) =>
  String(w || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');

function trouverTempsMot(mots, patterns, fallbackT, minT = 0.2) {
  if (!Array.isArray(mots) || !mots.length) return Math.max(minT, fallbackT);
  const cleaned = mots.map((w) => ({ t: w.a, s: normWord(w.m) }));
  for (const pat of patterns) {
    if (pat.includes(' ')) {
      const parts = pat.split(' ').map(normWord);
      for (let i = 0; i <= cleaned.length - parts.length; i++) {
        if (cleaned[i].t < minT) continue;
        let ok = true;
        for (let j = 0; j < parts.length; j++) {
          if (cleaned[i + j].s !== parts[j]) {
            ok = false;
            break;
          }
        }
        if (ok) return +cleaned[i].t.toFixed(3);
      }
    } else {
      const target = normWord(pat);
      const hit = cleaned.find((w) => w.t >= minT && (w.s === target || w.s.startsWith(target)));
      if (hit) return +hit.t.toFixed(3);
    }
  }
  return +Math.max(minT, fallbackT).toFixed(3);
}

export function calculerCuesScene(sc, idx) {
  const d = sc.duree || 8;
  const mots = sc.mots || [];
  const cues = [];
  if (idx > 0) cues.push({ t: 0.02, type: 'glitch' });

  const type = sc.contenu?.type;
  if (type === 'browser_hero') {
    for (let k = 0; k < 6; k++) cues.push({ t: +(0.18 + k * 0.14).toFixed(3), type: 'key' });
    cues.push({ t: 1.08, type: 'whoosh' });
    const tReady = trouverTempsMot(mots, ['aujourd', 'voyons', 'concretement'], 2.1, 1.4);
    cues.push({ t: tReady, type: 'ding', label: 'ready' });
    const tC1 = trouverTempsMot(mots, ['ouvrir', 'compte'], 3.8, tReady + 0.6);
    const tC2 = trouverTempsMot(mots, ['premier', 'ordre'], 5.6, tC1 + 0.7);
    const tC3 = trouverTempsMot(mots, ['brvm', 'erreur'], 7.4, tC2 + 0.7);
    cues.push({ t: tC1, type: 'pop', step: 0 });
    cues.push({ t: tC2, type: 'pop', step: 1 });
    cues.push({ t: tC3, type: 'pop', step: 2 });
    cues.push({ t: +(Math.min(d - 0.5, tC3 + 0.7)).toFixed(3), type: 'slam', label: 'badge' });
  } else if (type === 'pipeline') {
    cues.push({ t: 0.22, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['s g i', 'sgi', 'agrees', 'agreee', 'chez'], d * 0.36, 1.2);
    const t2 = trouverTempsMot(mots, ['ouvre', 'compte', 'dossier'], Math.max(t1 + 1.1, d * 0.56), t1 + 0.8);
    const t3 = trouverTempsMot(mots, ['depose', 'fonds'], Math.max(t2 + 1.0, d * 0.74), t2 + 0.8);
    const t4 = trouverTempsMot(mots, ['transmet', 'ordre', 'puis'], Math.max(t3 + 1.0, d * 0.88), t3 + 0.8);
    [t1, t2, t3, t4].forEach((t, step) => {
      cues.push({ t: +Math.min(d - 0.35, t).toFixed(3), type: step === 3 ? 'ding' : 'pop', step });
    });
  } else if (type === 'checklist_app') {
    cues.push({ t: 0.2, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['agrement', 'officiel', 'a m f'], d * 0.35, 1.6);
    const t2 = trouverTempsMot(mots, ['grille', 'tarifaire', 'complete'], d * 0.56, t1 + 0.9);
    const t3 = trouverTempsMot(mots, ['plateforme', 'ligne'], d * 0.72, t2 + 0.9);
    const t4 = trouverTempsMot(mots, ['depot', 'minimum'], d * 0.86, t3 + 0.9);
    cues.push({ t: t1, type: 'ding', step: 0 });
    cues.push({ t: t2, type: 'pop', step: 1 });
    cues.push({ t: t3, type: 'pop', step: 2 });
    cues.push({ t: Math.min(d - 0.4, t4), type: 'ding', step: 3 });
  } else if (type === 'order_duel') {
    cues.push({ t: 0.2, type: 'whoosh' });
    const tLim = trouverTempsMot(mots, ['limite', 'fixer', 'maximum'], d * 0.3, 1.3);
    const tLock = Math.min(d * 0.62, +(tLim + 1.25).toFixed(3));
    const tMieux = trouverTempsMot(mots, ['mieux', 'plutot', 'accepte'], d * 0.66, tLock + 0.5);
    cues.push({ t: tLim, type: 'click', label: 'limit' });
    cues.push({ t: tLock, type: 'ding', label: 'lock' });
    cues.push({ t: tMieux, type: 'alert', label: 'mieux' });
    cues.push({ t: +Math.min(d - 0.35, tMieux + 0.95).toFixed(3), type: 'alert', label: 'spike' });
  } else if (type === 'calculator_kpis') {
    cues.push({ t: 0.2, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['vingt', 'actions', 'dix'], 1.4, 0.7);
    const t2 = trouverTempsMot(mots, ['pour', 'cent', 'frais'], d * 0.48, t1 + 0.8);
    const t3 = trouverTempsMot(mots, ['coutent', 'deux'], d * 0.68, t2 + 0.8);
    for (let k = 0; k < 4; k++) cues.push({ t: +(t1 + k * 0.14).toFixed(3), type: 'tick' });
    cues.push({ t: t1, type: 'pop', step: 0 });
    cues.push({ t: t2, type: 'pop', step: 1 });
    for (let k = 0; k < 4; k++) cues.push({ t: +(t3 - 0.32 + k * 0.08).toFixed(3), type: 'tick' });
    cues.push({ t: t3, type: 'slam', step: 2 });
    cues.push({ t: +(t3 + 0.08).toFixed(3), type: 'ding', label: 'total' });
  } else if (type === 'alerts_grid') {
    cues.push({ t: 0.18, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['acheter', 'mieux', 'echange'], d * 0.28, 1.1);
    const t2 = trouverTempsMot(mots, ['multiplier', 'petits', 'ordres'], d * 0.54, t1 + 1.0);
    const t3 = trouverTempsMot(mots, ['hors', 's g i'], d * 0.78, t2 + 1.0);
    cues.push({ t: t1, type: 'alert', step: 0 });
    cues.push({ t: t2, type: 'alert', step: 1 });
    cues.push({ t: t3, type: 'alert', step: 2 });
    cues.push({ t: +Math.min(d - 0.3, t3 + 0.95).toFixed(3), type: 'slam', label: 'rule' });
  } else if (type === 'summary_deck') {
    cues.push({ t: 0.18, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['s g i', 'agrees', 'agreee'], d * 0.2, 0.9);
    const t2 = trouverTempsMot(mots, ['verifiez', 'frais', 'compte'], d * 0.42, t1 + 1.0);
    const t3 = trouverTempsMot(mots, ['limitee', 'limite', 'utilisez'], d * 0.64, t2 + 1.0);
    const t4 = trouverTempsMot(mots, ['outils', 'comparateur', 'consultez'], d * 0.82, t3 + 0.9);
    [t1, t2, t3, t4].forEach((t, step) => cues.push({ t, type: step === 3 ? 'ding' : 'pop', step }));
  } else if (type === 'cta_browser') {
    cues.push({ t: 0.2, type: 'whoosh' });
    const t1 = trouverTempsMot(mots, ['simulateur', 'frais'], d * 0.34, 1.3);
    const t2 = trouverTempsMot(mots, ['comparateur', 's g i'], d * 0.52, t1 + 0.8);
    const tClick = trouverTempsMot(mots, ['ceci', 'conseil'], d * 0.72, t2 + 0.8);
    cues.push({ t: t1, type: 'pop', step: 0 });
    cues.push({ t: t2, type: 'pop', step: 1 });
    cues.push({ t: tClick, type: 'click', label: 'cta' });
    cues.push({ t: +(tClick + 0.08).toFixed(3), type: 'ding', label: 'cta_done' });
  }

  return cues.sort((a, b) => a.t - b.t);
}

function synthSceneWav(sc, cues, isLast, outWav) {
  const totalFrames = Math.max(45, Math.ceil((sc.duree + RESPIRATION + (isLast ? QUEUE_FIN : 0)) * FPS));
  const totalSamples = Math.ceil((totalFrames / FPS) * SR);
  const L = new Float64Array(totalSamples);
  const R = new Float64Array(totalSamples);
  const rng = seededRng(20261127 + sc.id.split('').reduce((a, ch) => a + ch.charCodeAt(0) * 31, 0));

  const add = (i, lv, rv = lv) => {
    if (i < 0 || i >= totalSamples) return;
    L[i] += lv;
    R[i] += rv;
  };

  const panGains = (pan) => [Math.sqrt(0.5 * (1 - pan)), Math.sqrt(0.5 * (1 + pan))];

  const addTone = (t0, dur, f0, f1, amp, wave = 'sine', pan = 0, atk = 0.005) => {
    const start = Math.floor(t0 * SR);
    const count = Math.floor(dur * SR);
    const [gl, gr] = panGains(pan);
    let phase = 0;
    for (let k = 0; k < count; k++) {
      const idx = start + k;
      if (idx >= totalSamples) break;
      const u = k / Math.max(1, count - 1);
      const t = k / SR;
      const freq = f1 && f1 !== f0 ? f0 * Math.pow(f1 / f0, u) : f0;
      phase += (2 * Math.PI * freq) / SR;
      const envA = t < atk ? t / Math.max(1e-4, atk) : 1;
      const envD = Math.exp(-u * 4.5);
      const env = envA * envD;
      let val = 0;
      if (wave === 'sine') val = Math.sin(phase);
      else if (wave === 'tri') val = (2 / Math.PI) * Math.asin(Math.sin(phase));
      else if (wave === 'saw') val = 2 * ((phase / (2 * Math.PI)) % 1) - 1;
      const s = val * amp * env;
      add(idx, s * gl, s * gr);
    }
  };

  // Bruit filtré simple (biquad temps réel)
  const addNoiseSweep = (t0, dur, fStart, fEnd, q, amp, pan0 = 0, pan1 = 0) => {
    const start = Math.floor(t0 * SR);
    const count = Math.floor(dur * SR);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let k = 0; k < count; k++) {
      const idx = start + k;
      if (idx >= totalSamples) break;
      const u = k / Math.max(1, count - 1);
      const freq = fStart * Math.pow(fEnd / fStart, u);
      const w0 = (2 * Math.PI * freq) / SR;
      const alpha = Math.sin(w0) / (2 * q);
      const b0 = alpha, b1 = 0, b2 = -alpha;
      const a0 = 1 + alpha, a1 = -2 * Math.cos(w0), a2 = 1 - alpha;
      const x = rng() * 2 - 1;
      const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
      x2 = x1; x1 = x; y2 = y1; y1 = y;
      const env = Math.sin(Math.PI * u) * amp;
      const pan = pan0 + (pan1 - pan0) * u;
      const [gl, gr] = panGains(pan);
      add(idx, y * env * gl, y * env * gr);
    }
  };

  // 1. Nappe rythmée discrète (Fa majeur : F4-A4-C5, C4-G4-E5, Dm, Bb) à 120 BPM
  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const ACC = [
    [65, 69, 72, 76],
    [60, 67, 72, 76],
    [62, 69, 72, 77],
    [58, 65, 70, 74],
  ];
  const BEAT = 0.5;
  const maxBedT = Math.max(0.5, sc.duree + 0.15);
  for (let b = 0; b * BEAT < maxBedT; b++) {
    const at = b * BEAT;
    const acc = ACC[Math.floor(b / 4) % 4];
    const subFreq = midi(acc[0] - 24);
    if (b % 2 === 0) addTone(at, 0.25, Math.max(55, subFreq), Math.max(42, subFreq * 0.72), 0.16, 'sine', 0, 0.008);
    // Arpège feutré à la croche
    [0, 0.25].forEach((off, j) => {
      const tNote = at + off;
      if (tNote < maxBedT) {
        addTone(tNote, 0.25, midi(acc[(b * 2 + j) % 4]), null, 0.055, 'tri', j === 0 ? -0.18 : 0.18, 0.012);
      }
    });
    // Micro-charleston sur le contretemps
    if (at + 0.25 < maxBedT) {
      addNoiseSweep(at + 0.25, 0.036, 7500, 9500, 1.3, 0.07, 0.22, 0.22);
    }
  }

  // 2. Effets spéciaux / bruitages avant-plan synchronisés
  for (const c of cues) {
    const t = Math.max(0.005, c.t);
    switch (c.type) {
      case 'glitch':
        addNoiseSweep(t, 0.17, 1600, 5200, 2.0, 0.85, -0.7, 0.7);
        addTone(t, 0.14, 1950, 480, 0.48, 'saw', 0.45, 0.002);
        addTone(t, 0.20, 125, 42, 0.92, 'sine', 0, 0.003);
        break;
      case 'whoosh':
        addNoiseSweep(t, 0.30, 320, 3800, 1.7, 0.75, -0.5, 0.5);
        addTone(t, 0.24, 160, 340, 0.24, 'sine', 0, 0.03);
        break;
      case 'key':
        addTone(t, 0.042, 1750, 680, 0.42, 'sine', (rng() - 0.5) * 0.4, 0.002);
        addNoiseSweep(t, 0.026, 3200, 5000, 1.4, 0.48, 0, 0);
        break;
      case 'pop':
        addTone(t, 0.13, 420, 1240, 0.72, 'sine', 0.15, 0.004);
        addTone(t + 0.015, 0.10, 880, 1560, 0.34, 'tri', -0.15, 0.004);
        break;
      case 'tick':
        addTone(t, 0.035, 1480, 920, 0.45, 'sine', 0.1, 0.002);
        break;
      case 'click':
        addNoiseSweep(t, 0.020, 3600, 6200, 1.3, 0.76, 0, 0);
        addTone(t, 0.08, 920, 310, 0.68, 'sine', 0, 0.002);
        break;
      case 'ding':
        addTone(t, 0.52, 880, 880, 0.55, 'sine', 0.2, 0.004);
        addTone(t + 0.02, 0.48, 1318.5, 1318.5, 0.36, 'tri', -0.2, 0.005);
        addTone(t + 0.04, 0.45, 1760, 1760, 0.24, 'sine', 0, 0.005);
        break;
      case 'alert':
        addTone(t, 0.24, 185, 65, 0.88, 'sine', 0, 0.004);
        addTone(t, 0.26, 520, 360, 0.46, 'saw', -0.25, 0.004);
        addNoiseSweep(t, 0.12, 1400, 2600, 1.7, 0.52, 0.25, -0.25);
        break;
      case 'slam':
        addTone(t, 0.36, 145, 38, 1.05, 'sine', 0, 0.003);
        addNoiseSweep(t, 0.10, 900, 2600, 1.1, 0.68, 0, 0);
        break;
      default:
        break;
    }
  }

  // Soft-knee limiter pour garantir crêtes audibles et 0 saturation (> -1.0 dB)
  const buf = Buffer.allocUnsafe(44 + totalSamples * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + totalSamples * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(totalSamples * 4, 40);

  for (let i = 0, o = 44; i < totalSamples; i++, o += 4) {
    const sl = Math.tanh(L[i]) * 0.85;
    const sr = Math.tanh(R[i]) * 0.85;
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sl * 32767))), o);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(sr * 32767))), o + 2);
  }
  writeFileSync(outWav, buf);
}

export function genererSfxPourPlan(id) {
  const outRel = `avatar/${id}`;
  const planPath = path.join(ICI, 'public', outRel, 'plan.json');
  if (!existsSync(planPath)) {
    throw new Error(`plan.json introuvable : ${planPath}`);
  }
  const plan = JSON.parse(readFileSync(planPath, 'utf8'));
  const sfxDirRel = `${outRel}/sfx`;
  const sfxDirAbs = path.join(ICI, 'public', sfxDirRel);
  mkdirSync(sfxDirAbs, { recursive: true });

  plan.scenes = plan.scenes.map((sc, idx) => {
    const isLast = idx === plan.scenes.length - 1;
    const cues = calculerCuesScene(sc, idx);
    const wavRel = `${sfxDirRel}/${sc.id}.wav`;
    const wavAbs = path.join(ICI, 'public', wavRel);
    synthSceneWav(sc, cues, isLast, wavAbs);
    console.log(`  [SFX] ${sc.id.padEnd(12)} ${cues.length} effets → ${wavRel}`);
    return { ...sc, sfxFile: wavRel, cues };
  });

  writeFileSync(planPath, JSON.stringify(plan, null, 2));
  console.log(`SFX écrits dans → ${planPath}`);
  return plan;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const id = process.argv[2];
  if (!id || !/^[a-z0-9_-]+$/.test(id)) {
    console.error('Usage : node avatar-sfx.mjs <id>');
    process.exit(1);
  }
  genererSfxPourPlan(id);
}
