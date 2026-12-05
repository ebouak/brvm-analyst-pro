import MentionIA from '@/components/legal/MentionIA';
import { ChatInterface } from '@/components/assistant/ChatInterface';
import { SectionHeader, StatPill, PremiumPanel } from '@/components/ui/premium';

export const metadata = {
  title: 'Poser une question',
  description: 'Analyse technique et fondamentale des actions BRVM',
};

interface Props {
  searchParams: Promise<{ symbole?: string; q?: string }>;
}

export default async function AssistantPage({ searchParams }: Props) {
  const { symbole, q } = await searchParams;
  // Un code BRVM, rien d'autre : toute autre valeur est ignorée (audit 2026-12-05).
  const candidat = symbole?.toUpperCase();
  const sym = candidat && /^[A-Z0-9]{2,8}$/.test(candidat) ? candidat : undefined;

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          title={sym ? `Questions — ${sym}` : 'Poser une question'}
          subtitle="Posez vos questions sur le marché, une valeur ou votre portefeuille : les réponses s’appuient sur les données de la plateforme."
          actions={
            <div className="flex items-center gap-2">
              {/* Gratuit jusqu'à un seuil (feature_flags : assistant_ia = free, avec quota) : pas « Premium ». */}
              <StatPill tone="emerald">Gratuit, avec quota</StatPill>
              {sym && (
                <StatPill tone="sapphire">{sym}</StatPill>
              )}
            </div>
          }
        />
      </div>

      {/* Gold rule */}
      <div className="gold-rule" />

      {/* Chat container — double-bezel */}
      <div className="rounded-panel border p-1.5 border-gold/20 bg-gold/[0.03]">
        <div className="rounded-[calc(1.125rem-0.375rem)] bg-surface shadow-[inset_0_1px_1px_rgba(255,255,255,0.04)] overflow-hidden">
          <ChatInterface symbolePreselect={sym} questionPreset={q} />
        </div>
      </div>

      {/* Disclaimer */}
      <p className="text-xs text-faint text-center leading-relaxed">
        Cet outil est une aide à l&apos;analyse. Il ne constitue pas un conseil en investissement.
        Les informations produites sont dérivées des données de marché BRVM et ne garantissent pas les performances futures.
      </p>
      <MentionIA className="text-center" />
    </div>
  );
}
