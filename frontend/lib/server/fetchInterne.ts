import { getCloudflareContext } from '@opennextjs/cloudflare';

/**
 * Appel d'une route du site PAR le site (image d'un article, récap, pulse).
 *
 * Chez Cloudflare, un programme qui appelle sa propre adresse publique n'est pas
 * sûr de s'atteindre : selon le rattachement du domaine, la requête part vers
 * l'origine ou est refusée. La liaison `WORKER_SELF_REFERENCE` (wrangler.jsonc)
 * l'atteint toujours, sans sortir sur Internet. Ailleurs : `fetch` ordinaire.
 */
export async function fetchInterne(url: string, init?: RequestInit): Promise<Response> {
  if (process.env.HEBERGEUR !== 'cloudflare') return fetch(url, init);
  const liaison = (getCloudflareContext().env as { WORKER_SELF_REFERENCE?: { fetch: typeof fetch } }).WORKER_SELF_REFERENCE;
  if (!liaison) throw new Error('liaison WORKER_SELF_REFERENCE absente (wrangler.jsonc)');
  return liaison.fetch(url, init);
}
