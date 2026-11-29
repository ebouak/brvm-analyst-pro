import { SectionHeader, EmptyStatePremium } from '@/components/ui/premium';
import type { AccessDecision } from '@/lib/server/featureAccess';

/**
 * Page refusée par canAccess : même rendu que le screener (pause si la fonction
 * est suspendue, sinon invitation à passer au plan exigé). Rien du contenu n'est
 * calculé ni envoyé quand l'accès est refusé.
 */
export default function VerrouPremium({ gate, titre, description }: { gate: AccessDecision; titre: string; description: string }) {
  const plan = gate.required === 'pro' ? 'Platinium' : 'Premium';
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8">
      <SectionHeader title={titre} subtitle={description} />
      <div className="mt-10">
        {gate.required === 'disabled' ? (
          <EmptyStatePremium icon="⏸" title={`${titre} temporairement indisponible`} hint="Cette fonctionnalité est momentanément suspendue. Elle sera rétablie sous peu." />
        ) : (
          <EmptyStatePremium icon="✦" title={`${titre} : réservé au plan ${plan}`} hint={description} action={{ href: '/account/plan', label: `Passer à ${plan}` }} />
        )}
      </div>
    </div>
  );
}
