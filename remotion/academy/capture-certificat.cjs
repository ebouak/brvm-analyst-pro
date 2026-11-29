// Page publique d'un certificat : le nom du titulaire et la référence sont MASQUÉS avant la capture
// (donnée personnelle) ; la mise en page est la vraie.
const path = require('path');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const ID = process.argv[2];
(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ viewport: { width: 1000, height: 900 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  const p = await ctx.newPage();
  await p.goto('http://localhost:3120/certificat/' + ID, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await p.waitForTimeout(3500);
  for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); break; } }
  await p.evaluate(() => {
    const h = document.querySelector('h1'); if (h) h.textContent = 'Prénom Nom';
    document.querySelectorAll('span,p').forEach((e) => { if (/^Réf\./.test(e.textContent || '') && e.children.length === 0) e.textContent = 'Réf. ········'; if (/^Vérification publique/.test(e.textContent || '')) e.textContent = 'Vérification publique : westbourse.com/certificat/········'; });
    document.querySelectorAll('img').forEach((i) => { if (/qr|data:image/.test(i.src)) i.style.filter = 'blur(10px)'; });
  });
  await p.waitForTimeout(500);
  const carte = p.locator('h1').locator('xpath=ancestor::div[contains(@class,"rounded")][1]');
  await p.screenshot({ path: path.resolve(__dirname, '../public/academy/presentation/certificat-public.png') });
  console.log(await p.evaluate(() => document.body.innerText.slice(0, 600)));
  await nav.close();
})();
