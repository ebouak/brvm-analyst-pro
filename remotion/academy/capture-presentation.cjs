// Captures RÉELLES de l'Academy pour la vidéo de présentation (academy-presentation).
// Serveur local `next dev -p 3120` + session de test (frontend/scripts/qa-sessions-locales.mjs).
// Usage : node remotion/academy/capture-presentation.cjs [planche]
const path = require('path');
const fs = require('fs');
const os = require('os');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const SORTIE = path.resolve(__dirname, '../public/academy/presentation');
const ETAT = path.join(os.tmpdir(), 'westbourse-qa', 'actif-state.json');
const BASE = 'http://localhost:3120';
const N2 = '/formations/academy/academy-niveau-2-fondamental';

(async () => {
  fs.mkdirSync(SORTIE, { recursive: true });
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ storageState: ETAT, viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  await ctx.addInitScript(() => { try { localStorage.setItem('ws_splash_seen', '1'); sessionStorage.setItem('ws_splash_seen', '1'); } catch {} });
  const p = await ctx.newPage();
  const refuse = async () => { for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); return; } } };
  const va = async (url, nom, attente = 2500, avant) => {
    await p.goto(BASE + url, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await p.waitForTimeout(attente); await refuse();
    if (avant) await avant();
    await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(SORTIE, nom + '.png') });
    console.log(nom, p.url());
  };
  const cible = process.argv[2];
  const etapes = {
    catalogue: () => va('/formations', 'catalogue'),
    hub: () => va('/formations/academy', 'hub'),
    l9: () => va(N2 + '?lecon=9', 'l9'),
    l10: () => va(N2 + '?lecon=10', 'l10'),
    l11: () => va(N2 + '?lecon=11', 'l11'),
    l12: () => va(N2 + '?lecon=12', 'l12'),
    certificat: () => va('/formations/academy/certificat', 'certificat'),
    examen: () => va('/formations/academy/examen/debutant', 'examen'),
  };
  for (const [k, f] of Object.entries(etapes)) if (!cible || cible === k) { try { await f(); } catch (e) { console.log('ECHEC', k, String(e).slice(0, 150)); } }
  await nav.close();
})();
