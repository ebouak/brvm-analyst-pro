import 'server-only';
import { HASH_VIDE, presigner, signerEntetes } from './sigv4';

/**
 * Cloudflare R2 côté serveur (2026-12-05). Le projet Supabase avait été
 * restreint (402) pour dépassement du stockage et du trafic sortant, que les
 * vidéos consommaient : elles passent sur R2, qui ne facture pas le trafic.
 *
 * Deux buckets, à ne JAMAIS confondre :
 *  - R2_BUCKET (`westbourse-media`) : PUBLIC, servi par R2_PUBLIC_URL
 *    (media.westbourse.com). Vidéo de séance, fichiers ouverts.
 *  - R2_BUCKET_PRIVE (`westbourse-academy-private`) : SANS domaine public.
 *    Vidéos payantes de l'Academy, servies uniquement par URL présignée
 *    courte après contrôle d'accès. Un domaine public rendrait chaque objet
 *    lisible par son adresse directe : ne jamais en rattacher un.
 *
 * Clés d'objet : `<ancien bucket Supabase>/<ancien chemin>`.
 * Chaque lecture garde un repli Supabase tant que les anciens fichiers ne
 * sont pas transférés : aucune fonction ici ne lève, elles rendent null.
 */

interface Config {
  compte: string;
  cleAcces: string;
  secret: string;
}

function config(): Config | null {
  const compte = process.env.R2_ACCOUNT_ID ?? '';
  const cleAcces = process.env.R2_ACCESS_KEY_ID ?? '';
  const secret = process.env.R2_SECRET_ACCESS_KEY ?? '';
  return compte && cleAcces && secret ? { compte, cleAcces, secret } : null;
}

/** URL publique d'un objet du bucket public, ou null sans configuration. */
export function urlPubliqueR2(cle: string): string | null {
  const base = (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, '');
  return base ? `${base}/${cle}` : null;
}

const bucketPrive = () => process.env.R2_BUCKET_PRIVE ?? '';

async function appelSigne(methode: 'HEAD' | 'GET', bucket: string, cle: string, query: Record<string, string> = {}) {
  const c = config();
  if (!c || !bucket) return null;
  const hote = `${c.compte}.r2.cloudflarestorage.com`;
  const chemin = cle ? `/${bucket}/${cle}` : `/${bucket}`;
  const entetes = signerEntetes({
    methode, chemin, query, entetes: { host: hote }, hashCorps: HASH_VIDE,
    cleAcces: c.cleAcces, secret: c.secret, date: new Date(),
  });
  delete entetes.host;
  const qs = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&');
  try {
    return await fetch(`https://${hote}${chemin}${qs ? `?${qs}` : ''}`, {
      method: methode,
      headers: entetes,
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    });
  } catch {
    return null;
  }
}

/**
 * URL présignée courte vers un objet du bucket PRIVÉ, seulement s'il existe
 * (HEAD signé). null = absent ou R2 indisponible : l'appelant se replie.
 */
export async function urlPriveeR2(cle: string, expireSecondes: number): Promise<string | null> {
  const c = config();
  const bucket = bucketPrive();
  if (!c || !bucket) return null;
  const tete = await appelSigne('HEAD', bucket, cle);
  if (!tete?.ok) return null;
  const hote = `${c.compte}.r2.cloudflarestorage.com`;
  const chemin = `/${bucket}/${cle}`;
  const q = presigner({ hote, chemin, cleAcces: c.cleAcces, secret: c.secret, date: new Date(), expireSecondes });
  return `https://${hote}${chemin}?${q}`;
}

/** Noms (sans préfixe) des objets du bucket PRIVÉ sous `prefixe/`, [] en cas d'échec. */
export async function listerPriveR2(prefixe: string): Promise<string[]> {
  const r = await appelSigne('GET', bucketPrive(), '', { 'list-type': '2', prefix: `${prefixe}/`, 'max-keys': '200' });
  if (!r?.ok) return [];
  const xml = await r.text();
  return [...xml.matchAll(/<Key>([^<]+)<\/Key>/g)].map((m) => m[1].slice(prefixe.length + 1));
}
