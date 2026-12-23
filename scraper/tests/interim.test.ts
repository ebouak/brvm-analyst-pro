import { describe, expect, it } from 'vitest';
import { periodeDuLibelle, lireCodePeriode, typePeriode } from '../src/interim/periode.js';
import { verifierExtraction, bornesCumul, schemaExtraction, controleDateArrete } from '../src/interim/extraction.js';
import { attestationSeule, choisirPublications, fichierContredit, lignesInterim, periodeDuFichier } from '../src/interim/selection.js';

describe('periodeDuLibelle — libellés réels de la base', () => {
  it.each([
    ["Rapport d'activités - 1er semestre 2026 - SOCIETE GENERALE CI", '2026-S1'],
    ["Rapport d'activités - 1er trimestre 2026 - SONATEL SN", '2026-T1'],
    ["Rapport d'activités - 2eme trimestre 2026 - SAFCA CI", '2026-S1'],
    ["Rapport d'activités et Etats financiers IFRS - 1er semestre 2026 - BIIC BN", '2026-S1'],
    ['Etats financiers - 1er semestre 2026 - BOA BF', '2026-S1'],
    ["Rapport d'activités - 3ème trimestre 2025 - SONATEL SN", '2025-T3'],
    ["Rapport d'examen limité sur les informations financières intermediaires - 1er semestre 2026 - ETI TG", '2026-S1'],
    ["Rapport d'Examen Limité des CAC sur les Etats financiers au 30 juin 2026 - CORIS BANK INTERNATIONAL BF", '2026-S1'],
    ['Etats financiers au 31 mars 2026 - TEST', '2026-T1'],
    ['Etats financiers au 30 septembre 2025 - TEST', '2025-T3'],
    // Le 4e trimestre n'est pas une période intermédiaire (= l'exercice, couvert
    // par l'annuel) : le trimestre restant est le seul candidat, rien à deviner.
    ["Rapport d'activité - 4ème trimestre 2025 et du 1er trimestre 2026 - VIVO ENERGY CI", '2026-T1'],
  ])('%s → %s', (libelle, attendu) => {
    const p = periodeDuLibelle(libelle);
    expect(p ? `${p.annee}-${p.code}` : null).toBe(attendu);
  });

  it.each([
    'Bilan semestriel du contrat de liquidité -1er semestre 2026 - BOA SN',
    'Attestation des Commissaires Aux Comptes  - 1er semestre 2026 - SIB CI',
    'Rapport des Commissaires Aux Comptes - 1er semestre 2026 - BRIDGE BANK GROUP CI',
    // Deux périodes intermédiaires : vraiment ambigu, on n'en tire rien.
    "Rapport d'activité - 1er trimestre 2026 et du 1er semestre 2026 - X",
    // Le 4e trimestre seul ne laisse aucune période intermédiaire.
    "Rapport d'activité - 4ème trimestre 2025 - X",
    'Etats financiers IFRS - Exercice 2025 - SERVAIR ABIDJAN  CI',
    "Rapport d'activités - 2eme semestre 2025 - X",
  ])('écarte « %s »', (libelle) => {
    expect(periodeDuLibelle(libelle)).toBeNull();
  });
});

describe('codes de période', () => {
  it('lit et type les codes', () => {
    expect(lireCodePeriode('2026-S1')).toEqual({ annee: 2026, code: 'S1' });
    expect(lireCodePeriode('2025')).toBeNull();
    expect(typePeriode('S1')).toBe('semestriel');
    expect(typePeriode('T1')).toBe('trimestre');
  });
});

describe('verifierExtraction', () => {
  const ex = (periodes: object[], extra: object = {}) =>
    schemaExtraction.parse({ devise_source: 'fcfa', cumul_depuis_debut_exercice: true, periodes, ...extra });
  const sgbc = ex([
    { annee: 2026, revenu_total: 134_059e6, pnb: 134_059e6, resultat_net: 53_350e6 },
    { annee: 2025, revenu_total: 132_011e6, pnb: 132_011e6, resultat_net: 53_077e6 },
  ]);
  const cible = { annee: 2026, code: 'S1' as const };

  it('accepte un semestre cohérent avec l’annuel précédent', () => {
    expect(verifierExtraction(sgbc, cible, { revenu_total: 270_000e6, resultat_net: 110_000e6 }).ok).toBe(true);
  });

  it('REJETTE une erreur d’unité (montants restés en millions)', () => {
    const faux = ex([{ annee: 2026, revenu_total: 134_059, resultat_net: 53_350 }]);
    const v = verifierExtraction(faux, cible, { revenu_total: 270_000e6, resultat_net: 110_000e6 });
    expect(v.ok).toBe(false);
    expect(v.motifs.join()).toMatch(/annuel précédent/);
  });

  it('REJETTE un trimestre isolé présenté comme semestre', () => {
    expect(verifierExtraction(ex(sgbc.periodes, { cumul_depuis_debut_exercice: false }), cible, null).ok).toBe(false);
  });

  it('REJETTE une devise étrangère', () => {
    expect(verifierExtraction(ex(sgbc.periodes, { devise_source: 'usd' }), cible, null).ok).toBe(false);
  });

  it('REJETTE l’absence de la colonne de l’année courante', () => {
    expect(verifierExtraction(ex([sgbc.periodes[1]]), cible, null).ok).toBe(false);
  });

  it('REJETTE un résultat net absurde face au chiffre d’affaires', () => {
    const v = verifierExtraction(ex([{ annee: 2026, revenu_total: 10e9, resultat_net: 90e9 }]), cible, null);
    expect(v.ok).toBe(false);
  });

  it('REJETTE une extraction vide', () => {
    expect(verifierExtraction(ex([{ annee: 2026 }]), cible, null).ok).toBe(false);
  });

  // ── Date d'arrêté (2026-12-22) : chiffres réels lus dans les PDF officiels ──
  // SAPH : le rapport « au 30 septembre 2026 » (CA 232 474 M, RN 9 703 M) avait
  // été écrit en S1 2026 le 2026-10-19 ; le vrai S1 vaut 138 173 M / 2 206 M.
  const saphAnnuel2025 = { revenu_total: 340_831e6, resultat_net: 24_972e6 };
  const saphT3 = ex(
    [
      { annee: 2026, revenu_total: 232_474e6, resultat_net: 9_703e6 },
      { annee: 2025, revenu_total: 253_723e6, resultat_net: 23_154e6 },
    ],
    { date_arrete: '2026-09-30' },
  );

  it('REJETTE un document arrêté au 30 septembre lu pour un S1 (SAPH 2026)', () => {
    const v = verifierExtraction(saphT3, { annee: 2026, code: 'S1' }, saphAnnuel2025);
    expect(v.ok).toBe(false);
    expect(v.motifs.join()).toMatch(/arrêté au 2026-09-30/);
  });

  it('accepte ce même document pour sa vraie période (T3 2026)', () => {
    expect(verifierExtraction(saphT3, { annee: 2026, code: 'T3' }, saphAnnuel2025).ok).toBe(true);
  });

  it('accepte le vrai S1 2026 de SAPH, arrêté au 30 juin', () => {
    const s1 = ex(
      [
        { annee: 2026, revenu_total: 138_173e6, resultat_net: 2_206e6 },
        { annee: 2025, revenu_total: 171_364e6, resultat_net: 18_125e6 },
      ],
      { date_arrete: '2026-06-30' },
    );
    expect(verifierExtraction(s1, { annee: 2026, code: 'S1' }, saphAnnuel2025).ok).toBe(true);
  });

  it('comparatif en double (« Décembre 2025 » rendu comme période) : la colonne courante passe, 2025 n’est pas écrite', () => {
    const s1 = ex(
      [
        { annee: 2026, revenu_total: 138_173e6, resultat_net: 2_206e6 },
        { annee: 2025, revenu_total: 171_364e6, resultat_net: 18_125e6 },
        { annee: 2025, revenu_total: 340_831e6, resultat_net: 24_972e6 },
      ],
      { date_arrete: '2026-06-30' },
    );
    const v = verifierExtraction(s1, { annee: 2026, code: 'S1' }, saphAnnuel2025);
    expect(v.ok).toBe(true);
    expect(v.anneesEcartees).toEqual([2025]);
  });

  it('REJETTE deux colonnes de l’année COURANTE : on ne sait plus laquelle est la période', () => {
    const s1 = ex(
      [
        { annee: 2026, revenu_total: 138_173e6, resultat_net: 2_206e6 },
        { annee: 2026, revenu_total: 232_474e6, resultat_net: 9_703e6 },
      ],
      { date_arrete: '2026-06-30' },
    );
    const v = verifierExtraction(s1, { annee: 2026, code: 'S1' }, saphAnnuel2025);
    expect(v.ok).toBe(false);
    expect(v.motifs.join()).toMatch(/deux colonnes pour 2026/);
  });

  it('aucune année écartée quand chaque année n’a qu’une colonne', () => {
    expect(verifierExtraction(sgbc, cible, null).anneesEcartees).toEqual([]);
  });

  it('REJETTE le PDF du S1 lu pour un T3, par sa date (NEIC 2026, rattachement fautif)', () => {
    const neicS1 = ex(
      [
        { annee: 2026, revenu_total: 258_691_309, resultat_net: -864_392_420 },
        { annee: 2025, revenu_total: 1_174_537_800, resultat_net: 1_088_044_006 },
      ],
      { date_arrete: '2026-06-30' },
    );
    const v = verifierExtraction(neicS1, { annee: 2026, code: 'T3' }, null);
    expect(v.ok).toBe(false);
    expect(v.motifs.join()).toMatch(/arrêté au 2026-06-30/);
  });

  it('bornes larges : un T1 saisonnier à 40 % de l’annuel passe', () => {
    const [bas, haut] = bornesCumul('T1');
    expect(bas).toBeLessThan(0.1);
    expect(haut).toBeGreaterThan(0.4);
  });
});

describe('controleDateArrete', () => {
  const s1 = { annee: 2026, code: 'S1' as const };
  it('accepte la fin de la période visée', () => {
    expect(controleDateArrete('2026-06-30', s1)).toBeNull();
    expect(controleDateArrete('2026-06', s1)).toBeNull();
    expect(controleDateArrete('2026-03-31', { annee: 2026, code: 'T1' })).toBeNull();
    expect(controleDateArrete('2026-09-30', { annee: 2026, code: 'T3' })).toBeNull();
  });
  it('ne rejette pas une date absente ou illisible', () => {
    expect(controleDateArrete(null, s1)).toBeNull();
    expect(controleDateArrete(undefined, s1)).toBeNull();
    expect(controleDateArrete('30 juin 2026', s1)).toBeNull();
    expect(controleDateArrete('2026-13-01', s1)).toBeNull();
  });
  it('rejette un autre mois ou une autre année', () => {
    expect(controleDateArrete('2026-09-30', s1)).toMatch(/pas à la fin de S1 2026/);
    expect(controleDateArrete('2025-06-30', s1)).toMatch(/arrêté au 2025-06-30/);
    expect(controleDateArrete('2026-10-30', s1)).not.toBeNull(); // date de publication rendue par erreur
  });
});

describe('période du nom de fichier', () => {
  const bfinNeicS1 =
    "https://bfin.brvm.org/0/Communiques_emetteurs/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20NEI-CEDA%20CI.pdf";
  const brvmNeicT3 = 'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf';
  const bfinSaphT3 =
    "https://bfin.brvm.org/0/Communiques_emetteurs/20261013%20-%20Rapport%20d'activit%C3%A9s%20-%203e%20trimestre%202026%20-%20SAPH%20CI.pdf";

  it('lit la période dans une URL encodée ou à tirets bas', () => {
    expect(periodeDuFichier(bfinNeicS1)).toEqual({ annee: 2026, code: 'S1' });
    expect(periodeDuFichier(brvmNeicT3)).toEqual({ annee: 2026, code: 'T3' });
    expect(periodeDuFichier('https://x/rapport.pdf')).toBeNull();
    expect(periodeDuFichier(null)).toBeNull();
  });

  it('signale un fichier d’une autre période que le libellé (cas réels SAPH et NEIC)', () => {
    expect(fichierContredit("Rapport d'activités - 1er semestre 2026 - SAPH CI", bfinSaphT3)).toEqual({ libelle: '2026-S1', fichier: '2026-T3' });
    expect(fichierContredit("Rapport d'activités - 3e trimestre 2026 - NEI-CEDA CI", bfinNeicS1)).toEqual({ libelle: '2026-T3', fichier: '2026-S1' });
  });

  it('ne dit rien quand les périodes concordent ou quand le fichier est muet', () => {
    expect(fichierContredit("Rapport d'activités - 3e trimestre 2026 - NEI-CEDA CI", brvmNeicT3)).toBeNull();
    expect(fichierContredit("Rapport d'activités - 1er semestre 2026 - X", 'https://x/abc123.pdf')).toBeNull();
  });
});

describe('choisirPublications', () => {
  const pub = (id: string, code: string, libelle: string, date: string) => ({
    id, code, libelle, date_publication: date, source_url: `https://x/${id}.pdf`,
  });

  it('une publication par société et période, le rapport d’activités d’abord, les plus anciennes en tête', () => {
    const r = choisirPublications(
      [
        pub('a', 'ETIT', "Rapport d'examen limité sur les informations financières intermediaires - 1er semestre 2026 - ETI", '2026-07-30'),
        pub('b', 'ETIT', "Rapport d'activités - 1er semestre 2026 - ETI TG", '2026-07-29'),
        pub('c', 'SNTS', "Rapport d'activités - 1er trimestre 2026 - SONATEL SN", '2026-04-30'),
        pub('d', 'SNTS', "Rapport d'activités - 1er trimestre 2024 - SONATEL SN", '2024-04-30'),
        pub('e', 'BOAS', 'Bilan semestriel du contrat de liquidité -1er semestre 2026 - BOA SN', '2026-07-15'),
      ],
      2025,
    );
    expect(r.map((p) => p.id)).toEqual(['b', 'c']);
  });
});

describe('lignesInterim', () => {
  it('range PNB et encours dans lignes_specifiques, arrondit, ne touche jamais l’annuel', () => {
    const { income, balance } = lignesInterim('SGBC', { annee: 2026, code: 'S1' }, {
      annee: 2026, revenu_total: null, pnb: 134_059_000_000.4, resultat_exploitation: null, resultat_avant_impots: null,
      resultat_net: 53_350e6, total_actifs: null, total_capitaux_propres: null,
      depots_clientele: 3_066_575e6, credits_clientele: 2_581_361e6,
    });
    expect(income).toMatchObject({
      periode: '2026-S1', type_periode: 'semestriel', revenu_total: 134_059_000_000, lignes_specifiques: { pnb: 134_059_000_000 },
    });
    expect(balance).toMatchObject({ type_periode: 'semestriel', lignes_specifiques: { depots_clientele: 3_066_575e6 } });
  });

  it('aucune ligne de bilan sans donnée de bilan', () => {
    const { balance } = lignesInterim('SNTS', { annee: 2026, code: 'T1' }, {
      annee: 2026, revenu_total: 500e9, pnb: null, resultat_exploitation: null, resultat_avant_impots: null,
      resultat_net: 100e9, total_actifs: null, total_capitaux_propres: null, depots_clientele: null, credits_clientele: null,
    });
    expect(balance).toBeNull();
  });
});

describe('Gemini — choix du modèle et format', async () => {
  const { choisirModeleFlash, corpsRequete, texteReponse } = await import('../src/interim/gemini.js');
  const gen = ['generateContent'];

  it('retient le flash stable le plus récent, écarte lite/preview/image/tts', () => {
    const m = choisirModeleFlash([
      { name: 'models/gemini-3.1-pro', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.6-flash', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.7-flash', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.8-flash-preview-09', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.7-flash-lite', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.7-flash-image', supportedGenerationMethods: gen },
      { name: 'models/gemini-3.9-flash', supportedGenerationMethods: ['embedContent'] },
    ]);
    expect(m).toBe('gemini-3.7-flash');
  });

  it('aucun candidat → null (le scraper retombe sur la chaîne texte)', () => {
    expect(choisirModeleFlash([{ name: 'models/gemini-3.1-pro', supportedGenerationMethods: gen }])).toBeNull();
  });

  it('envoie le PDF en inlineData et demande du JSON', () => {
    const c = corpsRequete('SYS', 'CONSIGNE', 'QkFTRTY0');
    expect(c.contents[0].parts[0]).toEqual({ inlineData: { mimeType: 'application/pdf', data: 'QkFTRTY0' } });
    expect(c.generationConfig.responseMimeType).toBe('application/json');
    expect(c.systemInstruction.parts[0].text).toBe('SYS');
  });

  it('lit le texte de la réponse, hors parties « pensée », et null si vide', () => {
    expect(texteReponse({ candidates: [{ content: { parts: [{ text: 'brouillon', thought: true }, { text: '{"a":1}' }] } }] })).toBe('{"a":1}');
    expect(texteReponse({ candidates: [] })).toBeNull();
    expect(texteReponse({ promptFeedback: { blockReason: 'SAFETY' } })).toBeNull();
  });
});

describe('corpsRequete — gros PDF', () => {
  it('référence un fichier déposé au lieu d’envoyer le contenu', async () => {
    const { corpsRequete } = await import('../src/interim/gemini.js');
    const c = corpsRequete('S', 'Q', { fileUri: 'https://generativelanguage.googleapis.com/v1beta/files/abc' }) as any;
    expect(c.contents[0].parts[0]).toEqual({ fileData: { mimeType: 'application/pdf', fileUri: 'https://generativelanguage.googleapis.com/v1beta/files/abc' } });
    expect(JSON.stringify(c)).not.toContain('inlineData');
  });
});

describe('attestation seule des commissaires aux comptes', () => {
  const pub = (id: string, libelle: string, date: string) => ({
    id, code: 'STAC', libelle, date_publication: date, source_url: `https://x/${id}.pdf`,
  });

  it('choisit le rapport plutôt que l’attestation de même date (cas réel STAC, S1 2026)', () => {
    const r = choisirPublications([
      pub('rapport', "Rapport d'activités - 1er semestre 2026 - SETAO CI", '2026-11-02'),
      pub('attestation', "Attestation des Commissaires Aux Comptes sur le rapport d'activités - 1er semestre 2026 - SETAO CI", '2026-11-02'),
    ], 2025);
    expect(r.map((p) => p.id)).toEqual(['rapport']);
  });

  it('garde l’attestation quand elle est la seule publication de la période', () => {
    const r = choisirPublications([pub('a', "Attestation des Commissaires Aux Comptes sur le rapport d'activités - 1er semestre 2026 - SETAO CI", '2026-10-01')], 2025);
    expect(r.map((p) => p.id)).toEqual(['a']);
  });

  it('distingue l’attestation seule des documents combinés', () => {
    expect(attestationSeule("Attestation des Commissaires Aux Comptes sur le rapport d'activités - 1er semestre 2026 - SETAO CI")).toBe(true);
    expect(attestationSeule("Rapport d'activités et Attestation des Commissaires Aux Comptes - 1er semestre 2026 - ONATEL BF")).toBe(false);
    expect(attestationSeule("Attestation des Commissaires Aux Comptes et Rapport d'activités - 1er semestre 2026 - BOA NIGER")).toBe(false);
    expect(attestationSeule("Rapport d'activités - 1er semestre 2026 - SETAO CI")).toBe(false);
  });
});
