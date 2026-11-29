// Seconde passe : sections précises des leçons et panneaux de l'Academy (voir capture-presentation.cjs).
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require(path.resolve(__dirname, '../../frontend/node_modules/playwright'));
const SORTIE = path.resolve(__dirname, '../public/academy/presentation');
const ETAT = path.join(os.tmpdir(), 'westbourse-qa', 'actif-state.json');
const N2 = 'http://localhost:3120/formations/academy/academy-niveau-2-fondamental?lecon=';
const SHOTS = [
  ['cas', 9, /Cas réel : le compte de résultat/, 70],
  ['dividende', 9, /Simulez le dividende/, 70],
  ['pieges', 9, /Les pièges de lecture/, 70],
  ['fiche', 9, /Fiche mémo/, 70],
  ['pratiquer', 9, /Pratiquer sur WestBourse/, 70],
  ['per', 10, /Faites le calcul/, 70],
  ['per-pas', 10, /calculé pas à pas/, 70],
  ['labo', 11, /Laboratoire de valorisation/, 70],
  ['enquete', 11, /Enquête : refaites/, 70],
  ['banque-bilan', 12, /Anatomie du bilan/, 70],
  ['banque-labo', 12, /Laboratoire de performance bancaire/, 70],
  ['banque-cascade', 12, /Du produit net bancaire/, 70],
];
(async () => {
  const nav = await chromium.launch();
  const ctx = await nav.newContext({ storageState: ETAT, viewport: { width: 1440, height: 810 }, deviceScaleFactor: 2, reducedMotion: 'reduce', locale: 'fr-FR' });
  const p = await ctx.newPage();
  const refuse = async () => { for (const t of ['Tout refuser', 'Refuser']) { const b = p.getByRole('button', { name: t }).first(); if (await b.count()) { await b.click().catch(() => {}); return; } } };
  const boites = {};
  let courant = null;
  const aller = async (l) => { if (courant === l) return; await p.goto(N2 + l, { waitUntil: 'domcontentloaded', timeout: 120000 }); await p.waitForTimeout(3500); await refuse(); courant = l; };
  const cible = process.argv[2];
  for (const [nom, l, re, off] of SHOTS) {
    if (cible && cible !== nom) continue;
    try {
      await aller(l);
      const h = p.locator('h2,h3').filter({ hasText: re }).first();
      await h.scrollIntoViewIfNeeded();
      await h.evaluate((e, o) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - o), off);
      await p.waitForTimeout(900);
      const bloc = await h.evaluate((e) => { const r = (x) => { const b = x.getBoundingClientRect(); return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) }; }; let n = e.nextElementSibling; while (n && n.getBoundingClientRect().height < 40) n = n.nextElementSibling; return { titre: r(e), bloc: n ? r(n) : null }; });
      boites[nom] = bloc;
      await p.screenshot({ path: path.join(SORTIE, nom + '.png') });
      console.log('ok', nom, JSON.stringify(bloc));
    } catch (e) { console.log('ECHEC', nom, String(e).slice(0, 120)); }
  }
  // panneaux de la barre d'outils (leçon 1)
  const outils = [['presentation', 'Mode présentation'], ['flashcards', 'Révision & Flashcards'], ['notes', 'Notes & outils']];
  for (const [nom, label] of outils) {
    if (cible && cible !== nom) continue;
    try {
      courant = null; await aller(9);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p.getByText(label, { exact: false }).first().click();
      await p.waitForTimeout(1800);
      await p.screenshot({ path: path.join(SORTIE, nom + '.png') });
      console.log('ok', nom);
    } catch (e) { console.log('ECHEC', nom, String(e).slice(0, 120)); }
  }
  fs.writeFileSync(path.join(SORTIE, 'boites.json'), JSON.stringify(boites, null, 1));
  await nav.close();
})();
