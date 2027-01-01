import { paysValide } from '@/lib/crm/geo';

/**
 * Ce que l'HÉBERGEUR sait du visiteur : adresse, pays, version en ligne.
 *
 * Un en-tête n'est digne de confiance que si l'hébergeur l'ÉCRASE à l'entrée.
 * Vercel réécrit `x-forwarded-for` et `x-vercel-ip-country` ; Cloudflare réécrit
 * `cf-connecting-ip` et `cf-ipcountry`, mais AJOUTE l'adresse à la fin d'un
 * `x-forwarded-for` déjà envoyé : son premier élément vient alors du visiteur.
 * Le lire contournerait toutes les limites par adresse. Chaque hébergeur n'a
 * donc droit qu'à SES en-têtes (testé dans hebergeur.test.ts).
 *
 * `HEBERGEUR=cloudflare` est posé par wrangler.jsonc.
 */
type EnTetes = { get(nom: string): string | null };

const chezCloudflare = () => process.env.HEBERGEUR === 'cloudflare';
const chezVercel = () => Boolean(process.env.VERCEL);

export function ipVisiteur(h: EnTetes): string | null {
  if (chezCloudflare()) return h.get('cf-connecting-ip')?.trim() || null;
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip')?.trim() || null;
}

/** Code pays ISO, ou null si inconnu, Tor, ou hors d'un hébergeur de confiance. */
export function paysVisiteur(h: EnTetes): string | null {
  if (chezCloudflare()) return paysValide(h.get('cf-ipcountry'));
  if (chezVercel()) return paysValide(h.get('x-vercel-ip-country'));
  return null;
}

/** Commit en ligne. `COMMIT_CLOUDFLARE` est gravé au build (next.config.js). */
export function versionEnLigne(): string | undefined {
  return process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_CLOUDFLARE || undefined;
}
