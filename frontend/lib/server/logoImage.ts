import { getCloudflareContext } from '@opennextjs/cloudflare';

type Statiques = { fetch: (url: string) => Promise<Response> };

/**
 * Logo d'une valeur, sous une forme que `next/og` sait lire.
 *
 * Chez Cloudflare, le programme ne peut pas télécharger ses propres fichiers par
 * leur adresse publique : il recevait une page d'erreur et l'image sortait SANS
 * logo (constaté le 2027-01-02, statut 200 malgré tout). On lit donc le fichier
 * par la liaison `ASSETS` et on l'intègre. Ailleurs : l'adresse, comme avant.
 *
 * `null` = pas de logo utilisable : l'appelant affiche les initiales.
 */
export async function logoPourImage(chemin: string | undefined, origine: string, statiques?: Statiques): Promise<string | null> {
  // next/og ne lit que PNG et JPEG.
  if (!chemin || !/\.(png|jpe?g)$/i.test(chemin)) return null;
  if (process.env.HEBERGEUR !== 'cloudflare') return `${origine}${chemin}`;
  try {
    const source = statiques ?? (getCloudflareContext().env as { ASSETS?: Statiques }).ASSETS;
    const r = await source?.fetch(`https://assets.local${chemin}`);
    if (!r?.ok || !r.headers.get('content-type')?.startsWith('image/')) return null;
    const type = r.headers.get('content-type')!.split(';')[0];
    return `data:${type};base64,${Buffer.from(await r.arrayBuffer()).toString('base64')}`;
  } catch {
    return null;
  }
}
