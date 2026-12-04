import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  nettoyerResume,
  precedentDe,
  coursSeance,
  pointsIntraday,
  construireAgenda,
  votreSeance,
  construireIndicesPhares,
  construireCompartiments,
  construireTopCapitaux,
  construireDividendesAVenir,
  construirePublicationsOfficielles,
  construireClimatMarche,
} from './briefDonnees.mjs';

test('nettoyerResume écarte le texte d’un mur payant et les résumés trop courts', () => {
  assert.equal(nettoyerResume('Ce contenu est réservé aux membres. Visitez le site et connectez-vous ou bien adhérez pour le lire.'), null);
  assert.equal(nettoyerResume('Trop court.'), null);
  assert.equal(nettoyerResume(null), null);
  const vrai = 'La société annonce un résultat net en hausse de 12 % sur le premier semestre, porté par ses activités de détail.';
  assert.equal(nettoyerResume(`  ${vrai}  `), vrai);
});

test('precedentDe prend cours_precedent, sinon le déduit de la variation publiée', () => {
  assert.equal(precedentDe({ cours_precedent: 25500, cours_jour: 26000, variation_pct: 1.96 }), 25500);
  assert.equal(precedentDe({ cours_precedent: null, cours_jour: 102, variation_pct: 2 }), 100);
  assert.equal(precedentDe({ cours_precedent: null, cours_jour: null, variation_pct: 2 }), null);
});

test('coursSeance garde les valeurs cotées avec leur veille', () => {
  const c = coursSeance([
    { code: 'SNTS', cours_jour: 4040, variation_pct: -1.22, cours_precedent: 4090 },
    { code: 'XXXX', cours_jour: null, variation_pct: null },
  ]);
  assert.deepEqual(c, [{ code: 'SNTS', cours: 4040, variation_pct: -1.22, precedent: 4090 }]);
});

test('pointsIntraday trie, écarte les trous et les répétitions après la séance', () => {
  const p = pointsIntraday([
    { captured_at: '2026-11-23T09:30:00+00:00', valeur: 312.5 },
    { captured_at: '2026-11-23T09:15:00+00:00', valeur: 311.9 },
    { captured_at: '2026-11-23T09:45:00+00:00', valeur: null },
    { captured_at: '2026-11-23T15:45:00+00:00', valeur: 313.1 },
    { captured_at: '2026-11-23T21:30:00+00:00', valeur: 313.1 },
  ]);
  assert.deepEqual(p.map((x) => x.valeur), [311.9, 312.5, 313.1]);
});

test('construireAgenda : lignes fiables seulement, dans la fenêtre, triées', () => {
  const a = construireAgenda({
    seance: '2026-11-21',
    dividendes: [
      { code: 'SNTS', exercice: 2025, ex_date: '2026-11-25', payment_date: '2026-12-05', montant: 1655 },
      { code: 'ORAC', exercice: 2025, ex_date: '2026-11-24', payment_date: '2026-11-27', montant: 704 },
      { code: 'ZERO', exercice: 2025, ex_date: '2026-11-24', payment_date: null, montant: 0 },
      { code: 'SANS', exercice: null, ex_date: '2026-11-24', payment_date: null, montant: 300 },
      { code: 'PASS', exercice: 2025, ex_date: '2026-11-20', payment_date: null, montant: 300 },
    ],
    assemblees: [
      { code: 'PALC', nature_cle: 'ordinaire', date_ag: '2026-11-26', dernier_bulletin: '2026-11-21' },
      { code: 'VIEL', nature_cle: 'mixte', date_ag: '2026-11-26', dernier_bulletin: '2026-10-01' },
    ],
    dernierBulletin: '2026-11-21',
  });
  assert.deepEqual(a.map((i) => `${i.date} ${i.type} ${i.code}`), [
    '2026-11-24 detachement ORAC',
    '2026-11-25 detachement SNTS',
    '2026-11-26 ag PALC',
    '2026-11-27 paiement ORAC',
  ]);
});

test('votreSeance : variation du jour des positions, liquidités exclues, rien d’estimé', () => {
  const m = { cours_seance: [
    { code: 'SNTS', cours: 4040, variation_pct: -1.22, precedent: 4090 },
    { code: 'PALC', cours: 7600, variation_pct: 2.01, precedent: 7450 },
  ] };
  const r = votreSeance([
    { code: 'SNTS', quantite: 100 },
    { code: 'PALC', quantite: 10 },
    { code: 'PALC', quantite: 10 },
    { code: 'LIQUIDITES', quantite: 1 },
    { code: 'ABSN', quantite: 5 },
  ], m);
  assert.equal(r.ecart, 100 * (4040 - 4090) + 20 * (7600 - 7450));
  assert.equal(r.valeur, 100 * 4040 + 20 * 7600);
  assert.equal(r.sansCours, 1);
  assert.deepEqual(r.lignes.map((l) => l.code), ['SNTS', 'PALC']);
  assert.ok(Math.abs(r.pct - (r.ecart / (100 * 4090 + 20 * 7450)) * 100) < 1e-9);
});

test('votreSeance : rien à dire sans position valorisable', () => {
  assert.equal(votreSeance([{ code: 'LIQUIDITES', quantite: 1 }], { cours_seance: [] }), null);
  assert.equal(votreSeance([], { cours_seance: [] }), null);
});


test('construireIndicesPhares : trio officiel + YTD depuis la première séance de l’année', () => {
  const res = construireIndicesPhares(
    [
      { code: 'BRVMC', valeur: 550, variation_pct: 0.8 },
      { code: 'BRVM30', valeur: 275, variation_pct: 1.1 },
      { code: 'BRVMPRES', valeur: 210, variation_pct: -0.2 },
      { code: 'BRVM-FIN', valeur: 120, variation_pct: 0.5 },
    ],
    [
      { code: 'BRVMC', date_marche: '2026-01-05', valeur: 510 },
      { code: 'BRVMC', date_marche: '2026-01-02', valeur: 500 },
      { code: 'BRVM30', date_marche: '2026-01-02', valeur: 250 },
    ],
    '2026-09-07',
  );
  assert.deepEqual(res.map((i) => i.code), ['BRVMC', 'BRVM30', 'BRVMPRES']);
  assert.ok(Math.abs(res[0].ytd_pct - 10) < 1e-9);
  assert.ok(Math.abs(res[1].ytd_pct - 10) < 1e-9);
  assert.equal(res[2].ytd_pct, null);
});

test('construireCompartiments : sépare Actions et Obligations et n’invente pas de capitalisation partielle', () => {
  const c = construireCompartiments({
    actions: [
      { code: 'SNTS', cours_jour: 24500, variation_pct: 0.5, volume: 1000, valeur_echangee: 24500000 },
      { code: 'SGBC', cours_jour: 21000, variation_pct: -1.0, volume: 500, valeur_echangee: 10500000 },
    ],
    obligations: [
      { code: 'TPCI.O1', cours_jour: 10000, volume: 200, valeur_echangee: 2000000 },
      { code: 'BOAD.O2', cours_jour: 10000, volume: 0, valeur_echangee: 0 },
    ],
    instruments: [{ code: 'SNTS', shares: 100000000 }], // < 30 titres : cap globale masquée
  });
  assert.equal(c.actions.lignes_cotees, 2);
  assert.equal(c.actions.valeur_fcfa, 35000000);
  assert.equal(c.actions.capitalisation_fcfa, null);
  assert.equal(c.obligations.lignes_cotees, 2);
  assert.equal(c.obligations.lignes_actives, 1);
  assert.equal(c.obligations.valeur_fcfa, 2000000);
});

test('construireTopCapitaux : classe par capitaux décroissants et calcule la part du marché', () => {
  const top = construireTopCapitaux([
    { code: 'A', designation: 'Alpha', cours_jour: 1000, variation_pct: 1, valeur_echangee: 200000 },
    { code: 'B', designation: 'Beta', cours_jour: 2000, variation_pct: -2, valeur_echangee: 600000 },
    { code: 'C', designation: 'Gamma', cours_jour: 500, variation_pct: 0, valeur_echangee: 200000 },
  ], 2);
  assert.deepEqual(top.map((x) => x.code), ['B', 'A']);
  assert.ok(Math.abs(top[0].part_pct - 60) < 1e-9);
});

test('construireDividendesAVenir : fenêtre J+45, max 6, rendement nul si déjà détaché, exclut les payés', () => {
  const divs = construireDividendesAVenir({
    seance: '2026-09-07',
    cours: [
      { code: 'SNTS', cours: 20000 },
      { code: 'ORAC', cours: 10000 },
    ],
    dividendes: [
      // À détacher : rendement calculé (1600 / 20000 = 8 %)
      { code: 'SNTS', exercice: 2025, montant: 1600, avis_brvm: '214-2026', ex_date: '2026-09-15', payment_date: '2026-09-25' },
      // Déjà détaché mais paiement futur : retenu SANS rendement trompeur
      { code: 'ORAC', exercice: 2025, montant: 700, avis_brvm: '201-2026', ex_date: '2026-09-03', payment_date: '2026-09-20' },
      // Déjà payé : exclu
      { code: 'PAYE', exercice: 2025, montant: 500, ex_date: '2026-06-01', payment_date: '2026-06-15' },
      // Au-delà de J+45 : exclu
      { code: 'LOIN', exercice: 2025, montant: 500, ex_date: '2026-11-15', payment_date: '2026-11-30' },
    ],
  });
  assert.deepEqual(divs.map((d) => d.code), ['SNTS', 'ORAC']);
  assert.ok(Math.abs(divs[0].rendement_net_pct - 8) < 1e-9);
  assert.equal(divs[0].deja_detache, false);
  assert.equal(divs[1].deja_detache, true);
  assert.equal(divs[1].rendement_net_pct, null);
});

test('construirePublicationsOfficielles : privilégie les documents récents avec lien PDF direct', () => {
  const pubs = construirePublicationsOfficielles({
    seance: '2026-09-07',
    publications: [
      { code: 'NSBC', date_publication: '2026-09-07', libelle: 'Rapport semestriel S1 2026 certifié', type_publication: 'Rapport S1', source_url: 'https://exemple.org/nsbc.pdf' },
    ],
    avisBoc: [
      { categorie: 'avis', entite: 'BRVM', code: null, numero: '234-2026', objet: 'Première cotation de l’emprunt TPCI 5,90 %', date_bulletin: '2026-09-07' },
    ],
  });
  assert.equal(pubs.length, 2);
  assert.equal(pubs[0].a_document_direct, true);
  assert.equal(pubs[0].url, 'https://exemple.org/nsbc.pdf');
  assert.equal(pubs[1].etiquette, 'BRVM · Avis officiel');
});

test('construireClimatMarche : descriptif contemporain, rejeté au-delà de 5 jours', () => {
  const ok = construireClimatMarche(
    {
      date_marche: '2026-09-07',
      stress_index: 76.23,
      regime: 'tension_extreme',
      composantes: { volatilite_brvmv: { valeur_brute: 14.8 } },
      observables_marche: { drawdown_brvmc_pct: -6.4 },
      variation_5j_pts: 3.1,
    },
    '2026-09-07',
  );
  assert.equal(ok.score_100, 76.23);
  assert.equal(ok.regime_libelle, 'Tension extrême');
  assert.equal(ok.volatilite_brvmv_pct, 14.8);
  assert.equal(ok.drawdown_composite_pct, -6.4);

  const perime = construireClimatMarche(
    { date_marche: '2026-08-20', stress_index: 50, regime: 'tension_elevee' },
    '2026-09-07',
  );
  assert.equal(perime, null);
});
