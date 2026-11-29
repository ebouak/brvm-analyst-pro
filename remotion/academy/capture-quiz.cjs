// Quiz de la leçon 1 (niveau 2) : une réponse choisie, correction et explication affichées.
const path = require('path'), os = require('os');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const SORTIE = path.resolve(__dirname, '../public/academy/presentation');
(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ storageState: path.join(os.tmpdir(), 'westbourse-qa', 'actif-state.json'), viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:3120/formations/academy/academy-niveau-2-fondamental?lecon=9', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForTimeout(3500);
  for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); break; } }
  const k = p.locator('.lp-quiz-kicker, #lp-quiz-titre').first();
  await k.scrollIntoViewIfNeeded();
  await k.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 90));
  await p.waitForTimeout(700);
  await p.screenshot({ path: path.join(SORTIE, 'quiz-avant.png') });
  const opts = p.locator('.lp-quiz-item').first().locator('.lp-quiz-option');
  console.log('options', await opts.count());
  await opts.nth(0).click();
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(SORTIE, 'quiz-apres.png') });
  console.log(await p.locator('.lp-quiz-item').first().innerText());
  await nav.close();
})();
