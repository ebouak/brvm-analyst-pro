/**
 * Ingestion des notations depuis les NOTICES OFFICIELLES de la BRVM.
 *
 *   npx tsx src/index.ts notations:officielles            → à blanc : lit, affiche le diff, n'écrit RIEN
 *   npx tsx src/index.ts notations:officielles --ecrire   → écrit notations_publiees puis notation_json
 *   … --relire                                            → relit aussi les notices déjà lues
 *
 * Remplace `runNotations` (RichBourse, qui refuse les robots depuis le
 * 2026-11-06 et ne doit pas être contourné). Les notices sont déjà en base
 * (`publications`, scraper BDFIN) : on ne fait que lire leur PDF, un par un,
 * deux secondes d'intervalle, sur le serveur de la BRVM.
 *
 * Idempotent : une notice déjà lue (même fichier, même version du lecteur)
 * n'est pas retéléchargée ; une notation déjà à jour n'est pas réécrite.
 * Réversible : l'ancienne notation est gardée dans `notation_json.precedente`.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getSupabase } from '../persistence/supabase.js';
import { logger } from '../logger.js';
import { fragmentsDesPages } from '../boc/fetch.js';
import { lireNotice } from './notice.js';
import { deciderNotation, type NoticeEnBase, type NotationJson } from './appliquer.js';

export const VERSION_LECTEUR = 1;
const UA = 'WestBourse-Verification/1.0 (+https://www.westbourse.com)';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface PublicationNotation {
  code: string;
  date_publication: string;
  libelle: string;
  source_url: string;
}

interface LigneNotice {
  source_url: string;
  code: string;
  date_publication: string;
  libelle: string | null;
  statut: 'lue' | 'erreur';
  erreur: string | null;
  agence: 'Bloomfield' | 'GCR' | null;
  date_reference: string | null;
  debut_validite: string | null;
  fin_validite: string | null;
  date_acte: string | null;
  note_lt: string | null;
  note_lt_precedente: string | null;
  note_ct: string | null;
  perspective: string | null;
  version_lecteur: number;
}

export interface ResultatNotationsOfficielles {
  noticesConnues: number;
  noticesLues: number;
  erreursLecture: { code: string; source_url: string; date_publication: string; erreur: string }[];
  remplacements: { code: string; raison: string; avant: string; apres: string }[];
  /** Cas que la machine refuse de trancher : nommés, jamais devinés. */
  aVerifier: { code: string; raison: string }[];
  inchanges: number;
  ecrit: boolean;
  rapport: string | null;
}

async function paginer<T>(lire: (de: number, a: number) => Promise<T[]>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const page = await lire(de, de + 999);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

async function telecharger(url: string): Promise<Uint8Array | null> {
  for (let essai = 1; essai <= 2; essai++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(45_000) });
      if (r.ok) return new Uint8Array(await r.arrayBuffer());
      if (r.status === 404) return null;
    } catch { /* nouvel essai */ }
    await sleep(3000 * essai);
  }
  return null;
}

const resume = (n: NotationJson | null) =>
  n ? `${n.agence ?? '?'} ${n.note ?? '?'} (${String(n.date_notation ?? '?').slice(0, 7)})` : '—';

export async function runNotationsOfficielles(opts: { ecrire?: boolean; relire?: boolean } = {}): Promise<ResultatNotationsOfficielles> {
  const sb = getSupabase();
  const ecrire = Boolean(opts.ecrire);

  // 1) Notices de notation en base, un fichier = une notice (date la plus ancienne).
  const pubs = await paginer<PublicationNotation>(async (de, a) => {
    const { data, error } = await sb.from('publications')
      .select('code, date_publication, libelle, source_url')
      .ilike('libelle', '%notation%').not('source_url', 'is', null)
      .order('date_publication', { ascending: true }).range(de, a);
    if (error) throw new Error(`lecture publications : ${error.message}`);
    return (data ?? []) as PublicationNotation[];
  });
  const parFichier = new Map<string, PublicationNotation>();
  for (const p of pubs) if (!parFichier.has(p.source_url)) parFichier.set(p.source_url, p);

  // 2) Notices déjà lues.
  const deja = await paginer<LigneNotice>(async (de, a) => {
    const { data, error } = await sb.from('notations_publiees').select('*').range(de, a);
    // À blanc, la table peut ne pas exister encore : le diff se montre AVANT
    // toute modification de la base, migration comprise.
    if (error && !ecrire && /notations_publiees|PGRST205|42P01/.test(`${error.code} ${error.message}`)) return [];
    if (error) throw new Error(`lecture notations_publiees (migration 0291 appliquée ?) : ${error.message}`);
    return (data ?? []) as LigneNotice[];
  });
  const connues = new Map(deja.map((l) => [l.source_url, l]));

  // 3) Lire les nouvelles (ou toutes avec --relire).
  const lues: LigneNotice[] = [];
  const erreursLecture: ResultatNotationsOfficielles['erreursLecture'] = [];
  for (const p of parFichier.values()) {
    const connue = connues.get(p.source_url);
    if (connue && connue.version_lecteur >= VERSION_LECTEUR && !opts.relire) continue;
    const pdf = await telecharger(p.source_url);
    let ligne: LigneNotice;
    const base = { source_url: p.source_url, code: p.code, date_publication: p.date_publication, libelle: p.libelle, version_lecteur: VERSION_LECTEUR };
    const vide = { agence: null, date_reference: null, debut_validite: null, fin_validite: null, date_acte: null, note_lt: null, note_lt_precedente: null, note_ct: null, perspective: null };
    if (!pdf) {
      ligne = { ...base, ...vide, statut: 'erreur', erreur: 'PDF introuvable ou injoignable' };
    } else {
      let r;
      try {
        r = lireNotice((await fragmentsDesPages(pdf))[0] ?? []);
      } catch (e) {
        r = { ok: false as const, erreur: `PDF illisible (${(e as Error).name})` };
      }
      ligne = r.ok
        ? { ...base, statut: 'lue', erreur: null, ...r.notice }
        : { ...base, ...vide, statut: 'erreur', erreur: r.erreur };
    }
    if (ligne.statut === 'erreur') erreursLecture.push({ code: p.code, source_url: p.source_url, date_publication: p.date_publication, erreur: ligne.erreur ?? '' });
    lues.push(ligne);
    logger.info({ code: p.code, statut: ligne.statut, note: ligne.note_lt, ref: ligne.date_reference }, '[notations] notice');
    await sleep(2000);
  }

  // 4) Décider, par valeur, sur l'ensemble des notices lues (anciennes + nouvelles).
  const toutes = new Map(deja.map((l) => [l.source_url, l]));
  for (const l of lues) toutes.set(l.source_url, l);
  const parCode = new Map<string, NoticeEnBase[]>();
  for (const l of toutes.values()) {
    if (l.statut !== 'lue' || !l.agence || !l.date_reference || !l.note_lt) continue;
    const liste = parCode.get(l.code) ?? [];
    liste.push({ source_url: l.source_url, date_publication: l.date_publication, agence: l.agence, date_reference: l.date_reference, note_lt: l.note_lt, note_ct: l.note_ct, perspective: l.perspective, fin_validite: l.fin_validite });
    parCode.set(l.code, liste);
  }

  const { data: instruments, error: errI } = await sb.from('brvm_instruments')
    .select('code, notation_json').in('code', [...parCode.keys()]);
  if (errI) throw new Error(`lecture brvm_instruments : ${errI.message}`);

  const remplacements: ResultatNotationsOfficielles['remplacements'] = [];
  const aEcrire: { code: string; apres: NotationJson }[] = [];
  const aVerifier: ResultatNotationsOfficielles['aVerifier'] = [];
  let inchanges = 0;
  for (const i of instruments ?? []) {
    const d = deciderNotation((i.notation_json as NotationJson | null) ?? null, parCode.get(i.code as string) ?? []);
    if (d.action === 'inchange') { inchanges++; continue; }
    if (d.action === 'a_verifier') { aVerifier.push({ code: i.code as string, raison: d.raison }); continue; }
    remplacements.push({ code: i.code as string, raison: d.raison, avant: resume(d.avant), apres: resume(d.apres) });
    aEcrire.push({ code: i.code as string, apres: d.apres });
  }

  // 5) Écrire — seulement avec --ecrire.
  if (ecrire) {
    if (lues.length > 0) {
      const { error } = await sb.from('notations_publiees').upsert(lues, { onConflict: 'source_url' });
      if (error) throw new Error(`écriture notations_publiees : ${error.message}`);
    }
    for (const w of aEcrire) {
      const { error } = await sb.from('brvm_instruments')
        .update({ notation_json: w.apres, updated_at: new Date().toISOString() }).eq('code', w.code);
      if (error) throw new Error(`écriture notation_json ${w.code} : ${error.message}`);
    }
  }

  // 6) Rapport.
  const dir = path.resolve('output/notations');
  fs.mkdirSync(dir, { recursive: true });
  const rapport = path.join(dir, `notations-${new Date().toISOString().slice(0, 10)}${ecrire ? '' : '-a-blanc'}.json`);
  fs.writeFileSync(rapport, JSON.stringify({ ecrire, lues, remplacements, aVerifier, erreursLecture }, null, 2));

  return { noticesConnues: parFichier.size, noticesLues: lues.length, erreursLecture, remplacements, aVerifier, inchanges, ecrit: ecrire, rapport };
}
