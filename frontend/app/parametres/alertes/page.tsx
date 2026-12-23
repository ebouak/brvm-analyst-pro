import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { SectionHeader } from '@/components/ui/premium';
import { AlertsManager, type UserAlert } from './AlertsManager';
import WhatsAppPrefs from '@/components/settings/WhatsAppPrefs';
import RecontactPrefs from '@/components/settings/RecontactPrefs';
import TelegramPrefs from '@/components/settings/TelegramPrefs';
import DossiersPrefs from '@/components/settings/DossiersPrefs';
import RelevePrefs from '@/components/settings/RelevePrefs';
import BriefPrefs from '@/components/settings/BriefPrefs';
import RecapPrefs from '@/components/settings/RecapPrefs';
import AcademyRelancesPrefs from '@/components/settings/AcademyRelancesPrefs';
import PortfolioDigestPrefs from '@/components/settings/PortfolioDigestPrefs';
import { canAccess } from '@/lib/server/featureAccess';
import { AccessGate } from '@/components/premium/AccessGate';
import { limiteAlertesCourante } from '@/lib/server/alertesLimite';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mes alertes' };

export default async function AlertesPage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Niveau requis LU EN BASE (feature_flags, editable dans /admin/features).
  // La page ne decide rien : elle demande.
  // Les CANAUX (WhatsApp, Telegram, brief) restent visibles pour tout compte
  // connecté : lier WhatsApp ouvre l'essai gratuit de l'assistant (lot D). Seuls
  // les alertes personnalisées et les dossiers dépendent de ce niveau d'accès.
  const gate = await canAccess('alertes');
  // Gratuit : une alerte de prix (quota du drapeau). La page s'ouvre, avec sa limite.
  const { limite } = await limiteAlertesCourante();
  const ouvert = gate.allowed || (limite ?? 0) > 0;

  const [{ data: alerts }, { data: instruments }] = ouvert ? await Promise.all([
    supabase
      .from('alerts')
      .select('id, code, type, seuil, actif, declenchee_le, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('brvm_instruments')
      .select('code, designation')
      .eq('type', 'action')
      .order('code'),
  ]) : [{ data: [] }, { data: [] }];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <SectionHeader
        title="Mes alertes"
        subtitle="Soyez notifié dès qu'un titre franchit un seuil de prix, change de signal ou approche d'un détachement de dividende."
      />
      <WhatsAppPrefs userId={user.id} />
      <RecontactPrefs userId={user.id} />

      {/* Telegram : meme role, canal different. La section se masque
          d elle-meme tant que la migration 0129 n est pas appliquee. */}
      <TelegramPrefs userId={user.id} />

      {/* Dossiers valeur du samedi. Placé APRÈS Telegram : la case Telegram de
          cette section reste inerte tant que la conversation n'est pas
          appairée, et l'appairage se fait juste au-dessus. Se masque d'elle-
          même tant que la migration 0132 n'est pas appliquée. */}
      <BriefPrefs userId={user.id} />

      <RecapPrefs userId={user.id} />

      {/* Brief portefeuille quotidien (0306) : se masque tant que la migration
          n'est pas appliquée. */}
      <PortfolioDigestPrefs userId={user.id} />

      {/* Rappels de progression Academy (0272) : cible du lien « Mes préférences »
          de ces e-mails. Se masque tant que la migration n'est pas appliquée. */}
      <AcademyRelancesPrefs userId={user.id} />

      {gate.allowed && <DossiersPrefs userId={user.id} />}

      {/* Relevé mensuel du portefeuille (0233) : même condition que les dossiers.
          Se masque de lui-même tant que la migration n'est pas appliquée. */}
      {gate.allowed && <RelevePrefs userId={user.id} />}
      {ouvert ? (
        <AlertsManager
          alerts={(alerts ?? []) as UserAlert[]}
          instruments={(instruments ?? []) as { code: string; designation: string | null }[]}
          limite={gate.allowed ? null : limite}
        />
      ) : (
        <AccessGate
          required={gate.required === 'free' ? 'premium' : gate.required}
          feature="Les alertes personnalisées"
          hint="Soyez prévenu par email et WhatsApp quand un cours franchit votre seuil."
        />
      )}
    </div>
  );
}
