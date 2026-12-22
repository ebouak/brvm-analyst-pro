/**
 * Seconde source de publications : les pages « Rapports sociétés cotées » de
 * www.brvm.org. PUR ici (lecture des pages, table des pages, préparation des
 * lignes) ; les I/O vivent dans runPublicationsBrvm.ts. Testé par
 * tests/publicationsBrvmOrg.test.ts.
 *
 * Pourquoi : BDFIN tarde ou rattache le mauvais PDF. Constat du 2026-12-22 :
 * les rapports du 30/10/2026 de SITAB (S1 et T3) et de Société Générale CI
 * (T3), l'attestation S1 de NEI-CEDA étaient sur brvm.org et absents de la base.
 *
 * Structure observée (relevé du 2026-12-22) :
 *   - index /fr/rapports-societes-cotees?page=0..2 : `table.views-table tbody tr`,
 *     lien `td.views-field-title a[href^="/fr/rapports-societe-cotes/"]` ;
 *   - page société /fr/rapports-societe-cotes/<page>?page=N : 20 lignes par page,
 *     plus récentes d'abord, titre dans `td.views-field-nothing strong`
 *     (« SITAB CI : Rapport d'activités - 1er semestre 2026 »), PDF dans
 *     `td.views-field-field-fichier a[href]`. Aucune date affichée : la seule
 *     est le préfixe AAAAMMJJ du nom du fichier.
 * Politesse : robots.txt de brvm.org → Crawl-delay: 10 ; les chemins visités
 * ne sont pas interdits.
 */
import * as cheerio from 'cheerio';
import { lirePublication, cleTexte, dateDuDocument, dateDuFichier, trierJumeaux, type CleSens } from './sens.js';

export { dateDuFichier };
import { classifyPublication } from './classify.js';
import { dedupeHash } from './empreinte.js';
import type { Publication } from './types.js';

export const BASE_BRVM = 'https://www.brvm.org';
export const INDEX_RAPPORTS = (page: number) => `${BASE_BRVM}/fr/rapports-societes-cotees?page=${page}`;
export const PAGE_SOCIETE = (slug: string, page: number) =>
  `${BASE_BRVM}/fr/rapports-societe-cotes/${slug}${page > 0 ? `?page=${page}` : ''}`;

/**
 * Page brvm.org → code BRVM. Curée à la main (les codes BRVM n'apparaissent
 * nulle part sur ces pages) et vérifiée contre brvm_instruments à chaque
 * exécution. Deux pages pour TTLS : l'ancienne raison sociale garde ses
 * documents anciens.
 */
export const PAGES_SOCIETES: Readonly<Record<string, string>> = {
  'air-liquide-ci': 'SIVC',
  'bank-africa-bf': 'BOABF',
  'bank-africa-bn': 'BOAB',
  'bank-africa-ci': 'BOAC',
  'bank-africa-ml': 'BOAM',
  'bank-africa-ng': 'BOAN',
  'bank-africa-sn': 'BOAS',
  bbgci: 'BBGC',
  'bernabe-ci': 'BNBC',
  'bici-ci': 'BICC',
  biic: 'BICB',
  'bollore-transport-logistics': 'SDSC',
  'cfao-motors-ci': 'CFAC',
  'cie-ci': 'CIEC',
  'coris-bank-international': 'CBIBF',
  'crown-siem-ci': 'SEMC',
  'ecobank-ci': 'ECOC',
  'ecobank-tg': 'ETIT',
  'filtisac-ci': 'FTSC',
  lnb: 'LNBB',
  'movis-ci': 'SVOC',
  'nei-ceda-ci': 'NEIC',
  'nestle-ci': 'NTLC',
  nsbc: 'NSBC',
  'onatel-bf': 'ONTBF',
  oragroup: 'ORGT',
  'orange-ci': 'ORAC',
  'palm-ci': 'PALC',
  'safca-ci': 'SAFC',
  'saph-ci': 'SPHC',
  'servair-abidjan-ci': 'ABJC',
  'setao-ci': 'STAC',
  sgci: 'SGBC',
  sib: 'SIBC',
  sicable: 'CABC',
  sicor: 'SICC',
  sitab: 'STBC',
  smb: 'SMBC',
  sodeci: 'SDCC',
  sogb: 'SOGC',
  solibra: 'SLBC',
  sonatel: 'SNTS',
  sucrivoire: 'SCRC',
  total: 'TTLC',
  'total-senegal-sa': 'TTLS',
  'totalenergies-marketing-sn': 'TTLS',
  'tractafric-ci': 'PRSC',
  'unilever-ci': 'UNLC',
  'uniwax-ci': 'UNXC',
  'vivo-energy-ci': 'SHEC',
};

/**
 * Pages connues et volontairement ignorées : émetteurs obligataires, fonds de
 * titrisation, Trésors publics, sociétés radiées, et `sgb-ci` (vide — les
 * documents de la SGBCI sont sous `sgci`). Une page absente des DEUX listes
 * fait échouer l'exécution : une admission à la cote (BBGC, 2026-09-24) doit
 * être ajoutée par un humain, pas devinée.
 */
export const PAGES_IGNOREES: ReadonlySet<string> = new Set([
  'cote-divoire-telecom', 'dcbr', 'edksn', 'fctc-sonatel', 'fctcept', 'fctcsnts',
  'fidelis-finance', 'fimsno1', 'focus-immobilier-sa', 'nourmony-holding',
  'sancfis-faso-sa', 'sdma-sa', 'sgb-ci', 'simpa-sa', 'societe-ivoirienne-de-raffinage',
  'teylimogpci', 'tncfidfino1', 'tncnmhgcinco1', 'tncscfbfo1', 'tncsdmacio1',
  'tncsimpsnnco1', 'tpbf', 'tpbj', 'tpci', 'tritraf-ci',
]);

const ABSOLU = (href: string) => (href.startsWith('http') ? href : `${BASE_BRVM}${href.startsWith('/') ? '' : '/'}${href}`);

function dernierePage($: cheerio.CheerioAPI): number {
  const m = /[?&]page=(\d+)/.exec($('li.pager-last a').attr('href') ?? '');
  return m ? Number(m[1]) : 0;
}

/** Index des pages sociétés : slugs listés et dernier numéro de page (0 si pas de pagination). */
export function lireIndex(html: string): { slugs: string[]; dernierePage: number } {
  const $ = cheerio.load(html);
  const slugs: string[] = [];
  $('table.views-table tbody tr td.views-field-title a').each((_, a) => {
    const m = /\/fr\/rapports-societe-cotes\/([^/?#]+)/.exec($(a).attr('href') ?? '');
    if (m && !slugs.includes(m[1]!)) slugs.push(m[1]!);
  });
  return { slugs, dernierePage: dernierePage($) };
}

export interface LigneBrvm {
  titre: string;
  url: string;
}

/** Documents d'une page société, dans l'ordre affiché (plus récents d'abord). */
export function lirePageSociete(html: string): { lignes: LigneBrvm[]; dernierePage: number } {
  const $ = cheerio.load(html);
  const lignes: LigneBrvm[] = [];
  $('table.views-table tbody tr').each((_, tr) => {
    const titre = $(tr).find('td.views-field-nothing strong').first().text().replace(/\s+/g, ' ').trim();
    const href = $(tr).find('td.views-field-field-fichier a[href]').first().attr('href');
    if (titre && href) lignes.push({ titre, url: ABSOLU(href.trim()) });
  });
  return { lignes, dernierePage: dernierePage($) };
}

export type Ecart = 'sans_date' | 'trop_ancien' | 'illisible' | 'contestee';

export interface Candidat {
  code: string;
  date_publication: string;
  libelle: string;
  source_url: string;
  cle: CleSens;
}

export interface Preparation {
  candidats: Candidat[];
  ecartes: { code: string; titre: string; url: string; raison: Ecart; detail?: string }[];
}

/**
 * Lignes d'une page société → candidats à l'insertion. Ne garde que les
 * documents datés par leur fichier, publiés depuis `depuis`, et dont la clé de
 * sens se lit dans le TITRE sans être contredite par le NOM DU FICHIER.
 * Le libellé enregistré est le titre tel que brvm.org l'affiche (même
 * convention que scripts/ajout-publications-brvm.ts).
 */
export function preparer(code: string, lignes: LigneBrvm[], depuis: string): Preparation {
  const candidats: Candidat[] = [];
  const ecartes: Preparation['ecartes'] = [];
  for (const l of lignes) {
    const date = dateDuFichier(l.url);
    if (!date) {
      ecartes.push({ code, titre: l.titre, url: l.url, raison: 'sans_date' });
      continue;
    }
    if (date < depuis) {
      ecartes.push({ code, titre: l.titre, url: l.url, raison: 'trop_ancien' });
      continue;
    }
    const lecture = lirePublication(l.titre, l.url);
    if (lecture.etat === 'illisible') {
      ecartes.push({ code, titre: l.titre, url: l.url, raison: 'illisible' });
      continue;
    }
    if (lecture.etat === 'contestee') {
      ecartes.push({
        code, titre: l.titre, url: l.url, raison: 'contestee',
        detail: `titre ${cleTexte(lecture.libelle)} ; fichier ${lecture.fichier.periode ?? '?'} ${lecture.fichier.annee ?? '?'}`,
      });
      continue;
    }
    candidats.push({ code, date_publication: date, libelle: l.titre, source_url: l.url, cle: lecture.cle });
  }
  return { candidats, ecartes };
}

/**
 * Libellés qui parlent de comptes : une ligne existante de ce genre, illisible
 * pour la clé de sens, pourrait être le même document qu'un candidat sans
 * qu'on puisse le prouver.
 */
const PARLE_DE_COMPTES = /trimestre|semestre|exercice|financ|activit|r[ée]sultat|results?|quarter|annuel|annual/i;
/** Annonces qui « parlent de finances » sans être des comptes : « Notation Financière » faisait douter du rapport T3 d'ECOBANK. */
const PAS_DES_COMPTES = /notation|convocation|assembl[ée]e|contrat de liquidit|franchissement|dividende|changement|nomination|calendrier/i;

/**
 * Candidat à NE PAS insérer faute de pouvoir exclure un jumeau : une ligne de la
 * même société, venue d'un autre site, publiée à ±10 jours, parlant de comptes,
 * et que `estDouteux` juge ambiguë — illisible pour la clé de sens, ou de même
 * clé que le candidat sans être jumelable (« Etats financiers approuvés » face à
 * « Etats financiers »). Le doute est signalé, pas tranché. Une ligne CONTESTÉE
 * ne doit pas compter : son libellé ment sur son fichier (SONATEL S1 2026), elle
 * n'écarte pas le vrai document — au prédicat de l'exclure.
 */
export function douteJumeau(
  c: Candidat,
  existants: { code: string; libelle: string; source_url: string | null; date_publication: string }[],
  estDouteux: (libelle: string, url: string | null) => boolean,
): { libelle: string; date_publication: string } | null {
  const t = Date.parse(`${c.date_publication}T00:00:00Z`);
  for (const x of existants) {
    if (x.code !== c.code) continue;
    // Une ligne sans document ne prouve rien : le gabarit BOAB « États
    // financiers exercice 2025 — Bilan et compte de résultat », sans URL,
    // retenait sinon le seul PDF des comptes 2025 de BOA Bénin.
    if (!x.source_url) continue;
    if (/^https?:\/\/(www\.)?brvm\.org\//i.test(x.source_url)) continue;
    if (PAS_DES_COMPTES.test(x.libelle)) continue;
    const ecart = Math.abs(Date.parse(`${dateDuDocument(x)}T00:00:00Z`) - t) / 86_400_000;
    if (ecart > 10) continue;
    if (!PARLE_DE_COMPTES.test(x.libelle)) continue;
    if (estDouteux(x.libelle, x.source_url)) return { libelle: x.libelle, date_publication: x.date_publication };
  }
  return null;
}

/** Ligne déjà en base, telle que la porte la lit. */
export interface Existant {
  code: string;
  libelle: string;
  source_url: string | null;
  source?: string | null;
  date_publication: string;
  dedupe_hash?: string | null;
}

export interface TriCandidats {
  /** À insérer : ni en base, ni jumeau, ni douteux. */
  nouveaux: { candidat: Candidat; pub: Publication }[];
  /** Même empreinte ou même fichier déjà en base (toute source). */
  dejaEnBase: number;
  /** Jumeaux BDFIN établis par la porte : à consigner, pas à insérer. */
  jumeaux: { pub: Publication; existant: Existant; motif: 'meme_url' | 'meme_cle' }[];
  /** Peut-être le même document qu'une ligne voisine : ni inséré ni consigné, nommé. */
  aVerifier: { pub: Publication; voisin: { libelle: string; date_publication: string } }[];
}

/**
 * Tri PUR des candidats brvm.org contre les lignes en base. Ordre :
 *   1. même fichier déjà en base, quelle que soit la source — la porte laisse
 *      passer une même URL du même collecteur (BDFIN retitre ses dépôts), mais
 *      ici un titre saisi à la main (scripts/ajout-publications-brvm.ts)
 *      différent du titre affiché ferait entrer le même PDF une seconde fois.
 *      Une URL déjà CONSIGNÉE comme copie (`urlsConsignees`, lues dans
 *      publication_copies) compte aussi comme connue : la copie a été tranchée,
 *      la signaler « à vérifier » chaque semaine noierait les vrais doutes ;
 *   2. jumeau établi par `trierJumeaux` (sens.ts) ;
 *   3. doute (`douteJumeau`) : voisin illisible, ou de MÊME clé sans être
 *      jumelable — un mot distinctif d'un côté (« approuvés », « consolidés »,
 *      attestation jointe). Peut-être le même document, peut-être un autre.
 */
export function trierCandidats(
  candidats: Candidat[],
  existants: Existant[],
  urlsConsignees: ReadonlySet<string> = new Set(),
): TriCandidats {
  const parUrl = new Map(candidats.map((c) => [`${c.code}|${c.source_url}`, c]));
  const pubs: Publication[] = [...parUrl.values()].map((c) => ({
    code: c.code,
    date_publication: c.date_publication,
    libelle: c.libelle,
    type_publication: classifyPublication(c.libelle),
    source_url: c.source_url,
    source: 'brvm.org',
    dedupe_hash: dedupeHash(c.code, c.date_publication, c.libelle),
  }));
  const empreintes = new Set(existants.map((x) => x.dedupe_hash).filter((h): h is string => !!h));
  const urlsEnBase = new Set(existants.filter((x) => x.source_url).map((x) => `${x.code}|${x.source_url}`));
  // Une copie déjà consignée est écartée AVANT la porte anti-jumeaux : sinon,
  // reconnue jumelle, elle ressortirait chaque semaine dans `jumeaux` (et serait
  // réécrite, voire rattachée à un autre original si l'appariement changeait).
  const consignee = (p: Publication) => urlsConsignees.has(`${p.code}|${p.source_url}`);
  const dejaConsignees = pubs.filter(consignee).length;
  const tri = trierJumeaux(pubs.filter((p) => !consignee(p)), existants);

  const res: TriCandidats = {
    nouveaux: [],
    dejaEnBase: dejaConsignees,
    jumeaux: tri.jumeaux.map((j) => ({ pub: j.entrant, existant: j.existant, motif: j.motif })),
    aVerifier: [],
  };
  for (const p of tri.aInserer) {
    if (empreintes.has(p.dedupe_hash) || urlsEnBase.has(`${p.code}|${p.source_url}`)) {
      res.dejaEnBase++;
      continue;
    }
    const c = parUrl.get(`${p.code}|${p.source_url}`)!;
    const cle = cleTexte(c.cle);
    const douteux = (lib: string, url: string | null) => {
      const lu = lirePublication(lib, url);
      if (lu.etat === 'illisible') return true;
      if (lu.etat === 'corroboree') return cleTexte(lu.cle) === cle;
      // Contestée, mais son FICHIER dit exactement la période du candidat : le
      // même PDF rangé sous un mauvais libellé (cas SAPH d'avant 0301).
      return lu.fichier.periode === c.cle.periode && (lu.fichier.annee ?? c.cle.annee) === c.cle.annee;
    };
    const voisin = douteJumeau(c, existants, douteux);
    if (voisin) res.aVerifier.push({ pub: p, voisin });
    else res.nouveaux.push({ candidat: c, pub: p });
  }
  return res;
}
