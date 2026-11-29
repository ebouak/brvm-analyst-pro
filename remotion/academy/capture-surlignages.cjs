// Rectangles (px source, capture ×2) des éléments à surligner dans la vidéo ; même défilement que les captures.
const path = require('path'), os = require('os'), fs = require('fs');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const SORTIE = path.resolve(__dirname, '../public/academy/presentation');
const N2 = 'http://localhost:3120/formations/academy/academy-niveau-2-fondamental?lecon=';
(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ storageState: path.join(os.tmpdir(), 'westbourse-qa', 'actif-state.json'), viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  const p = await ctx.newPage();
  const out = {};
  const box = async (nom, loc) => { const b = await loc.first().boundingBox(); out[nom] = b ? { x: Math.round(b.x * 2), y: Math.round(b.y * 2), w: Math.round(b.width * 2), h: Math.round(b.height * 2) } : null; };
  const charge = async (url) => { await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForTimeout(3500); for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); break; } } };
  const defile = async (re, off = 70) => { const h = p.locator('h2,h3').filter({ hasText: re }).first(); await h.scrollIntoViewIfNeeded(); await h.evaluate((e, o) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - o), off); await p.waitForTimeout(800); };
  await charge(N2 + 9);
  await defile(/Simulez le dividende/);
  await box('dividende-resultats', p.getByText('Dividende brut', { exact: true }).first().locator('xpath=ancestor::*[contains(@class,"grid") or self::section][1]'));
  await box('dividende-saisie', p.getByText('Nombre d’actions', { exact: false }).first().locator('xpath=ancestor::*[self::div][2]'));
  console.log('dividende ok');
  await charge(N2 + 11);
  await defile(/Enquête : refaites/);
  await box('enquete-verifier', p.getByRole('button', { name: 'Vérifier' }));
  await charge('http://localhost:3120/formations/academy/examen/debutant');
  await box('examen-seuil', p.getByText('Seuil de réussite', { exact: false }));
  await box('examen-bouton', p.getByRole('button', { name: /Commencer/ }).or(p.getByRole('link', { name: /Commencer/ })));
  // quiz : la bonne réponse après un clic
  await charge(N2 + 9);
  const k = p.locator('#lp-quiz-titre').first(); await k.scrollIntoViewIfNeeded(); await k.evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 90)); await p.waitForTimeout(700);
  await p.locator('.lp-quiz-item').first().locator('.lp-quiz-option').nth(0).click(); await p.waitForTimeout(500);
  await box('quiz-juste', p.locator('.lp-quiz-option--juste'));
  await box('quiz-explication', p.locator('.lp-quiz-explication'));
  fs.writeFileSync(path.join(SORTIE, 'surlignages.json'), JSON.stringify(out, null, 1));
  console.log(JSON.stringify(out));
  await nav.close();
})();
