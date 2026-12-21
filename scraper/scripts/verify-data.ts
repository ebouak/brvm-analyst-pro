/**
 * Vérifications post-run pour les workflows GitHub Actions.
 * Remplace les scripts inline `tsx -e` (top-level await impossible en mode eval CJS).
 *
 * Usage : npx tsx scripts/verify-data.ts <mode> [arg]
 * Modes :
 *   intraday          — bloquant : ≥ 10 cotations pour la séance du jour
 *   watchdog          — émet needsRetrigger et stale (GITHUB_OUTPUT) d'après la fraîcheur INTRADAY
 *   daily             — bloquant : ≥ 1 cotation pour la séance du jour
 *   score             — bloquant : ≥ 1 signal calculé pour la séance du jour
 *   monthly <YYYY-MM> — informatif : nb de rapports générés pour le mois
 *   events            — informatif : nb d'événements ingérés dans les dernières 24h
 *   dividends         — informatif : nb de dividendes ingérés dans les dernières 24h
 *   dividends-calendrier — bloquant : ≥ 20 dividendes du calendrier officiel datés (2 derniers exercices)
 *   alerts            — informatif : nb de notifications d'alertes envoyées dans les dernières 24h
 *   saisonnalite      — bloquant : le mois incomplet de saisonnalite_mensuelle est celui de la dernière séance, datée de 4 jours au plus
 */
import { createClient } from '@supabase/supabase-js';
import { appendFileSync } from 'node:fs';
import { evaluerFraicheurIntraday } from '../src/monitoring/fraicheurIntraday.js';
import { alerterExploitant } from '../src/alerts/alerteExploitant.js';
import { doitAlerterSeanceAbsente } from '../src/alerts/seanceAbsente.js';
import { seanceAttendue } from '../src/monitoring/seanceAttendue.js';

function setOutput(key: string, value: string): void {
  const file = process.env.GITHUB_OUTPUT;
  if (file) appendFileSync(file, `${key}=${value}\n`);
  console.log(`[output] ${key}=${value}`);
}

async function main(): Promise<void> {
  const mode = process.argv[2];
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error('❌ SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY manquants');
    process.exit(1);
  }
  const client = createClient(url, key);
  const today = new Date().toISOString().split('T')[0];

  // Séance que la base doit déjà contenir : pas celle du jour si le cron, en
  // retard, tourne avant l'ouverture. Calendrier illisible = échec, jamais un vert.
  const lireSeanceAttendue = async (): Promise<string> => {
    const depuis = new Date(Date.now() - 31 * 86_400_000).toISOString().slice(0, 10);
    const { data, error } = await client
      .from('market_calendar').select('date').gte('date', depuis).eq('is_trading_day', false);
    if (error) throw new Error(`market_calendar : ${error.message}`);
    return seanceAttendue(new Date(), new Set(((data ?? []) as { date: string }[]).map((r) => r.date)));
  };

  switch (mode) {
    case 'intraday': {
      const seance = await lireSeanceAttendue();
      const { count, error } = await client
        .from('brvm_actions_daily')
        .select('*', { count: 'exact', head: true })
        .eq('date_marche', seance);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      if ((count ?? 0) < 10) {
        console.error(`❌ Seulement ${count ?? 0} cotations pour ${seance} (< 10 attendu)`);
        process.exit(1);
      }
      console.log(`✅ ${count} cotations en base pour la séance du ${seance}`);
      break;
    }

    case 'watchdog': {
      // Fraîcheur de l'INTRADAY, et d'elle seule : voir src/monitoring/fraicheurIntraday.ts
      // pour la raison — l'ancienne mesure (dernière écriture dans
      // brvm_actions_daily) était rafraîchie par d'autres jobs et restait verte
      // pendant que l'intraday tournait 4 fois par jour au lieu de 32.
      const [fraicheur, calendrier] = await Promise.all([
        client.from('v_fraicheur_cours').select('derniere_collecte_intraday').limit(1),
        client.from('market_calendar').select('is_trading_day').eq('date', today).limit(1),
      ]);
      if (fraicheur.error) {
        console.error('❌ Échec lecture v_fraicheur_cours:', fraicheur.error.message);
        process.exit(1);
      }
      if (calendrier.error) {
        console.error('❌ Échec lecture market_calendar:', calendrier.error.message);
        process.exit(1);
      }
      const r = evaluerFraicheurIntraday({
        derniereCollecte: fraicheur.data?.[0]?.derniere_collecte_intraday ?? null,
        maintenant: new Date(),
        jourFerie: calendrier.data?.[0]?.is_trading_day === false,
      });
      console.log(`${r.verdict === 'perimee' ? '🔴 PÉRIMÉE' : r.verdict === 'fraiche' ? '✅ FRAÎCHE' : 'ℹ️ ' + r.verdict.toUpperCase()} : ${r.message}`);
      const perimee = r.verdict === 'perimee';
      setOutput('needsRetrigger', perimee ? 'true' : 'false');
      // `stale` fait échouer le workflow après la tentative de rattrapage :
      // un run ROUGE est notifié par GitHub, un run vert ne l'est jamais.
      setOutput('stale', perimee ? 'true' : 'false');
      break;
    }

    case 'daily': {
      const seance = await lireSeanceAttendue();
      const { count, error } = await client
        .from('brvm_actions_daily')
        .select('*', { count: 'exact', head: true })
        .eq('date_marche', seance);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      if ((count ?? 0) === 0) {
        console.error(`❌ Aucune cotation insérée pour ${seance}`);
        // Passage de CLÔTURE (cron 16:00 UTC) d'un jour de séance : alerte
        // CRITIQUE (Telegram + appel vocal, une fois par fenêtre de 6 h). Le
        // passage du matin et les jours fériés n'appellent pas.
        const { data: ferie } = await client
          .from('market_calendar').select('date').eq('date', today).eq('is_trading_day', false);
        const feries = new Set(((ferie ?? []) as { date: string }[]).map((r) => r.date));
        if (doitAlerterSeanceAbsente(new Date(), feries)) {
          const res = await alerterExploitant({
            sujet: 'WESTBOURSE · séance absente à la clôture',
            corps: `Aucune cotation en base pour la séance du ${seance} au passage de clôture.`,
            critique: 'seance_absente',
          });
          if (res?.status !== 'sent') console.error('⚠️ Alerte Telegram de séance absente NON envoyée');
        }
        process.exit(1);
      }
      console.log(`✅ ${count} cotations pour la séance du ${seance}`);
      break;
    }

    case 'score': {
      // runScoring calcule sur la dernière date disponible dans mv_signal_inputs,
      // qui peut être en retard d'une séance (week-end, refresh de la vue) —
      // on tolère donc une fenêtre de 4 jours plutôt que d'exiger date_marche = today.
      const since = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const { count, error } = await client
        .from('signals_daily')
        .select('*', { count: 'exact', head: true })
        .gte('date_marche', since);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      if ((count ?? 0) === 0) {
        console.error(`❌ Aucun signal calculé depuis ${since}`);
        process.exit(1);
      }
      console.log(`✅ ${count} signaux calculés depuis ${since}`);
      break;
    }

    case 'saisonnalite': {
      // La table doit suivre la DERNIÈRE SÉANCE (pas l'horloge) et cette séance
      // doit être récente : un run vert sur des cours périmés ne prouve rien.
      const { data: der, error: e1 } = await client
        .from('brvm_actions_daily').select('date_marche').order('date_marche', { ascending: false }).limit(1).maybeSingle();
      if (e1 || !der) {
        console.error('❌ Dernière séance illisible:', e1?.message ?? 'aucune ligne');
        process.exit(1);
      }
      const seance = (der as { date_marche: string }).date_marche;
      const age = Math.round((Date.parse(today!) - Date.parse(seance)) / 86_400_000);
      if (age > 4) {
        console.error(`❌ Dernière séance ${seance}, ${age} jours : cours périmés`);
        process.exit(1);
      }
      const [annee, mois] = [Number(seance.slice(0, 4)), Number(seance.slice(5, 7))];
      const { count, error: e2 } = await client
        .from('saisonnalite_mensuelle').select('code', { count: 'exact', head: true })
        .eq('complet', false).eq('annee', annee).eq('mois', mois);
      const { count: autres, error: e3 } = await client
        .from('saisonnalite_mensuelle').select('code', { count: 'exact', head: true })
        .eq('complet', false).or(`annee.neq.${annee},mois.neq.${mois}`);
      if (e2 || e3) {
        console.error('❌ Échec requête:', (e2 ?? e3)!.message);
        process.exit(1);
      }
      if ((count ?? 0) === 0 || (autres ?? 0) > 0) {
        console.error(`❌ Mois incomplet attendu ${annee}-${mois} : ${count ?? 0} ligne(s) ; ${autres ?? 0} ligne(s) incomplète(s) sur un autre mois`);
        process.exit(1);
      }
      // Lot 4 : l'état du mois doit porter la dernière séance pour 40 valeurs au moins
      // (les alertes saisonnières refusent un état d'une autre séance).
      const { count: etats, error: e4 } = await client
        .from('saisonnalite_etat').select('code', { count: 'exact', head: true }).eq('date_seance', seance);
      if (e4 || (etats ?? 0) < 40) {
        console.error(`❌ État du mois : ${etats ?? 0} valeur(s) datée(s) du ${seance} (plancher 40)${e4 ? ` — ${e4.message}` : ''}`);
        process.exit(1);
      }
      console.log(`✅ saisonnalité à jour : ${count} valeurs sur le mois de la séance ${seance}, état du mois pour ${etats}`);
      break;
    }

    case 'monthly': {
      const month = process.argv[3];
      if (!month || !/^\d{4}-\d{2}$/.test(month)) {
        console.error('Usage: verify-data.ts monthly <YYYY-MM>');
        process.exit(1);
      }
      const { count, error } = await client
        .from('monthly_reports')
        .select('*', { count: 'exact', head: true })
        .eq('month', month);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      console.log(`ℹ️ ${count ?? 0} rapport(s) généré(s) pour ${month}`);
      break;
    }

    case 'events': {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count, error } = await client
        .from('market_events')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', since);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      console.log(`ℹ️ ${count ?? 0} événement(s) ingéré(s) sur les dernières 24h (0 = aucune annonce, normal)`);
      break;
    }

    case 'dividends': {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count, error } = await client
        .from('dividends')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', since);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      console.log(`ℹ️ ${count ?? 0} dividende(s) ingéré(s) sur les dernières 24h (0 = hors saison, normal)`);
      break;
    }

    case 'dividends-calendrier': {
      // Un run vert ne prouve rien : on relit la base.
      const depuis = new Date().getUTCFullYear() - 2;
      const { count, error } = await client
        .from('dividends')
        .select('*', { count: 'exact', head: true })
        .eq('source', 'brvm-calendrier')
        .not('ex_date', 'is', null)
        .gte('exercice', depuis);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      if ((count ?? 0) < 20) {
        console.error(`❌ ${count ?? 0} dividende(s) du calendrier officiel avec date de détachement depuis l'exercice ${depuis} (attendu ≥ 20)`);
        process.exit(1);
      }
      console.log(`✅ ${count} dividendes du calendrier officiel avec date de détachement (exercices ≥ ${depuis})`);
      break;
    }

    case 'alerts': {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { count, error } = await client
        .from('notifications_log')
        .select('*', { count: 'exact', head: true })
        .gte('created_at', since);
      if (error) {
        console.error('❌ Échec requête:', error.message);
        process.exit(1);
      }
      console.log(`ℹ️ ${count ?? 0} notification(s) d'alerte envoyée(s) sur les dernières 24h (0 = aucun déclenchement, normal)`);
      break;
    }

    default:
      console.error(`Mode inconnu: ${mode}. Modes: intraday | watchdog | daily | score | monthly | events | dividends | dividends-calendrier | alerts`);
      process.exit(1);
  }
}

main().catch((e) => {
  console.error('❌', e);
  process.exit(1);
});
