import { describe, expect, it } from 'vitest';
import { cleDuTexte, cleJumelable, cleTexte, hote, indicesDuFichier, lirePublication, qualificatifs, trierJumeaux } from '../src/publications/sens.js';
import {
  PAGES_IGNOREES, PAGES_SOCIETES, dateDuFichier, douteJumeau, lireIndex, lirePageSociete, preparer, trierCandidats,
} from '../src/publications/brvmOrg.js';

const cle = (t: string) => {
  const k = cleDuTexte(t);
  return k ? cleTexte(k) : null;
};

// Échantillons réels : noms de fichiers relevés sur brvm.org et libellés BDFIN
// en base, le 2026-12-22.
describe('clé de sens', () => {
  it.each([
    ['20261030_-_rapport_dactivites_-_1er_semestre_2026_-_sitab_ci.pdf', 'activite|2026|S1||'],
    ['20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_sitab_ci.pdf', 'activite|2026|T3||'],
    ['20260817_-_rapport_dactivites_-_2eme_trimestre_2026_-_sitab_ci.pdf', 'activite|2026|T2||'],
    ['20260130_-_rapport_dactivites_-_4eme_trimestre_2025_-_sitab_ci.pdf', 'activite|2025|T4||'],
    ['20260715_-_rapport_annuel_-_exercice_2025_-_sitab_ci.pdf', 'rapport_annuel|2025|A||'],
    ['20260430_-_etats_financiers_syscohada_-_exercice_2025_-_sitab_ci.pdf', 'etats_financiers|2025|A||'],
    ['20260625_-_etats_financiers_-_exercice_2025_-_sitab_ci_annule_et_remplace_le_precedent.pdf', 'etats_financiers|2025|A|R|'],
    ['20240411_-_etats_financiers_-_exercice_2023_-_ifrs_-_saph_ci.pdf', 'etats_financiers|2023|A||I'],
    ['20261030_-_attestation_des_commissaires_aux_comptes_sur_le_rapport_dactivites_-_1er_semestre_2026_-_nei-ceda_ci.pdf', 'attestation|2026|S1||'],
    ["Rapport d'activités - 4ème trimestre 2025 - SITAB CI", 'activite|2025|T4||'],
    ["SITAB CI : Rapport d'activités – 2ème trimestre 2026", 'activite|2026|T2||'],
    ["Attestation des Commissaires Aux Comptes sur le Rapport d'activités - 1er semestre 2026 - PALM CI", 'attestation|2026|S1||'],
  ])('%s → %s', (texte, attendu) => {
    expect(cle(texte)).toBe(attendu);
  });

  it.each([
    'Bilan semestriel du contrat de liquidité - 2ème semestre 2025 - SITAB CI',
    'Notation Financière - NEI CEDA',
    'Avis de convocation - Assemblée Générale Ordinaire - SAPH CI',
    "Rapport d'activités - 4ème trimestre 2025 et du 1er trimestre 2026 - X", // deux périodes
  ])('pas de clé (doute) : %s', (texte) => {
    expect(cleDuTexte(texte)).toBeNull();
  });
});

describe('recoupement libellé / fichier', () => {
  it('fichier anglais « 1st Quarter Results » → T1, année muette', () => {
    expect(indicesDuFichier('20260724 - 1st Quarter Results - SONATEL SN.pdf')).toEqual({ annee: null, periode: 'T1' });
  });

  it('SONATEL : libellé « 1er semestre 2026 », fichier « 1st Quarter Results » → contestée', () => {
    const l = lirePublication(
      "Rapport d'activités - 1er semestre 2026 - SONATEL SN",
      'https://bfin.brvm.org/0/Communiques_emetteurs/20260724%20-%201st%20Quarter%20Results%20-%20SONATEL%20SN.pdf',
    );
    expect(l.etat).toBe('contestee');
  });

  it('NEIC : libellé T3 2026, fichier S1 2026 (ligne d’avant la migration 0301) → contestée', () => {
    const l = lirePublication(
      "Rapport d'activités - 3e trimestre 2026 - NEI-CEDA CI",
      "https://bfin.brvm.org/0/Communiques_emetteurs/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20NEI-CEDA%20CI.pdf",
    );
    expect(l.etat).toBe('contestee');
  });

  it('SICOR : titre exercice 2024, fichier exercice 2025 → contestée', () => {
    const l = lirePublication(
      "SICOR CI : Rapport d'activités annuel et Etats Financiers - Exercice 2024",
      'https://www.brvm.org/sites/default/files/20260612_-_rapport_dactivites_annuel_et_etats_financiers_-_exercice_2025_-_sicor_ci.pdf',
    );
    expect(l.etat).toBe('contestee');
  });

  it('fichier muet → corroborée', () => {
    expect(lirePublication("Rapport d'activités - 1er trimestre 2026 - SAPH CI", 'https://bfin.brvm.org/0/x/rapport.pdf').etat).toBe('corroboree');
  });

  it('libellé illisible → illisible, même si le fichier parle', () => {
    expect(lirePublication('Communiqué - SAPH CI', 'https://x/20261030_-_rapport_dactivites_-_3e_trimestre_2026.pdf').etat).toBe('illisible');
  });
});

describe('porte anti-jumeaux', () => {
  const bdfin = (code: string, libelle: string, fichier: string, extra: Record<string, unknown> = {}) => ({
    id: `${code}-${libelle}`,
    code,
    libelle,
    source_url: `https://bfin.brvm.org/0/Communiques_emetteurs/${encodeURIComponent(fichier)}`,
    source: 'bdfin',
    date_publication: '2026-10-30',
    dedupe_hash: `h-${code}-${libelle}`,
    ...extra,
  });
  const brvm = (code: string, titre: string, fichier: string) => ({
    code,
    libelle: titre,
    source_url: `https://www.brvm.org/sites/default/files/${fichier}`,
    source: 'brvm.org',
    date_publication: '2026-10-30',
    dedupe_hash: `b-${code}-${titre}`,
  });

  it('même clé corroborée sous BDFIN → jumeau, non inséré', () => {
    const t = trierJumeaux(
      [brvm('SPHC', "SAPH CI : Rapport d'activités - 3e trimestre 2026", '20261013_-_rapport_dactivites_-_3e_trimestre_2026_-_saph_ci.pdf')],
      [bdfin('SPHC', "Rapport d'activités - 3e trimestre 2026 - SAPH CI", "20261013 - Rapport d'activités - 3e trimestre 2026 - SAPH CI.pdf")],
    );
    expect(t.aInserer).toHaveLength(0);
    expect(t.jumeaux[0]!.motif).toBe('meme_cle');
  });

  it('ligne BDFIN CONTESTÉE (SONATEL) → ne bloque pas le vrai rapport', () => {
    const t = trierJumeaux(
      [brvm('SNTS', "SONATEL SN : Rapport d'activités - 1er semestre 2026", '20260724_-_rapport_dactivites_-_1er_semestre_2026_-_sonatel_sn.pdf')],
      [bdfin('SNTS', "Rapport d'activités - 1er semestre 2026 - SONATEL SN", '20260724 - 1st Quarter Results - SONATEL SN.pdf')],
    );
    expect(t.aInserer).toHaveLength(1);
    expect(t.jumeaux).toHaveLength(0);
  });

  it('autre période → pas un jumeau', () => {
    const t = trierJumeaux(
      [brvm('STBC', "SITAB CI : Rapport d'activités - 3e trimestre 2026", '20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_sitab_ci.pdf')],
      [bdfin('STBC', "Rapport d'activités - 2eme trimestre 2026 - SITAB CI", "20260817 - Rapport d'activités - 2eme trimestre 2026 - SITAB CI.pdf")],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('attestation seule et rapport de la même période → deux documents', () => {
    const t = trierJumeaux(
      [brvm('NEIC', "NEI-CEDA CI : Attestation des commissaires aux comptes sur le rapport d'activités - 1er semestre 2026", '20261030_-_attestation_des_commissaires_aux_comptes_sur_le_rapport_dactivites_-_1er_semestre_2026_-_nei-ceda_ci.pdf')],
      [bdfin('NEIC', "Rapport d'activités - 1er semestre 2026 - NEI-CEDA CI", "20261030 - Rapport d'activités - 1er semestre 2026 - NEI-CEDA CI.pdf")],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('même URL déjà en base sous un autre collecteur (NEIC après 0301) → jumeau', () => {
    const url = 'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_nei-ceda_ci.pdf';
    const t = trierJumeaux(
      [{ ...brvm('NEIC', "NEI-CEDA CI : Rapport d'activités - 3e trimestre 2026", 'x.pdf'), source_url: url }],
      [{ ...bdfin('NEIC', "Rapport d'activités - 3e trimestre 2026 - NEI-CEDA CI", 'y.pdf'), source_url: url }],
    );
    expect(t.jumeaux[0]!.motif).toBe('meme_url');
  });

  it('même collecteur, même clé (BDFIN republie) → inséré, comportement inchangé', () => {
    const e = bdfin('SGBC', "Rapport d'activités - 1er semestre 2026 - SOCIETE GENERALE CI", 'v2.pdf', { dedupe_hash: 'neuve' });
    const x = bdfin('SGBC', "Rapport d'activités - 1er semestre 2026 - SOCIETE GENERALE CI", 'v1.pdf');
    expect(trierJumeaux([e], [x]).aInserer).toHaveLength(1);
  });

  it('empreinte déjà présente → passe (l’upsert l’ignorera)', () => {
    const x = bdfin('SPHC', "Rapport d'activités - 3e trimestre 2026 - SAPH CI", 'a.pdf');
    expect(trierJumeaux([x], [x]).aInserer).toHaveLength(1);
  });

  it('autre société, même clé → pas un jumeau', () => {
    const t = trierJumeaux(
      [brvm('STBC', "SITAB CI : Rapport d'activités - 3e trimestre 2026", '20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_sitab_ci.pdf')],
      [bdfin('SPHC', "Rapport d'activités - 3e trimestre 2026 - SAPH CI", "20261013 - Rapport d'activités - 3e trimestre 2026 - SAPH CI.pdf")],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  // Relecture adverse du 2026-12-22 : la clé seule confondait des documents distincts.
  it('comptes « approuvés » après des comptes « SYSCOHADA » (TTLC 2025) → deux documents', () => {
    const t = trierJumeaux(
      [bdfin('TTLC', 'Etats financiers approuvés - Exercice 2025 - TOTALENERGIES MARKETING CI', 'Etats financiers approuves - Exercice 2025 - TOTALENERGIES MARKETING CI.pdf', { date_publication: '2026-11-05' })],
      [{ ...brvm('TTLC', 'TOTALENERGIES MARKETING CI : Etats financiers SYSCOHADA - Exercice 2025', '20261030_-_etats_financiers_syscohada_-_exercice_2025_-_totalenergies_marketing_ci.pdf'), id: 'x' }],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it.each([
    ['consolidés', 'Etats financiers consolidés - Exercice 2025 - SONATEL SN'],
    ['partie 2', 'Etats financiers - Exercice 2025 - partie 2 - SONATEL SN'],
    ['version corrigée', 'Etats financiers - Exercice 2025 - SONATEL SN (Version corrigée)'],
  ])('mot distinctif (%s) → jamais un jumeau', (_, libelle) => {
    const t = trierJumeaux(
      [bdfin('SNTS', libelle, 'x.pdf')],
      [{ ...brvm('SNTS', 'SONATEL SN : Etats financiers - Exercice 2025', '20261030_-_etats_financiers_-_exercice_2025_-_sonatel_sn.pdf'), id: 'x' }],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('même clé mais publiés à deux mois d’écart → deux documents', () => {
    const t = trierJumeaux(
      [bdfin('SPHC', 'Etats financiers - Exercice 2025 - SAPH CI', 'y.pdf', { date_publication: '2026-06-30' })],
      [{ ...brvm('SPHC', 'SAPH CI : Etats financiers - Exercice 2025', '20260430_-_etats_financiers_-_exercice_2025_-_saph_ci.pdf'), id: 'x', date_publication: '2026-04-30' }],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('une ligne SANS document (gabarit BOAB) ne bloque pas le vrai PDF', () => {
    const t = trierJumeaux(
      [bdfin('BOAB', 'Etats financiers - Exercice 2025 - BOA BN', 'Etats financiers - Exercice 2025 - BOA BN.pdf')],
      [{ ...bdfin('BOAB', 'États financiers exercice 2025 — Bilan et compte de résultat', 'z.pdf'), source_url: null }],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('un entrant BDFIN sans URL passe, comme avant la porte', () => {
    const t = trierJumeaux(
      [{ ...bdfin('SPHC', "Rapport d'activités - 3e trimestre 2026 - SAPH CI", 'a.pdf', { dedupe_hash: 'neuve' }), source_url: null }],
      [{ ...brvm('SPHC', "SAPH CI : Rapport d'activités - 3e trimestre 2026", '20261013_-_rapport_dactivites_-_3e_trimestre_2026_-_saph_ci.pdf'), id: 'x' }],
    );
    expect(t.aInserer).toHaveLength(1);
  });

  it('états financiers semestriels : pas de clé (jamais pris pour des comptes annuels)', () => {
    expect(cleDuTexte('CORIS BANK INTERNATIONAL : Etats financiers semestriels au 30 juin 2026')).toBeNull();
    expect(cleDuTexte("Rapport d'examen limité des Etats financiers semestriels au 30 juin 2022 - CBI BF")).toBeNull();
    expect(cleDuTexte('Etats financiers intermédiaires au 30 juin 2026 - X')).toBeNull();
  });

  // Seconde relecture adverse du 2026-12-22.
  it.each([
    'Rapport général des commissaires aux comptes sur les états financiers - Exercice 2025 - X',
    'Rapport des CAC sur les comptes annuels 2025 - X',
    "Avis de convocation de l'AGO appelée à statuer sur les états financiers de l'exercice 2025 - X",
    'Projet de résolutions - approbation des états financiers - Exercice 2025 - X',
    'Communiqué relatif au report de la publication des états financiers 2025 - X',
  ])('parle des comptes sans les contenir → pas de clé : %s', (t) => {
    expect(cleDuTexte(t)).toBeNull();
  });

  it('« Rapport des CAC ET états financiers » contient les comptes ; « Attestation - états financiers » est une attestation', () => {
    expect(cle('BOA CI : Rapport des Commissaires Aux Comptes et Etats Financiers annuels - Exercice 2025')).toBe('etats_financiers|2025|A||');
    expect(cle('AFRICA GLOBAL LOGISTICS CI : Attestation des Commissaires Aux Comptes - Etats financiers - Exercice 2025')).toBe('attestation|2025|A||');
    expect(cle('Etats financiers 2025 et attestation des CAC - SONATEL SN')).toBe('etats_financiers|2025|A||');
  });

  it('BDFIN liste en retard (SITAB T4 2025 : fichier 30/01, listé 17/04) → jumeau par la date du fichier', () => {
    const t = trierJumeaux(
      [{ ...brvm('STBC', "SITAB CI : Rapport d'activités - 4ème trimestre 2025", '20260130_-_rapport_dactivites_-_4eme_trimestre_2025_-_sitab_ci.pdf'), date_publication: '2026-01-30' }],
      [bdfin('STBC', "Rapport d'activités - 4ème trimestre 2025 - SITAB CI", "20260130 - Rapport d'activités - 4ème trimestre 2025 - SITAB CI.pdf", { date_publication: '2026-04-17' })],
    );
    expect(t.jumeaux).toHaveLength(1);
  });

  it('cleJumelable : clé, URL, aucun mot distinctif', () => {
    const base = { code: 'SPHC', date_publication: '2026-10-13' };
    expect(cleJumelable({ ...base, libelle: "Rapport d'activités - 3e trimestre 2026 - SAPH CI", source_url: 'https://bfin.brvm.org/0/a.pdf' })).toBe('SPHC|activite|2026|T3||');
    expect(cleJumelable({ ...base, libelle: "Rapport d'activités - 3e trimestre 2026 - SAPH CI", source_url: null })).toBeNull();
    expect(cleJumelable({ ...base, libelle: 'Etats financiers - Exercice 2025 - SAPH CI', source_url: 'https://bfin.brvm.org/0/comptes_consolides_2025.pdf' })).toBe('SPHC|etats_financiers|2025|A|||q:consolid');
    expect(cleJumelable({ ...base, libelle: "Rapport d'activités et attestation des CAC - 1er semestre 2026 - SAPH CI", source_url: 'https://bfin.brvm.org/0/a.pdf' })).toBe('SPHC|activite|2026|S1|||att');
  });

  it('mêmes mots distinctifs des deux côtés (« approuvés », ORANGE CI 2025) → jumeau', () => {
    const t = trierJumeaux(
      [{ ...brvm('ORAC', 'ORANGE CI : Etats financiers approuvés - Exercice 2025', '20260608_-_etats_financiers_approuves_-_exercice_2025_-_orange_ci.pdf'), date_publication: '2026-06-08' }],
      [bdfin('ORAC', 'Etats financiers approuvés - Exercice 2025 - ORANGE CI', '20260608 - Etats financiers approuvés - Exercice 2025 - ORANGE CI.pdf', { date_publication: '2026-06-08' })],
    );
    expect(t.jumeaux).toHaveLength(1);
  });

  it('qualificatifs : racine et numéro de partie', () => {
    expect(qualificatifs('Etats financiers approuvés')).toEqual(qualificatifs('Etats financiers approuvé'));
    expect(qualificatifs('Etats financiers - partie 1')).not.toEqual(qualificatifs('Etats financiers - partie 2'));
    expect(qualificatifs("Rapport d'activités - 1er semestre 2026")).toEqual([]);
  });

  it('hôte sans « www »', () => {
    expect(hote('https://www.brvm.org/sites/x.pdf')).toBe('brvm.org');
    expect(hote('https://bfin.brvm.org/0/x.pdf')).toBe('bfin.brvm.org');
  });
});

// Balisage relevé le 2026-12-22 (structure réelle, contenu abrégé).
const PAGE_SITAB = `<html><body><table class="views-table sticky-enabled cols-0 table"><tbody>
<tr class="odd views-row-first"><td class="views-field views-field-nothing"><strong>SITAB CI : Rapport d&#039;activités - 1er semestre 2026</strong></td>
<td class="views-field views-field-field-fichier views-align-right"><a href="https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_1er_semestre_2026_-_sitab_ci.pdf">Télécharger</a></td></tr>
<tr class="even"><td class="views-field views-field-nothing"><strong>SITAB CI : Rapport d&#039;activités - 3e trimestre 2026</strong></td>
<td class="views-field views-field-field-fichier views-align-right"><a href="https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_3e_trimestre_2026_-_sitab_ci.pdf">Télécharger</a></td></tr>
<tr class="odd"><td class="views-field views-field-nothing"><strong>SITAB CI : Etats financiers - Exercice 2004</strong></td>
<td class="views-field views-field-field-fichier views-align-right"><a href="https://www.brvm.org/sites/default/files/20050316_-_efp_-_sitab_ci_-_exercice_2004.pdf">Télécharger</a></td></tr>
<tr class="even"><td class="views-field views-field-nothing"><strong>SONATEL : Résultats 2022</strong></td>
<td class="views-field views-field-field-fichier views-align-right"><a href="https://www.brvm.org/sites/default/files/comfi_groupe_sonatel_resultats_financiers_2022_fr.pdf">Télécharger</a></td></tr>
</tbody></table><ul class="pagination"><li class="pager-last"><a title="Aller à la dernière page" href="/fr/rapports-societe-cotes/sitab?page=4">»</a></li></ul></body></html>`;

const INDEX = `<table class="views-table cols-3 table"><tbody>
<tr class="odd"><td class="views-field views-field-field-code-emetteur">1040</td><td class="views-field views-field-title"><div><a href="/fr/rapports-societe-cotes/air-liquide-ci">AIR LIQUIDE CI</a></div></td></tr>
<tr class="even"><td class="views-field views-field-field-code-emetteur">1076</td><td class="views-field views-field-title"><div><a href="/fr/rapports-societe-cotes/sitab">SITAB</a></div></td></tr>
</tbody></table><ul><li class="pager-last"><a href="/fr/rapports-societes-cotees?page=2">»</a></li></ul>`;

describe('pages brvm.org', () => {
  it('index : slugs et pagination', () => {
    expect(lireIndex(INDEX)).toEqual({ slugs: ['air-liquide-ci', 'sitab'], dernierePage: 2 });
  });

  it('page société : titres décodés, URL absolues, pagination', () => {
    const p = lirePageSociete(PAGE_SITAB);
    expect(p.dernierePage).toBe(4);
    expect(p.lignes).toHaveLength(4);
    expect(p.lignes[0]).toEqual({
      titre: "SITAB CI : Rapport d'activités - 1er semestre 2026",
      url: 'https://www.brvm.org/sites/default/files/20261030_-_rapport_dactivites_-_1er_semestre_2026_-_sitab_ci.pdf',
    });
  });

  it('date du fichier', () => {
    expect(dateDuFichier('https://x/20261030_-_rapport.pdf')).toBe('2026-10-30');
    expect(dateDuFichier('https://x/comfi_groupe_sonatel.pdf')).toBeNull();
    expect(dateDuFichier('https://x/20261332_-_rapport.pdf')).toBeNull();
  });

  it('préparer : récents lisibles gardés, anciens et non datés écartés', () => {
    const p = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01');
    expect(p.candidats.map((c) => cleTexte(c.cle))).toEqual(['activite|2026|S1||', 'activite|2026|T3||']);
    expect(p.candidats[0]!.date_publication).toBe('2026-10-30');
    expect(p.ecartes.map((e) => e.raison).sort()).toEqual(['sans_date', 'trop_ancien']);
  });

  it('trierCandidats : même URL déjà en base sous brvm.org avec un autre titre → déjà en base', () => {
    const [c] = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats;
    const t = trierCandidats([c!], [{ code: 'STBC', libelle: 'SITAB : rapport S1 2026 (saisi à la main)', source_url: c!.source_url, source: 'brvm.org', date_publication: '2026-10-30', dedupe_hash: 'autre' }]);
    expect(t.dejaEnBase).toBe(1);
    expect(t.nouveaux).toHaveLength(0);
  });

  it('trierCandidats : ligne BDFIN contestée dont le fichier dit la période du candidat → à vérifier', () => {
    const [c] = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats; // S1 2026
    const t = trierCandidats([c!], [{
      code: 'STBC', libelle: "Rapport d'activités - 2e trimestre 2026 - SITAB CI", source: 'bdfin', date_publication: '2026-10-30', dedupe_hash: 'h',
      source_url: "https://bfin.brvm.org/0/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20SITAB%20CI.pdf",
    }]);
    expect(t.aVerifier).toHaveLength(1);
    expect(t.nouveaux).toHaveLength(0);
  });

  it('trierCandidats : copie déjà consignée dans publication_copies → déjà en base, plus « à vérifier »', () => {
    const [c] = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats; // S1 2026
    const voisin = {
      code: 'STBC', libelle: "Rapport d'activités - 2e trimestre 2026 - SITAB CI", source: 'bdfin', date_publication: '2026-10-30', dedupe_hash: 'h',
      source_url: "https://bfin.brvm.org/0/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20SITAB%20CI.pdf",
    };
    const sans = trierCandidats([c!], [voisin]);
    expect(sans.aVerifier).toHaveLength(1);
    const avec = trierCandidats([c!], [voisin], new Set([`STBC|${c!.source_url}`]));
    expect(avec.aVerifier).toHaveLength(0);
    expect(avec.nouveaux).toHaveLength(0);
    expect(avec.dejaEnBase).toBe(1);
    // une copie consignée sous un AUTRE code ne masque rien
    const autre = trierCandidats([c!], [voisin], new Set([`SNTS|${c!.source_url}`]));
    expect(autre.aVerifier).toHaveLength(1);
  });

  it('trierCandidats : rien de proche → nouveau ; jumeau BDFIN → jumeau', () => {
    const cs = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats;
    const t = trierCandidats(cs, [{
      code: 'STBC', libelle: "Rapport d'activités - 3e trimestre 2026 - SITAB CI", source: 'bdfin', date_publication: '2026-11-02', dedupe_hash: 'h',
      source_url: "https://bfin.brvm.org/0/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%203e%20trimestre%202026%20-%20SITAB%20CI.pdf",
    }]);
    expect(t.jumeaux.map((j) => j.pub.libelle)).toEqual(["SITAB CI : Rapport d'activités - 3e trimestre 2026"]);
    expect(t.nouveaux.map((n) => n.pub.libelle)).toEqual(["SITAB CI : Rapport d'activités - 1er semestre 2026"]);
    expect(t.nouveaux[0]!.pub.source).toBe('brvm.org');
  });

  it('trierCandidats : copie consignée que la porte reconnaîtrait jumelle → déjà en base, pas jumeau', () => {
    const cs = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats;
    const t3 = cs.find((c) => c.libelle === "SITAB CI : Rapport d'activités - 3e trimestre 2026")!;
    const bdfin = [{
      code: 'STBC', libelle: "Rapport d'activités - 3e trimestre 2026 - SITAB CI", source: 'bdfin', date_publication: '2026-11-02', dedupe_hash: 'h',
      source_url: "https://bfin.brvm.org/0/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%203e%20trimestre%202026%20-%20SITAB%20CI.pdf",
    }];
    const t = trierCandidats(cs, bdfin, new Set([`STBC|${t3.source_url}`]));
    expect(t.jumeaux).toHaveLength(0);
    expect(t.dejaEnBase).toBe(1);
    expect(t.nouveaux.map((n) => n.pub.libelle)).toEqual(["SITAB CI : Rapport d'activités - 1er semestre 2026"]);
  });

  it('aucune page à la fois suivie et ignorée', () => {
    for (const s of Object.keys(PAGES_SOCIETES)) expect(PAGES_IGNOREES.has(s)).toBe(false);
  });

  it('doute : ligne BDFIN voisine illisible parlant de comptes → à vérifier', () => {
    const [c] = preparer('STBC', lirePageSociete(PAGE_SITAB).lignes, '2025-01-01').candidats;
    const illisible = (l: string, u: string | null) => lirePublication(l, u).etat === 'illisible';
    const voisin = (libelle: string, date: string) => [{ code: 'STBC', libelle, source_url: 'https://bfin.brvm.org/0/a.pdf', date_publication: date }];
    expect(douteJumeau(c!, voisin('Résultats semestriels SITAB', '2026-11-03'), illisible)).not.toBeNull();
    expect(douteJumeau(c!, voisin('Communiqué - Changement de Direction', '2026-11-03'), illisible)).toBeNull();
    expect(douteJumeau(c!, voisin('Résultats semestriels SITAB', '2026-12-20'), illisible)).toBeNull();
    // une notation « financière » n'est pas des comptes (ECOBANK T3 2026)
    expect(douteJumeau(c!, voisin('Notation Financière - SITAB CI', '2026-10-27'), illisible)).toBeNull();
    // une ligne CONTESTÉE dont le fichier dit la période du candidat fait douter (même PDF mal rangé)
    expect(douteJumeau(c!, [{ code: 'STBC', libelle: "Rapport d'activités - 2e trimestre 2026 - SITAB CI", source_url: "https://bfin.brvm.org/0/20261030%20-%20Rapport%20d'activit%C3%A9s%20-%201er%20semestre%202026%20-%20SITAB%20CI.pdf", date_publication: '2026-10-30' }],
      (l, u) => { const lu = lirePublication(l, u); return lu.etat === 'contestee' && lu.fichier.periode === c!.cle.periode; })).not.toBeNull();
    // une ligne sans document ne fait pas douter (gabarit BOAB)
    expect(douteJumeau(c!, [{ code: 'STBC', libelle: 'Résultats semestriels SITAB', source_url: null, date_publication: '2026-11-03' }], illisible)).toBeNull();
  });
});
