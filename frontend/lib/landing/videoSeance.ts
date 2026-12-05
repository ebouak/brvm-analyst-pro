/**
 * Fiche de la dernière vidéo de séance, publiée par le worker `video/`.
 *
 * La source est un objet du bucket public `seance-video`, pas une table : la
 * vidéo n'existe qu'en tant que fichier, et lui adjoindre une table n'aurait
 * rien apporté de plus que ce JSON.
 *
 * Aucune donnée personnelle, lecture publique : pas de clé de service ici.
 */

import { urlPubliqueR2 } from '@/lib/server/r2';

export type VideoSeance = {
  /** Date de la séance couverte par la vidéo, ISO. Peut être antérieure à la
   *  dernière séance du site si le worker n'a pas encore tourné. */
  seance: string;
  date_fr: string;
  valeurs: number;
  hausses: number;
  baisses: number;
  stables: number;
  capitaux_fcfa: number;
  capitaux_estimes: boolean;
  composite: { valeur: number; variation_pct: number } | null;
  duree_s: number;
  /** Texte lu par la voix — sert de transcription accessible. */
  texte: string;
  url: string;
  affiche: string | null;
  /** Version 16:9 (habillage verre), rendue de la MÊME lecture que la
   *  verticale. Absente si son rendu a échoué : le site garde la verticale. */
  url_paysage?: string | null;
  affiche_paysage?: string | null;
};

const CHEMIN = 'storage/v1/object/public/seance-video/derniere.json';

/**
 * Renvoie `null` si aucune vidéo n'est publiée, ou si la fiche est incomplète.
 * Une section absente vaut mieux qu'un lecteur vide : la landing gère déjà ce
 * cas partout ailleurs.
 */
export async function getVideoSeance(): Promise<VideoSeance | null> {
  // R2 d'abord (depuis le 2026-12-05, video/publie.mjs y publie), Supabase en
  // repli pour une fiche antérieure à la bascule.
  const r2 = urlPubliqueR2('seance-video/derniere.json');
  if (r2) {
    const d = await lireFiche(r2);
    if (d) return d;
  }
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return base ? lireFiche(`${base}/${CHEMIN}`) : null;
}

async function lireFiche(url: string): Promise<VideoSeance | null> {
  try {
    const r = await fetch(url, {
      // Le fichier change une fois par séance ; cinq minutes suffisent.
      next: { revalidate: 300 },
      // Délai maximal (règle 12) : cette lecture se fait pendant le rendu de
      // l'accueil. Stockage lent → section masquée, page servie quand même.
      signal: AbortSignal.timeout(3_000),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as Partial<VideoSeance>;
    // Sans URL ni date il n'y a rien à montrer d'honnête.
    if (!d.url || !d.seance || !d.date_fr) return null;
    return d as VideoSeance;
  } catch {
    return null;
  }
}
