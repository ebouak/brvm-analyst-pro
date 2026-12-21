/**
 * Clé IndexNow de www.westbourse.com.
 *
 * PUBLIQUE par nature : le moteur lit https://www.westbourse.com/<clé>.txt pour
 * vérifier qu'un envoi d'URL vient du propriétaire du site. Ce n'est pas un secret.
 *
 * Elle existe à DEUX endroits, deux paquets distincts : ici et
 * `frontend/public/<clé>.txt` (+ son entrée dans `frontend/lib/auth/cheminsPublics.ts`,
 * sans laquelle le fichier répond 307 vers /login). `tests/indexnow.test.ts`
 * échoue si le fichier du site manque ou diverge.
 */
export const INDEXNOW_CLE = '7efd7359fc1a19fb7ca85c6c6ae49ab3';
export const INDEXNOW_HOTE = 'www.westbourse.com';
export const INDEXNOW_SITE = `https://${INDEXNOW_HOTE}`;
export const INDEXNOW_CLE_URL = `${INDEXNOW_SITE}/${INDEXNOW_CLE}.txt`;
export const INDEXNOW_PLANS = [`${INDEXNOW_SITE}/sitemap.xml`, `${INDEXNOW_SITE}/news-sitemap.xml`];
/** Point d'entrée commun : un envoi ici est relayé à tous les moteurs participants. */
export const INDEXNOW_API = 'https://api.indexnow.org/indexnow';
