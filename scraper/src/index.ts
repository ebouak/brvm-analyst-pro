/**
 * Point d'entrée CLI du scraper BDFIN BRVM.
 *
 * Usage :
 *   tsx src/index.ts daily                 # scrape la séance courante
 *   tsx src/index.ts daily --mock          # données mock (sans BDFIN)
 *   tsx src/index.ts daily:full            # orchestration complète (5 étapes)
 *   tsx src/index.ts daily:full 2025-05-20 # avec date cible
 *   tsx src/index.ts date 2025-05-20       # scrape une date précise (reprise)
 *   tsx src/index.ts date 2025-05-20 --mock
 *   tsx src/index.ts score                 # génère les signaux (séance courante)
 *   tsx src/index.ts score 2025-05-20      # signaux pour une date précise
 *   tsx src/index.ts score --mock          # démonstration scoring hors-ligne
 *   tsx src/index.ts events                # ingère les événements BRVM
 *   tsx src/index.ts events --mock         # événements mock
 *   tsx src/index.ts dividends             # ingère les dividendes
 *   tsx src/index.ts dividends --mock      # dividendes mock
 *   tsx src/index.ts range52               # plus-haut/plus-bas 52 semaines
 *   tsx src/index.ts nervosite             # indice de nervosité BRVM-V (série complète)
 *   tsx src/index.ts coherence             # balayage hebdomadaire de cohérence
 *   tsx src/index.ts coherence --mock      # démonstration (sans Supabase)
 *   tsx src/index.ts alerts                # évalue les alertes et notifie
 *   tsx src/index.ts alerts --mock         # notification de démonstration
 *   tsx src/index.ts forum-trending        # calcule les scores de tendance du forum
 *   tsx src/index.ts forum-trending --mock # démo (sans Supabase)
 *   tsx src/index.ts publications          # ingère les publications BDFIN
 *   tsx src/index.ts publications --mock   # publications mock
 *   tsx src/index.ts backfill              # backfill tous les codes GitHub
 *   tsx src/index.ts backfill SNTS ETIT    # backfill codes spécifiques
 *   tsx src/index.ts backfill --from=2022-01-01  # depuis une date
 *   tsx src/index.ts backfill --dry-run    # simuler sans écrire
 *   tsx src/index.ts monthly-reports       # générer les relevés mensuels (report_json)
 *   tsx src/index.ts monthly-reports 2026-06  # mois spécifique
 *   tsx src/index.ts monthly-reports --dry-run # mode test (rien n'est écrit)
 *   tsx src/index.ts releve:envoi [AAAA-MM]  # envoyer les relevés dont le PDF est prêt
 *   tsx src/index.ts veille                # monitoring BRVM Veille Intelligente
 *   tsx src/index.ts veille [<YYYY-MM-DD>] [--mock] # date spécifique ou démo
 *   tsx src/index.ts communaute            # membres du canal Telegram -> communaute_releves
 *   tsx src/index.ts sante:llm             # sonde DeepSeek/Mistral/xAI, alerte Telegram si panne
 *   tsx src/index.ts indexnow [--tout] [--a-blanc]  # notifie à IndexNow les pages modifiées (48 h)
 *   tsx src/index.ts agregats:bancaires    # agrégats bancaires des publications nouvelles (cron)
 *   tsx src/index.ts agregats:reprise      # reprise À BLANC de l'historique, rapport sans écriture (--depuis=AAAA-MM-JJ pour borner)
 *   tsx src/index.ts agregats:reprise --ecrire --depuis-rapport=output/agregats/reprise-AAAA-MM-JJ.json [--partielle-acceptee]
 *
 * Codes de sortie : 0 = success/mock/partial, 1 = failed (utile pour le cron).
 */

// IMPORTANT : doit rester le PREMIER import (polyfill WebSocket + TLS).
import './polyfills.js';

import { runDaily } from './runners/runDaily.js';
import { runDailyFull } from './runners/runDailyFull.js';
import { runScoring } from './scoring/runScoring.js';
import { runEvents } from './events/runEvents.js';
import { runDividends } from './dividends/runDividends.js';
import { runCloture } from './cloture/runCloture.js';
import { runShares } from './shares/runShares.js';
import { runSecteurs } from './refdata/runSecteurs.js';
import { runAlerts } from './alerts/runAlerts.js';
import { runThesisAlerts } from './theses/runThesisAlerts.js';
import { runBacktestSignals } from './scoring/runBacktestSignals.js';
import { runPublications } from './publications/runPublications.js';
import { runBackfill } from './backfill/runBackfill.js';
import { runNotations } from './notations/runNotations.js';
import { runDetails } from './scrapers/runDetails.js';
import { runIntraday } from './scrapers/runIntraday.js';
import { runAfricanIndices } from './scrapers/runAfricanIndices.js';
import { runBceaoMacro } from './scrapers/runBceaoMacro.js';
import { runInflation } from './scrapers/runInflation.js';
import { runDividendHistory } from './dividends/runDividendHistory.js';
import { UEMOA } from './parsers/worldBankInflation.js';

/** 8 États membres — un pays manquant doit rendre le run « partial », pas « success ». */
const UEMOA_COUNT = UEMOA.length;
import { runObligations } from './scrapers/runObligations.js';
import { runCommodities } from './commodities/runCommodities.js';
import { runValidation } from './validation/runValidation.js';
import { runBrief } from './brief/runBrief.js';
import { runVeille } from './runners/runVeille.js';
import { runForumTrending } from './crons/forum-trending.js';
import { isIsoDate } from './utils/dates.js';
import { logger } from './logger.js';
import { withMonitoring, type MonitoredResult, type SourceRef } from './monitoring/recordRun.js';
import { createSupabaseMonitoringClient } from './monitoring/supabaseClient.js';

async function main(): Promise<number> {
  const [, , command, ...rest] = process.argv;
  const mock = rest.includes('--mock');
  const positional = rest.filter((a) => !a.startsWith('--'));

  const triggerType =
    rest.find((a) => a.startsWith('--trigger='))?.split('=')[1] ?? process.env.SCRAPER_TRIGGER ?? 'manual';

  /**
   * Enrobe un runner cron avec le monitoring (scraper_runs/errors).
   * Neutralisé en mock (aucune écriture) et tolérant aux pannes de monitoring :
   * l'erreur du runner remonte telle quelle (relancée par withMonitoring).
   */
  async function monitored<T>(
    source: SourceRef,
    run: () => Promise<MonitoredResult<T>>,
  ): Promise<T> {
    if (mock) return (await run()).value;
    const client = createSupabaseMonitoringClient();
    return (await withMonitoring(client, source, triggerType, run)).value;
  }

  /**
   * Dernière séance CLOSE (confirmée par `daily`, ou suivie d'une autre en base),
   * cible des moteurs d'après séance. Jamais la séance en cours : un cron retardé
   * qui tombe le lendemain en séance calcule la veille, pas l'intraday du jour.
   */
  async function derniereSeanceClose() {
    const { getSupabase } = await import('./persistence/supabase.js');
    const { lireSeancesCloses } = await import('./cloture/seancesCloses.js');
    const closes = await lireSeancesCloses(getSupabase(), 10);
    const derniere = closes.at(-1);
    if (!derniere) throw new Error('aucune séance close sur les 10 dernières : rien ne peut être calculé');
    logger.info({ cible: derniere }, 'séance cible des moteurs d\'après séance');
    return { derniere, closes };
  }

  switch (command) {
    case 'daily':
    case undefined: {
      const res = await monitored(
        { code: 'daily', label: 'Séance quotidienne (BDFIN)' },
        async () => {
          const r = await runDaily({ mock });
          // ScrapeStatus includes 'mock' — map it to 'success' for RunOutcome.
          const outcomeStatus =
            r.status === 'failed' ? 'failed' : r.status === 'partial' ? 'partial' : 'success';
          const total = r.nb_actions + r.nb_obligations + r.nb_indices;
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: total,
              rows_upserted: total,
              metadata: {
                status: r.status,
                nb_actions: r.nb_actions,
                nb_obligations: r.nb_obligations,
                nb_indices: r.nb_indices,
                date_marche: r.date_marche,
              },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }

    case 'bienvenue': {
      const { runBienvenue } = await import('./bienvenue/runBienvenue.js');
      const res = await monitored(
        { code: 'bienvenue', label: 'Emails de bienvenue (inscription, abonnement)' },
        async () => {
          const r = await runBienvenue({ mock });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.candidats,
              rows_upserted: r.envoyes,
              metadata: { candidats: r.candidats, envoyes: r.envoyes, echecs: r.echecs },
            },
          };
        },
      );
      // Un échec d'envoi fait échouer le workflow : il se voit, il ne dort pas.
      return res.echecs > 0 ? 1 : 0;
    }

    case 'annuel:nouveau': {
      // Importe les exercices annuels PUBLIÉS mais absents de la base, prouvés
      // par la colonne N−1 du même PDF. `annuel:nouveau SDSC SICC` limite.
      const { runNouvelExercice } = await import('./annuel/runNouvelExercice.js');
      const res = await monitored(
        { code: 'annuel-nouveau', label: 'Import des nouveaux exercices annuels' },
        async () => {
          const r = await runNouvelExercice({ mock, codes: positional.map((c) => c.toUpperCase()) });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.candidats,
              rows_upserted: r.importes,
              metadata: { candidats: r.candidats, importes: r.importes, rejetes: r.rejetes, echecs: r.echecs },
            },
          };
        },
      );
      return res.echecs > 0 ? 1 : 0;
    }

    case 'annuel:complement': {
      // Remplit les champs VIDES du dernier exercice annuel (dettes, charges
      // financières, flux, ratios prudentiels bancaires) en relisant le PDF
      // avec Gemini. Lancé à la main ; `annuel:complement SGBC SNTS` limite.
      const { runComplement } = await import('./annuel/runComplement.js');
      const res = await monitored(
        { code: 'annuel-complement', label: 'Complément des comptes annuels' },
        async () => {
          const r = await runComplement({ mock, dryRun: /^(1|true|yes)$/i.test(process.env.DRY_RUN ?? ''), codes: positional.map((c) => c.toUpperCase()) });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.societes,
              rows_upserted: r.champsEcrits,
              metadata: { societes: r.societes, champsEcrits: r.champsEcrits, rejetes: r.rejetes, echecs: r.echecs },
            },
          };
        },
      );
      return res.echecs > 0 ? 1 : 0;
    }

    case 'prudentiel:selection': {
      // Verse la valeur retenue d'indicateur_source dans lignes_specifiques
      // (solvabilité). À BLANC par défaut : écrire exige DRY_RUN=false.
      const { runSelectionPrudentielle } = await import('./prudentiel/runSelection.js');
      const dryRun = !/^(0|false|no)$/i.test(process.env.DRY_RUN ?? '');
      const r = await runSelectionPrudentielle({ dryRun, codes: positional.map((c) => c.toUpperCase()) });
      for (const l of r.lignes.filter((x) => x.avant !== x.apres || x.decision !== 'aucune_observation')) {
        console.log(`${l.code} ${l.periode} ${l.champ} : ${l.avant ?? '—'} → ${l.apres ?? '—'} (${l.decision})${l.avant !== l.apres ? (dryRun ? ' [à blanc]' : ' [écrit]') : ''}`);
      }
      console.log(`${dryRun ? 'À blanc' : 'Écrit'} : ${r.lignes.filter((l) => l.avant !== l.apres).length} changement(s), ${r.ecrites} écrit(s).`);
      return 0;
    }

    case 'publications:rattachement': {
      // Rattache au bon émetteur les publications que leur titre contredit
      // (publications/emetteur.ts). À BLANC par défaut : DRY_RUN=false écrit.
      const { runRattachement } = await import('./publications/runRattachement.js');
      const dryRun = !/^(0|false|no)$/i.test(process.env.DRY_RUN ?? '');
      const r = await runRattachement({ dryRun });
      for (const c of r.corrections) console.log(`${c.action.padEnd(19)} ${c.code} → ${c.vers}  ${c.date}  ${c.libelle}`);
      const n = (a: string) => r.corrections.filter((c) => c.action === a).length;
      for (const c of r.conflits) console.log(`conflit titre≠fichier ${c.code}  titre ${c.titre} / fichier ${c.fichier}  ${c.libelle}`);
      console.log(`${dryRun ? 'À blanc' : 'Écrit'} : ${n('supprimer')} suppression(s), ${n('rattacher')} rattachement(s), ${n('sauter (passeport)')} sautée(s), ${n('à vérifier')} à vérifier (fichier muet), ${r.evenements} événement(s) réaligné(s), ${r.conflits.length} conflit(s) titre/fichier laissé(s) en place.`);
      return 0;
    }

    case 'interim': {
      // Comptes intermédiaires (T1, S1, T3) extraits des rapports d'activités.
      // `interim SGBC SNTS` limite à ces sociétés.
      const { runInterim } = await import('./interim/runInterim.js');
      const res = await monitored(
        { code: 'interim', label: 'Comptes intermédiaires (trimestres, semestres)' },
        async () => {
          // `--relire` : relit aussi les publications déjà rejetées sous la
          // version courante des contrôles (interim_rejets).
          const r = await runInterim({ mock, codes: positional.map((c) => c.toUpperCase()), relire: rest.includes('--relire') });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.candidats,
              rows_upserted: r.ecrits,
              metadata: {
                candidats: r.candidats,
                ecrits: r.ecrits,
                rejetes: r.rejetes,
                echecs: r.echecs,
                deja_rejetes: r.dejaRejetes,
                ecartees: r.ecartees,
              },
            },
          };
        },
      );
      // Un échec (LLM ou PDF injoignable) fait échouer le job ; un REJET par
      // garde-fou est une décision, pas une panne.
      return res.echecs > 0 ? 1 : 0;
    }
    case 'publications:brvm': {
      // Seconde source de publications : pages « rapports des sociétés cotées »
      // de www.brvm.org. À blanc sans --ecrire. Options : --pages=N (pages par
      // société, défaut 1), --depuis=AAAA-MM-JJ (défaut : 400 jours), codes en
      // arguments positionnels pour limiter.
      const { runPublicationsBrvm } = await import('./publications/runPublicationsBrvm.js');
      const opt = (nom: string) => rest.find((a) => a.startsWith(`--${nom}=`))?.split('=')[1];
      await monitored(
        { code: 'publications-brvm', label: 'Publications brvm.org' },
        async () => {
          const r = await runPublicationsBrvm({
            ecrire: rest.includes('--ecrire'),
            pages: opt('pages') ? Number(opt('pages')) : undefined,
            depuis: opt('depuis'),
            codes: positional,
          });
          return {
            value: r,
            outcome: {
              status: 'success' as const,
              rows_extracted: r.nouveaux.length,
              rows_upserted: r.inseres,
              metadata: {
                ecrire: r.ecrire,
                depuis: r.depuis,
                pages_lues: r.pagesLues,
                societes: r.societes,
                nouveaux: r.nouveaux.length,
                deja_en_base: r.dejaEnBase,
                jumeaux: r.jumeaux.length,
                a_verifier: r.aVerifier.length,
                contestes: r.contestes.length,
                bdfin_contestees: r.bdfinContestees.length,
                ecartes: r.ecartes,
              },
            },
          };
        },
      );
      return 0;
    }

    case 'agregats:bancaires': {
      // Agrégats bancaires des publications nouvelles (cron hebdomadaire) :
      // observations sourcées, contrôles, sélection, alerte si relecture.
      // `agregats:bancaires SGBC SIBC` limite.
      const { runAgregatsBancaires } = await import('./agregats/runAgregats.js');
      const res = await monitored(
        { code: 'agregats-bancaires', label: 'Agrégats bancaires (extraction sourcée)' },
        async () => {
          const r = await runAgregatsBancaires({ mock, codes: positional.map((c) => c.toUpperCase()) });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.observations,
              rows_upserted: r.ecrites,
              metadata: { documents: r.documents, echecs: r.echecs, aRelire: r.aRelire, alerteEnvoyee: r.alerteEnvoyee },
            },
          };
        },
      );
      // Une panne d'extraction fait échouer le job : jamais de vert silencieux.
      return res.echecs > 0 ? 1 : 0;
    }

    case 'agregats:reprise': {
      // Reprise de l'historique. À BLANC par défaut : relit tout, n'écrit rien,
      // produit un rapport. --ecrire --depuis-rapport=<fichier> insère les
      // observations du rapport approuvé, sans relire les PDF.
      const { runRepriseAgregats } = await import('./agregats/runAgregats.js');
      const opt = (nom: string) => rest.find((a) => a.startsWith(`--${nom}=`))?.split('=').slice(1).join('=') ?? null;
      const jour = new Date().toISOString().slice(0, 10);
      const r = await runRepriseAgregats({
        codes: positional.map((c) => c.toUpperCase()),
        ecrire: rest.includes('--ecrire'),
        depuisRapport: opt('depuis-rapport'),
        rapport: opt('rapport') ?? `output/agregats/reprise-${jour}.json`,
        fixtures: opt('fixtures'),
        depuis: opt('depuis'),
        partielleAcceptee: rest.includes('--partielle-acceptee'),
      });
      if (r.rapport) console.log(`Rapport : ${JSON.stringify(r.rapport.totaux)} — rien n’a été écrit.`);
      else console.log(`Écrit depuis le rapport approuvé : ${r.ecrites} valeur(s) changée(s).`);
      return r.echecs > 0 ? 1 : 0;
    }

    case 'pass': {
      const { runPass } = await import('./pass/runPass.js');
      const res = await monitored(
        { code: 'pass-chariow', label: 'Pass Chariow (expiration, rappels J-7)' },
        async () => {
          const r = await runPass({ mock });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.candidats,
              rows_upserted: r.envoyes,
              metadata: { expires: r.expires, candidats: r.candidats, envoyes: r.envoyes, echecs: r.echecs },
            },
          };
        },
      );
      // Un rappel non parti fait échouer le workflow : il se voit, il ne dort pas.
      return res.echecs > 0 ? 1 : 0;
    }

    case 'dossiers:envoi': {
      const { runEnvoi } = await import('./dossiers/runEnvoi.js');
      const res = await monitored(
        { code: 'dossiers-envoi', label: 'Envoi des dossiers valeur' },
        async () => {
          const r = await runEnvoi({ mock, rectificatif: process.argv.includes('--rectificatif') });
          return {
            value: r,
            outcome: {
              // `partial` et non `failed` : des envois ont pu aboutir. Le code
              // de sortie 1 ci-dessous fait quand même échouer le workflow.
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.comptes,
              rows_upserted: r.envoyes,
              metadata: {
                semaine: r.semaine,
                envoyes: r.envoyes,
                vides: r.vides,
                echecs: r.echecs,
                sautes: r.sautes,
              },
            },
          };
        },
      );
      // `monitored` déballe déjà MonitoredResult.value (voir sa signature).
      return res.echecs > 0 ? 1 : 0;
    }
    case 'daily:full': {
      logger.info('Executing daily full scrape');
      const result = await runDailyFull(positional[0]);
      console.log(JSON.stringify(result, null, 2));
      return result.status === 'failed' ? 1 : 0;
    }
    case 'date': {
      const date = positional[0];
      if (!date || !isIsoDate(date)) {
        logger.error('Usage: date <YYYY-MM-DD> [--mock]');
        return 1;
      }
      const res = await runDaily({ date, mock });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'score': {
      const date = positional[0];
      if (date && !isIsoDate(date)) {
        logger.error('Usage: score [<YYYY-MM-DD>] [--mock]');
        return 1;
      }
      const res = await monitored(
        { code: 'score', label: 'Scoring / signaux' },
        async () => {
          const r = await runScoring({ date, mock });
          // ScoringRunResult.status includes 'mock' — map it to 'success'.
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.nb_signaux,
              rows_upserted: r.nb_signaux,
              metadata: { status: r.status, nb_signaux: r.nb_signaux, date_marche: r.date_marche },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'articles': {
      const { runArticles } = await import('./articles/runArticles.js');
      // monitored renvoie la valeur du runner ; un échec lève, il n'a pas de statut.
      await monitored(
        { code: 'articles', label: 'Articles de presse' },
        async () => {
          const r = await runArticles({ mock });
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.detectes,
              rows_upserted: r.crees,
              metadata: { ...r },
            },
          };
        },
      );
      return 0;
    }
    case 'hebdo': {
      const { runHebdo } = await import('./hebdo/runHebdo.js');
      const res = await monitored(
        { code: 'hebdo', label: 'Analyse hebdo' },
        async () => {
          const r = await runHebdo({ mock });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.nb_items,
              rows_upserted: r.nb_items,
              metadata: { date_edition: r.date_edition, nb_items: r.nb_items },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'liquidity': {
      const { runLiquidity, runLiquiditeSeancesCloses } = await import('./liquidity/runLiquidity.js');
      if (mock) {
        const r = await runLiquidity({ mock });
        return r.status === 'failed' ? 1 : 0;
      }
      // Séances CLOSES seulement (jamais la séance en cours) ; rattrape celles
      // qui manquent ou qui ont été calculées avant leur clôture. --fenetre=N
      // élargit le rattrapage (défaut 10 séances closes).
      const fen = Number(rest.find((a) => a.startsWith('--fenetre='))?.split('=')[1] ?? 10);
      const res = await monitored(
        { code: 'liquidity', label: 'Liquidité v2' },
        async () => {
          const r = await runLiquiditeSeancesCloses(fen);
          const nb = r.calculees.reduce((t, c) => t + c.nb_titres, 0);
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: nb,
              rows_upserted: nb,
              metadata: {
                date_marche: r.closes.at(-1)?.seance ?? null,
                derniere_close: r.closes.at(-1) ?? null,
                calculees: r.calculees,
                message: r.message,
              },
            },
          };
        },
      );
      if (res.status === 'failed') console.error(`liquidité : ${res.message ?? 'échec'}`);
      return res.status === 'failed' ? 1 : 0;
    }
    case 'nervosite': {
      // Indice de nervosité BRVM-V (volatilité réalisée du marché large),
      // recalculé en entier depuis les clôtures. Échec bruyant si rien n'est publiable.
      const { runNervosite } = await import('./nervosite/runNervosite.js');
      const res = await monitored(
        { code: 'nervosite', label: 'Nervosité BRVM-V' },
        async () => {
          const r = await runNervosite({ mock });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.nb_seances,
              rows_upserted: r.nb_ecrites,
              metadata: { date_marche: r.date_marche, valeur: r.valeur, regime: r.regime, raison: r.raison ?? null },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'carnet': {
      // Carnet d'ordres depuis le Bulletin Officiel de la Cote. Le bulletin
      // paraît après la clôture : ce job n'a donc rien à voir avec l'intraday,
      // et la séance qu'il enregistre est celle que le bulletin déclare.
      const { runCarnet } = await import('./carnet/runCarnet.js');
      const res = await monitored(
        { code: 'carnet', label: 'Carnet d’ordres (BOC)' },
        async () => {
          const r = await runCarnet({ date: positional[0] });
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.lignes,
              rows_upserted: r.ecrites,
              metadata: { date_marche: r.date, avec_fourchette: r.avecFourchette, au_marche: r.auMarche, saute: r.saute },
            },
          };
        },
      );
      return 0;
    }
    case 'boc:cote': {
      // Cote officielle (statut SP, PER, dividende) depuis le Bulletin
      // Officiel de la Cote : référence du contrôle quotidien des écarts.
      const { runCoteBoc } = await import('./boc/runCoteBoc.js');
      await monitored(
        { code: 'boc-cote', label: 'Cote officielle (BOC)' },
        async () => {
          const r = await runCoteBoc({ date: positional[0] });
          for (const j of r.rejets) console.log(`REJET  ${j.code.padEnd(6)} ${j.motif} — dividende non écrit dans boc_cote_daily`);
          if (r.rejets.length > 0) {
            console.log(`::warning title=Cote officielle::${r.rejets.length} dividende(s) rejeté(s), rendement incohérent : ${r.rejets.map((j) => j.code).join(', ')}`);
          }
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.lues,
              rows_upserted: r.ecrites,
              metadata: { date_marche: r.date, suspendues: r.suspendues, saute: r.saute, dividendes_rejetes: r.rejets.map((j) => ({ code: j.code, motif: j.motif })) },
            },
          };
        },
      );
      return 0;
    }
    case 'social:articles': {
      // Reprise manuelle de la publication LinkedIn/TikTok des articles du
      // jour (le cron `articles` la fait déjà). Le verrou par (article,
      // réseau) empêche tout doublon ; seuls les échecs sont repris.
      const { publierArticlesSociaux } = await import('./social/runSocial.js');
      const { todayMarketDate } = await import('./utils/dates.js');
      const r = await publierArticlesSociaux(todayMarketDate());
      logger.info({ ...r }, 'social:articles');
      return r.echecs > 0 ? 1 : 0;
    }
    case 'social:relais-whatsapp': {
      const { runRelaisWhatsapp } = await import('./social/runRelaisWhatsapp.js');
      const depuis = rest.find((a) => a.startsWith('--depuis='))?.slice('--depuis='.length);
      const maxStr = rest.find((a) => a.startsWith('--max='))?.slice('--max='.length);
      const maxLot = maxStr ? Number.parseInt(maxStr, 10) : undefined;
      const dryRun = rest.includes('--dry-run');
      const r = await runRelaisWhatsapp({
        ...(depuis ? { depuis } : {}),
        ...(Number.isFinite(maxLot) ? { maxLot } : {}),
        dryRun,
      });
      logger.info({ ...r }, 'social:relais-whatsapp');
      if (r.echecs > 0) {
        process.exitCode = 1;
        return 1;
      }
      return 0;
    }
    case 'sante:reseaux': {
      // Expiration des connexions LinkedIn (60 j, sans renouvellement) et
      // TikTok, publications restées en plan : alerte Telegram quotidienne.
      const { runSanteReseaux } = await import('./social/sante.js');
      const r = await runSanteReseaux();
      logger.info({ alertes: r.alertes.length }, 'sante:reseaux');
      return 0;
    }
    case 'ops:workflows': {
      // Tour de contrôle : photo de TOUS les workflows GitHub Actions (état,
      // dernier run, échecs consécutifs, crons) → ops_workflows. Couvre les
      // workflows non instrumentés et la désactivation par GitHub après 60 j.
      // Une erreur d'API ou d'upsert lève : le run passe rouge.
      const { runOpsWorkflows } = await import('./ops/runOpsWorkflows.js');
      await monitored(
        { code: 'ops-workflows', label: 'Collecte des workflows GitHub' },
        async () => {
          const r = await runOpsWorkflows();
          return {
            value: r,
            outcome: {
              status: 'success' as const,
              rows_extracted: r.lignes.length,
              rows_upserted: r.ecrits,
              metadata: {
                dry_run: r.dryRun,
                non_actifs: r.lignes.filter((l) => l.etat !== 'active').map((l) => l.fichier),
                en_echec: r.lignes.filter((l) => l.echecs_consecutifs > 0).map((l) => l.fichier),
              },
            },
          };
        },
      );
      return 0;
    }
    case 'verify:stockanalysis': {
      const { runStockAnalysis } = await import('./stockanalysis/runStockAnalysis.js');
      const ecrire = rest.includes('--ecrire');
      const banques = rest.includes('--banques');
      const codes = positional.map((c) => c.toUpperCase());
      const res = await monitored(
        { code: 'verify-stockanalysis', label: 'Vérification & enrichissement StockAnalysis' },
        async () => {
          const r = await runStockAnalysis({ mock, ecrire, banques, codes });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.totalStocks,
              rows_upserted: ecrire ? r.totalFieldsFilled : 0,
              metadata: {
                ecrire,
                banques,
                enrichedStocks: r.enrichedStocks,
                totalFieldsFilled: r.totalFieldsFilled,
                totalDiscrepancies: r.totalDiscrepancies,
                echecs: r.echecs,
                nonCouvertes: r.nonCouvertes,
                reportPath: r.reportPath,
              },
            },
          };
        },
      );
      console.log(JSON.stringify(res, null, 2));
      return res.echecs > 0 ? 1 : 0;
    }
    case 'communaute': {
      // Relevé automatique des membres du canal Telegram (communaute_releves, 0218).
      const { runCommunaute } = await import('./communaute/runCommunaute.js');
      const r = await runCommunaute({ mock });
      logger.info(r, 'communauté relevée');
      return 0;
    }
    case 'indexnow': {
      // Notifie à IndexNow (Bing, Yandex…) les pages modifiées depuis 48 h,
      // d'après les plans du site en production. --tout : toutes les pages
      // (premier envoi, à la main). --a-blanc : liste sans rien envoyer.
      // Tout refus du moteur lève : le run est rouge, jamais vert par défaut.
      const { runIndexNow } = await import('./indexnow/runIndexNow.js');
      const tout = rest.includes('--tout');
      const aBlanc = rest.includes('--a-blanc');
      const res = await monitored(
        { code: 'indexnow', label: 'Notification IndexNow' },
        async () => {
          const r = await runIndexNow({ tout, aBlanc });
          return {
            value: r,
            outcome: {
              status: r.auDelaDuPlafond > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.lues,
              rows_upserted: r.envoyees,
              metadata: {
                tout,
                aBlanc,
                statut: r.statut,
                sens: r.sens,
                horsHote: r.horsHote,
                auDelaDuPlafond: r.auDelaDuPlafond,
              },
            },
          };
        },
      );
      logger.info(
        { lues: res.lues, envoyees: res.envoyees, horsHote: res.horsHote, statut: res.statut },
        `indexnow : ${res.sens}`,
      );
      for (const u of res.urls) logger.info(`  ${u}`);
      return 0;
    }
    case 'sante:llm': {
      // Sonde réelle des trois fournisseurs LLM (DeepSeek/Mistral/xAI) : une
      // clé valide ne suffit pas, un modèle de repli retiré casse tout sans
      // qu'aucun autre job ne le voie tant que le fournisseur prioritaire
      // répond. Voir src/sante/evaluerSante.ts pour l'incident du 2026-09-26.
      const { runSanteLlm } = await import('./sante/runSanteLlm.js');
      const res = await monitored(
        { code: 'sante-llm', label: 'Santé des fournisseurs LLM' },
        async () => {
          const r = await runSanteLlm();
          return {
            value: r,
            outcome: {
              // 'total' = plus aucun fournisseur utilisable : c'est le seul
              // cas qui doit faire échouer le run de monitoring lui-même — un
              // run vert ne doit jamais couvrir une panne totale.
              status:
                r.verdict.niveau === 'total'
                  ? ('failed' as const)
                  : r.verdict.niveau === 'partiel'
                    ? ('partial' as const)
                    : ('success' as const),
              rows_extracted: r.sondages.length,
              rows_upserted: r.verdict.utilisables,
              metadata: {
                niveau: r.verdict.niveau,
                etats: r.verdict.etats,
                alerteEnvoyee: r.alerteEnvoyee,
              },
            },
          };
        },
      );
      return res.verdict.niveau === 'total' ? 1 : 0;
    }
    case 'whatsapp:sante': {
      // Surveillance de la passerelle WhatsApp non officielle (voir src/whatsapp/sante.ts).
      // Une panne fait ÉCHOUER le run : un run rouge est notifié, un vert jamais.
      const { runSanteWhatsapp } = await import('./whatsapp/sante.js');
      const r = await monitored(
        { code: 'whatsapp-sante', label: 'Santé de la passerelle WhatsApp' },
        async () => {
          const v = await runSanteWhatsapp({ mock });
          return {
            value: v,
            outcome: {
              status: v.niveau === 'ok' ? ('success' as const) : ('failed' as const),
              rows_extracted: 1,
              rows_upserted: 0,
              metadata: { niveau: v.niveau, alerte_envoyee: v.alerteEnvoyee },
            },
          };
        },
      );
      console.log(`[whatsapp:sante] ${r.niveau} — ${r.message}`);
      return r.niveau === 'ok' ? 0 : 1;
    }
    case 'contact:rappel': {
      // Relance des messages du formulaire sans réponse depuis plus d'un jour
      // ouvré (voir src/contact/rappel.ts). Échoue si la table est illisible
      // ou si la relance ne part pas : un rappel muet ne doit pas passer vert.
      const { runRappelContact } = await import('./contact/rappel.js');
      await monitored(
        { code: 'contact-rappel', label: 'Relance des messages de contact' },
        async () => {
          const r = await runRappelContact({ mock });
          return {
            value: r,
            outcome: {
              status: 'success' as const,
              rows_extracted: r.examines,
              rows_upserted: r.envoye ? 1 : 0,
              metadata: {
                en_retard: r.enRetard,
                non_remis: r.nonRemis,
                remise_non_confirmee: r.nonConfirmes,
                bloques: r.bloques,
                alerte_envoyee: r.envoye,
              },
            },
          };
        },
      );
      return 0;
    }
    case 'conseiller': {
      // Positions par famille de facteurs (sans verdict). Sans --ecrire : calcul à blanc.
      const { runConseiller } = await import('./conseiller/runConseiller.js');
      const ecrire = process.argv.includes('--ecrire');
      const { derniere } = await derniereSeanceClose();
      if (!ecrire) {
        // À blanc : aucune écriture, pas même dans scraper_runs.
        await runConseiller(false, derniere.seance);
        return 0;
      }
      await monitored(
        { code: 'conseiller', label: 'Positions du Conseiller (facteurs)' },
        async () => {
          const r = await runConseiller(ecrire, derniere.seance);
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.lignes,
              rows_upserted: r.lignes,
              metadata: { date_marche: r.date, mode_cloture: derniere.mode },
            },
          };
        },
      );
      return 0;
    }
    case 'saisonnalite': {
      // Faits mensuels de saisonnalité (spec saisonnalité v2, lot 2). Sans --ecrire : à blanc.
      const { runSaisonnalite } = await import('./saisonnalite/runSaisonnalite.js');
      const ecrire = process.argv.includes('--ecrire');
      const force = process.argv.includes('--force');
      if (!ecrire) {
        await runSaisonnalite(false, force);
        return 0;
      }
      await monitored(
        { code: 'saisonnalite', label: 'Faits mensuels de saisonnalité' },
        async () => {
          const r = await runSaisonnalite(true, force);
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.lignes,
              rows_upserted: r.lignes,
              metadata: { valeurs: r.valeurs, detachements: r.detachements, supprimees: r.supprimees, as_of: r.asOf },
            },
          };
        },
      );
      return 0;
    }
    case 'conseiller:signaux': {
      // Signal « tendance longue » (Premium). Sans --ecrire : calcul à blanc.
      const { runSignaux } = await import('./conseiller/runSignal.js');
      const { derniere, closes } = await derniereSeanceClose();
      if (!process.argv.includes('--ecrire')) {
        const r = await runSignaux(false, derniere.seance);
        console.log(JSON.stringify(r, null, 2));
        return 0;
      }
      await monitored(
        { code: 'conseiller-signaux', label: 'Signal tendance longue du Conseiller' },
        async () => {
          const r = await runSignaux(true, derniere.seance);
          // Registre d'époque : une séance close manquée n'est JAMAIS rattrapée,
          // mais elle est nommée (journal + metadata), jamais tue.
          const { getSupabase } = await import('./persistence/supabase.js');
          const { data: ecrites, error: eLu } = await getSupabase()
            .from('conseiller_signaux').select('date_marche')
            .in('date_marche', closes.map((c) => c.seance)).limit(1000); // ≤ 10 séances × 48 valeurs
          const vues = new Set(((ecrites ?? []) as { date_marche: string }[]).map((x) => x.date_marche));
          const manquees = eLu ? null : closes.map((c) => c.seance).filter((x) => !vues.has(x));
          if (manquees?.length) logger.warn({ manquees }, 'conseiller:signaux : séances closes absentes du registre (non rattrapées, par conception)');
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.lignes,
              rows_upserted: r.lignes,
              metadata: { date_marche: r.date, mode_cloture: derniere.mode, seances_manquees: manquees, revision: r.revision, a_eviter: r.etats.a_eviter.length, favorable: r.etats.favorable.length },
            },
          };
        },
      );
      return 0;
    }
    case 'conseiller:confirmation': {
      // Test confirmatoire pré-enregistré, sur les signaux d'époque. Lecture seule.
      const { runConfirmation } = await import('./conseiller/runSignal.js');
      console.log(JSON.stringify(await runConfirmation(), null, 2));
      return 0;
    }
    case 'conseiller:signal-historique': {
      // Relecture exploratoire de l'historique (pas une preuve). Lecture seule.
      const { runSignalHistorique } = await import('./conseiller/runSignal.js');
      console.log(JSON.stringify(await runSignalHistorique(), null, 2));
      return 0;
    }
    case 'conseiller:audit': {
      const { runAudit } = await import('./conseiller/runAudit.js');
      const md = await runAudit();
      logger.info({ octets: md.length }, 'conseiller:audit écrit dans docs/conseiller/audit-donnees.md');
      return 0;
    }
    case 'conseiller:emd': {
      const { runEmd } = await import('./conseiller/runEmd.js');
      // Seuls l'écart-type et l'EMD sortent : jamais la moyenne (spec §2.4).
      console.log(JSON.stringify(await runEmd(), null, 2));
      return 0;
    }
    case 'eval:signaux:rejeu': {
      // Rejeu LECTURE SEULE : ancienne et nouvelle formule de score sur les mêmes
      // séances, passées au même banc, + corrélation de chaque composante.
      const { runRejeuSignaux } = await import('./signaux/runRejeuSignaux.js');
      const r = await runRejeuSignaux();
      console.log(r.rapport);
      return 0;
    }
    case 'eval:signaux': {
      // Banc d'évaluation des signaux (lecture seule) : les scores ont-ils
      // annoncé la suite ? Aucun seuil de scoring/score.ts ne change sans un
      // verdict « prouvé » de ce banc. Voir src/signaux/evaluation.ts.
      const { runEvaluationSignaux } = await import('./signaux/runEvaluationSignaux.js');
      await monitored(
        { code: 'eval-signaux', label: 'Banc d’évaluation des signaux' },
        async () => {
          const r = await runEvaluationSignaux();
          console.log(r.rapport);
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.nSignaux,
              rows_upserted: 0,
              metadata: { verdicts: r.resultats.map((x) => `${x.tranche.id}@${x.horizon}:${x.verdict}`) },
            },
          };
        },
      );
      // Une lecture en échec lève : monitored l'enregistre puis la relance.
      return 0;
    }
    case 'range52': {
      // Plus-haut / plus-bas 52 semaines. À passer APRÈS `daily` : les bornes
      // incluent la clôture du jour, sinon elles ignoreraient un nouveau record.
      const { runRange52 } = await import('./scrapers/range52.js');
      const res = await monitored(
        { code: 'range52', label: 'Bornes 52 semaines' },
        async () => {
          const r = await runRange52({ mock });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.nb_calcules,
              rows_upserted: r.nb_ecrits,
              metadata: { date_marche: r.date_marche, nb_calcules: r.nb_calcules },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'coherence:bilan': {
      // Bilan quotidien (2026-11-30) : nouvelles / persistantes / résolues /
      // URGENT > 7 j, envoyé à l'exploitant seul (Telegram), jamais publié
      // dans le dépôt (public). Lit 90 jours d'historique de coherence_anomalies.
      const { calculerBilan, texteBilan, ligneJson } = await import('./coherence/bilan.js');
      const { getSupabase } = await import('./persistence/supabase.js');
      const { alerterExploitant } = await import('./alerts/alerteExploitant.js');
      const sb = getSupabase();
      const aujourdhui = new Date().toISOString().slice(0, 10);
      const depuis = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10);
      const lignes: { code: string; regle: string; message: string; detectee_le: string; resolue_le: string | null }[] = [];
      for (let de = 0; ; de += 1000) {
        const { data, error } = await sb.from('coherence_anomalies')
          .select('code, regle, message, detectee_le, resolue_le')
          .gte('detectee_le', depuis).order('detectee_le').range(de, de + 999);
        if (error) throw new Error(`lecture coherence_anomalies : ${error.message}`);
        lignes.push(...((data ?? []) as typeof lignes));
        if ((data ?? []).length < 1000) break;
      }
      const bilan = calculerBilan(lignes, aujourdhui);
      // --fichier <chemin> : export JSON lu par l'agent d'audit (audit-quotidien.yml),
      // qui n'a ainsi AUCUN accès à la base. L'historique est joint pour qu'il compare.
      const iFichier = rest.indexOf('--fichier');
      if (iFichier >= 0 && rest[iFichier + 1]) {
        const fs = await import('node:fs');
        fs.writeFileSync(rest[iFichier + 1]!, JSON.stringify({ bilan, historique_90j: lignes }, null, 2));
        console.log(`Export : ${rest[iFichier + 1]}`);
        return 0;
      }
      const texte = texteBilan(bilan);
      console.log(texte);
      console.log(ligneJson(bilan));
      const res = await alerterExploitant({ sujet: `WESTBOURSE · cohérence ${aujourdhui}`, corps: texte });
      if (res?.status !== 'sent') logger.warn({ res }, 'Bilan de cohérence non envoyé (Telegram non configuré ou en échec)');
      return 0;
    }
    case 'coherence': {
      // Balayage hebdomadaire des 4 règles de cohérence (notation périmée,
      // étiquette technique contredite, publication mal attribuée, comptes
      // périmés) sur les 48 actions. N'échoue jamais en silence : voir
      // src/coherence/runCoherence.ts — zéro instrument lu ou une écriture
      // refusée lèvent une erreur explicite, propagée jusqu'ici.
      const { runCoherence } = await import('./coherence/runCoherence.js');
      const res = await monitored(
        { code: 'coherence', label: 'Cohérence des fiches sociétés' },
        async () => {
          const r = await runCoherence({ mock });
          return {
            value: r,
            outcome: {
              status: 'success',
              rows_extracted: r.nb_instruments,
              rows_upserted: r.nb_anomalies,
              // `nb_instruments` répété ici (déjà dans rows_extracted) : la
              // console /admin/coherence doit pouvoir prouver, depuis cette
              // seule ligne de scraper_runs, qu'un passage sans anomalie
              // ("nb_anomalies": 0) est un passage qui a bien examiné les 48
              // valeurs — et non l'absence de passage.
              metadata: {
                date_detection: r.date_detection,
                nb_instruments: r.nb_instruments,
                nb_anomalies: r.nb_anomalies,
                par_regle: r.par_regle,
                par_gravite: r.par_gravite,
              },
            },
          };
        },
      );
      return 0;
    }
    case 'events': {
      const res = await monitored(
        { code: 'events', label: 'Événements BRVM' },
        async () => {
          const r = await runEvents({ mock });
          // EventsRunResult.status includes 'mock' — map it to 'success'.
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.nb_events,
              rows_upserted: r.nb_events,
              metadata: { status: r.status, nb_events: r.nb_events },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'cloture': {
      // Point de clôture Telegram. Passe APRÈS alerts.yml : le message annonce
      // combien d'alertes se sont déclenchées, il ne peut pas les précéder.
      const res = await monitored(
        { code: 'cloture', label: 'Point de clôture Telegram' },
        async () => {
          // `cloture 2026-09-07` rejoue une séance précise (essai, rattrapage).
          const dateArg = rest.find((a: string) => /^\d{4}-\d{2}-\d{2}$/.test(a));
          const r = await runCloture({ mock, date: dateArg });
          return {
            value: r,
            outcome: {
              // 'non-publiable' n'est PAS un échec : c'est le garde-fou qui
              // refuse d'envoyer un message faux, et il doit rester vert.
              status: r.status === 'failed' ? ('failed' as const) : ('success' as const),
              rows_extracted: r.recipients,
              rows_upserted: r.sent,
              metadata: { status: r.status, dateMarche: r.dateMarche, sent: r.sent },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }

    case 'boc:infos': {
      // Calendrier des AG + page « Informations » du Bulletin Officiel de la Cote.
      //   boc:infos                      dernier bulletin publié (cron quotidien)
      //   boc:infos AAAA-MM-JJ           une séance précise, si encore listée
      //   boc:infos --reprise            tous les bulletins listés sur brvm.org
      //   boc:infos --fichier x.pdf      un bulletin local (répétable)
      //   boc:infos --dossier dir/       tous les boc_AAAAMMJJ*.pdf d'un dossier
      //   --forcer   relit un bulletin déjà journalisé   --a-blanc   n'écrit rien
      const valeurs = (drapeau: string) =>
        rest.flatMap((a, i) => (a === drapeau && rest[i + 1] && !rest[i + 1]!.startsWith('--') ? [rest[i + 1]!] : []));
      const fichiers = valeurs('--fichier');
      const dossier = valeurs('--dossier')[0];
      const date = positional.find((a) => isIsoDate(a));
      const { runBocInfos } = await import('./boc/runBocInfos.js');
      const r = await monitored(
        { code: 'boc-infos', label: 'Bulletin officiel : AG et informations' },
        async () => {
          const v = await runBocInfos({
            date, fichiers, dossier,
            reprise: rest.includes('--reprise'),
            forcer: rest.includes('--forcer'),
            aBlanc: rest.includes('--a-blanc'),
          });
          const lus = v.bulletins.filter((b) => !b.saute);
          const lignes = lus.reduce((s, b) => s + b.assemblees + b.operations + b.avis, 0);
          return {
            value: v,
            outcome: {
              status: v.erreurs.length === 0 ? 'success' : lus.length > 0 ? 'partial' : 'failed',
              rows_extracted: lignes,
              rows_upserted: rest.includes('--a-blanc') ? 0 : lignes,
              metadata: {
                bulletins_lus: lus.map((b) => b.date),
                bulletins_sautes: v.bulletins.filter((b) => b.saute).length,
                non_rapproches: [...new Set(lus.flatMap((b) => b.nonRapproches))],
                erreurs: v.erreurs,
              },
            },
          };
        },
      );
      for (const b of r.bulletins) {
        console.log(b.saute
          ? `${b.date}  déjà lu, sauté`
          : `${b.date}  ${b.assemblees} AG · ${b.operations} opérations · ${b.avis} avis/communiqués`
            + (b.nonRapproches.length ? ` · non rapprochés : ${b.nonRapproches.join(', ')}` : '')
            + (b.rejets.length ? ` · ${b.rejets.length} ligne(s) écartée(s)` : ''));
      }
      for (const e of r.erreurs) console.error(`ÉCHEC ${e.date ?? '?'} (${e.source}) : ${e.message}`);
      return r.erreurs.length > 0 ? 1 : 0;
    }

    case 'dividends:boc': {
      // Dividendes de référence (Bulletin officiel). À BLANC sauf --ecrire.
      const { runDividendesBoc } = await import('./dividends/runDividendesBoc.js');
      const r = await runDividendesBoc({ ecrire: process.argv.includes('--ecrire') });
      const parEcart: Record<string, number> = {};
      for (const l of r.lignes) {
        parEcart[l.ecart] = (parEcart[l.ecart] ?? 0) + 1;
        if (l.ecart !== 'concordant') {
          console.log(
            `${l.code.padEnd(6)} exercice ${l.exercice}  ${l.ecart.padEnd(18)} bulletin ${l.boc.montant} payé ${l.boc.date_paiement}` +
              `  |  base ${l.base ? `${l.base.montant} (${l.base.source}, ${l.base.base_fiscale}) paiement ${l.base.payment_date ?? '—'}` : '—'}`,
          );
        }
      }
      for (const j of r.rejets) console.log(`REJET  ${j.code.padEnd(6)} ${j.motif} — ligne non écrite`);
      // Annotation visible sur le run GitHub : une ligne rejetée n'est pas un saut silencieux.
      if (r.rejets.length && process.env.GITHUB_ACTIONS) {
        console.log(`::warning title=Bulletin officiel::${r.rejets.length} dividende(s) rejeté(s), rendement incohérent : ${r.rejets.map((j) => j.code).join(', ')}`);
      }
      console.log(`${r.bulletin}\n${JSON.stringify({ ...parEcart, rejets: r.rejets.length })} — ${r.ecrites ? `${r.ecrites} ligne(s) écrite(s)` : 'à blanc, rien écrit'}`);
      return 0;
    }

    case 'dividends:calendrier': {
      // Calendrier officiel de paiement (BRVM). À BLANC sauf --ecrire.
      const { runCalendrier } = await import('./dividends/runCalendrier.js');
      // --url=<pdf> : recouper un calendrier précis plutôt que le dernier publié.
      const url = process.argv.find((a) => a.startsWith('--url='))?.slice('--url='.length);
      if (url && !/^https:\/\/www\.brvm\.org\/.+\.pdf$/i.test(url)) throw new Error(`--url : PDF brvm.org attendu, reçu ${url}`);
      const r = await runCalendrier({ ecrire: process.argv.includes('--ecrire'), url });
      console.log(`Calendrier ${r.url} (trouvé par ${r.via}) — exercice ${r.exercice}`);
      const parEcart: Record<string, number> = {};
      for (const l of r.lignes) {
        parEcart[l.ecart] = (parEcart[l.ecart] ?? 0) + 1;
        if (l.ecart === 'concordant') continue;
        const brut = l.cible.montant_brut != null ? ` (brut ${l.cible.montant_brut})` : '';
        const base = l.base
          ? `${l.base.montant} (${l.base.source ?? '—'}) ex ${l.base.ex_date ?? '—'} paiement ${l.base.payment_date ?? '—'}`
          : '—';
        console.log(
          `${l.code.padEnd(6)} ${l.ecart.padEnd(18)} net ${l.cible.montant}${brut} ex ${l.cible.ex_date} ` +
            `paiement ${l.cible.payment_date}${l.recoupee ? '' : ' [non recoupé]'}  |  base ${base}`,
        );
      }
      for (const j of r.rejets) console.log(`REJET  ${j.nom} (${j.avis ?? 'avis illisible'}) : ${j.motif}`);
      for (const n of r.nonRapproches) console.log(`NON RAPPROCHÉ  « ${n} » — à ajouter à src/dividends/calendrierCodes.ts`);
      console.log(
        `${JSON.stringify({ ...parEcart, rejets: r.rejets.length, non_rapproches: r.nonRapproches.length })} — ` +
          (r.ecrites ? `${r.ecrites} ligne(s) écrite(s)` : 'à blanc, rien écrit'),
      );
      // Une valeur nouvelle au calendrier doit faire du bruit (leçon BBGC) ;
      // un rejet motivé, lui, est imprimé sans faire échouer la semaine.
      return r.nonRapproches.length > 0 ? 1 : 0;
    }

    case 'dividends': {
      const res = await monitored(
        { code: 'dividends', label: 'Dividendes' },
        async () => {
          const r = await runDividends({ mock });
          // DividendsRunResult.status includes 'mock' — map it to 'success'.
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.nb,
              rows_upserted: r.nb,
              metadata: { status: r.status, nb: r.nb },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'obligations': {
      const res = await monitored(
        { code: 'obligations', label: 'Obligations' },
        async () => {
          const r = await runObligations({ mock });
          // ObligationsRunResult.status includes 'mock' — map it to 'success'.
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.nb,
              rows_upserted: r.nb,
              metadata: { status: r.status, nb: r.nb },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'these-alertes': {
      const res = await monitored(
        { code: 'these-alertes', label: 'Alertes de thèses invalidées' },
        async () => {
          const r = await runThesisAlerts({ mock });
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.evaluated,
              rows_upserted: r.notified,
              metadata: { status: r.status, evaluated: r.evaluated, notified: r.notified },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'commodities': {
      const res = await runCommodities({ mock });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'intraday': {
      const res = await monitored(
        { code: 'intraday', label: 'Cours intraday (brvm.org)' },
        async () => {
          const r = await runIntraday({ mock });
          const ok = r.nbActions > 0 || Boolean(r.ignore);
          return {
            value: r,
            outcome: {
              status: ok ? 'success' : 'failed',
              rows_extracted: r.nbActions + r.nbIndices,
              rows_upserted: r.nbActions + r.nbIndices,
              metadata: {
                nbActions: r.nbActions,
                nbIndices: r.nbIndices,
                ...(r.ignore ? { ignore: r.ignore } : {}),
              },
            },
          };
        },
      );
      return res.nbActions > 0 || Boolean(res.ignore) ? 0 : 1;
    }
    case 'african': {
      const res = await monitored(
        { code: 'african', label: 'Indices pan-africains (AFX)' },
        async () => {
          const r = await runAfricanIndices({ mock });
          return {
            value: r,
            outcome: {
              status: r.failures.length === 0 ? 'success' : 'partial',
              rows_extracted: r.nb,
              rows_upserted: r.nb,
              metadata: { nb: r.nb, failures: r.failures },
            },
          };
        },
      );
      return res.nb > 0 ? 0 : 1;
    }
    case 'shares': {
      const res = await runShares();
      return res.status === 'failed' ? 1 : 0;
    }
    case 'macro-bceao': {
      const res = await monitored(
        { code: 'macro-bceao', label: 'Taux directeurs BCEAO' },
        async () => {
          const r = await runBceaoMacro({ mock });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.updated.length,
              rows_upserted: r.updated.length,
              metadata: { updated: r.updated },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'dividends:history': {
      // Historique des dividendes (5 exercices) depuis les fiches societes.
      // Reconstruit la table apres la purge du bruit (migration 0099).
      const r = await monitored(
        { code: 'dividends-history', label: 'Historique des dividendes (Sikafinance)' },
        async () => {
          const res = await runDividendHistory({ mock });
          return {
            value: res,
            outcome: {
              status: res.echecs === 0 ? 'success' : 'partial',
              rows_extracted: res.lignes,
              rows_upserted: res.lignes,
              metadata: { titres: res.titres, echecs: res.echecs },
            },
          };
        },
      );
      return r.lignes > 0 ? 0 : 1;
    }
    case 'inflation': {
      // runInflation lève si RIEN n'a été collecté — `monitored` enregistre alors
      // l'échec et propage. Un retour normal signifie donc au moins un pays.
      const r = await monitored(
        { code: 'inflation', label: 'Inflation UEMOA (Banque mondiale)' },
        async () => {
          const res = await runInflation({ mock });
          return {
            value: res,
            outcome: {
              // 7 pays sur 8 valent mieux que rien, mais l'anomalie doit se voir :
              // « partial » la fait remonter dans /admin/scraping.
              status: res.pays === UEMOA_COUNT ? 'success' : 'partial',
              rows_extracted: res.rows,
              rows_upserted: res.rows,
              metadata: { pays_collectes: res.pays },
            },
          };
        },
      );
      return r.pays > 0 ? 0 : 1;
    }
    case 'alerts': {
      const res = await runAlerts({ mock });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'forum-trending': {
      const res = await monitored(
        { code: 'forum-trending', label: 'Forum Trending Scores' },
        async () => {
          const r = await runForumTrending({ mock });
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.postsProcessed,
              rows_upserted: r.postsUpdated,
              metadata: {
                status: r.status,
                postsProcessed: r.postsProcessed,
                postsUpdated: r.postsUpdated,
              },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'brief': {
      const res = await runBrief({ force: rest.includes('--force') });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'brief:whatsapp': {
      const { runBriefWhatsapp } = await import('./brief/runBriefWhatsapp.js');
      const res = await monitored(
        { code: 'brief:whatsapp', label: 'Brief quotidien — envoi WhatsApp' },
        async () => {
          const r = await runBriefWhatsapp({ mock });
          const outcomeStatus = r.status === 'failed' ? 'failed' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.recipients,
              rows_upserted: r.sent,
              metadata: {
                status: r.status,
                dateMarche: r.dateMarche,
                sent: r.sent,
                skippedAlreadySent: r.skippedAlreadySent,
              },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'publications': {
      const res = await runPublications({ mock });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'backtest-signals': {
      const res = await runBacktestSignals();
      if (res.status === 'failed') {
        logger.error({ message: res.message }, 'backtest-signals échoué');
        return 1;
      }
      logger.info(
        { codesTraites: res.codesTraites, signauxInseres: res.signauxInseres },
        'backtest-signals terminé',
      );
      return 0;
    }
    case 'backfill': {
      const dryRun = rest.includes('--dry-run');
      const fromDate = rest.find((a) => a.startsWith('--from='))?.split('=')[1];
      // Les positionnels sans -- sont des codes (ex: SNTS ETIT BOAB)
      const codes = positional.length > 0 ? positional : undefined;
      await runBackfill({ codes, fromDate, dryRun });
      return 0;
    }
    case 'validate': {
      await runValidation();
      return 0;
    }
    case 'notations': {
      // RETIRÉE le 2026-11-30 : RichBourse refuse les robots (2026-11-06) et
      // cette commande contournait sa protection. La source est désormais la
      // notice officielle BRVM : `notations:officielles`. Le mock reste pour les tests.
      if (!mock) {
        logger.error('Commande « notations » (RichBourse) retirée : utiliser « notations:officielles ».');
        return 1;
      }
      const res = await runNotations({ mock });
      logger.info(res, 'Notations terminées');
      return res.errors > 0 ? 1 : 0;
    }
    case 'notations:officielles': {
      const { runNotationsOfficielles } = await import('./notations/runNotationsOfficielles.js');
      const res = await runNotationsOfficielles({ ecrire: rest.includes('--ecrire'), relire: rest.includes('--relire') });
      console.log(`\nNotices de notation en base : ${res.noticesConnues} · lues ce passage : ${res.noticesLues} · ${res.ecrit ? 'ÉCRIT EN BASE' : 'À BLANC (rien écrit)'}`);
      console.log('\nValeur | avant → après | raison');
      for (const r of res.remplacements) console.log(`${r.code.padEnd(6)} | ${r.avant} → ${r.apres} | ${r.raison}`);
      console.log(`\nInchangées : ${res.inchanges}`);
      for (const v of res.aVerifier) console.log(`À VÉRIFIER ${v.code.padEnd(6)} | ${v.raison}`);
      for (const e of res.erreursLecture) console.log(`::warning title=Notice illisible ${e.code}::${e.erreur}`);
      console.log(`Rapport : ${res.rapport}`);
      // Une notice récente illisible doit se voir (run rouge) : c'est une
      // notation que le site n'affichera pas. Une vieille notice scannée, non.
      const limite = new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10);
      const recentes = res.erreursLecture.filter((e) => e.date_publication >= limite);
      return recentes.length > 0 ? 1 : 0;
    }
    case 'flottant': {
      const { runFlottant } = await import('./refdata/runFlottant.js');
      const res = await runFlottant({ mock, dryRun: /^(1|true|yes)$/i.test(process.env.DRY_RUN ?? '') });
      if (res.discordants.length > 0) console.log(`::warning title=Flottant::nombre de titres discordant : ${res.discordants.join(' ')}`);
      return res.status === 'failed' ? 1 : 0;
    }
    case 'details': {
      const codes = positional.length > 0 ? positional : undefined;
      const res = await runDetails({ codes, mock });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'news': {
      const { runNews } = await import('./scrapers/runNews.js');
      await runNews();
      return 0;
    }
    case 'secteurs': {
      const res = await runSecteurs();
      return res.status === 'failed' ? 1 : 0;
    }
    case 'cotations': {
      const { runCotations } = await import('./scrapers/runCotations.js');
      const codes = positional.length > 0 ? positional : undefined;
      const res = await runCotations({ codes });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'intraday:patterns': {
      const dateArg = positional[0] || new Date().toISOString().split('T')[0];
      const res = await monitored(
        { code: 'intraday:patterns', label: 'Patterns intraday (détection)' },
        async () => {
          const { runIntraDayPatternsBatch } = await import('./intraday/index.js');

          logger.info({ date: dateArg }, `Starting intraday patterns batch`);
          const result = await runIntraDayPatternsBatch(dateArg);

          logger.info(
            {
              date: result.date_marche,
              codes_processed: result.codes_processed,
              raw_patterns: result.total_raw_patterns,
              qualified_patterns: result.total_qualified_patterns,
              codes_with_scores: result.codes_with_scores,
              errors: result.errors.length,
              duration_ms: result.duration_ms,
            },
            `\n=== Intraday Patterns Summary ===`,
          );

          const outcomeStatus = result.errors.length === 0 ? 'success' : result.codes_processed > 0 ? 'partial' : 'failed';
          return {
            value: result,
            outcome: {
              status: outcomeStatus,
              rows_extracted: result.codes_processed,
              rows_upserted: result.codes_with_scores,
              metadata: {
                codes_processed: result.codes_processed,
                raw_patterns: result.total_raw_patterns,
                qualified_patterns: result.total_qualified_patterns,
                codes_with_scores: result.codes_with_scores,
                errors: result.errors.length,
                duration_ms: result.duration_ms,
              },
            },
          };
        },
      );

      return res.errors.length === 0 ? 0 : res.codes_processed === 0 ? 1 : 0;
    }
    case 'intraday:calibrate': {
      // Outil d'ANALYSE (lecture seule) : taux de déclenchement des seuils du
      // moteur fixing sur l'historique de snapshots. Pas de monitoring : ce
      // n'est pas un job de données, il n'écrit rien.
      const daysArg = rest.find((a) => a.startsWith('--days='))?.split('=')[1];
      const { runCalibrate } = await import('./intraday/runCalibrate.js');
      const res = await runCalibrate({ days: daysArg ? parseInt(daysArg, 10) : undefined });
      return res.status === 'failed' ? 1 : 0;
    }
    case 'scrape-sgi': {
      // Annuaire SGI RichBourse (Playwright). Manuel (pas de cron) : la liste
      // change rarement et le site est protégé par anti-bot. --no-pdfs pour
      // sauter le téléchargement best-effort des PDF tarifs.
      const withPdfs = !rest.includes('--no-pdfs');
      const { runSgiRichbourse } = await import('./sgi/runSgiRichbourse.js');
      const res = await monitored(
        { code: 'scrape-sgi', label: 'Annuaire SGI (RichBourse)' },
        async () => {
          const r = await runSgiRichbourse({ mock, withPdfs });
          return {
            value: r,
            outcome: {
              status: r.status === 'success' ? ('success' as const) : ('failed' as const),
              rows_extracted: r.scraped,
              rows_upserted: r.inserts + r.enrichments,
              metadata: { inserts: r.inserts, enrichments: r.enrichments, pdfsSaved: r.pdfsSaved },
            },
          };
        },
      );
      logger.info(res, 'Scrape SGI terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'monthly-reports': {
      // Relevé mensuel du portefeuille (lot 6) : calcul pur sur les positions,
      // aucun appel LLM. Le PDF est imprimé par video/releves.mjs, l'envoi par
      // `releve:envoi`.
      const dryRun = rest.includes('--dry-run');
      const month = positional[0];
      const { runReleves } = await import('./releve/runReleves.js');
      const res = await monitored(
        { code: 'monthly-reports', label: 'Relevés mensuels (portefeuille)' },
        async () => {
          const r = await runReleves({ month, dryRun });
          return {
            value: r,
            outcome: {
              status: r.status,
              rows_extracted: r.comptes,
              rows_upserted: r.generes,
              metadata: {
                month: r.month,
                generes: r.generes,
                ignores: r.ignores,
                dejaEnvoyes: r.dejaEnvoyes,
                erreurs: r.erreurs,
              },
            },
          };
        },
      );
      logger.info(res, 'Génération des relevés mensuels terminée');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'releve:envoi': {
      const month = positional[0];
      const { runEnvoiReleves } = await import('./releve/runEnvoiReleves.js');
      const res = await monitored(
        { code: 'releve-envoi', label: 'Envoi des relevés mensuels' },
        async () => {
          const r = await runEnvoiReleves({ month, mock });
          return {
            value: r,
            outcome: {
              status: r.echecs > 0 ? ('partial' as const) : ('success' as const),
              rows_extracted: r.comptes,
              rows_upserted: r.envoyes,
              metadata: { month: r.month, envoyes: r.envoyes, ignores: r.ignores, echecs: r.echecs },
            },
          };
        },
      );
      return res.echecs > 0 ? 1 : 0;
    }
    case 'veille': {
      const date = positional[0];
      if (date && !isIsoDate(date)) {
        logger.error('Usage: veille [<YYYY-MM-DD>] [--mock]');
        return 1;
      }
      const res = await monitored(
        { code: 'veille', label: 'BRVM Veille Intelligente' },
        async () => {
          const r = await runVeille({ date, mock });
          const outcomeStatus =
            r.status === 'failed' ? 'failed' : r.status === 'mock' ? 'success' : 'success';
          return {
            value: r,
            outcome: {
              status: outcomeStatus,
              rows_extracted: r.digests_count,
              rows_upserted: r.digests_count,
              metadata: {
                status: r.status,
                digests: r.digests_count,
                alerts: r.alerts_count,
                date_marche: r.date_marche,
              },
            },
          };
        },
      );
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:import-indices': {
      const { runImportIndices } = await import('./stress/runCrisisEngine.js');
      const dryRun = rest.includes('--dry-run');
      const csvPath = rest.find((a) => a.startsWith('--csv='))?.split('=')[1];
      const indiceCode = rest.find((a) => a.startsWith('--indice='))?.split('=')[1];
      const fromArg = rest.find((a) => a.startsWith('--from='))?.split('=')[1];
      const fromYear = fromArg ? parseInt(fromArg, 10) : undefined;
      const res = await monitored(
        { code: 'stress-import-indices', label: 'Stress Monitor — import historique indices' },
        async () => {
          const r = await runImportIndices({ mock, dryRun, csvPath, indiceCode, fromYear });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : r.status === 'partial' ? 'partial' : 'success',
              rows_extracted: r.lignesCollectees,
              rows_upserted: r.lignesInserees,
              metadata: { ...r },
            },
          };
        },
      );
      logger.info(res, 'stress:import-indices terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:import-macro': {
      const { runImportMacro } = await import('./stress/runCrisisEngine.js');
      const dryRun = rest.includes('--dry-run');
      const res = await monitored(
        { code: 'stress-import-macro', label: 'Stress Monitor — import macro UEMOA' },
        async () => {
          const r = await runImportMacro({ mock, dryRun });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.lignesCollectees,
              rows_upserted: r.lignesEcrites,
              metadata: { ...r },
            },
          };
        },
      );
      logger.info(res, 'stress:import-macro terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:crises': {
      const { runCrisisEngine } = await import('./stress/runCrisisEngine.js');
      const dryRun = rest.includes('--dry-run');
      const indiceCode = rest.find((a) => a.startsWith('--indice='))?.split('=')[1];
      const res = await monitored(
        { code: 'stress-crises', label: 'Stress Monitor — Historical Crisis Engine' },
        async () => {
          const r = await runCrisisEngine({ mock, dryRun, indiceCode });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.episodesDetectes,
              rows_upserted: r.episodesEcrits,
              metadata: {
                indicesAnalyses: r.indicesAnalyses,
                episodesDetectes: r.episodesDetectes,
                episodesEcrits: r.episodesEcrits,
                raison: r.raison,
              },
            },
          };
        },
      );
      logger.info(res, 'stress:crises terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:resilience': {
      const { runResilienceScanner } = await import('./stress/runResilienceScanner.js');
      const dryRun = rest.includes('--dry-run');
      const res = await monitored(
        { code: 'stress-resilience', label: 'Stress Monitor — Stock Resilience Scanner' },
        async () => {
          const r = await runResilienceScanner({ mock, dryRun });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.nb_valeurs,
              rows_upserted: r.nb_ecrites,
              metadata: { ...r },
            },
          };
        },
      );
      logger.info(res, 'stress:resilience terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:backtest': {
      const { runBacktestEngine } = await import('./stress/runBacktestEngine.js');
      const dryRun = rest.includes('--dry-run');
      const indiceCode = rest.find((a) => a.startsWith('--indice='))?.split('=')[1];
      const fraisRaw = rest.find((a) => a.startsWith('--frais='))?.split('=')[1];
      const clusteringRaw = rest.find((a) => a.startsWith('--clustering='))?.split('=')[1];
      const fraisPct = fraisRaw != null && Number.isFinite(Number(fraisRaw)) ? Number(fraisRaw) : undefined;
      const clusteringJours =
        clusteringRaw != null && Number.isFinite(Number(clusteringRaw)) ? Number(clusteringRaw) : undefined;
      const res = await monitored(
        { code: 'stress-backtest', label: 'Stress Monitor — Historical Backtesting Engine' },
        async () => {
          const r = await runBacktestEngine({ mock, dryRun, indiceCode, fraisPct, clusteringJours });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.indices_traites,
              rows_upserted: r.snapshots_ecrits,
              metadata: { ...r },
            },
          };
        },
      );
      logger.info(res, 'stress:backtest terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    case 'stress:daily': {
      const { runStressDaily } = await import('./stress/runStressDaily.js');
      const dryRun = rest.includes('--dry-run');
      const maxRaw = rest.find((a) => a.startsWith('--max-seances='))?.split('=')[1];
      const maxSeances = maxRaw != null && Number.isFinite(Number(maxRaw)) ? Number(maxRaw) : undefined;
      const res = await monitored(
        { code: 'stress-daily', label: 'Stress Monitor — Indice quotidien 0-100' },
        async () => {
          const r = await runStressDaily({ mock, dryRun, maxSeances });
          return {
            value: r,
            outcome: {
              status: r.status === 'failed' ? 'failed' : 'success',
              rows_extracted: r.lignes_calculees,
              rows_upserted: r.lignes_ecrites,
              metadata: { ...r },
            },
          };
        },
      );
      logger.info(res, 'stress:daily terminé');
      return res.status === 'failed' ? 1 : 0;
    }
    default:
      logger.error(
        { command },
        'Commande inconnue. Commandes: daily | daily:full | date | score | events | dividends | shares | secteurs | alerts | forum-trending | publications | backfill | validate | notations | details | news | veille | monthly-reports | releve:envoi',
      );
      return 1;
  }
}

main()
  .then((code) => process.exit(code))
  .catch((err) => {
    logger.error({ err: err instanceof Error ? err.message : String(err) }, 'Crash');
    process.exit(1);
  });
