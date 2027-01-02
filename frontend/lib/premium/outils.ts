import { unstable_cache } from 'next/cache';
import { createPublicClient } from '@/lib/supabase/public';
import { fetchAllRowsOuErreur } from '@/lib/supabase/paginate';
import { aggregateSeasonality, marketMonthlyReturns, monthlyReturnsFromPrices, type DailyClose, type MonthlyReturn, type Verdict } from '@/lib/seasonality/compute';
import { lireMarcheMensuel } from '@/lib/seasonality/server';
import { chargerReactions } from '@/lib/server/reactionsPublications';
import { cleReaction, type ReactionBrute } from '@/lib/evenements/reaction';
import { prochesDuPlusBas, publicationsUniques, type ActionProcheBas, type LigneCours } from './outilsCalcul';

export type { ActionProcheBas } from './outilsCalcul';

export interface MoisSaisonnalite {
  mois: number;           // 1-12
  nom_mois: string;
  /** Années où le mois a fini en hausse / en baisse (moyenne équipondérée du marché). */
  nb_hausses: number;
  nb_baisses: number;
  perf_moyenne: number;   // en %
  perf_mediane: number;   // en % — valeur principale
  taux_hausse: number;    // en % des années
  n: number;              // années observées
  verdict: Verdict;       // fiabilité calculée (lib/seasonality/compute)
}

export interface ReactionEtatFinancier {
  code: string;
  designation: string;
  date_publication: string;
  /** Écart du titre à l'indice, 1 et 5 séances après (contrat commun lib/reactionPublication). */
  j1: ReactionBrute | null;
  j5: ReactionBrute | null;
}

export interface OutilsData {
  actionsProchesBas: ActionProcheBas[];
  saisonnalite: MoisSaisonnalite[];
  reactionsEtats: ReactionEtatFinancier[];
}

const MOIS_FR = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];

type Client = ReturnType<typeof createPublicClient>;

const ilYA = (jours: number) => new Date(Date.now() - jours * 86400 * 1000).toISOString().slice(0, 10);

/** Clôtures depuis une date. Tri complet (date + code) : sans lui, deux pages peuvent se recouvrir. */
function lireCours(sb: Client, depuis: string): Promise<LigneCours[]> {
  return fetchAllRowsOuErreur<LigneCours>((from, to) => sb
    .from('brvm_actions_daily')
    .select('code, cours_jour, date_marche')
    .gte('date_marche', depuis)
    .order('date_marche', { ascending: true })
    .order('code', { ascending: true })
    .range(from, to));
}

/** Repli si `saisonnalite_mensuelle` est vide : cinq ans de clôtures (≈ 60 000 lignes, d'où le repli seul). */
async function marcheDepuisLesCours(sb: Client): Promise<MonthlyReturn[]> {
  const series = new Map<string, DailyClose[]>();
  for (const r of await lireCours(sb, ilYA(5 * 365))) {
    if (!r.cours_jour) continue;
    if (!series.has(r.code)) series.set(r.code, []);
    series.get(r.code)!.push({ date: r.date_marche, close: r.cours_jour });
  }
  return marketMonthlyReturns([...series.values()].map((serie) => monthlyReturnsFromPrices(serie)));
}

async function charger(): Promise<OutilsData> {
  const sb = createPublicClient();
  const [instrumentsRes, cours, signauxRes, evenementsRes, enBase] = await Promise.all([
    sb.from('brvm_instruments').select('code, designation, secteur').eq('type', 'action'),
    lireCours(sb, ilYA(365)),
    // ≈ 48 valeurs par séance : 300 lignes couvrent les dernières séances.
    sb.from('signals_daily').select('code, signal, date_marche').order('date_marche', { ascending: false }).limit(300),
    sb.from('market_events').select('instrument_code, event_date')
      .eq('event_type', 'resultats').order('event_date', { ascending: false }).limit(50),
    lireMarcheMensuel().catch(() => []),
  ]);
  for (const r of [instrumentsRes, signauxRes, evenementsRes]) {
    if (r.error) throw new Error(`Outils Pro : ${r.error.message}`);
  }
  const instruments = instrumentsRes.data ?? [];

  // ── 1. Actions proches de leurs plus bas 52 semaines ──
  const actionsProchesBas = prochesDuPlusBas(cours, instruments, signauxRes.data ?? []).slice(0, 20);

  // ── 2. Saisonnalité ── même calcul que /saisonnalite, appliqué à la moyenne
  // équipondérée du marché (dividende réinvesti quand la table mensuelle est remplie).
  const marche = enBase.length > 0 ? enBase : await marcheDepuisLesCours(sb);
  const fenetre = enBase.length > 0 ? 15 : 5;
  const saisonnalite: MoisSaisonnalite[] = aggregateSeasonality(marche, fenetre).matrix.map((m) => {
    const hausses = Math.round((m.bullPct / 100) * m.n);
    return {
      mois: m.month,
      nom_mois: MOIS_FR[m.month - 1]!,
      nb_hausses: hausses,
      nb_baisses: m.n - hausses,
      perf_moyenne: m.avgReturn * 100,
      perf_mediane: m.medianReturn * 100,
      taux_hausse: m.bullPct,
      n: m.n,
      verdict: m.verdict,
    };
  });

  // ── 3. Réaction aux états financiers ── même mesure que la page Événements :
  // deux pages ne doivent pas afficher deux chiffres pour la même publication.
  const publications = publicationsUniques(evenementsRes.data ?? []);
  const [r1, r5] = await Promise.all([chargerReactions(sb, publications, 1), chargerReactions(sb, publications, 5)]);
  const noms = new Map(instruments.map((i) => [i.code as string, i.designation as string | null]));
  const reactionsEtats: ReactionEtatFinancier[] = publications.map(({ code, date }) => ({
    code,
    designation: noms.get(code) ?? code,
    date_publication: date,
    j1: r1.get(cleReaction(code, date)) ?? null,
    j5: r5.get(cleReaction(code, date)) ?? null,
  }));

  return { actionsProchesBas, saisonnalite, reactionsEtats };
}

/**
 * Une heure en mémoire, partagée entre abonnés : tout vient de tables publiques.
 * Une lecture refusée LÈVE au lieu de rendre des listes vides. C'est ce silence qui
 * a laissé la page vide : elle lisait `cours_cloture`, une colonne qui n'existe pas.
 */
export const getOutilsData = unstable_cache(charger, ['outils-pro-v2'], { revalidate: 3600 });
