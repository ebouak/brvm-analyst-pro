import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sujet, texte, html } from './brief.mjs';

const SEANCE_V3 = {
  seance: '2026-09-07',
  date_fr: '7 septembre 2026',
  valeurs: 47,
  hausses: 18,
  baisses: 27,
  stables: 2,
  capitaux_fcfa: 3502668934,
  capitaux_estimes: false,
  transactions: 1428,
  composite: { valeur: 553.02, variation_pct: 0.81 },
  indices_phares: [
    { code: 'BRVMC', nom: 'BRVM Composite', valeur: 553.02, variation_pct: 0.81, ytd_pct: 14.62 },
    { code: 'BRVM30', nom: 'BRVM 30', valeur: 268.45, variation_pct: 0.94, ytd_pct: 16.18 },
    { code: 'BRVMPRES', nom: 'BRVM Prestige', valeur: 204.1, variation_pct: -0.22, ytd_pct: 11.05 },
  ],
  compartiments: {
    actions: { lignes_cotees: 47, volume: 612480, valeur_fcfa: 3502668934, valeur_estimee: false, capitalisation_fcfa: 10245800000000 },
    obligations: { lignes_cotees: 14, lignes_actives: 5, volume: 48250, valeur_fcfa: 492350000 },
  },
  ligne_lourde: { code: 'SNTS', part_pct: 24.43, variation_pct: 0.52 },
  top_capitaux: [
    { code: 'SNTS', designation: 'SONATEL', cours: 24500, variation_pct: 0.52, capitaux_fcfa: 855702020, part_pct: 24.43 },
    { code: 'SGBC', designation: 'SOCIETE GENERALE CI', cours: 21400, variation_pct: 1.9, capitaux_fcfa: 539411015, part_pct: 15.4 },
  ],
  meilleures5: [{ code: 'NSBC', cours: 8600, variation_pct: 7.49 }],
  pires5: [{ code: 'SOGC', cours: 4255, variation_pct: -7.5 }],
  intraday_indice: [
    { t: '2026-09-07T09:15:00Z', valeur: 548.58 },
    { t: '2026-09-07T12:00:00Z', valeur: 551.3 },
    { t: '2026-09-07T14:35:00Z', valeur: 553.02 },
  ],
  historique_indice: [
    { date: '2026-09-01', valeur: 546 },
    { date: '2026-09-02', valeur: 547 },
    { date: '2026-09-03', valeur: 548 },
    { date: '2026-09-04', valeur: 548.58 },
    { date: '2026-09-07', valeur: 553.02 },
  ],
  climat_marche: {
    date_marche: '2026-09-07',
    score_100: 76.2,
    regime_cle: 'tension_extreme',
    regime_libelle: 'Tension extrême',
    volatilite_brvmv_pct: 14.8,
    drawdown_composite_pct: -3.4,
  },
  dividendes_a_venir: [
    {
      code: 'SNTS',
      exercice: 2025,
      montant_net: 1650,
      avis_brvm: '214-2026 BRVMDG',
      ex_date: '2026-09-14',
      payment_date: '2026-09-18',
      deja_detache: false,
      cours_jour: 24500,
      rendement_net_pct: (1650 / 24500) * 100,
    },
  ],
  agenda: [{ date: '2026-09-10', type: 'ag', code: 'NSBC', nature: 'ordinaire' }],
  publications_officielles: [
    {
      source: 'publication',
      code: 'NSBC',
      etiquette: 'NSBC · Publication société',
      reference: 'Rapport S1 2026',
      titre: 'États financiers semestriels au 30 juin 2026',
      date: '2026-09-07',
      url: 'https://www.westbourse.com/publications/nsbc-s1.pdf',
      a_document_direct: true,
    },
  ],
  secteurs: [{ secteur: 'Télécommunications', valeurs: 3, hausses: 2, part_pct: 39.4 }],
};

const PERSO = {
  valeur: 2450000,
  ecart: 12700,
  pct: 0.52,
  sansCours: 0,
  lignes: [{ code: 'SNTS', quantite: 100, cours: 24500, variation_pct: 0.52, ecart: 12700 }],
};

test('Brief v3 : objet, ordre des blocs abonnés, zéro traceur et zéro conseil', () => {
  const s = sujet(SEANCE_V3);
  assert.match(s, /BRVM Composite \+0,81 % \(\+14,62 % en 2026\)/);

  const h = html(SEANCE_V3, { perso: PERSO });
  const t = texte(SEANCE_V3, { perso: PERSO });

  // Les 7 ajouts v3 sont présents dans le HTML et dans le texte brut
  assert.match(h, /BRVM 30/);
  assert.match(h, /BRVM Prestige/);
  assert.match(h, /Activité par compartiment/);
  assert.match(h, /Obligations/);
  assert.match(h, /Les 3 valeurs les plus échangées/);
  assert.match(h, /https:\/\/www\.westbourse\.com\/actions\/NSBC/);
  assert.match(h, /Climat de marché WESTBOURSE/);
  assert.match(h, /Aucun signal d’achat ni de vente/);
  assert.match(h, /Prochains dividendes &amp; assemblées \(45 jours\)/);
  assert.match(h, /6,73 %/); // rendement net SNTS 1650 / 24500
  assert.match(h, /Télécharger \/ ouvrir le document →/);

  assert.match(t, /INDICES OFFICIELS BRVM/);
  assert.match(t, /COMPARTIMENTS ACTIONS & OBLIGATIONS/);
  assert.match(t, /CLIMAT DE MARCHÉ WESTBOURSE/);
  assert.match(t, /PROCHAINS DIVIDENDES \(45 JOURS\)/);
  assert.match(t, /AVIS OFFICIELS BRVM & PUBLICATIONS DÉPOSÉES/);

  // Ordre validé : Bandeau 3 indices -> Votre séance -> Compartiments -> Palmarès
  const posIndices = h.indexOf('BRVM Prestige');
  const posPerso = h.indexOf('Votre séance');
  const posComp = h.indexOf('Activité par compartiment');
  const posHausses = h.indexOf('Les plus fortes hausses');
  assert.ok(posIndices > 0 && posPerso > posIndices && posComp > posPerso && posHausses > posComp);

  // Aucune balise <img ni SVG dans l'e-mail (100 % résilient au blocage d'images et zéro pixel)
  assert.doesNotMatch(h, /<img\b/i);
  assert.doesNotMatch(h, /<svg\b/i);
  // Zéro causalité interdite
  assert.doesNotMatch(h, /portée? par|plombée? par/i);
});

test('Brief v3 : rétrocompatibilité complète sur une fiche v1/v2 minimale', () => {
  const minimal = {
    seance: '2026-09-07',
    date_fr: '7 septembre 2026',
    valeurs: 47,
    hausses: 18,
    baisses: 27,
    stables: 2,
    capitaux_fcfa: 3502668934,
    capitaux_estimes: false,
    composite: { valeur: 553.02, variation_pct: 0.81 },
    meilleures5: [{ code: 'NSBC', cours: 8600, variation_pct: 7.49 }],
    pires5: [{ code: 'SOGC', cours: 4255, variation_pct: -7.5 }],
  };
  const h = html(minimal);
  const t = texte(minimal);
  assert.match(h, /BRVM Composite/);
  assert.doesNotMatch(h, /Activité par compartiment/);
  assert.doesNotMatch(h, /Climat de marché WESTBOURSE/);
  assert.doesNotMatch(h, /Prochains dividendes/);
  assert.match(t, /L’ESSENTIEL DE LA SÉANCE/);
});
