import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

// Ancien domaine de prod → domaine officiel. Redirection 308 limitée à cet
// hôte EXACT (jamais *.vercel.app : les déploiements preview doivent rester
// accessibles sur leurs URLs Vercel).
const LEGACY_HOST = 'frontend-zeta-ten-22.vercel.app';
const CANONICAL_ORIGIN = 'https://www.westbourse.com';

export async function middleware(request: NextRequest) {
  const host = request.headers.get('host');
  if (host === LEGACY_HOST) {
    // Origine FIXÉE, puis seuls chemin et requête affectés : un chemin
    // « //hote/x » passé comme référence relative remplaçait l'hôte et
    // faisait de ce 308 une redirection ouverte (audit 2026-12-05).
    const url = new URL(CANONICAL_ORIGIN);
    url.pathname = request.nextUrl.pathname;
    url.search = request.nextUrl.search;
    return NextResponse.redirect(url, 308);
  }
  return await updateSession(request);
}

export const config = {
  // `mp4|webm` ajoutés le 2026-09-10. Sans eux, /landing-video.mp4 traversait
  // le middleware et repartait en 307 vers le mur d'authentification : le
  // <video> de ScreensShowcase recevait du HTML, et la section « La plateforme
  // en action » n'affichait qu'un cadre vide sur la landing PUBLIQUE.
  // L'affiche PNG passait, elle — d'où un défaut invisible au typecheck et
  // visible seulement à l'écran.
  // `vtt` ajouté le 2026-11-29 : sous-titres de la Visite guidée (public/academy/
  // visite-guidee/). Sans lui, un visiteur sans compte recevait un 307 vers /login
  // pour la piste <track> du lecteur, et la vidéo perdait ses sous-titres.
  // Aucun élargissement de surface exposée : tout `public/` est déjà servi
  // statiquement par Next, le middleware n'est pas ce qui le protège —
  // `_next/static` et les images en sont exclus pour la même raison.
  // `avif|ico|woff2?|css|map` ajoutés le 2026-11-18 (quota CPU Vercel) : fichiers
  // de public/ et polices, sans session à rafraîchir ni mur à franchir.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|mp4|webm|vtt|woff2?|css|map)$).*)'],
};
