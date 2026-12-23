/**
 * Séances CLOSES — la cible des moteurs d'après séance (liquidité, Conseiller).
 *
 * Les moteurs visaient la dernière date de `brvm_actions_daily`. Or la ligne du
 * jour y existe dès l'intraday : quand le cron d'après séance, retardé par
 * GitHub, tombait le lendemain en pleine séance, il calculait ce lendemain sur
 * des cours provisoires, et la séance précédente n'était jamais calculée
 * (01/12 et 14/12/2026 absents de liquidity_daily, conseiller_facteurs et
 * conseiller_signaux ; 02/12 et 15/12 calculés en séance).
 *
 * Une séance est close de deux façons, et le mode est toujours dit :
 *  - `confirmee` : un run `daily` la confirme. La règle n'est PAS redéfinie
 *    ici, chaque run passe par `evaluerCloture` (vidéo, brief,
 *    `cloture_confirmee`). Heure de clôture = fin du PREMIER run qui confirme,
 *    pour qu'elle ne bouge pas quand d'autres runs suivent le même soir.
 *  - `succession` : une séance ultérieure existe en base. BDFIN reste parfois
 *    bloqué plusieurs jours sur une séance ancienne (du 14 au 15/12/2026 il
 *    relisait encore le 11/12) : sans ce mode, une telle séance ne serait
 *    jamais calculée, alors que la séance suivante prouve qu'elle est finie.
 *    Heure de clôture = minuit UTC le lendemain, borne sûre.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { evaluerCloture, type RunDaily } from './confirmation.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const JOUR_MS = 86_400_000;

export interface SeanceClose {
  seance: string;
  mode: 'confirmee' | 'succession';
  /** Instant (ISO) avant lequel un calcul de cette séance est réputé provisoire. */
  fermeLe: string;
}

function lendemainMinuit(seance: string): string {
  return new Date(Date.parse(`${seance}T00:00:00Z`) + JOUR_MS).toISOString();
}

/**
 * PURE. Séances closes parmi `datesEnBase` (dates distinctes de
 * brvm_actions_daily sur la fenêtre), ordre croissant. La dernière date en base
 * n'est close que si un run la confirme.
 */
export function seancesCloses(datesEnBase: string[], runs: RunDaily[] | null | undefined): SeanceClose[] {
  const dates = [...new Set(datesEnBase.filter((d) => ISO.test(d)))].sort();
  const derniere = dates.at(-1);
  const out: SeanceClose[] = [];
  for (const s of dates) {
    const candidats = (runs ?? [])
      .filter((r) => r?.metadata?.date_marche === s && r.finished_at)
      .sort((a, b) => Date.parse(a.finished_at as string) - Date.parse(b.finished_at as string));
    const premier = candidats.find((r) => evaluerCloture(s, [r]).confirmee);
    if (premier) out.push({ seance: s, mode: 'confirmee', fermeLe: new Date(Date.parse(premier.finished_at as string)).toISOString() });
    else if (s !== derniere) out.push({ seance: s, mode: 'succession', fermeLe: lendemainMinuit(s) });
  }
  return out;
}

/**
 * Lit les `fenetre` dernières dates de brvm_actions_daily (plus la date du
 * jour éventuelle) et les runs `daily` réussis depuis la plus ancienne, puis
 * renvoie les séances closes, ordre croissant. Une lecture en erreur LÈVE : un
 * moteur qui ne sait pas quelle séance est close ne doit rien écrire.
 */
export async function lireSeancesCloses(sb: SupabaseClient, fenetre: number): Promise<SeanceClose[]> {
  if (!Number.isInteger(fenetre) || fenetre < 1 || fenetre > 250) throw new Error(`fenêtre invalide : ${fenetre}`);
  const voulues = fenetre + 1; // la dernière date peut être une séance en cours
  const dates = new Set<string>();
  for (let a = 0; dates.size < voulues; a += 1000) {
    const { data, error } = await sb
      .from('brvm_actions_daily')
      .select('date_marche')
      .order('date_marche', { ascending: false })
      .range(a, a + 999);
    if (error) throw new Error(`brvm_actions_daily illisible : ${error.message}`);
    for (const r of (data ?? []) as { date_marche: string }[]) dates.add(r.date_marche);
    if ((data ?? []).length < 1000) break;
  }
  const fen = [...dates].sort().slice(-voulues);
  if (!fen.length) return [];

  const src = await sb.from('scraper_sources').select('id').eq('code', 'daily').maybeSingle();
  if (src.error) throw new Error(`scraper_sources illisible : ${src.error.message}`);
  const runs: RunDaily[] = [];
  if (src.data) {
    for (let a = 0; ; a += 1000) {
      const { data, error } = await sb
        .from('scraper_runs')
        .select('id, status, finished_at, metadata')
        .eq('source_id', (src.data as { id: string }).id)
        .eq('status', 'success')
        .gte('started_at', `${fen[0]}T00:00:00Z`)
        .order('started_at', { ascending: true })
        .range(a, a + 999);
      if (error) throw new Error(`scraper_runs illisible : ${error.message}`);
      runs.push(...((data ?? []) as RunDaily[]));
      if ((data ?? []).length < 1000) break;
    }
  }
  return seancesCloses(fen, runs).slice(-fenetre);
}

/**
 * PURE. Séances à (re)calculer : absentes, ou calculées avant leur clôture
 * (`calculeLe` = plus ancien `updated_at` des lignes de la séance). Ordre croissant.
 */
export function seancesARecalculer(closes: SeanceClose[], calculeLe: Map<string, string>): SeanceClose[] {
  return closes.filter((c) => {
    const t = calculeLe.get(c.seance);
    return t == null || Date.parse(t) < Date.parse(c.fermeLe);
  });
}
