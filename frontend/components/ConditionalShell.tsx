'use client';

import { usePathname } from 'next/navigation';
import BarreDeCote from '@/components/layout/barre/BarreDeCote';
import BottomNav from '@/components/BottomNav';
import { sansBarre } from '@/lib/barreDeCote';
import Footer from '@/components/Footer';
import ContactNudge from '@/components/contact/ContactNudge';
import NewsletterNudge from '@/components/newsletter/NewsletterNudge';
import GeoCompte from '@/components/crm/GeoCompte';
import FilAriane, { FilArianeProvider } from '@/components/nav/FilAriane';
import AlertesEnDirect from '@/components/alertes/AlertesEnDirect';

/** Routes publiques (landing + auth) : sans encart ni fil applicatifs. */
const BARE_ROUTES = new Set<string>(['/', '/login', '/signup']);

/** Sections publiques SEO (PublicShell, qui pose leur fil et leur pied de page). */
const BARE_PREFIXES = [
  '/crm', // page publique d'opposition (visiteur anonyme, sans shell applicatif)
  '/offre', // dossier offert par jeton (visiteur anonyme, sans shell applicatif)
  '/societes',
  '/simulateur',
  '/simulateur-budget',
  '/brief',
  '/pricing',
  '/comparateur-sgi',
  '/fiscalite',
  '/rendement-reel',
  '/rendement-vrai',
  '/analyses',
  // Widgets embarquables : rendus nus dans des iframes tierces (ni sidebar,
  // ni footer, ni encart de contact) — cf. spec widgets §5.
  '/embed',
  '/debutant',
  // Plan SEO « formation bourse BRVM » (2026-12-04) : PublicShell.
  '/formation-bourse-brvm',
  '/lexique-bourse-brvm',
  '/investir-bourse',
  '/developers',
  '/qualite-donnees', // PublicShell : sans lui ici, sidebar + en-tête public en double
  '/operations-titres',
  '/nervosite', // PublicShell, comme /qualite-donnees
  '/formations/academy', // plein écran — l'Academy a sa propre UI (sidebar, nav)
  '/apercu', // apercu non indexe de la landing bis (meme code que /), hors auth
];

/** Pages légales : publiques, plein écran, AVEC footer. */
const LEGAL_PREFIXES = ['/mentions-legales', '/cgu', '/confidentialite'];

/** Routes publiques qui doivent afficher le footer global. PublicShell a son propre mini-footer — on evite le doublon. */
function showsFooter(pathname: string): boolean {
  if (pathname === '/login' || pathname === '/signup') return false;
  if (pathname.startsWith('/debutant')) return false;
  if (pathname.startsWith('/formations/academy')) return false;
  if (pathname.startsWith('/embed')) return false;
  if (pathname === '/') return true;
  // BARE_PREFIXES deja rendus dans PublicShell (qui a son footer) — pas de footer global ici.
  if (BARE_PREFIXES.some((p) => pathname.startsWith(p))) return false;
  return LEGAL_PREFIXES.some((p) => pathname.startsWith(p));
}

/** Lien d'évitement : premier élément focalisable de chaque page, avant la barre. */
function LienEvitement() {
  return (
    <a
      href="#contenu"
      className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-obsidian"
    >
      Aller au contenu
    </a>
  );
}

/**
 * Une seule navigation pour tout le site (lot 7, étape 2) : la barre de cote,
 * posée ICI une seule fois, sur les pages publiques comme dans l'application
 * (elle remplace la barre latérale, le tiroir mobile et l'ancien en-tête
 * public). Elle est absente des widgets `/embed/*`, de la console `/admin`, de
 * la connexion, des sorties d'impression et du lecteur de leçon de l'Academy
 * (`sansBarre`). Le contenu de l'application prend toute la largeur.
 *
 * La landing (`/`), les pages publiques et les pages légales restent sans fil
 * d'Ariane applicatif ni barre du bas ; le footer global s'affiche sur les
 * routes publiques (jamais dans l'app authentifiée, ni sur /login·/signup).
 */
export default function ConditionalShell({
  isPremium,
  isAdmin = false,
  connecte,
  children,
}: {
  isPremium: boolean;
  isAdmin?: boolean;
  /** Session connue du serveur : la barre est rendue d'emblée dans son état final. */
  connecte?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const barre = sansBarre(pathname) ? null : (
    <BarreDeCote connecteInitial={connecte} isPremium={isPremium} isAdmin={isAdmin} />
  );
  // Encart de contact : partout sauf authentification, console admin et Academy plein écran.
  const showNudge =
    pathname !== '/login' &&
    pathname !== '/signup' &&
    !pathname.startsWith('/admin') &&
    !pathname.startsWith('/crm') && // page d'opposition : aucun encart
    !pathname.startsWith('/offre') && // dossier offert : un seul choix, aucune distraction
    !pathname.startsWith('/embed') && // widget tiers : aucun chrome
    !pathname.startsWith('/formations/academy');
  // Invitation newsletter : uniquement sur les pages publiques (branche `bare`
  // ci-dessous), jamais sur l'authentification ni sur les pages légales —
  // demander une adresse au milieu d'une politique de confidentialité est le
  // pire endroit possible. Le composant se tait de lui-même pour les personnes
  // déjà connectées et tant que le bandeau cookies attend une réponse.
  const showNewsletter =
    pathname !== '/' && // la landing a son propre formulaire : pas de popup en plus
    pathname !== '/login' &&
    pathname !== '/signup' &&
    !pathname.startsWith('/crm') &&
    !pathname.startsWith('/offre') &&
    !pathname.startsWith('/embed') &&
    !LEGAL_PREFIXES.some((p) => pathname.startsWith(p));
  // /admin a sa propre console (layout dédié) → pas de shell applicatif ni footer.
  const bare =
    BARE_ROUTES.has(pathname) ||
    pathname.startsWith('/admin') ||
    BARE_PREFIXES.some((p) => pathname.startsWith(p)) ||
    LEGAL_PREFIXES.some((p) => pathname.startsWith(p));

  if (bare) {
    return (
      <>
        <GeoCompte />
        {/* Lien d'évitement : ces pages n'avaient AUCUN <main> ni raccourci
            clavier vers le contenu. Un visiteur au clavier ou au lecteur
            d'écran devait traverser l'en-tête à chaque chargement. */}
        <LienEvitement />
        {barre}
        <main id="contenu">{children}</main>
        {showsFooter(pathname) && <Footer />}
        {showNudge && <ContactNudge />}
        {showNewsletter && <NewsletterNudge />}
      </>
    );
  }

  return (
    <FilArianeProvider>
    <div className="min-h-screen">
      <GeoCompte />
      <LienEvitement />
      {barre}
      {/* pb-16 : réserve la hauteur de la barre du bas (56 px + safe-area), sous 1024 px. */}
      <main id="contenu" className="min-w-0 overflow-x-clip pb-16 lg:pb-0">
        {/* Fil d'Ariane tiré du registre, sur toute page de niveau 2 et plus. */}
        <FilAriane variante="app" />
        {children}
      </main>
      {barre && <BottomNav />}
      {showNudge && <ContactNudge />}
      {/* Vos alertes de prix, vues en direct dans la page (en séance, compte
          connecté, alerte de prix active ; sinon rien, aucune connexion). */}
      {connecte && <AlertesEnDirect />}
    </div>
    </FilArianeProvider>
  );
}
