/**
 * Émetteur désigné par le TITRE d'une publication BDFIN — module pur.
 *
 * Le collecteur attribue chaque publication à l'émetteur sélectionné sur la
 * page BDFIN. Or ces pages mêlent parfois les documents de plusieurs sociétés :
 * l'émetteur 1004 (CFAO Motors CI) liste aussi ceux de Tractafric Motors CI.
 * Constat du 2026-10-07 : 146 publications mal rangées, et des comptes extraits
 * du mauvais document (bilans et flux 2022-2023 de CFAC = ceux de PRSC ;
 * semestre 2026 de BICC = celui de BIIC Bénin).
 *
 * Les titres BDFIN finissent presque toujours par « - ÉMETTEUR » ou
 * « …: ÉMETTEUR », et les plus anciens commencent par « ÉMETTEUR: ». Quand le
 * titre nomme un émetteur, c'est lui qui fait foi ; quand il n'en nomme aucun
 * (« Etats financiers provisoires exercice 2009 »), on ne conclut rien.
 */

/**
 * Alias vérifiés : suffixes employés par BDFIN, chacun dominant à ≥ 90 % pour
 * un seul code dans la base (mesure du 2026-10-07), plus les noms historiques.
 * Les désignations officielles et les codes boursiers s'y ajoutent à
 * l'exécution (construireAlias).
 */
export const ALIAS_EMETTEURS: Readonly<Record<string, string>> = {
  'AFRICA GLOBAL LOGISTICS CI (EX BOLLORE)': 'SDSC',
  'AFRICA GLOBAL LOGISTICS CI': 'SDSC',
  'BOLLORE AFRICA LOGISTICS CI': 'SDSC',
  'BOLLORE TRANSPORT & LOGISTICS CI': 'SDSC',
  'BOLLORE TRANSPORT & LOGISTICS': 'SDSC',
  'ALIOS FINANCE CI': 'SAFC',
  'SAFCA CI': 'SAFC',
  'BICI CI': 'BICC',
  'BICICI': 'BICC',
  'BIIC BN': 'BICB',
  'BOA BF': 'BOABF',
  'BOA BURKINA FASO': 'BOABF',
  'BOA CI': 'BOAC',
  "BOA COTE D'IVOIRE": 'BOAC',
  'BOA MALI': 'BOAM',
  'BOA ML': 'BOAM',
  'BOA NG': 'BOAN',
  'BOA NIGER': 'BOAN',
  'BOA SENEGAL': 'BOAS',
  'BOA SN': 'BOAS',
  'BOA BENIN': 'BOAB',
  'BOA BN': 'BOAB',
  'CFAO CI': 'CFAC',
  'CFAO MOTORS CI': 'CFAC',
  'TRACTAFRIC MOTORS CI': 'PRSC',
  'TRACTAFRIC MOTORS': 'PRSC',
  'TM CI': 'PRSC',
  'TMCI': 'PRSC',
  // Fautes de frappe de BDFIN, vérifiées sur le nom du fichier PDF.
  'TRACTAFRIC MORTORS CI': 'PRSC',
  'TRACTAFRIC MTORS CI': 'PRSC',
  'TRACTAFRIC MTORS': 'PRSC',
  'TRACTAFRICS MOTORS CI': 'PRSC',
  // Ancien nom : BDFIN publie « … - SDA CI (TM CI).pdf ».
  'SDA CI': 'PRSC',
  'CIE': 'CIEC',
  'CIE CI': 'CIEC',
  'CORIS BANK INTERNATIONAL BF': 'CBIBF',
  'CORIS BANK INTERNATIONAL': 'CBIBF',
  'CROWN SIEM CI': 'SEMC',
  'CROWN SIEM': 'SEMC',
  // Nouveau nom de Crown Siem. Sans cet alias, l'annonce de prorogation de son
  // AG (dont BDFIN lie par erreur le PDF d'Orange CI) partait chez ORAC.
  'EVIOSYS PACKAGING SIEM': 'SEMC',
  'EVIOSYS PACKAGING SIEM CI': 'SEMC',
  'EVIOSYS PACKAGING SIEM (EX CROWN SIEM)': 'SEMC',
  'ECOBANK CI': 'ECOC',
  // « ECOBANK » seul désigne le groupe (ETI) ; la filiale ivoirienne écrit « ECOBANK CI ».
  'ECOBANK': 'ETIT',
  'ETI TG': 'ETIT',
  'ETI TOGO': 'ETIT',
  'ERIUM CI': 'SIVC',
  'FILTISAC CI': 'FTSC',
  'LNB BN': 'LNBB',
  'NSIA BANQUE CI': 'NSBC',
  'ONATEL BF': 'ONTBF',
  'ONATEL': 'ONTBF',
  // Ancien nom de Tractafric Motors CI, lu dans les PDF « SDACI: États financiers
  // 2004 / 2006 » (« PEYRISSAC CÔTE D'IVOIRE S.A. »).
  'PEYRISSAC': 'PRSC',
  'PEYRISSAC CI': 'PRSC',
  'SDACI': 'PRSC',
  'ETI': 'ETIT',
  'ORAGROUP TG': 'ORGT',
  'ORANGE CI': 'ORAC',
  'PALM CI': 'PALC',
  'SGB CI': 'SGBC',
  'SGBCI': 'SGBC',
  'SGCI': 'SGBC',
  'SOCIETE GENERALE CI': 'SGBC',
  'SIB CI': 'SIBC',
  'SICABLE CI': 'CABC',
  'SICOR': 'SICC',
  'SICOR CI': 'SICC',
  'SITAB CI': 'STBC',
  'SMB': 'SMBC',
  'SODE CI': 'SDCC',
  'SOGB CI': 'SOGC',
  'SOLIBRA': 'SLBC',
  'SONATEL SN': 'SNTS',
  'SUCRIVOIRE CI': 'SCRC',
  'TOTAL SN': 'TTLS',
  'TOTALENERGIES MARKETING CI': 'TTLC',
  'TOTALENERGIES MARKETING SN': 'TTLS',
  'UNIWAX CI': 'UNXC',
};

export function normaliser(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase()
    .replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
}

/** Alias complets : désignations officielles, codes boursiers, puis alias vérifiés (prioritaires). */
export function construireAlias(instruments: { code: string; designation: string | null }[]): Map<string, string> {
  const alias = new Map<string, string>();
  for (const i of instruments) {
    alias.set(i.code, i.code);
    if (i.designation) alias.set(normaliser(i.designation), i.code);
  }
  for (const [k, v] of Object.entries(ALIAS_EMETTEURS)) alias.set(normaliser(k), v);
  return alias;
}

/** Retire la mention « (annule et remplace …) » qui suit parfois l'émetteur. */
function sansMention(libelle: string): string {
  return libelle.replace(/\s*\(annule[^)]*\)\s*$/i, '');
}

/** Code de l'émetteur que nomme le titre, ou null s'il n'en nomme aucun de connu. */
export function emetteurDuTitre(libelle: string, alias: Map<string, string>): string | null {
  const l = normaliser(sansMention(libelle));
  // « - ÉMETTEUR », « 2018- ÉMETTEUR » (BDFIN oublie parfois l'espace) ou « : ÉMETTEUR ».
  const suffixe = /(?:\s?[-–]\s|:\s*)([^-–:]{2,60})$/.exec(l)?.[1]?.trim();
  if (suffixe && alias.has(suffixe)) return alias.get(suffixe)!;
  const prefixe = /^([A-Z][A-Z0-9 .&'-]{1,25}):\s/.exec(l)?.[1]?.trim();
  if (prefixe && alias.has(prefixe)) return alias.get(prefixe)!;
  return null;
}

/**
 * Second indice, réservé aux documents rangés chez PLUSIEURS sociétés et dont
 * le titre ne nomme personne : le nom du fichier PDF. Il ne tranche que s'il
 * désigne UNE SEULE des sociétés candidates ; sinon null, et rien n'est touché.
 */
export function emetteurDuFichier(url: string | null, alias: Map<string, string>, candidats: Set<string>): string | null {
  if (!url) return null;
  let fichier: string;
  try { fichier = decodeURIComponent(url.split('/').pop() ?? ''); } catch { fichier = url.split('/').pop() ?? ''; }
  const f = ` ${normaliser(fichier).replace(/[^A-Z0-9&' ]+/g, ' ').replace(/\s+/g, ' ')} `;
  const trouves = new Set<string>();
  const vus: { n: string; code: string }[] = [];
  for (const [nom, code] of alias) {
    if (!candidats.has(code) || nom.length < 3) continue; // mots entiers : « CIE », « ETI »
    const n = normaliser(nom).replace(/[^A-Z0-9&' ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (n && f.includes(` ${n} `)) vus.push({ n, code });
  }
  // La correspondance la plus longue l'emporte : « ECOBANK CI » (ECOC) contient
  // « ECOBANK » (ETIT) ; sans cette règle le fichier passait pour ambigu.
  for (const v of vus) {
    if (!vus.some((o) => o.n.length > v.n.length && ` ${o.n} `.includes(` ${v.n} `))) trouves.add(v.code);
  }
  return trouves.size === 1 ? [...trouves][0]! : null;
}

/**
 * Émetteur d'une publication d'après le titre ET le fichier.
 *
 * Recoupement RichBourse du 2026-10-07 : BDFIN se trompe parfois de TITRE
 * (fichier « … NEI-CEDA CI.pdf » sous le titre « … ECOBANK CI » ; fichier
 * « EVIOSYS PACKAGING SIEM … » sous le titre « … SGCI »), parfois de FICHIER
 * (titre « Prorogation … EVIOSYS » lié au rapport d'Orange CI). Quand titre et
 * fichier désignent deux sociétés différentes, rien n'est conclu : `conflit`.
 * Le fichier seul ne tranche que pour un document partagé entre plusieurs
 * sociétés (`partage`), dont le titre ne nomme personne.
 */
export function emetteurDuDocument(
  libelle: string,
  url: string | null,
  alias: Map<string, string>,
  codes: Set<string>,
  partage: Set<string> | null = null,
): { code: string | null; conflit: boolean; titre: string | null; fichier: string | null } {
  const titre = emetteurDuTitre(libelle, alias);
  // Une preuve par le contenu du PDF prime sur le titre et le nom du fichier.
  const prouve = url ? PREUVES_CONTENU[url]?.code ?? null : null;
  if (prouve) return { code: prouve, conflit: false, titre, fichier: prouve };
  const fichier = emetteurDuFichier(url, alias, codes);
  if (titre && fichier && titre !== fichier) return { code: null, conflit: true, titre, fichier };
  if (titre) return { code: titre, conflit: false, titre, fichier };
  if (partage && partage.size > 1) return { code: emetteurDuFichier(url, alias, partage), conflit: false, titre, fichier };
  return { code: null, conflit: false, titre, fichier };
}

/**
 * Code sous lequel le collecteur range une publication trouvée sur la page
 * BDFIN de `page`. Même règle que la commande de rattachement : on ne quitte
 * le code de la page que si le titre ET le nom du fichier désignent la même
 * autre société cotée. Lus le 2026-10-07, trois PDF titrés pour une autre
 * société (fichier muet) étaient ceux de la page : le titre seul ne suffit pas.
 */
export function codeDeCollecte(page: string, libelle: string, url: string | null, alias: Map<string, string>, codes: Set<string>): string {
  const d = emetteurDuDocument(libelle, url, alias, codes);
  return !d.conflit && d.code && d.code !== page && d.fichier === d.code && codes.has(d.code) ? d.code : page;
}

/**
 * Garde-fou des extractions de chiffres : renvoie le code d'une AUTRE société
 * si le titre OU le fichier en nomme une ; null sinon. Plus strict que le
 * rattachement : lire un PDF étranger fabrique des comptes faux.
 */
export function documentEtranger(code: string, libelle: string, url: string | null, alias: Map<string, string>, codes: Set<string>): string | null {
  const prouve = url ? PREUVES_CONTENU[url]?.code ?? null : null;
  if (prouve) return prouve !== code ? prouve : null;
  // Le document fait foi : un fichier qui nomme la ligne lui appartient, même
  // sous un titre faux (« États financiers 2017 : ETIT » = Ecobank CI).
  const fichier = emetteurDuFichier(url, alias, codes);
  if (fichier) return fichier !== code ? fichier : null;
  const titre = emetteurDuTitre(libelle, alias);
  return titre && titre !== code ? titre : null;
}

/**
 * Rattachements prouvés par le CONTENU du PDF, quand ni le titre ni le nom du
 * fichier ne suffisent. Chaque entrée cite ce qu'on a lu. À n'alimenter que
 * par lecture du document — jamais par déduction.
 */
export const PREUVES_CONTENU: Readonly<Record<string, { code: string; preuve: string }>> = {
  'https://bfin.brvm.org/0/Communiques_emetteurs/20171031%20-%20Pr%C3%A9sentation%20R%C3%A9sultats%20Fin%20Sept%202017.pdf': {
    code: 'ETIT',
    preuve: '2026-10-07 : « Groupe Ecobank – Communiqué presse Résultats Financiers Sept 2017 … Lomé, Togo » (groupe ETI, pas Ecobank CI)',
  },
  // Balayage de cohérence du 2026-12-05 : douze documents dont le titre BDFIN
  // nomme une autre société cotée. PDF lus (texte, ou OCR pour les scans) :
  // neuf sont bien rangés sous un titre faux, trois appartiennent à une autre fiche.
  "https://bfin.brvm.org/0/Communiques_emetteurs/20130712%20-%20Etats%20financiers%20Approuv%C3%A9s_Exercice%202012%20-%20BICI%20CI.pdf": {
    code: 'BICC',
    preuve: "2026-12-05 : bilan BANCAIRE (caisse, créances et dettes interbancaires) au 31/12/2012 ; fichier « BICI CI ». Le titre BDFIN « UNIWAX CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20250516%20-%20Etats%20financiers%20-%20Exercice%202024%20-%20CFAO%20MOTORS%20CI.pdf": {
    code: 'CFAC',
    preuve: "2026-12-05 : états financiers SYSCOHADA de l'exercice clos le 31/12/2024, « CFAO » cité ; fichier « CFAO MOTORS CI ». Le titre « SICABLE CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/Projet%20de%20resolutions%20de%20l'AGO%20du%2029%20juin%202018%20-%20TRACTAFRIC%20MOT.pdf": {
    code: 'PRSC',
    preuve: "2026-12-05 : OCR : « TRACTAFRIC MOTORS CÔTE D'IVOIRE … Assemblée générale ordinaire, première résolution » ; titre et fichier disent aussi TRACTAFRIC",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20150716%20-%20Bilan%20du%20Contrat%20de%20Liquidit%C3%A9_1e%20semestre%202015%20-%20NEI-CEDA%20CI.pdf": {
    code: 'NEIC',
    preuve: "2026-12-05 : OCR : bilan semestriel du contrat de liquidité tenu par BICI Bourse pour la valeur NEI-CEDA ; titre et fichier disent NEI-CEDA",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20150716%20-%20Bilan%20du%20Contrat%20de%20Liquidit%C3%A9_1e%20semestre%202015%20-%20SONATEL%20SN.pdf": {
    code: 'SNTS',
    preuve: "2026-12-05 : OCR : bilan semestriel du contrat de liquidité tenu par BICI Bourse pour la valeur SONATEL ; titre et fichier disent SONATEL",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20191104%20-%20Rapport%20d'activit%C3%A9s%20au%203%C3%A8me%20trimestre%202019%20-%20FILTISAC%20CI.pdf": {
    code: 'FTSC',
    preuve: "2026-12-05 : capital 8 814 837 500 FCFA, siège Km 8 route d'Adzopé, RCCM CI-ABJ-1965-B-4412 (Filtisac) ; fichier « FILTISAC CI ». Le titre « SOGB CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20201030%20-%20Rapport%20d'activit%C3%A9s%20au%203%C3%A8me%20trimestre%202020%20-%20NEI-CEDA%20CI.pdf": {
    code: 'NEIC',
    preuve: "2026-12-05 : OCR : « Diffusion africaines NEI-CEDA, au capital de 255 316 500 FCFA … rapport d'activité » ; fichier « NEI-CEDA CI ». Le titre « ECOBANK CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20120911%20-%20Etats%20financiers%20approuv%C3%A9s%202011%20-%20SAFCA_ALIOS%20Finance%20CI.pdf": {
    code: 'SAFC',
    preuve: "2026-12-05 : « Comptes annuels résumés de ALIOS FINANCE CÔTE D'IVOIRE » (ex-SAFCA) ; fichier « SAFCA_ALIOS Finance CI ». Le titre « SETAO » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20090604-%20Avis%20de%20convocation%20AGO%20SGB%20CI.pdf": {
    code: 'SGBC',
    preuve: "2026-12-05 : OCR : « SGBCI Société générale de banques en Côte d'Ivoire … 5 & 7 avenue Joseph Anoma » ; fichier « SGB CI ». Le titre « UNILEVER CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20140729%20-%20Consolidated%20mid%20year%202014%20Results%20-%20SONATEL%20SN.pdf": {
    code: 'SNTS',
    preuve: "2026-12-05 : présentation « 2014 mid year results » ; fichier « Consolidated mid year 2014 Results - SONATEL SN ». Le titre « ONATEL SN » est une coquille",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/Publication%20r%C3%A9sultats%20TOTAL%20CI%202017%20-%20v2.pdf": {
    code: 'TTLC',
    preuve: "2026-12-05 : « TOTAL CÔTE D'IVOIRE S.A. … états financiers de synthèse au 31/12/2017 » ; fichier « TOTAL CI 2017 ». Le titre « SITAB CI » est faux",
  },
  "https://bfin.brvm.org/0/Communiques_emetteurs/20130612%20-%20Avis%20de%20convocation_AGO%20du%2028%20juin%202013%20-%20UNILEVER%20CI.pdf": {
    code: 'UNLC',
    preuve: "2026-12-05 : OCR : « UNILEVER-CÔTE D'IVOIRE … capital social de 8 053 000 000 FCFA, boulevard de Vridi » ; fichier « UNILEVER CI ». Le titre « FILTISAC CI » est faux",
  },
};

/**
 * Code que désigne le titre quand il CONTREDIT le code rattaché ; null si le
 * titre confirme le code ou ne nomme aucun émetteur.
 */
export function emetteurContredit(code: string, libelle: string, alias: Map<string, string>): string | null {
  const titre = emetteurDuTitre(libelle, alias);
  return titre && titre !== code ? titre : null;
}
