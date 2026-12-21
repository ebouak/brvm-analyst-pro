import { secteursCourants } from '@/lib/secteurs/nomenclature';
import Link from 'next/link';
import { NB_SOCIETES_COTEES } from '@/lib/universe';
import { createClient } from '@/lib/supabase/server';
import { utilisateurCourant } from '@/lib/supabase/session';
import { createPublicClient } from '@/lib/supabase/public';
import { unstable_cache } from 'next/cache';
import FreshnessBadge from '@/components/FreshnessBadge';
import { computeFreshness, estEnSeance } from '@/lib/freshness';
import PoulsSeance from '@/components/dashboard/surface/PoulsSeance';
import { loadFreshnessInputs } from '@/lib/freshness/queries';
import FavoriteSectors from '@/components/dashboard/FavoriteSectors';
import BoutonActualiser from '@/components/dashboard/BoutonActualiser';
import { chargerProfil } from '@/lib/dashboard/profil';
import { resolveLayout, grouperEnRangees, classeRangee, classeCellule, type WidgetKey, type DashboardLayout, type Profil } from '@/lib/dashboard/widgets';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { construireAgenda, plusJours, HORIZON_JOURS } from '@/lib/dashboard/agenda';
import { performanceJour } from '@/lib/dashboard/performanceJour';
import { calculerSantePortefeuille } from '@/lib/dashboard/santePortefeuille';
import { calculerScannerSeance } from '@/lib/dashboard/scannerSeance';
import type { TitreModeleInput } from '@/lib/dashboard/bacASable';
import { metriquesDepuisSeance, estSeanceClose, INDICES_SECTORIELS } from '@/lib/dashboard/metriquesSeance';
import { preparerPublications } from '@/lib/dashboard/publications';
import { detaillerAlertes, depuisAlertesRecentes, ALERTES_RECENTES_JOURS, type AlerteDeclenchee } from '@/lib/dashboard/alertes';
import { lignesPerfDepuis, variationsDuJour } from '@/lib/dashboard/portefeuilleBloc';
import { chargerPortefeuille, chargerWatchlist, chargerRepriseAcademy, chargerBrvmcHistorique, chargerDerniersDividendes, chargerDividendes, chargerFermetures, chargerAssemblees, chargerPublications, chargerLiquidite, chargerTrajectoires, chargerCompteSignaux, chargerActualites, chargerAfrique, chargerCompteMotifs, type WatchlistChargee, type DividendeConnu } from '@/lib/dashboard/chargement';
import { titreSeance, chapoSeance } from '@/lib/dashboard/recit';
import Ouverture, { fmtIndice, fmtMd, type Chiffre } from '@/components/dashboard/surface/Ouverture';
import { GrilleInterne, Cellule, Bloc, TeteBloc } from '@/components/dashboard/surface/Grille';
import Trajectoire from '@/components/dashboard/surface/Trajectoire';
import LargeurMoteur from '@/components/dashboard/surface/LargeurMoteur';
import MouvementsSeance from '@/components/dashboard/surface/MouvementsSeance';
import BandeauOuverture from '@/components/dashboard/surface/BandeauOuverture';
import { RejeuProvider } from '@/components/rejeu/RejeuProvider';
import { LecteurSeance } from '@/components/rejeu/LecteurSeance';
import { pointsDuJour } from '@/lib/realtime/courbe';
import { veilleDepuisVariation } from '@/lib/realtime/rejeu';
import Secteurs from '@/components/dashboard/surface/Secteurs';
import SignauxRecents from '@/components/dashboard/surface/SignauxRecents';
import type { NoteSeance } from '@/lib/dashboard/signauxProches';
import Actualites from '@/components/dashboard/surface/Actualites';
import Motifs from '@/components/dashboard/surface/Motifs';
import Afrique from '@/components/dashboard/surface/Afrique';
import PastilleSeance from '@/components/dashboard/surface/PastilleSeance';
import BlocComprendre from '@/components/dashboard/blocs/BlocComprendre';
import BlocAgenda from '@/components/dashboard/blocs/BlocAgenda';
import BlocPublications from '@/components/dashboard/blocs/BlocPublications';
import BlocLiquidite from '@/components/dashboard/blocs/BlocLiquidite';
import BlocPortefeuille from '@/components/dashboard/blocs/BlocPortefeuille';
import BlocSantePortefeuille from '@/components/dashboard/blocs/BlocSantePortefeuille';
import BlocWatchlist, { type WatchlistItemView } from '@/components/dashboard/blocs/BlocWatchlist';
import BlocCarteUemoa from '@/components/dashboard/blocs/BlocCarteUemoa';
import BlocRente12Mois, { type TopRendementItem } from '@/components/dashboard/blocs/BlocRente12Mois';
import BlocScannerSeance from '@/components/dashboard/blocs/BlocScannerSeance';
import BlocMarcheDuJour from '@/components/dashboard/blocs/BlocMarcheDuJour';
import BoutonAcquitterAlertes from '@/components/dashboard/BoutonAcquitterAlertes';
import BlocLectureSeance from '@/components/dashboard/lecture/BlocLectureSeance';
import { lectureSeance } from '@/lib/dashboard/lectureSeance';
import { chargerMarcheDuJour } from '@/lib/marche/chargement';
import { chargerBadgeNervosite, chargerResumeNervosite } from '@/lib/nervosite/lecture';
import BadgeNervosite from '@/components/nervosite/BadgeNervosite';
import { largeurSeance } from '@/lib/marche/marcheDuJour';
import { Fragment } from 'react';
import { PremiumLock } from '@/components/dashboard/PremiumLock';
import { BoutonsWhatsapp } from '@/components/canaux/BoutonsWhatsapp';
import { MacroBanner } from '@/components/MacroBanner';
import { fmtDateFR, fmtNumber } from '@/lib/format';
import type { ActionDaily, IndiceDaily, SignalDaily } from '@/lib/types';
import CarnetCommentaire from '@/components/CarnetCommentaire';
import type { CarnetSeance as CarnetVedette } from '@/lib/carnet/commentaire';
import { canAccess } from '@/lib/server/featureAccess';
import { RechercheSocietes } from '@/components/societes/RechercheSocietes';
import { estPerime, SEUIL_MASQUE_JOURS } from '@/lib/african/fraicheur';
import {
  SectionHeader,
  EmptyStatePremium,
} from '@/components/ui/premium';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Dashboard' };

// loading.tsx sous /dashboard : HISTORIQUE ET MESURES.
// - 2026-11-03 (Next 14) : retiré. Avec lui, tout le contenu arrivait dans un
//   bloc caché que seul un script révèle ; sur mobile ce script attendait la fin
//   de l'évaluation du JavaScript : LCP 12,0 s (Pixel 7, 4G lente, CPU ×4),
//   contre 4,1 s sans.
// - 2026-11-16 (Next 15.5 / React 19, audit de performance règle 1) : remis
//   APRÈS nouvelle mesure, dans les mêmes conditions (viewport mobile, CPU ×4,
//   4G lente 150 ms / 1,6 Mb/s, médiane de 5), sur un build de production servi
//   par un faux Supabase à 300 ms par requête :
//     /dashboard     sans : FCP 1 584 ms, LCP 4 360 ms
//                    avec : FCP 1 452 ms, LCP 3 856 ms
//   La régression de 12 s ne se reproduit plus. À CONFIRMER en production
//   (PageSpeed / Core Web Vitals réels) : si le LCP réel se dégrade, retirer
//   app/dashboard/loading.tsx et reporter la mesure ici.

/**
 * Données de MARCHÉ du tableau de bord : identiques pour tous les visiteurs.
 * Mises en cache 60 s côté serveur (règle 10 de l'audit de performance) : la
 * dizaine de requêtes ne part plus à chaque visite. Les cours bougent toutes
 * les 15 minutes en séance ; 60 s de retard au plus sont invisibles.
 *
 * Client PUBLIC obligatoire : `unstable_cache` interdit la lecture des cookies,
 * et une donnée partagée ne doit jamais dépendre de la session de quelqu'un.
 * Ces tables sont en lecture publique (RLS, décision F-04 du 2026-11-11,
 * migration 0213) : le résultat est le même qu'avec le client de session.
 * ⚠️ Si l'une d'elles est un jour fermée aux anonymes, sortir sa requête d'ici.
 */
const getData = unstable_cache(() => chargerMarche(createPublicClient()), ['dashboard-marche'], { revalidate: 60 });

async function chargerMarche(supabase: ReturnType<typeof createPublicClient>) {

  // Trois étapes au lieu de sept allers-retours enchaînés : chaque requête part
  // dès que ce dont elle dépend est connu. Sur mobile, le HTML complet arrive
  // plus tôt, avant que le processeur ne soit pris par l'exécution des scripts.
  // 1) Dates de séance : indépendantes entre elles. (Le bandeau défilant des
  // cours et des obligations a disparu au lot 7 : son contenu utile est dans la
  // colonne « Le marché » de la barre de cote.)
  const [{ data: lastRow }, { data: lastIdxRow }] = await Promise.all([
    supabase
      .from('brvm_actions_daily')
      .select('date_marche')
      .order('date_marche', { ascending: false })
      .limit(1),
    // Les indices ne sont pas toujours scrapés à la même date que les cours.
    supabase
      .from('brvm_indices_daily')
      .select('date_marche')
      .not('valeur', 'is', null)
      .order('date_marche', { ascending: false })
      .limit(1),
  ]);
  const lastDate = lastRow?.[0]?.date_marche ?? null;
  if (!lastDate) return { lastDate: null, actions: [], indices: [], signals: [], notesHold: [] as NoteSeance[], sparklines: {} as Record<string, number[]>, secteursParCode: {} as Record<string, string | null>, paysParCode: {} as Record<string, string | null>, summary: null as MarketSummaryRow | null, summaryPrev: null as MarketSummaryRow | null };
  const lastIdxDate = lastIdxRow?.[0]?.date_marche ?? lastDate;

  // 2) Tout ce qui ne dépend que des dates.
  const [{ data: prevDateRow }, { data: actions }, { data: indices }, { data: signals }, { data: notesHold }, { data: instrumentsRows }] =
    await Promise.all([
      // Date précédente pour le delta volume
      supabase
        .from('brvm_actions_daily')
        .select('date_marche')
        .lt('date_marche', lastDate)
        .order('date_marche', { ascending: false })
        .limit(1),
      supabase.from('brvm_actions_daily').select('*').eq('date_marche', lastDate),
      supabase.from('brvm_indices_daily').select('*').eq('date_marche', lastIdxDate),
      supabase
        .from('signals_daily')
        .select('code, signal, confiance, explication, score_total, date_marche')
        .eq('date_marche', lastDate)
        .neq('signal', 'HOLD')
        .order('confiance', { ascending: false })
        .limit(6),
      // Notes « conserver » de la séance (48 lignes au plus) : le bloc signaux
      // montre les plus proches du seuil quand le moteur s'abstient.
      supabase.from('signals_daily').select('code, score_total').eq('date_marche', lastDate).eq('signal', 'HOLD'),
      supabase.from('brvm_instruments').select('code, secteur, pays'),
    ]);
  const prevDate = prevDateRow?.[0]?.date_marche ?? null;

  const typedActions = (actions ?? []) as ActionDaily[];
  const typedIndices = (indices ?? []) as IndiceDaily[];
  const typedSignals = (signals ?? []) as SignalDaily[];

  // Valeur commentée du jour : celle qui porte le signal le plus assuré, à
  // défaut la plus échangée de la séance. Aucune des deux n'est un conseil —
  // c'est simplement la valeur dont il y a le plus à dire.
  const vedetteCode =
    typedSignals[0]?.code ??
    [...typedActions].sort((a, b) => (b.valeur_echangee ?? 0) - (a.valeur_echangee ?? 0))[0]?.code ??
    null;

  // 3) Ce qui dépend des cours ou des signaux du jour, en une seule vague.
  const [{ data: summaryRows }, { data: carnetVedette }, { data: actusVedette }, { data: histRows }] = await Promise.all([
    // Résumés de CES deux séances (et non « les deux derniers ») : un résumé
    // d'une autre séance comparé aux cours du jour serait incohérent.
    supabase
      .from('brvm_market_summary')
      .select('date_marche, valeur_transactions, capitalisation_actions, capitalisation_obligations')
      .in('date_marche', prevDate ? [lastDate, prevDate] : [lastDate]),
    vedetteCode
      ? supabase
          .from('brvm_carnet_daily')
          .select('date_marche, qte_achat, cours_achat, qte_vente, cours_vente, achat_au_marche, vente_au_marche, cours_reference')
          .eq('code', vedetteCode)
          .order('date_marche', { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    vedetteCode
      ? supabase
          .from('brvm_news')
          .select('titre, date_publication')
          .not('hidden', 'is', true) // modération rédactionnelle
          .eq('instrument_code', vedetteCode)
          .lte('date_publication', new Date().toISOString().slice(0, 10))
          .order('date_publication', { ascending: false })
          .limit(2)
      : Promise.resolve({ data: null }),
    // Historique cours (20 dernières séances) pour tous les codes — sparklines des mouvements
    supabase
      .from('brvm_actions_daily')
      .select('code, cours_jour, date_marche')
      .not('cours_jour', 'is', null)
      .order('date_marche', { ascending: false })
      // PostgREST tronque en silence à 1000 lignes : on plafonne explicitement.
      .limit(Math.min(1000, 20 * (typedActions.length || NB_SOCIETES_COTEES))), // 20 séances × le nombre réel de valeurs cotées
  ]);
  const resumes = (summaryRows ?? []) as MarketSummaryRow[];
  const summary = resumes.find((r) => r.date_marche === lastDate) ?? null;
  const summaryPrev = prevDate ? resumes.find((r) => r.date_marche === prevDate) ?? null : null;

  const vedette = vedetteCode
    ? {
        code: vedetteCode,
        carnet: (carnetVedette ?? null) as CarnetVedette | null,
        signal: typedSignals[0]
          ? {
              date_marche: typedSignals[0].date_marche,
              signal: typedSignals[0].signal,
              confiance: typedSignals[0].confiance ?? null,
              score_total: (typedSignals[0] as { score_total?: number | null }).score_total ?? null,
              explication: (typedSignals[0] as { explication?: string | null }).explication ?? null,
              sousScores: (() => {
                const s = typedSignals[0] as unknown as Record<string, unknown>;
                const n = (k: string) => (typeof s[k] === 'number' ? (s[k] as number) : null);
                return { variation: n('score_variation'), volume: n('score_volume'), rsi: n('score_rsi'), macd: n('score_macd'), tendance: n('bonus_tendance') };
              })(),
            }
          : null,
        // Les capitaux de la séance : l'étalon qui empêche de lire un reliquat
        // de carnet comme un rapport de force.
        valeurEchangee: typedActions.find((a) => a.code === vedetteCode)?.valeur_echangee ?? null,
        actualites: (actusVedette ?? []) as { titre: string; date_publication: string }[],
      }
    : null;

  const sparklines: Record<string, number[]> = {};
  for (const row of (histRows ?? []) as { code: string; cours_jour: number; date_marche: string }[]) {
    (sparklines[row.code] ??= []).push(row.cours_jour);
  }
  // reverse: on a trié desc → on remet chronologique
  for (const k of Object.keys(sparklines)) sparklines[k]!.reverse();


  const secteursParCode: Record<string, string | null> = {};
  const paysParCode: Record<string, string | null> = {};
  for (const row of (instrumentsRows ?? []) as { code: string; secteur: string | null; pays: string | null }[]) {
    secteursParCode[row.code] = row.secteur;
    paysParCode[row.code] = row.pays;
  }

  return {
    vedette,
    lastDate,
    actions: typedActions,
    indices: typedIndices,
    signals: typedSignals,
    notesHold: (notesHold ?? []) as NoteSeance[],
    sparklines,
    secteursParCode,
    paysParCode,
    summary,
    summaryPrev,
  };
}

interface MarketSummaryRow {
  date_marche: string;
  valeur_transactions: number | null;
  capitalisation_actions: number | null;
  capitalisation_obligations: number | null;
}

/** Compte, profil et alertes de l'utilisateur — indépendants des données de marché. */
async function chargerUtilisateur(supa: ReturnType<typeof createClient>) {
  const user = await utilisateurCourant(); // partagé avec le layout (une lecture Auth par rendu)
  // Un visiteur non connecté est traité comme non-premium. Les sections premium
  // sont montrées mais verrouillées : on donne envie plutôt que de cacher.
  if (!user) {
    return { user: null, favoriteSectors: [] as string[], dashboardLayout: null as DashboardLayout | null, isPremium: false, triggeredAlerts: 0, alertesBrutes: [] as AlerteDeclenchee[], profil: 'debutant' as Profil };
  }
  const [{ data: prof }, { data: alertesDeclenchees, count }, profilCharge] = await Promise.all([
    supa.from('profiles').select('favorite_sectors, preferences, is_premium').eq('id', user.id).maybeSingle(),
    supa
      .from('alerts')
      .select('code, type, seuil, declenchee_le', { count: 'exact' })
      .eq('user_id', user.id)
      .eq('actif', true)
      .gte('declenchee_le', depuisAlertesRecentes(new Date()))
      .order('declenchee_le', { ascending: false })
      .limit(10),
    chargerProfil(supa, user.id),
  ]);
  return {
    user,
    // Secteurs favoris de l'utilisateur (paramétrage intelligent).
    favoriteSectors: secteursCourants(prof?.favorite_sectors as string[] | null),
    dashboardLayout: ((prof?.preferences as Record<string, unknown> | null)?.dashboard as DashboardLayout) ?? null,
    isPremium: Boolean(prof?.is_premium),
    triggeredAlerts: count ?? 0,
    alertesBrutes: (alertesDeclenchees as AlerteDeclenchee[] | null) ?? [],
    profil: profilCharge,
  };
}

export default async function Dashboard() {
  const supa = createClient();
  // Marché, fraîcheur, droit d'accès et compte partent ensemble : aucun ne
  // dépend d'un autre. `lecture_seance` verrouille l'encart « Ce que dit la
  // séance · CODE » plus bas.
  const [donnees, fIn, gateLectureSeance, utilisateur] = await Promise.all([
    getData(),
    loadFreshnessInputs(),
    canAccess('lecture_seance'),
    chargerUtilisateur(supa),
  ]);
  const { lastDate, actions, indices, signals, notesHold, sparklines, secteursParCode, paysParCode, summary, summaryPrev, vedette } = donnees;
  const { user, favoriteSectors, dashboardLayout, isPremium, triggeredAlerts, alertesBrutes, profil } = utilisateur;

  // Fraîcheur des cours, affichée dans l’en-tête du tableau de bord.
  const fraicheurCours = computeFreshness(fIn.derniereCollecte, fIn.derniereSeance, new Date());
  const layout = resolveLayout(dashboardLayout, profil);

  /* ── État vide premium ──────────────────────────────────────────────────── */
  if (!lastDate) {
    return (
      <div className="min-h-screen bg-bg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 space-y-8">
          <SectionHeader
            title="Marché BRVM"
            subtitle="Bourse Régionale des Valeurs Mobilières · UEMOA"
          />
          <EmptyStatePremium
            icon="◈"
            title="Aucune donnée de séance"
            hint="Lancez le scraper pour alimenter la base de données de marché."
            action={{ href: '/dashboard', label: 'Actualiser' }}
          />
        </div>
      </div>
    );
  }

  // Plus fortes hausses et baisses : calculées en direct par MouvementsSeance.

  const dateLabel = new Date(lastDate).toLocaleDateString('fr-FR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });

  // ── Blocs adaptatifs : on ne lit que ce que le layout affiche ──────────────
  const aujourdhui = new Date().toISOString().slice(0, 10); // Abidjan = UTC+0
  const veut = (k: WidgetKey) => layout.includes(k);
  const besoinPortefeuille = veut('portefeuille') || veut('sante') || veut('rente') || veut('uemoa') || veut('agenda') || veut('publications') || veut('liquidite');
  const besoinWatchlist = veut('watchlist') || veut('publications') || veut('scanner');
  const finAgenda = plusJours(aujourdhui, HORIZON_JOURS);
  const depuisPublications = plusJours(aujourdhui, -7);
  const depuisBench = plusJours(aujourdhui, -366);
  const [resultatPortefeuille, watchlist, repriseAcademy, brvmcBench, derniersDividendes, dividendes, fermetures, assembleesBoc, publicationsBrutes, liquidite, trajectoires, compteSignaux, actualites, afrique, compteMotifs, marcheDuJour, nervosite, badgeNervosite] = await Promise.all([
    user && besoinPortefeuille
      ? chargerPortefeuille(supa, user.id, aujourdhui)
      : Promise.resolve<{ etat: PortfolioState; depuis: string } | null | undefined>(undefined),
    user && besoinWatchlist
      ? chargerWatchlist(supa, user.id)
      : Promise.resolve<WatchlistChargee | null | undefined>(undefined),
    user && profil === 'debutant'
      ? chargerRepriseAcademy(supa, user.id)
      : Promise.resolve(null),
    user && veut('portefeuille')
      ? chargerBrvmcHistorique(supa, depuisBench, aujourdhui)
      : Promise.resolve<{ date: string; valeur: number }[]>([]),
    veut('rente') || veut('sante') || veut('scanner') || veut('portefeuille')
      ? chargerDerniersDividendes(supa)
      : Promise.resolve<Record<string, DividendeConnu>>({}),
    veut('agenda') || veut('scanner') ? chargerDividendes(supa, aujourdhui, finAgenda) : Promise.resolve([]),
    veut('agenda') ? chargerFermetures(supa, aujourdhui, finAgenda) : Promise.resolve([]),
    veut('agenda') ? chargerAssemblees(supa, aujourdhui, finAgenda) : Promise.resolve([]),
    veut('publications') ? chargerPublications(supa, depuisPublications) : Promise.resolve([]),
    veut('liquidite') || veut('sante') || veut('scanner') ? chargerLiquidite(supa) : Promise.resolve(null),
    veut('seance') || veut('scanner') ? chargerTrajectoires(supa, indices[0]?.date_marche ?? lastDate) : Promise.resolve(null),
    veut('seance') ? chargerCompteSignaux(supa, lastDate) : Promise.resolve(null),
    veut('actus') ? chargerActualites(supa, aujourdhui) : Promise.resolve(null),
    veut('actus') ? chargerAfrique(supa) : Promise.resolve(null),
    veut('actus') ? chargerCompteMotifs(supa, lastDate) : Promise.resolve(null),
    // « Le marché aujourd'hui » : hors layout, toujours affiché (voir le rendu).
    chargerMarcheDuJour(supa, { dateMarche: lastDate, lignes: actions }),
    // Porte « Nervosité » du même bloc : `null` si la table est illisible ou vide.
    chargerResumeNervosite(supa),
    // Pastille régime + fraîcheur de l'en-tête (« indisponible » si illisible).
    chargerBadgeNervosite(supa),
  ]);
  // `undefined` = visiteur, `null` = lecture en erreur.
  const etatPortefeuille: PortfolioState | null | undefined = resultatPortefeuille ? resultatPortefeuille.etat : resultatPortefeuille;
  const portefeuilleIndisponible = !!user && besoinPortefeuille && resultatPortefeuille === null;
  const debutCourbe = resultatPortefeuille?.depuis ?? null;
  const titresDetenus = (etatPortefeuille?.positions ?? []).filter((p) => !p.isLiquidites);
  // Plusieurs lots d'un même titre : quantités ADDITIONNÉES par code.
  const quantites = new Map<string, number>();
  for (const p of titresDetenus) {
    const c = p.code.trim().toUpperCase();
    quantites.set(c, (quantites.get(c) ?? 0) + p.quantite);
  }
  const agenda = dividendes === null || fermetures === null
    ? null
    : construireAgenda({
        aujourdhui,
        dividendes,
        // Dates de RÉUNION lues au Bulletin officiel. Table illisible (migration
        // 0209 pas encore appliquée) : l'agenda reste servi, sans les AG.
        assemblees: assembleesBoc ?? [],
        fermetures,
        positions: titresDetenus.map((p) => ({ code: p.code, quantite: p.quantite })),
      });
  const codesSuivis = new Set<string>([...quantites.keys(), ...(watchlist?.codes ?? [])]);
  const publications = publicationsBrutes === null ? null : preparerPublications(publicationsBrutes, codesSuivis);
  const coursSeance = actions.map((a) => ({ code: a.code, cours_jour: a.cours_jour, variation_pct: a.variation_pct, date_marche: a.date_marche }));
  const variationsJour = variationsDuJour(coursSeance, lastDate);
  const detailAlertes = detaillerAlertes(alertesBrutes);
  const brvmc = indices.find((i) => i.code === 'BRVMC');
  const perf = etatPortefeuille
    ? performanceJour(
        lignesPerfDepuis(etatPortefeuille.positions, coursSeance, lastDate),
        brvmc ? { variationPct: brvmc.variation_pct, dateMarche: brvmc.date_marche } : null,
      )
    : null;
  const metriques = metriquesDepuisSeance({
    dateMarche: lastDate,
    actions,
    indices,
    valeurTransactions: summary?.valeur_transactions ?? null,
    valeurTransactionsVeille: summaryPrev?.valeur_transactions ?? null,
  });
  const seanceClose = estSeanceClose(lastDate, new Date());

  const secteursJour = indices
    .filter((i) => i.date_marche === lastDate && INDICES_SECTORIELS.includes(i.code) && i.variation_pct != null)
    .map((i) => ({ code: i.code, nom: (i.libelle ?? i.code).replace(/^BRVM\s*-\s*/i, ''), variation: Number(i.variation_pct) }));
  const meneurSecteur = [...secteursJour].sort((a, b) => b.variation - a.variation)[0] ?? null;
  // Indices publiés à une autre séance que les cours : ignorés (affichés « — »).
  const memeSeance = (c: string) => indices.find((i) => i.code === c && i.date_marche === lastDate);
  const brvmcJour = memeSeance('BRVMC');
  const prestige = memeSeance('BRVMPRES');
  const b30 = memeSeance('BRVM30');
  const varCap = summary?.capitalisation_actions != null && summaryPrev?.capitalisation_actions ? (summary.capitalisation_actions / summaryPrev.capitalisation_actions - 1) * 100 : null;
  const varValeur = summary?.valeur_transactions != null && summaryPrev?.valeur_transactions ? (summary.valeur_transactions / summaryPrev.valeur_transactions - 1) * 100 : null;
  const titresEchanges = actions.reduce((t, a) => t + (a.volume ?? 0), 0);

  // Courbes du jour des trois indices : relevés réels de la séance (0256).
  // Absentes tant qu'il n'y a pas deux relevés (avant la première séance
  // collectée) : rien n'est reconstitué.
  const CODES_INDICES = ['BRVMC', 'BRVM30', 'BRVMPRES'] as const;
  const { data: relevesIndices } = await createPublicClient()
    .from('brvm_indices_snapshots')
    .select('code, captured_at, valeur')
    .eq('date_marche', lastDate)
    .in('code', [...CODES_INDICES])
    .order('captured_at', { ascending: true });
  const lignesIdx = (relevesIndices ?? []) as { code: string; captured_at: string; valeur: number | null }[];
  const courbesIndices = Object.fromEntries(
    CODES_INDICES.map((c) => [c, pointsDuJour(lignesIdx.filter((r) => r.code === c))]),
  );
  const veilleIndice = (i: IndiceDaily | undefined) =>
    i ? (i.valeur_precedente ?? veilleDepuisVariation(i.valeur, i.variation_pct)) : null;
  const veillesIndices = { BRVMC: veilleIndice(brvmcJour), BRVM30: veilleIndice(b30), BRVMPRES: veilleIndice(prestige) };

  // Bilan animé, une fois la séance terminée (indication d'horaire).
  const variationsSeance = actions.filter((a) => a.date_marche === lastDate).map((a) => a.variation_pct).filter((v): v is number => v != null && Number.isFinite(v));
  const bilan = seanceClose
    ? {
        composite: metriques.composite,
        hausses: metriques.hausses,
        baisses: metriques.baisses,
        inchangees: variationsSeance.length > 0 ? variationsSeance.filter((v) => v === 0).length : null,
        valeurEchangee: summary?.valeur_transactions ?? null,
      }
    : null;

  const chiffres: Chiffre[] = [
    { libelle: 'BRVM Composite', valeur: fmtIndice(brvmcJour?.valeur ?? null), variation: brvmcJour?.variation_pct ?? null, indice: 'BRVMC' },
    { libelle: 'BRVM 30', valeur: fmtIndice(b30?.valeur ?? null), variation: b30?.variation_pct ?? null, indice: 'BRVM30' },
    { libelle: 'BRVM Prestige', valeur: fmtIndice(prestige?.valeur ?? null), variation: prestige?.variation_pct ?? null, indice: 'BRVMPRES' },
    { libelle: 'Valeur échangée', valeur: fmtMd(summary?.valeur_transactions ?? null), variation: varValeur, note: 'vs veille' },
    { libelle: 'Capitalisation actions', valeur: fmtMd(summary?.capitalisation_actions ?? null), variation: varCap, note: 'vs veille' },
    { libelle: 'Titres échangés', valeur: actions.some((a) => a.volume != null) ? fmtNumber(titresEchanges, 0) : '—', variation: null, note: `${actions.length} valeurs cotées` },
  ];

  // Lecture de la séance (reprise du tableau de bord v2) : même séance, même Composite.
  const lecture = lectureSeance(actions, brvmcJour?.variation_pct ?? null);

  // Widgets configurables (ordre + visibilité pilotés par le layout utilisateur).
  const sections: Record<WidgetKey, React.ReactNode> = {
    secteurs: user ? (
      <Bloc id="t-favoris">
        <TeteBloc id="t-favoris" titre="Vos secteurs" droite={<Link href="/profil" className="text-xs text-accent-ink hover:underline">Choisir</Link>} />
        <FavoriteSectors favorites={favoriteSectors} actions={actions} secteursParCode={secteursParCode} />
      </Bloc>
    ) : null,
    etat: (
      <Ouverture
        dateMarche={lastDate}
        titre={titreSeance(metriques.hausses, metriques.baisses)}
        chapo={chapoSeance({
          composite: metriques.composite,
          meneur: meneurSecteur ? { code: meneurSecteur.code, variationPct: meneurSecteur.variation } : null,
          valeurEchangee: summary?.valeur_transactions ?? null,
          valeurEchangeeVeille: summaryPrev?.valeur_transactions ?? null,
        })}
        chiffres={chiffres}
        // Seuls les indices de la MÊME séance que les cours partent au direct :
        // un indice d'une autre séance reste « — », comme au rendu serveur.
        indices={[brvmcJour, b30, prestige]
          .filter((i): i is IndiceDaily => i != null)
          .map((i) => ({ code: i.code, valeur: i.valeur, variation_pct: i.variation_pct }))}
        courbes={courbesIndices}
        veilles={veillesIndices}
        bilan={bilan}
      />
    ),
    seance: (
      <GrilleInterne>
        <Cellule span={8}>{trajectoires
          ? <Trajectoire series={trajectoires} jour={{ BRVMC: brvmcJour?.variation_pct ?? null, BRVM30: b30?.variation_pct ?? null }} />
          : <Bloc id="t-traj"><TeteBloc id="t-traj" titre="Trajectoire des indices" /><p className="text-sm text-muted">Trajectoire momentanément indisponible.</p></Bloc>}</Cellule>
        <Cellule span={4}><LargeurMoteur signaux={compteSignaux} /></Cellule>
      </GrilleInterne>
    ),
    indices: (
      <GrilleInterne>
        <MouvementsSeance
          actions={actions.map((a) => ({ code: a.code, designation: a.designation, cours_jour: a.cours_jour, variation_pct: a.variation_pct, cours_precedent: a.cours_precedent }))}
          sparklines={sparklines}
          dateMarche={lastDate}
        />
        <Cellule span={4}><Secteurs secteurs={secteursJour} /></Cellule>
      </GrilleInterne>
    ),
    signaux: (() => {
      // Verrou `lecture_seance` fermé : le bloc « Ce que dit la séance » est
      // absent (aucun cadenas de plus) et les signaux prennent toute la largeur,
      // pour ne jamais laisser de cellule vide.
      const carnet = vedette && gateLectureSeance.allowed ? vedette : null;
      const signauxBloc = isPremium ? <SignauxRecents signaux={signals as SignalDaily[]} notes={notesHold} /> : (
        <Bloc id="t-signaux-lock">
          <TeteBloc id="t-signaux-lock" titre="Signaux d'opportunité" />
          <PremiumLock title="Signaux d'achat de rebond réservés au Premium" pitch="Les signaux notés A–F, avec leur explication, sont inclus dans l'abonnement Premium." rows={3} />
        </Bloc>
      );
      return (
        <GrilleInterne>
          {carnet && (
            <Cellule span={6}>
              <Bloc id="t-carnet">
                <TeteBloc id="t-carnet" titre={`Ce que dit la séance · ${carnet.code}`} droite={<Link href={`/actions/${carnet.code}`} className="text-xs text-accent-ink hover:underline">Voir la fiche</Link>} />
                <CarnetCommentaire carnet={carnet.carnet} signal={carnet.signal} actualites={carnet.actualites} contexte={{ valeurEchangee: carnet.valeurEchangee }} compact />
              </Bloc>
            </Cellule>
          )}
          <Cellule span={carnet ? 6 : 12}>{signauxBloc}</Cellule>
        </GrilleInterne>
      );
    })(),
    actus: (() => {
      // Une place sans donnée depuis plus de SEUIL_MASQUE_JOURS est retirée ;
      // sans aucune place fraîche, la cellule entière disparaît.
      const seance = new Date(`${lastDate}T12:00:00Z`);
      const afriqueFraiche = (afrique ?? []).filter((a) => !estPerime(a.date_marche, seance, SEUIL_MASQUE_JOURS));
      const span = afriqueFraiche.length ? 4 : 6;
      return (
        <GrilleInterne>
          <Cellule span={span}><Actualites items={actualites} /></Cellule>
          <Cellule span={span}><Motifs premium={isPremium} compte={compteMotifs} date={lastDate} /></Cellule>
          {afriqueFraiche.length > 0 && (
            <Cellule span={4}><Afrique indices={afriqueFraiche} composite={{ valeur: brvmcJour?.valeur ?? null, variation: brvmcJour?.variation_pct ?? null }} dateSeance={lastDate} /></Cellule>
          )}
        </GrilleInterne>
      );
    })(),
    portefeuille: (() => {
      const titresModele: TitreModeleInput[] = actions
        .filter((a) => a.cours_jour != null && Number(a.cours_jour) > 0)
        .map((a) => ({
          code: a.code,
          designation: a.designation,
          cours: Number(a.cours_jour),
          variationPct: a.variation_pct != null ? Number(a.variation_pct) : null,
          secteur: secteursParCode[a.code] ?? null,
          pays: paysParCode[a.code] ?? null,
          valeurEchangee: a.valeur_echangee != null ? Number(a.valeur_echangee) : null,
          dividende: derniersDividendes[a.code]?.montant ?? null,
        }));
      return (
        <BlocPortefeuille
          etat={etatPortefeuille}
          debutCourbe={debutCourbe}
          perf={perf}
          variations={variationsJour}
          brvmc={brvmcBench}
          bacASable={{ titres: titresModele, dateSeance: lastDate }}
        />
      );
    })(),
    scanner: (() => {
      const resultat = calculerScannerSeance({
        aujourdhui,
        actions: actions.map((a) => ({
          code: a.code,
          designation: a.designation,
          cours_jour: a.cours_jour,
          variation_pct: a.variation_pct,
          volume: a.volume,
          valeur_echangee: a.valeur_echangee,
        })),
        secteursParCode,
        sparklines,
        liquidite: liquidite?.lignes ?? [],
        dividendes30j: dividendes ?? [],
        derniersDividendes,
        brvmcValeur: brvmcJour?.valeur ?? null,
        brvmcVariation: brvmcJour?.variation_pct ?? null,
        brvmcSerie: (trajectoires?.BRVMC ?? []).map((p) => p.valeur),
        valeurTransactions: summary?.valeur_transactions ?? null,
        valeurTransactionsVeille: summaryPrev?.valeur_transactions ?? null,
      });
      return (
        <BlocScannerSeance
          resultat={resultat}
          dateSeance={lastDate}
          codesSuivis={watchlist?.codes ?? []}
          connecte={Boolean(user)}
        />
      );
    })(),
    sante: user ? (() => {
      const sante = etatPortefeuille
        ? calculerSantePortefeuille({
            positions: etatPortefeuille.positions.map((p) => ({
              code: p.code,
              secteur: p.secteur,
              valeur: p.valeur,
              quantite: p.quantite,
              isLiquidites: p.isLiquidites,
            })),
            liquidite: liquidite?.lignes ?? [],
            dividendes: derniersDividendes,
            paysParCode,
          })
        : null;
      return <BlocSantePortefeuille sante={sante} dateSeance={lastDate} />;
    })() : null,
    watchlist: user ? (() => {
      const parCode = new Map(actions.map((a) => [a.code, a]));
      const sigParCode = new Map(signals.map((s) => [s.code, s.signal]));
      const items: WatchlistItemView[] | null | undefined =
        watchlist === null
          ? null
          : watchlist === undefined
            ? undefined
            : watchlist.codes.map((c) => {
                const a = parCode.get(c);
                return {
                  code: c,
                  designation: a?.designation ?? null,
                  cours: a?.cours_jour ?? null,
                  variation: a?.variation_pct ?? null,
                  volume: a?.volume ?? null,
                  signal: isPremium ? (sigParCode.get(c) ?? null) : null,
                };
              });
      return <BlocWatchlist nom={watchlist?.nom ?? null} items={items} dateSeance={lastDate} isPremium={isPremium} />;
    })() : null,
    rente: (() => {
      const topRendements: TopRendementItem[] = actions
        .map((a) => {
          const d = derniersDividendes[a.code];
          if (!d || !a.cours_jour || a.cours_jour <= 0) return null;
          return {
            code: a.code,
            cours: a.cours_jour,
            montant: d.montant,
            mois: d.mois,
            rendementPct: (d.montant / a.cours_jour) * 100,
          };
        })
        .filter((x): x is TopRendementItem => x != null && x.rendementPct > 0 && x.rendementPct < 35)
        .sort((a, b) => b.rendementPct - a.rendementPct)
        .slice(0, 5);
      return (
        <BlocRente12Mois
          dateSeance={lastDate}
          positions={titresDetenus.map((p) => ({ code: p.code, quantite: p.quantite, pru: p.pru, valeur: p.valeur }))}
          dividendes={derniersDividendes}
          topRendements={topRendements}
        />
      );
    })(),
    uemoa: (
      <BlocCarteUemoa
        dateSeance={lastDate}
        actions={actions.map((a) => ({
          code: a.code,
          designation: a.designation,
          cours_jour: a.cours_jour,
          variation_pct: a.variation_pct,
          pays: paysParCode[a.code] ?? null,
        }))}
        positions={titresDetenus.map((p) => ({ code: p.code, valeur: p.valeur }))}
      />
    ),
    comprendre: <BlocComprendre metriques={metriques} close={seanceClose} />,
    lecture: <BlocLectureSeance lecture={lecture} dateMarche={lastDate} miennes={titresDetenus.map((p) => p.code)} />,
    agenda: agenda !== null && agenda.length === 0 && !portefeuilleIndisponible ? null : <BlocAgenda items={agenda} aujourdhui={aujourdhui} quantites={Object.fromEntries(quantites)} portefeuilleIndisponible={portefeuilleIndisponible} />,
    publications: <BlocPublications items={publications} depuis={depuisPublications} portefeuilleIndisponible={portefeuilleIndisponible} />,
    liquidite: (
      <BlocLiquidite
        donnees={liquidite}
        positions={titresDetenus.map((p) => ({ code: p.code, valeur: p.cours > 0 ? p.valeur : null }))}
        dateSeance={lastDate}
        portefeuilleIndisponible={portefeuilleIndisponible}
      />
    ),
  };

  return (
    <div className="min-h-screen bg-bg">
      {/* ── Halo atmosphérique ────────────────────────────────────────────── */}
      <div
        className="pointer-events-none fixed inset-0 z-0 bg-obsidian-glow"
        aria-hidden
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-4">

        {/* ── Barre de tête : titre, séance, fraîcheur, liens ───────────────── */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <h1 className="font-display text-2xl text-ivory">Tableau de bord</h1>
            <p className="text-xs text-muted">Séance du {dateLabel}</p>
          </div>
          <nav className="flex flex-wrap items-center gap-2" aria-label="Navigation rapide">
            <PastilleSeance />
            {/* En séance, le bandeau « pouls de séance » dit déjà le relevé. */}
            <FreshnessBadge fraicheur={fraicheurCours} masquerEnSeance enSeanceAuRendu={estEnSeance(new Date())} />
            <BadgeNervosite badge={badgeNervosite} />
            <BoutonsWhatsapp src="dashboard" connecte={Boolean(user)} sousTitre={false} className="w-full sm:w-auto" />
            {user && (
              <Link href="/dashboard/personnaliser" className="rounded-full border border-border px-3 py-1.5 text-xs text-muted hover:text-accent hover:border-accent/40 transition-colors" title={dashboardLayout ? 'Ordre personnalisé enregistré : il remplace l’ordre automatique de votre profil' : 'Personnaliser le tableau de bord'}>
                {dashboardLayout ? 'Ordre personnalisé' : 'Personnaliser'}
              </Link>
            )}
          </nav>
        </header>

        {/* Pouls de séance : le marché au premier écran, pendant la séance
            seulement. Données de marché uniquement, aucun abonnement de plus. */}
        <PoulsSeance
          enSeanceAuRendu={estEnSeance(new Date())}
          composite={metriques.composite ? { valeur: metriques.composite.valeur, variation_pct: metriques.composite.variationPct } : null}
          largeur={metriques.hausses != null && metriques.baisses != null && metriques.stables != null
            ? { hausses: metriques.hausses, baisses: metriques.baisses, stables: metriques.stables }
            : null}
          derniereCollecte={fIn.derniereCollecte}
        />

        {/* ── Bandeau alertes déclenchées ──────────────────────────────────── */}
        {triggeredAlerts > 0 && (
          <div className="flex w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-down/30 bg-down/5 px-4 py-2 text-sm text-down">
            <span aria-hidden>●</span>
            <span className="font-semibold">
              {triggeredAlerts} alerte{triggeredAlerts > 1 ? 's' : ''} déclenchée{triggeredAlerts > 1 ? 's' : ''} ces {ALERTES_RECENTES_JOURS} derniers jours
            </span>
            {detailAlertes.map((d, i) => (
              <span key={`${d.code}-${i}`} className="flex min-w-0 flex-wrap items-center gap-x-1.5">
                <span aria-hidden className="text-muted">·</span>
                <span className="tabular font-medium">{d.code}</span>
                <span className="min-w-0 break-words text-muted">{d.motif}</span>
                {d.le && <span className="tabular whitespace-nowrap text-muted">· le {fmtDateFR(d.le).slice(0, 5)}</span>}
              </span>
            ))}
            {triggeredAlerts > detailAlertes.length && (
              <span className="text-muted">
                · + {triggeredAlerts - detailAlertes.length} autre{triggeredAlerts - detailAlertes.length > 1 ? 's' : ''}
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <BoutonAcquitterAlertes />
              <Link href="/parametres/alertes" className="whitespace-nowrap hover:underline">Voir les alertes →</Link>
            </div>
          </div>
        )}

        {/* « La séance est ouverte » : une fois par jour, en séance seulement. */}
        <BandeauOuverture />

        <MacroBanner />

        {repriseAcademy && (
          <Link
            href={`/formations/academy/${repriseAcademy.slug}`}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-accent/30 bg-accent/[0.06] px-4 py-2.5 text-sm transition-colors hover:bg-accent/15"
          >
            <span className="text-ivory">
              <span className="font-semibold text-accent-ink">Reprendre votre parcours Academy</span>
              {' · '}
              {repriseAcademy.titre} (leçon {repriseAcademy.lessonIdx + 1} · {repriseAcademy.pct} %)
            </span>
            <span className="text-xs font-semibold text-accent-ink">Continuer →</span>
          </Link>
        )}

        {/* Rejeu de la séance : tout widget qui lit les cours en direct
            (mouvements, cote) rejoue les vrais relevés de la journée. */}
        <RejeuProvider dateMarche={lastDate}>
        <LecteurSeance />

        {/* ── Widgets configurables, par rangées (spec §4.0) ──
            « Le marché aujourd'hui » n'est pas un widget du layout : il est posé
            juste APRÈS la première rangée, quelle qu'elle soit. L'ordre adaptatif
            reste intact (un actif voit d'abord son portefeuille, un débutant le
            récit de séance), et la porte vers Secteurs / Heatmap / Obligations
            tombe dans le premier écran pour les deux profils. */}
        <div className="border-t border-border">
          {(() => {
            const rangees = grouperEnRangees(layout.filter((k) => sections[k] != null));
            const blocMarche = (
              <div className="border-b border-border">
                <BlocMarcheDuJour
                  dateMarche={lastDate}
                  secteurs={marcheDuJour.secteurs}
                  largeur={largeurSeance(metriques)}
                  obligations={marcheDuJour.obligations}
                  nervosite={nervosite}
                />
              </div>
            );
            // La recherche suit le premier bloc de travail : un actif voit d'abord son
            // portefeuille, un débutant le récit de séance, puis de quoi chercher.
            const recherche = <div className="border-b border-border py-5"><RechercheSocietes retour="/dashboard" className="" /></div>;
            if (rangees.length === 0) return <>{blocMarche}{recherche}</>;
            return rangees.map((r, i) => (
              <Fragment key={r.cles.join('-')}>
                <div className={classeRangee(r)}>
                  {r.cles.map((k) => (
                    <div key={k} className={classeCellule(r.largeur, r.cles.length === 1)}>{sections[k]}</div>
                  ))}
                </div>
                {i === 0 && <>{blocMarche}{recherche}</>}
              </Fragment>
            ));
          })()}
        </div>
        </RejeuProvider>

        {/* ── Pied de page premium ───────────────────────────────────────── */}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border/40 pt-6">
          <p className="text-xs text-faint">
            Dernière mise à jour :{' '}
            <span className="tabular text-muted">{dateLabel}</span>
          </p>
          <div className="flex items-center gap-4">
            <BoutonActualiser className="text-xs text-faint hover:text-gold transition-colors duration-200 disabled:opacity-50" />
            <Link
              href="/parametres/compte"
              className="text-xs text-faint hover:text-gold transition-colors duration-200"
            >
              Paramètres
            </Link>
          </div>
        </footer>

      </div>
    </div>
  );
}
