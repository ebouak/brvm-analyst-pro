/**
 * Règles de purge du stockage Supabase. PUR, testé (purgeRegles.test.mjs).
 *
 * POURQUOI. Le 2026-12-05, le projet a été restreint (402 sur REST, Auth et
 * Storage) pour dépassement du stockage de fichiers (3,3 Go) et du trafic
 * sortant. L'essentiel était de l'archive que plus personne ne lit :
 *   - dossiers/<CODE>/<date>.pdf : le site, l'offre « dossier offert » et
 *     l'envoi hebdomadaire ne lisent QUE <CODE>/dernier.pdf (tous les PDF
 *     datés partent, quelle que soit leur date : SANS_FENETRE) ;
 *   - seance-video/seance/<date>.(mp4|jpg) : la landing ne montre que la vidéo
 *     désignée par derniere.json ;
 *   - brief-audio/<date>.mp3 : l'audio du brief du jour.
 *
 * Règle : on ne supprime QUE ce qui correspond à un motif daté connu ET dont
 * la date (lue dans le NOM, pas dans les métadonnées) est plus ancienne que
 * la fenêtre de conservation. Tout le reste est gardé : dernier.pdf,
 * derniere.json, marqueurs chaine/ et publication/ (verrous d'idempotence
 * de la publication, quelques octets), vidéos promo/.
 */

/** Motifs datés supprimables, par bucket. Le groupe 1 capture la date. */
export const MOTIFS = {
  dossiers: [/^[A-Z]{3,6}\/(\d{4}-\d{2}-\d{2})\.pdf$/],
  'seance-video': [/^seance\/(\d{4}-\d{2}-\d{2})(?:-paysage)?\.(?:mp4|jpg)$/],
  'brief-audio': [/^(\d{4}-\d{2}-\d{2})\.mp3$/],
};

export const BUCKETS = Object.keys(MOTIFS);

/** Date (AAAA-MM-JJ) d'un objet supprimable, ou null s'il doit être gardé. */
export function dateSupprimable(bucket, nom) {
  for (const m of MOTIFS[bucket] ?? []) {
    const r = m.exec(nom);
    if (r && !Number.isNaN(Date.parse(`${r[1]}T00:00:00Z`))) return r[1];
  }
  return null;
}

/** Date limite : tout objet daté STRICTEMENT avant elle est supprimé. */
export function dateLimite(maintenant, jours) {
  if (!Number.isInteger(jours) || jours < 3) {
    // Sous 3 jours, on toucherait la fenêtre de fraîcheur des dossiers
    // (envoi hebdomadaire, offre) et la vidéo de la dernière séance.
    throw new Error(`fenêtre de conservation invalide : ${jours} (minimum 3 jours)`);
  }
  const d = new Date(maintenant.getTime() - jours * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Buckets dont les archives datées partent SANS fenêtre de conservation.
 * dossiers : rien ne lit un PDF daté — l'envoi hebdomadaire, l'offre et le
 * site lisent <CODE>/dernier.pdf et jugent sa fraîcheur sur SON updated_at.
 * Garder les PDF datés coûtait ~1,2 Go pour une archive sans lecteur.
 */
export const SANS_FENETRE = new Set(['dossiers']);

/** Objets à supprimer parmi `objets` ({ nom, taille }) d'un bucket. */
export function aSupprimer(bucket, objets, limite) {
  return objets.filter((o) => {
    const d = dateSupprimable(bucket, o.nom);
    return d !== null && (SANS_FENETRE.has(bucket) || d < limite);
  });
}
