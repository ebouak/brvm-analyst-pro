import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { trierJumeaux, type Jumeau } from './sens.js';
import type { Publication } from './types.js';

export { dedupeHash } from './empreinte.js';

export interface LigneExistante {
  id: string;
  code: string;
  libelle: string;
  source_url: string | null;
  source: string | null;
  date_publication: string;
  dedupe_hash: string | null;
}

/**
 * Publications déjà en base pour ces sociétés, PAGINÉES : PostgREST tronque à
 * 1 000 lignes sans le dire, et la porte anti-jumeaux raterait alors en
 * silence le jumeau resté au-delà.
 */
export async function lirePublicationsExistantes(codes: string[]): Promise<LigneExistante[]> {
  const sb = getSupabase();
  const lignes: LigneExistante[] = [];
  const PAGE = 1000;
  for (let de = 0; ; de += PAGE) {
    const { data, error } = await sb
      .from('publications')
      .select('id, code, libelle, source_url, source, date_publication, dedupe_hash')
      .in('code', codes)
      .order('id')
      .range(de, de + PAGE - 1);
    if (error) throw new Error(`lecture publications existantes : ${error.message}`);
    lignes.push(...((data ?? []) as LigneExistante[]));
    if ((data ?? []).length < PAGE) break;
  }
  return lignes;
}

/**
 * URL des copies déjà consignées dans `publication_copies` pour ces sociétés,
 * sous la forme `CODE|url` (le code est celui de la publication conservée).
 * Paginé pour la même raison que `lirePublicationsExistantes`. Une lecture
 * impossible fait échouer l'appel : sans elle, des copies tranchées
 * reviendraient en « à vérifier » sans que rien ne le signale.
 */
export async function lireCopiesConsignees(codes: string[]): Promise<Set<string>> {
  const sb = getSupabase();
  const cles = new Set<string>();
  const PAGE = 1000;
  for (let de = 0; ; de += PAGE) {
    const { data, error } = await sb
      .from('publication_copies')
      .select('source_url, publications!inner(code)')
      .in('publications.code', codes)
      .order('publication_id')
      .order('source_url')
      .range(de, de + PAGE - 1);
    if (error) throw new Error(`lecture des copies consignées : ${error.message}`);
    const lignes = (data ?? []) as unknown as { source_url: string; publications: { code: string } | { code: string }[] }[];
    for (const l of lignes) {
      const pub = Array.isArray(l.publications) ? l.publications[0] : l.publications;
      if (pub?.code) cles.add(`${pub.code}|${l.source_url}`);
    }
    if (lignes.length < PAGE) break;
  }
  return cles;
}

export interface ResultatUpsert {
  /** Lignes envoyées à l'upsert (les empreintes déjà présentes y sont ignorées). */
  envoyees: number;
  /** Lignes écartées parce que le même document existe déjà sous l'autre source. */
  jumeaux: Jumeau<Publication, LigneExistante>[];
}

/**
 * Point d'écriture UNIQUE de la table `publications` (collecteurs BDFIN,
 * collecteur brvm.org, scripts). Il applique la porte anti-jumeaux de
 * `sens.ts` : un document déjà présent sous l'autre source n'entre pas, et la
 * copie écartée est consignée dans `publication_copies` (migration 0303).
 *
 * Une lecture impossible des lignes existantes fait échouer l'appel : écrire
 * sans la porte laisserait entrer des jumeaux que trente consommateurs
 * traiteraient deux fois.
 */
export async function upsertPublicationsDetail(pubs: Publication[]): Promise<ResultatUpsert> {
  if (pubs.length === 0) return { envoyees: 0, jumeaux: [] };
  const sb = getSupabase();
  const existants = await lirePublicationsExistantes([...new Set(pubs.map((p) => p.code))]);
  const { aInserer, jumeaux } = trierJumeaux(pubs, existants);

  const BATCH = 200;
  let envoyees = 0;
  for (let i = 0; i < aInserer.length; i += BATCH) {
    const slice = aInserer.slice(i, i + BATCH);
    const { error } = await sb.from('publications').upsert(slice, { onConflict: 'dedupe_hash', ignoreDuplicates: true });
    if (error) throw new Error(`upsert publications batch ${i}: ${error.message}`);
    envoyees += slice.length;
  }

  if (jumeaux.length > 0) {
    // Trace de la copie écartée. Un échec ici n'annule pas l'écart (le
    // document est déjà en base sous l'autre source), mais il fait ÉCHOUER
    // l'appel, après les insertions : une copie écartée sans trace serait un
    // document disparu sans que personne le sache.
    const copies = jumeaux
      .filter((j) => j.entrant.source_url)
      .map((j) => ({
        publication_id: j.existant.id,
        source: j.entrant.source,
        source_url: j.entrant.source_url!,
        libelle: j.entrant.libelle,
        date_publication: j.entrant.date_publication,
        motif: j.motif,
      }));
    if (copies.length > 0) {
      const { error } = await sb
        .from('publication_copies')
        .upsert(copies, { onConflict: 'publication_id,source_url', ignoreDuplicates: true });
      if (error) throw new Error(`copies de publications non consignées (${copies.length}) : ${error.message}`);
    }
    logger.info({ nb: jumeaux.length }, 'publications déjà présentes sous une autre source — non réinsérées');
  }
  return { envoyees, jumeaux };
}

export async function upsertPublications(pubs: Publication[]): Promise<number> {
  return (await upsertPublicationsDetail(pubs)).envoyees;
}
