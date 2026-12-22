/**
 * Collecte des rapports des sociétés cotées sur www.brvm.org → `publications`
 * (source 'brvm.org'). CLI `publications:brvm [--ecrire] [--pages=N]
 * [--depuis=AAAA-MM-JJ] [CODE…]`, cron .github/workflows/publications-brvm.yml.
 * Un code inconnu de la table, ou un --pages hors de 1-10, fait ÉCHOUER le run :
 * un filtre qui ne vise rien donnerait un run vert qui n'a rien collecté.
 *
 * Sans --ecrire : lecture à blanc, rien n'est écrit, le compte rendu dit ce qui
 * serait inséré.
 *
 * Règles (avis Fable du 2026-12-22) :
 *   - aucun jumeau : un document dont l'URL est déjà en base (quelle que soit
 *     la source), ou dont le jumeau BDFIN est établi (sens.ts, `trierJumeaux`),
 *     n'est pas inséré ; la copie écartée est consignée dans publication_copies
 *     par repository.upsertPublicationsDetail ;
 *   - un titre illisible, contredit par son fichier, ou sans date n'est pas
 *     inséré : il est compté ;
 *   - doute sur un jumeau (ligne BDFIN voisine illisible) : pas d'insertion, le
 *     cas est nommé « à vérifier » ;
 *   - échec FRANC si une page inconnue apparaît dans l'index, si une page
 *     attendue disparaît, si une page société ne liste plus rien, si un code
 *     n'existe pas dans brvm_instruments, ou si une requête échoue — un run
 *     vert doit prouver que la collecte a eu lieu.
 *
 * Politesse : une requête toutes les 11 s au moins (Crawl-delay: 10), une
 * seule reprise après 30 s sur erreur réseau ou 5xx. Par défaut une page par
 * société (les 20 documents les plus récents) : ~53 requêtes, ~10 minutes.
 */
import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import {
  INDEX_RAPPORTS, PAGE_SOCIETE, PAGES_IGNOREES, PAGES_SOCIETES,
  lireIndex, lirePageSociete, preparer, trierCandidats, type Candidat, type Preparation,
} from './brvmOrg.js';
import { lireCopiesConsignees, lirePublicationsExistantes, upsertPublicationsDetail } from './repository.js';
import { cleTexte, lirePublication } from './sens.js';

const UA = 'WESTBOURSE-veille/1.0 (+https://www.westbourse.com)';
const DELAI_MS = 11_000;
const log = logger.child({ module: 'publications-brvm' });
const BRVM_ORG = /^https?:\/\/(www\.)?brvm\.org\//i;

let derniereRequete = 0;
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

class ErreurHttp extends Error {}

async function lirePage(url: string): Promise<string> {
  for (let essai = 0; ; essai++) {
    const attente = derniereRequete + DELAI_MS - Date.now();
    if (attente > 0) await dormir(attente);
    derniereRequete = Date.now();
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(30_000) });
      if (r.ok) return await r.text();
      // 4xx : inutile d'insister. 5xx : une reprise.
      if (r.status < 500 || essai >= 1) throw new ErreurHttp(`HTTP ${r.status} sur ${url}`);
    } catch (e) {
      if (e instanceof ErreurHttp || essai >= 1) throw e;
    }
    await dormir(30_000);
  }
}

export interface ResultatBrvm {
  ecrire: boolean;
  depuis: string;
  pagesLues: number;
  societes: number;
  nouveaux: Candidat[];
  dejaEnBase: number;
  jumeaux: { code: string; libelle: string; existant: string; motif: string }[];
  aVerifier: { code: string; libelle: string; voisin: string }[];
  contestes: Preparation['ecartes'];
  ecartes: Record<string, number>;
  /** Lignes BDFIN des sociétés visitées dont le fichier contredit le libellé (depuis `depuis`). */
  bdfinContestees: { code: string; date: string; libelle: string }[];
  inseres: number;
  erreurs: string[];
}

export async function runPublicationsBrvm(opts: {
  ecrire?: boolean;
  pages?: number;
  depuis?: string;
  codes?: string[];
} = {}): Promise<ResultatBrvm> {
  const ecrire = opts.ecrire === true;
  const pages = opts.pages ?? 1;
  if (!Number.isInteger(pages) || pages < 1 || pages > 10) throw new Error(`--pages invalide : ${opts.pages} (entier de 1 à 10)`);
  const depuis = opts.depuis ?? new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depuis) || Number.isNaN(Date.parse(`${depuis}T00:00:00Z`))) {
    throw new Error(`--depuis invalide : ${depuis} (AAAA-MM-JJ)`);
  }
  // « STBC,SGBC » comme « STBC SGBC » ; un code hors table est une erreur.
  const demandes = (opts.codes ?? []).flatMap((c) => c.split(',')).map((c) => c.trim().toUpperCase()).filter(Boolean);
  const suivis = new Set(Object.values(PAGES_SOCIETES));
  const horsTable = demandes.filter((c) => !suivis.has(c));
  if (horsTable.length) throw new Error(`codes sans page brvm.org suivie : ${horsTable.join(', ')}`);
  const filtre = demandes.length ? new Set(demandes) : null;
  const erreurs: string[] = [];
  let pagesLues = 0;

  // 1. Index : une page inconnue ou disparue est une erreur (nommée, après
  //    lecture complète de l'index).
  const slugsIndex: string[] = [];
  let dernier = 0;
  for (let p = 0; p <= dernier; p++) {
    const idx = lireIndex(await lirePage(INDEX_RAPPORTS(p)));
    pagesLues++;
    if (p === 0) dernier = Math.min(idx.dernierePage, 5);
    slugsIndex.push(...idx.slugs);
  }
  if (slugsIndex.length === 0) throw new Error('index brvm.org vide : la page des rapports a changé de structure');
  const inconnues = slugsIndex.filter((s) => !(s in PAGES_SOCIETES) && !PAGES_IGNOREES.has(s));
  if (inconnues.length) erreurs.push(`pages brvm.org inconnues (à classer dans brvmOrg.ts) : ${inconnues.join(', ')}`);
  const disparues = Object.keys(PAGES_SOCIETES).filter((s) => !slugsIndex.includes(s));
  if (disparues.length) erreurs.push(`pages attendues absentes de l'index : ${disparues.join(', ')}`);

  // 2. Les codes de la table doivent exister.
  const sb = getSupabase();
  const codesTable = [...new Set(Object.values(PAGES_SOCIETES))];
  const { data: instr, error: eInstr } = await sb.from('brvm_instruments').select('code').in('code', codesTable);
  if (eInstr) throw new Error(`lecture brvm_instruments : ${eInstr.message}`);
  const connus = new Set((instr ?? []).map((r: { code: string }) => r.code));
  const codesInconnus = codesTable.filter((c) => !connus.has(c));
  if (codesInconnus.length) erreurs.push(`codes absents de brvm_instruments : ${codesInconnus.join(', ')}`);

  // 3. Pages sociétés.
  const cibles = Object.entries(PAGES_SOCIETES).filter(
    ([slug, code]) => slugsIndex.includes(slug) && connus.has(code) && (!filtre || filtre.has(code)),
  );
  const candidats: Candidat[] = [];
  const ecartes: Preparation['ecartes'] = [];
  for (const [slug, code] of cibles) {
    try {
      let derniere = 0;
      for (let p = 0; p < pages && p <= derniere; p++) {
        const page = lirePageSociete(await lirePage(PAGE_SOCIETE(slug, p)));
        pagesLues++;
        if (p === 0) {
          derniere = page.dernierePage;
          if (page.lignes.length === 0) {
            erreurs.push(`page ${slug} (${code}) : aucun document listé`);
            break;
          }
        }
        const prep = preparer(code, page.lignes, depuis);
        candidats.push(...prep.candidats);
        ecartes.push(...prep.ecartes);
      }
    } catch (e) {
      erreurs.push(`page ${slug} (${code}) : ${(e as Error).message}`);
    }
  }

  // 3b. Format du site : si la plupart des documents n'ont plus de date dans
  //     leur nom de fichier, ou si la plupart des récents ont un titre
  //     illisible, c'est le site qui a changé — pas le marché qui s'est tu.
  //     Mesuré le 2026-12-22 : 3 % sans date, 7 % d'illisibles parmi les récents.
  const lus = candidats.length + ecartes.length;
  const sansDate = ecartes.filter((e) => e.raison === 'sans_date').length;
  if (lus > 0 && sansDate / lus > 0.5) {
    erreurs.push(`format brvm.org changé ? ${sansDate}/${lus} documents sans date dans le nom de fichier`);
  }
  const recents = candidats.length + ecartes.filter((e) => e.raison === 'illisible' || e.raison === 'contestee').length;
  const illisibles = ecartes.filter((e) => e.raison === 'illisible').length;
  if (recents >= 10 && illisibles / recents > 0.5) {
    erreurs.push(`format brvm.org changé ? ${illisibles}/${recents} titres récents illisibles`);
  }

  // 4. Tri contre la base : déjà en base, jumeaux, doutes, nouveaux.
  const codesVus = [...new Set(cibles.map(([, c]) => c))];
  const existants = codesVus.length ? await lirePublicationsExistantes(codesVus) : [];
  const consignees = codesVus.length ? await lireCopiesConsignees(codesVus) : new Set<string>();
  const tri = trierCandidats(candidats, existants, consignees);
  const nouveaux = tri.nouveaux.map((n) => n.candidat);
  const dejaEnBase = tri.dejaEnBase;
  const aVerifier: ResultatBrvm['aVerifier'] = tri.aVerifier.map((a) => ({
    code: a.pub.code, libelle: a.pub.libelle, voisin: `${a.voisin.date_publication} « ${a.voisin.libelle} »`,
  }));

  const bdfinContestees = existants
    .filter((x) => x.date_publication >= depuis && !BRVM_ORG.test(x.source_url ?? ''))
    .filter((x) => lirePublication(x.libelle, x.source_url).etat === 'contestee')
    .map((x) => ({ code: x.code, date: x.date_publication, libelle: x.libelle }));

  // 5. Écriture (la porte anti-jumeaux s'applique encore dans le dépôt).
  let inseres = 0;
  // Les jumeaux passent aussi par la porte : c'est elle qui consigne la copie
  // dans publication_copies (elle ne les insérera pas).
  const aEcrire = [...tri.nouveaux.map((n) => n.pub), ...tri.jumeaux.map((j) => j.pub)];
  if (ecrire && aEcrire.length) {
    const r = await upsertPublicationsDetail(aEcrire);
    inseres = r.envoyees;
    if (r.jumeaux.length !== tri.jumeaux.length) {
      log.warn({ prevus: tri.jumeaux.length, consignes: r.jumeaux.length }, 'la porte n’a pas retrouvé les mêmes jumeaux au moment d’écrire');
    }
  }

  const compte: Record<string, number> = {};
  for (const e of ecartes) compte[e.raison] = (compte[e.raison] ?? 0) + 1;
  const resultat: ResultatBrvm = {
    ecrire,
    depuis,
    pagesLues,
    societes: cibles.length,
    nouveaux,
    dejaEnBase,
    jumeaux: tri.jumeaux.map((j) => ({
      code: j.pub.code, libelle: j.pub.libelle, existant: `${j.existant.date_publication} « ${j.existant.libelle} »`, motif: j.motif,
    })),
    aVerifier,
    contestes: ecartes.filter((e) => e.raison === 'contestee'),
    ecartes: compte,
    bdfinContestees,
    inseres,
    erreurs,
  };

  log.info(
    {
      ecrire, depuis, pages_lues: pagesLues, societes: cibles.length,
      nouveaux: nouveaux.length, deja_en_base: dejaEnBase, jumeaux: tri.jumeaux.length,
      a_verifier: aVerifier.length, ecartes: compte, inseres, erreurs: erreurs.length,
    },
    'publications brvm.org',
  );
  for (const n of nouveaux) log.info({ code: n.code, date: n.date_publication, cle: cleTexte(n.cle), libelle: n.libelle }, ecrire ? 'insérée' : 'serait insérée');
  for (const v of aVerifier) log.warn(v, 'à vérifier : jumeau possible, non insérée');
  for (const c of resultat.contestes) log.warn({ code: c.code, titre: c.titre, detail: c.detail }, 'titre contredit par le fichier — non insérée');
  for (const b of bdfinContestees) log.warn(b, 'ligne BDFIN dont le fichier contredit le libellé');
  for (const e of erreurs) log.error({ erreur: e }, 'collecte brvm.org');

  if (erreurs.length) {
    throw Object.assign(new Error(`collecte brvm.org incomplète : ${erreurs.length} erreur(s) — ${erreurs[0]}`), { resultat });
  }
  return resultat;
}
