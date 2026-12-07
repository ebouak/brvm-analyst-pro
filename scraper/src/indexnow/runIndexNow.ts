/**
 * Notifie à IndexNow les pages de www.westbourse.com modifiées récemment.
 * CLI : `indexnow [--tout] [--a-blanc]`, cron `.github/workflows/indexnow.yml`.
 *
 * Ordre, et pourquoi :
 *  1. lire les plans du site EN PRODUCTION (ce que les moteurs verront) ;
 *     un plan illisible = échec, jamais « rien à envoyer » ;
 *  2. vérifier que le fichier de clé répond EXACTEMENT la clé : sinon le
 *     moteur refuserait l'envoi (403), autant échouer avant ;
 *  3. un seul POST ; 200/202 seuls valent succès, tout le reste rend le run
 *     rouge, sans nouvel essai automatique (un 429 répété aggraverait le cas).
 */
import {
  INDEXNOW_API,
  INDEXNOW_CLE,
  INDEXNOW_CLE_URL,
  INDEXNOW_HOTE,
  INDEXNOW_PLANS,
} from './cle.js';
import { lirePlan, lireStatut, selectionner, type EntreePlan } from './selection.js';

const DELAI_MS = 20_000;
// User-Agent explicite et générique (un UA de navigateur peut être traité autrement).
const ENTETES = { 'User-Agent': 'westbourse-indexnow/1.0' };

export interface OptionsIndexNow {
  tout?: boolean;
  aBlanc?: boolean;
  maintenant?: Date;
}

export interface ResultatIndexNow {
  lues: number;
  envoyees: number;
  horsHote: number;
  auDelaDuPlafond: number;
  statut: number | null;
  sens: string;
  urls: string[];
}

async function lireTexte(url: string): Promise<string> {
  const r = await fetch(url, { headers: ENTETES, signal: AbortSignal.timeout(DELAI_MS), redirect: 'manual' });
  if (r.status !== 200) throw new Error(`${url} : HTTP ${r.status} (attendu 200)`);
  return r.text();
}

export async function runIndexNow(o: OptionsIndexNow = {}): Promise<ResultatIndexNow> {
  const entrees: EntreePlan[] = [];
  for (const plan of INDEXNOW_PLANS) entrees.push(...lirePlan(await lireTexte(plan)));

  const sel = selectionner(entrees, {
    hote: INDEXNOW_HOTE,
    maintenant: o.maintenant ?? new Date(),
    tout: o.tout,
  });
  const base = {
    lues: entrees.length,
    horsHote: sel.horsHote,
    auDelaDuPlafond: sel.auDelaDuPlafond,
    urls: sel.urls,
  };

  if (sel.urls.length === 0) {
    return { ...base, envoyees: 0, statut: null, sens: 'aucune page modifiée dans la fenêtre' };
  }
  if (o.aBlanc) {
    return { ...base, envoyees: 0, statut: null, sens: 'à blanc : rien envoyé' };
  }

  const cle = (await lireTexte(INDEXNOW_CLE_URL)).trim();
  if (cle !== INDEXNOW_CLE) {
    throw new Error(`fichier de clé ${INDEXNOW_CLE_URL} ne contient pas la clé attendue : rien envoyé`);
  }

  const r = await fetch(INDEXNOW_API, {
    method: 'POST',
    headers: { ...ENTETES, 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: INDEXNOW_HOTE,
      key: INDEXNOW_CLE,
      keyLocation: INDEXNOW_CLE_URL,
      urlList: sel.urls,
    }),
    signal: AbortSignal.timeout(DELAI_MS),
  });
  const verdict = lireStatut(r.status);
  if (!verdict.ok) {
    const detail = (await r.text().catch(() => '')).slice(0, 300);
    throw new Error(`IndexNow a refusé ${sel.urls.length} URL : HTTP ${r.status}, ${verdict.sens}${detail ? ` — ${detail}` : ''}`);
  }
  return { ...base, envoyees: sel.urls.length, statut: r.status, sens: verdict.sens };
}
