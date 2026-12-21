/**
 * Envoi vers Cloudflare R2 (API S3), sans dépendance. Depuis le 2026-12-05, les
 * vidéos de séance quittent Supabase Storage : le projet avait été restreint
 * (402) pour dépassement du stockage et du trafic sortant, que les vidéos
 * consommaient presque entièrement. R2 ne facture pas le trafic sortant.
 *
 * Clés de l'objet : `<ancien bucket>/<ancien chemin>` (ex.
 * `seance-video/seance/2026-12-05.mp4`), servies publiquement sous
 * R2_PUBLIC_URL. Les marqueurs de verrou restent chez Supabase.
 */
import { hashOctets, signerEntetes } from './sigv4.mjs';

/** Configuration R2 lue dans `env`, ou null si une variable manque. */
export function configR2(env = process.env) {
  const c = {
    compte: env.R2_ACCOUNT_ID ?? '',
    cleAcces: env.R2_ACCESS_KEY_ID ?? '',
    secret: env.R2_SECRET_ACCESS_KEY ?? '',
    bucket: env.R2_BUCKET ?? '',
    urlPublique: (env.R2_PUBLIC_URL ?? '').replace(/\/$/, ''),
  };
  return Object.values(c).every(Boolean) ? c : null;
}

/** URL publique d'un objet. */
export const urlR2 = (c, cle) => `${c.urlPublique}/${cle}`;

/** Écrit (ou remplace) un objet. Lève si R2 refuse. */
export async function envoyerR2(c, cle, corps, type, cacheSecondes, fetchImpl = fetch) {
  const hote = `${c.compte}.r2.cloudflarestorage.com`;
  const chemin = `/${c.bucket}/${cle}`;
  const octets = typeof corps === 'string' ? Buffer.from(corps) : corps;
  // Un nombre = objet public servi par le domaine ; une chaîne = en-tête tel quel
  // (« private, … » pour le bucket privé de l'Academy).
  const cache = typeof cacheSecondes === 'string' ? cacheSecondes : `public, max-age=${cacheSecondes}`;
  const entetes = signerEntetes({
    methode: 'PUT',
    chemin,
    entetes: { host: hote, 'content-type': type, 'cache-control': cache },
    hashCorps: hashOctets(octets),
    cleAcces: c.cleAcces,
    secret: c.secret,
    date: new Date(),
  });
  delete entetes.host;
  const r = await fetchImpl(`https://${hote}${chemin}`, { method: 'PUT', headers: entetes, body: octets });
  if (!r.ok) throw new Error(`R2 ${cle} → ${r.status} ${(await r.text()).slice(0, 200)}`);
}

/** Supprime un objet (204 attendu ; un objet absent n'est pas une erreur). */
export async function supprimerR2(c, cle, fetchImpl = fetch) {
  const hote = `${c.compte}.r2.cloudflarestorage.com`;
  const chemin = `/${c.bucket}/${cle}`;
  const entetes = signerEntetes({
    methode: 'DELETE', chemin, entetes: { host: hote }, hashCorps: hashOctets(''),
    cleAcces: c.cleAcces, secret: c.secret, date: new Date(),
  });
  delete entetes.host;
  const r = await fetchImpl(`https://${hote}${chemin}`, { method: 'DELETE', headers: entetes });
  if (!r.ok && r.status !== 404) throw new Error(`R2 suppression ${cle} → ${r.status}`);
}

/** Taille d'un objet (HEAD), ou null s'il est absent. Lève sur un autre refus (droits, réseau). */
export async function tailleR2(c, cle, fetchImpl = fetch) {
  const hote = `${c.compte}.r2.cloudflarestorage.com`;
  const chemin = `/${c.bucket}/${cle}`;
  const entetes = signerEntetes({
    methode: 'HEAD', chemin, entetes: { host: hote }, hashCorps: hashOctets(''),
    cleAcces: c.cleAcces, secret: c.secret, date: new Date(),
  });
  delete entetes.host;
  const r = await fetchImpl(`https://${hote}${chemin}`, { method: 'HEAD', headers: entetes });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`R2 HEAD ${cle} → ${r.status}`);
  return Number(r.headers.get('content-length') ?? -1);
}
