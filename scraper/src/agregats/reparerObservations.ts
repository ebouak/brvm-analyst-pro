#!/usr/bin/env node
/**
 * Réparation ciblée et idempotente des observations `indicateur_source` déjà
 * en base après correction du parseur (`lireNombre`) et des dates d’arrêté
 * intermédiaires (`periodeDuLibelle`) :
 *   A. Virgules anglaises de milliers (`249,808`, `6,555`, `1,034,698`) en
 *      unités/milliers/millions ;
 *   B. Date d’arrêté lue reconnue par `periodeDuDocument` (ex. « au 30 juin 2026 »).
 *
 *   tsx src/agregats/reparerObservations.ts           lecture à blanc
 *   tsx src/agregats/reparerObservations.ts --ecrire  applique en base + rejoue la sélection
 */
import { pathToFileURL } from 'node:url';
import { getSupabase } from '../persistence/supabase.js';
import { controler } from './controles.js';
import { facteur, lireNombre, type UniteSource } from './nombres.js';
import { uniteMontant, type ObservationNouvelle } from './normaliser.js';
import { periodeDuDocument, type PeriodeDoc } from './periode.js';
import { reference } from './runExtraction.js';
import { selectionnerAgregats } from './runSelectionAgregats.js';

const VIRGULE_MILLIERS = /^\(?-?\s*\d{1,3}(,\d{3})+\)?$/;
const UNITES_VIRGULE = new Set<UniteSource>(['unites', 'milliers', 'millions']);
const MOTIF_DATE_LIBELLE = /date d’arrêté lue (\d{4}-\d{2}-\d{2}) ≠ période du libellé (\d{4}-\d{2}-\d{2})/;

interface LigneSource {
  id: string;
  code: string;
  indicateur: string;
  periode: ObservationNouvelle['periode'];
  date_arrete: string;
  perimetre: ObservationNouvelle['perimetre'];
  statut: ObservationNouvelle['statut'];
  valeur: number | null;
  comparateur: ObservationNouvelle['comparateur'];
  unite: ObservationNouvelle['unite'];
  unite_source: UniteSource | null;
  devise_source: string | null;
  texte_original: string | null;
  decimales: number | null;
  motif: ObservationNouvelle['motif'];
  document_url: string;
  document_libelle: string | null;
  document_date: string | null;
  publication_id: string | null;
  page: number | null;
  libelle_exact: string | null;
  extrait: string | null;
  methode: 'gemini-agregats';
  modele: string;
  nature_source: 'emetteur';
  provisoire: boolean;
  controle: ObservationNouvelle['controle'];
  controle_motif: string | null;
}

interface CibleDoc {
  url: string;
  code: string;
  libelle: string;
  reparerVirgule: boolean;
  reparerPeriode: { ancienneDate: string; nouvellePeriode: PeriodeDoc } | null;
}

const COLONNES = 'id,code,indicateur,periode,date_arrete,perimetre,statut,valeur,comparateur,unite,unite_source,devise_source,texte_original,decimales,motif,document_url,document_libelle,document_date,publication_id,page,libelle_exact,extrait,methode,modele,nature_source,provisoire,controle,controle_motif';

async function paginer<T>(construire: (de: number, a: number) => PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; ; de += 1000) {
    const { data, error } = await construire(de, de + 999);
    if (error) throw new Error(error.message);
    const lot = (data ?? []) as T[];
    out.push(...lot);
    if (lot.length < 1000) return out;
  }
}

export async function reparerObservations(ecrire: boolean): Promise<void> {
  const sb = getSupabase();

  // 1. Cibles A : virgules de milliers en unités / milliers / millions.
  const candA = await paginer<Pick<LigneSource, 'id' | 'code' | 'document_url' | 'document_libelle' | 'texte_original' | 'unite_source'>>((de, a) =>
    sb.from('indicateur_source')
      .select('id,code,document_url,document_libelle,texte_original,unite_source')
      .eq('methode', 'gemini-agregats')
      .in('unite_source', ['unites', 'milliers', 'millions'])
      .not('texte_original', 'is', null)
      .order('id')
      .range(de, a));

  const docs = new Map<string, CibleDoc>();
  for (const r of candA) {
    if (!r.texte_original || !VIRGULE_MILLIERS.test(r.texte_original.trim())) continue;
    const existant = docs.get(r.document_url);
    if (existant) existant.reparerVirgule = true;
    else docs.set(r.document_url, { url: r.document_url, code: r.code, libelle: r.document_libelle ?? '', reparerVirgule: true, reparerPeriode: null });
  }

  // 2. Cibles B : date d'arrêté lue désormais reconnue par periodeDuDocument.
  const candB = await paginer<Pick<LigneSource, 'id' | 'code' | 'document_url' | 'document_libelle' | 'controle_motif'>>((de, a) =>
    sb.from('indicateur_source')
      .select('id,code,document_url,document_libelle,controle_motif')
      .eq('methode', 'gemini-agregats')
      .ilike('controle_motif', '%période du libellé%')
      .order('id')
      .range(de, a));

  for (const r of candB) {
    const m = MOTIF_DATE_LIBELLE.exec(r.controle_motif ?? '');
    if (!m) continue;
    const [, dateLue, ancienneDate] = m;
    const np = periodeDuDocument(r.document_libelle, null);
    if (!np || np.dateArrete !== dateLue || !ancienneDate) continue;
    const existant = docs.get(r.document_url);
    if (existant) existant.reparerPeriode = { ancienneDate, nouvellePeriode: np };
    else docs.set(r.document_url, { url: r.document_url, code: r.code, libelle: r.document_libelle ?? '', reparerVirgule: false, reparerPeriode: { ancienneDate, nouvellePeriode: np } });
  }

  console.log(`${ecrire ? 'RÉPARATION RÉELLE' : 'LECTURE À BLANC'} — ${docs.size} documents ciblés.`);
  const statsParBanque = new Map<string, { modifiees: number; rescapeesIllisibles: number; periodeCorrigee: number }>();
  const avert = new Set<string>();
  const touches = new Set<string>();

  for (const doc of docs.values()) {
    const bruts = await paginer<LigneSource>((de, a) =>
      sb.from('indicateur_source').select(COLONNES).eq('document_url', doc.url).order('id').range(de, a));
    const originales = new Map(bruts.map((o) => [o.id, o]));
    const docPeriode = doc.reparerPeriode?.nouvellePeriode ?? periodeDuDocument(doc.libelle, null);
    if (!docPeriode) {
      console.warn(`Document ignoré (période illisible) : ${doc.code} — ${doc.libelle}`);
      continue;
    }

    const figees = new Map<string, { controle: ObservationNouvelle['controle']; controle_motif: string | null }>();
    const preparees: ObservationNouvelle[] = bruts.map((o) => {
      const obs: ObservationNouvelle = {
        ...o,
        valeur: o.valeur == null ? null : Number(o.valeur),
        document_libelle: o.document_libelle ?? '',
      };
      if (obs.controle === 'valide' || obs.controle === 'rejete') {
        figees.set(obs.id, { controle: obs.controle, controle_motif: obs.controle_motif });
        return obs;
      }

      // Conserve uniquement un éventuel motif « période du libellé » non réparé.
      const motifDate = !doc.reparerPeriode ? MOTIF_DATE_LIBELLE.exec(obs.controle_motif ?? '')?.[0] ?? null : null;
      obs.controle = motifDate ? 'a_relire' : 'ok';
      obs.controle_motif = motifDate;

      if (doc.reparerPeriode && obs.date_arrete === doc.reparerPeriode.ancienneDate) {
        obs.date_arrete = doc.reparerPeriode.nouvellePeriode.dateArrete;
        obs.periode = doc.reparerPeriode.nouvellePeriode.code;
      }

      if (doc.reparerVirgule && obs.texte_original && obs.unite_source && UNITES_VIRGULE.has(obs.unite_source) && VIRGULE_MILLIERS.test(obs.texte_original.trim())) {
        const nombre = lireNombre(obs.texte_original, obs.unite_source);
        const montant = uniteMontant(obs.devise_source);
        if (nombre && montant) {
          obs.statut = 'publie';
          obs.valeur = Math.round(nombre.valeur * facteur(obs.unite_source));
          obs.decimales = nombre.decimales;
          obs.unite = montant;
          if (obs.motif === 'illisible') obs.motif = null;
        }
      }
      return obs;
    });

    const ref = await reference(doc.code, docPeriode, avert);
    const controlees = controler(preparees, ref).map((o) => {
      const f = figees.get(o.id);
      return f ? { ...o, controle: f.controle, controle_motif: f.controle_motif } : o;
    });

    for (const apres of controlees) {
      const avant = originales.get(apres.id)!;
      const avantVal = avant.valeur == null ? null : Number(avant.valeur);
      const change =
        avant.statut !== apres.statut ||
        avantVal !== apres.valeur ||
        avant.decimales !== apres.decimales ||
        avant.unite !== apres.unite ||
        avant.motif !== apres.motif ||
        avant.date_arrete !== apres.date_arrete ||
        avant.periode !== apres.periode ||
        avant.controle !== apres.controle ||
        (avant.controle_motif ?? null) !== (apres.controle_motif ?? null);
      if (!change) continue;

      touches.add(doc.code);
      const st = statsParBanque.get(doc.code) ?? { modifiees: 0, rescapeesIllisibles: 0, periodeCorrigee: 0 };
      st.modifiees++;
      if (avant.statut === 'publie_non_exploitable' && avant.motif === 'illisible' && apres.statut === 'publie') st.rescapeesIllisibles++;
      if (avant.date_arrete !== apres.date_arrete) st.periodeCorrigee++;
      statsParBanque.set(doc.code, st);

      if (ecrire) {
        const { error } = await sb.from('indicateur_source').update({
          statut: apres.statut,
          valeur: apres.valeur,
          decimales: apres.decimales,
          unite: apres.unite,
          motif: apres.motif,
          date_arrete: apres.date_arrete,
          periode: apres.periode,
          controle: apres.controle,
          controle_motif: apres.controle_motif,
        }).eq('id', apres.id);
        if (error) throw new Error(`Mise à jour ${doc.code}/${apres.indicateur} (${apres.id}) : ${error.message}`);
      }
    }
  }

  for (const [code, st] of [...statsParBanque.entries()].sort()) {
    console.log(`  ${code} : ${st.modifiees} observations à mettre à jour (${st.rescapeesIllisibles} ex-illisibles récupérées, ${st.periodeCorrigee} dates corrigées)`);
  }

  const codesTouches = [...touches].sort();
  if (codesTouches.length) {
    const sel = await selectionnerAgregats({ dryRun: !ecrire, codes: codesTouches });
    console.log(`Sélection (${codesTouches.join(', ')}) : ${sel.ecrites} écritures, ${sel.relecturesOuvertes} relectures ouvertes.`);
  } else {
    console.log('Aucune observation à modifier.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ecrire = process.argv.includes('--ecrire');
  reparerObservations(ecrire).catch((err) => {
    console.error(`Erreur : ${(err as Error).message}`);
    process.exit(1);
  });
}
