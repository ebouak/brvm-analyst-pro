/**
 * « Visite guidée » de la formation WESTBOURSE — 1 min 58, voix off française.
 *
 * UN SEUL FILM, PLUSIEURS POINTS D'ENTRÉE : /formations (en-tête), le catalogue
 * de l'Academy (bandeau d'essai ou « Commencer ici »), et des liens de contexte
 * qui l'ouvrent AU BON CHAPITRE (page d'une leçon → « lecon », intro d'examen →
 * « examen »). Tous lisent ce module : une seule source pour l'URL, les
 * chapitres et la transcription.
 *
 * Chemins VERSIONNÉS : un nouveau rendu du film = un nouveau dossier (v2), on ne
 * réécrit jamais le fichier existant (cache navigateur, pages déjà indexées).
 * Changer VERSION, déposer les médias dans le nouveau dossier, ajuster les
 * chapitres et la transcription ci-dessous, puis régénérer public/…/sous-titres.vtt.
 *
 * Les sources du film (scènes, voix, SRT) vivent HORS du dépôt :
 * C:\Users\adego\films\academy-maison-eclatee. Le dépôt ne porte que le résultat
 * (URLs du bucket public academy-lecon0 + le fichier de sous-titres).
 *
 * Vidéo et affiche : stockage Supabase (bucket public). Sous-titres : fichier de
 * public/, donc de MÊME ORIGINE — une piste <track> exige l'origine du document
 * ou du CORS, que le bucket ne sert pas. Aucun lecteur tiers : la promesse
 * « aucun traceur » tient.
 *
 * Construit comme lecon0.ts : URL absolue sur media.westbourse.com (R2).
 */

export const VERSION = 'v1';

// Hébergé sur Cloudflare R2 depuis le 2026-12-05 (bucket public, media.westbourse.com) :
// le projet Supabase avait été restreint pour dépassement du stockage et du trafic.
const BASE = 'https://media.westbourse.com';
const DOSSIER = `${BASE}/academy-lecon0/visite-guidee/${VERSION}`;

/** Durée du film final, en secondes (1 min 58). */
export const DUREE = 118;

export const VISITE_GUIDEE = {
  titre: 'Visite guidée',
  sousTitre: 'Comment la formation est organisée, en vraies images du site.',
  video: `${DOSSIER}/visite-guidee.mp4`,
  affiche: `${DOSSIER}/affiche.jpg`,
  vtt: `/academy/visite-guidee/${VERSION}/sous-titres.vtt`,
  duree: DUREE,
  dureeLibelle: '1 min 58',
} as const;

export type CleChapitre =
  | 'formations'
  | 'acces-libre'
  | 'parcours'
  | 'niveaux'
  | 'lecon'
  | 'video'
  | 'cours'
  | 'simulateurs'
  | 'plateforme'
  | 'quiz'
  | 'examen'
  | 'commencer';

export interface Chapitre {
  cle: CleChapitre;
  /** Début, en secondes dans le film final. */
  t: number;
  titre: string;
}

/** Triés par début croissant, tous avant la fin du film (vérifié par les tests). */
export const CHAPITRES: readonly Chapitre[] = [
  { cle: 'formations', t: 7.5, titre: 'La page Formations' },
  { cle: 'acces-libre', t: 14.3, titre: 'L’accès libre' },
  { cle: 'parcours', t: 23.9, titre: 'Trois parcours' },
  { cle: 'niveaux', t: 33.4, titre: 'Quatre niveaux' },
  { cle: 'lecon', t: 41.8, titre: 'Une leçon' },
  { cle: 'video', t: 52.3, titre: 'La vidéo de la leçon' },
  { cle: 'cours', t: 58.2, titre: 'Le cours' },
  { cle: 'simulateurs', t: 64.5, titre: 'Les simulateurs' },
  { cle: 'plateforme', t: 74.9, titre: 'La plateforme en direct' },
  { cle: 'quiz', t: 83.7, titre: 'Quiz et flashcards' },
  { cle: 'examen', t: 88.9, titre: 'Examen et certificats' },
  { cle: 'commencer', t: 99.3, titre: 'Par où commencer' },
];

/**
 * Texte de la voix off, ligne à ligne (sources : vo/lignes.json du film). La
 * ligne « Nous allons apprendre… » est celle de la vidéo de leçon montrée à
 * l'écran, prononcée par le présentateur après v06.
 * Indexable, et seul accès au contenu pour qui ne peut pas écouter.
 */
export const TRANSCRIPTION: string[] = [
  'Voici la formation WestBourse, pièce par pièce. Tout part d’une page : Formations.',
  'D’abord, l’accès libre, sans compte : la Leçon 0 en vidéo, et un simulateur pour comparer les SGI.',
  'Puis trois parcours : l’Academy à votre rythme, les sessions avec formateur, et les modules vidéo interactifs.',
  'L’Academy compte quatre niveaux, de débutant à expert, et suit votre progression.',
  'Chaque leçon a la même forme : le sommaire à gauche, la leçon au centre, vos notes et outils à droite.',
  'Ici, elle s’ouvre sur une vidéo.',
  'Nous allons apprendre à lire un rapport annuel.',
  'Le cours se lit en entier, en mode présentation, ou sur une fiche mémo.',
  'Puis on pratique : vous changez un chiffre, chaque ratio se recalcule, ici sur les vrais comptes de Sonatel.',
  'Un lien ouvre ensuite la vraie fiche Sonatel sur la plateforme, avec les données de marché à jour.',
  'Pour retenir : des quiz corrigés, et des flashcards.',
  'En fin de niveau, un examen de vingt questions ; à soixante-dix pour cent, un certificat vérifiable en ligne.',
  'Commencez par la Leçon 0 : elle est gratuite.',
];

/** Secondes → « m:ss » (65 → « 1:05 »). Entrées négatives ou non finies → « 0:00 ». */
export function formatTemps(secondes: number): string {
  const s = Number.isFinite(secondes) && secondes > 0 ? Math.floor(secondes) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Début d'un chapitre ; clé inconnue → 0 (le film se lit alors depuis le début). */
export function chapitre(cle: string): number {
  return CHAPITRES.find((c) => c.cle === cle)?.t ?? 0;
}

/** Chapitre en cours à l'instant `t` ; `null` avant le premier chapitre. */
export function chapitreCourant(t: number): Chapitre | null {
  let courant: Chapitre | null = null;
  for (const c of CHAPITRES) {
    if (c.t <= t) courant = c;
    else break;
  }
  return courant;
}
