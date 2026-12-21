/**
 * Sélection des URL à notifier à IndexNow. PUR (testé : tests/indexnow.test.ts).
 *
 * Règle : on ne notifie que ce qui a CHANGÉ. Renvoyer chaque jour toutes les
 * pages d'un plan du site est ce que les moteurs considèrent comme un abus.
 * « Changé » = `<lastmod>` du plan du site dans la fenêtre (48 h par défaut,
 * pour un cron quotidien : un passage raté est rattrapé le lendemain, une page
 * est donc notifiée deux fois au plus). Une URL sans `<lastmod>` ou avec une
 * date illisible n'est envoyée qu'en mode `tout` (premier envoi, à la main).
 */

export interface EntreePlan {
  loc: string;
  /** null = absente ou illisible. */
  lastmod: Date | null;
}

/** Plafond d'une requête IndexNow. */
export const MAX_URL_PAR_ENVOI = 10_000;
export const FENETRE_HEURES = 48;

function decoderEntites(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/**
 * Lit les blocs `<url>` d'un plan du site (sitemap ou news-sitemap).
 * Un `<sitemapindex>` n'est pas suivi : nos deux plans sont des `<urlset>`.
 */
export function lirePlan(xml: string): EntreePlan[] {
  const entrees: EntreePlan[] = [];
  const blocs = xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
  for (const bloc of blocs) {
    const loc = bloc.match(/<loc>\s*([\s\S]*?)\s*<\/loc>/)?.[1];
    if (!loc) continue;
    const brut = bloc.match(/<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/)?.[1];
    // Un news-sitemap n'a pas de <lastmod> : sa date de publication en tient lieu.
    const pub = bloc.match(/<news:publication_date>\s*([\s\S]*?)\s*<\/news:publication_date>/)?.[1];
    const texte = brut ?? pub;
    const date = texte ? new Date(texte) : null;
    entrees.push({
      loc: decoderEntites(loc.trim()),
      lastmod: date && !Number.isNaN(date.getTime()) ? date : null,
    });
  }
  return entrees;
}

export interface OptionsSelection {
  hote: string;
  maintenant: Date;
  /** true = toutes les URL de l'hôte, dates ignorées (premier envoi). */
  tout?: boolean;
  fenetreHeures?: number;
}

export interface Selection {
  urls: string[];
  /** URL d'un autre hôte, écartées : IndexNow répondrait 422 pour tout le lot. */
  horsHote: number;
  /** Au-delà du plafond, non envoyées (signalées, jamais tronquées en silence). */
  auDelaDuPlafond: number;
}

export function selectionner(entrees: EntreePlan[], o: OptionsSelection): Selection {
  const fin = o.maintenant.getTime() + 3_600_000;
  const debut = o.maintenant.getTime() - (o.fenetreHeures ?? FENETRE_HEURES) * 3_600_000;
  const vues = new Set<string>();
  let horsHote = 0;
  for (const e of entrees) {
    let url: URL;
    try {
      url = new URL(e.loc);
    } catch {
      horsHote += 1;
      continue;
    }
    if (url.protocol !== 'https:' || url.host !== o.hote) {
      horsHote += 1;
      continue;
    }
    if (!o.tout) {
      if (!e.lastmod) continue;
      const t = e.lastmod.getTime();
      // Une date future (fuseau mal posé, saisie fautive) ne justifie pas un envoi chaque jour.
      if (t < debut || t > fin) continue;
    }
    vues.add(url.toString());
  }
  const toutes = [...vues];
  return {
    urls: toutes.slice(0, MAX_URL_PAR_ENVOI),
    horsHote,
    auDelaDuPlafond: Math.max(0, toutes.length - MAX_URL_PAR_ENVOI),
  };
}

/** Lecture d'une réponse IndexNow : seuls 200 et 202 valent acceptation. */
export function lireStatut(status: number): { ok: boolean; sens: string } {
  switch (status) {
    case 200:
      return { ok: true, sens: 'URL reçues' };
    case 202:
      return { ok: true, sens: 'URL reçues, clé en cours de vérification' };
    case 400:
      return { ok: false, sens: 'requête mal formée' };
    case 403:
      return { ok: false, sens: 'clé refusée (fichier de clé absent ou différent)' };
    case 422:
      return { ok: false, sens: "URL n'appartenant pas à l'hôte, ou clé incohérente" };
    case 429:
      return { ok: false, sens: "trop d'envois (le moteur y voit un abus possible)" };
    default:
      return { ok: false, sens: `réponse inattendue ${status}` };
  }
}
