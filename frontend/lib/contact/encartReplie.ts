/**
 * Pages où l'encart « Salut, on se parle ? » s'annonce, sur téléphone, par un
 * petit bouton au lieu de s'ouvrir seul. Sur `/formations`, le lecteur collant
 * occupe déjà le haut de l'écran : la carte ouverte cachait tout le texte lu.
 *
 * Seul l'affichage sous 640 px est concerné (classes `sm:` dans ContactNudge) ;
 * au-delà, la carte s'ouvre comme partout.
 */
const PAGES_REPLIEES = new Set(['/formations']);

export function encartReplieSurMobile(pathname: string | null): boolean {
  if (!pathname) return false;
  return PAGES_REPLIEES.has(pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname);
}
