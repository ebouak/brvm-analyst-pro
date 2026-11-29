// Catalogue de l'Academy, défilé jusqu'aux cartes de niveaux.
const path = require('path'), os = require('os');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const SORTIE = path.resolve(__dirname, '../public/academy/presentation');
(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ storageState: path.join(os.tmpdir(), 'westbourse-qa', 'actif-state.json'), viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:3120/formations/academy', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForTimeout(3500);
  for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); break; } }
  for (const [nom, y] of [['hub-b', 560], ['hub-c', 1000]]) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(900); await p.screenshot({ path: path.join(SORTIE, nom + '.png') }); }
  console.log(await p.evaluate(() => [...document.querySelectorAll('h2,h3')].map((e) => e.textContent.trim().slice(0, 50)).slice(0, 25).join(' | ')));
  await nav.close();
})();
