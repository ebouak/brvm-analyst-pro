import Link from 'next/link';
import SignInClient from '../login/SignInClient';
import { LECON0 } from '@/lib/academy/lecon0';
import { getLoginMarket } from '../login/getLoginMarket';
import { LoginMarketBar } from '@/components/auth/LoginMarketBar';
import { fromSur } from '@/lib/auth/urlsAcces';
import { libellePage } from '@/lib/nav';
import { normaliserSrc } from '@/lib/acquisition/suivi';

export const revalidate = 300;

/** Adresse transmise par le champ de l'accueil : reprise seulement si elle a la forme d'une adresse. */
function emailSaisie(v: string | undefined): string | undefined {
  const e = (v ?? '').trim().slice(0, 254);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : undefined;
}

export default async function SignupPage(
  props: {
    searchParams: Promise<{ error?: string; next?: string; email?: string; src?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const market = await getLoginMarket();
  // Page protégée demandée : on le dit, avec son libellé s'il est connu.
  const demandee = fromSur(searchParams.next);
  const libelle = libellePage(demandee);
  // Source de campagne (affiche, délégué…) : transmise sans être affichée, comptée
  // une fois l'inscription réussie (agrégé, aucune donnée personnelle — lib/acquisition).
  const src = searchParams.src !== undefined ? normaliserSrc(searchParams.src) : undefined;
  return (
    <div className="relative min-h-screen">
      <LoginMarketBar asOf={market.asOf} ticks={market.ticks} candles={market.candles} />
      {searchParams.error && (
        <div className="fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-lg border border-down/40 bg-down/15 px-4 py-2 backdrop-blur-sm">
          <p className="text-xs text-down">{searchParams.error}</p>
        </div>
      )}
      {demandee && !searchParams.error && (
        <div className="fixed top-4 left-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 rounded-lg border border-border bg-surface/90 px-4 py-2 text-center backdrop-blur-sm">
          <p className="text-xs text-ivory">
            Connectez-vous pour accéder à cette page.{libelle ? ` Page demandée : ${libelle}.` : ''}
          </p>
        </div>
      )}
      <SignInClient subscribeNewsletter subtitle="Créez votre compte gratuit" next={searchParams.next} emailInitial={emailSaisie(searchParams.email)} src={src}
        apresFormulaire={
          <p className="text-xs text-white/50">
            Pas encore prêt ?{' '}
            <Link href={LECON0.chemin} className="underline text-white/70 transition-colors hover:text-white">
              Formation BRVM gratuite : leçon 0
            </Link>
            , sans compte ({LECON0.duree}).
          </p>
        }
      />
    </div>
  );
}
