// GET /api/account/export
// Renvoie l'intégralité des données personnelles de l'utilisateur en JSON
// (droit d'accès et de portabilité — cf. spec §11.2).
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { exporterRappelsVocaux } from '@/lib/voix/rgpd';

export async function GET() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const [
    profile,
    watchlists,
    items,
    positions,
    alerts,
    notifs,
    snapshots,
    backtests,
    push,
    ptAccounts,
    ptPositions,
    subscriptions,
    transactions,
    forumTopics,
    forumPosts,
    theses,
    notifPrefs,
    authEvents,
    academyProgress,
    academyNotes,
    academyExamAttempts,
    academyCertificates,
    whatsappConversations,
    whatsappPairingCodes,
    telegramConversations,
    telegramPairingCodes,
    dossierEnvois,
    formationInscriptions,
    emailsBienvenue,
    userEntitlements,
    monthlyReports,
    graphiqueDessins,
  ] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id),
    supabase.from('watchlists').select('*').eq('user_id', user.id),
    supabase
      .from('watchlist_items')
      .select('*, watchlists!inner(user_id)')
      .eq('watchlists.user_id', user.id),
    supabase.from('portfolios_positions').select('*').eq('user_id', user.id),
    supabase.from('alerts').select('*').eq('user_id', user.id),
    supabase.from('notifications_log').select('*').eq('user_id', user.id),
    supabase.from('report_snapshots').select('*').eq('user_id', user.id),
    supabase.from('backtest_runs').select('*').eq('user_id', user.id),
    supabase.from('push_subscriptions').select('*').eq('user_id', user.id),
    supabase.from('paper_trading_accounts').select('*').eq('user_id', user.id),
    supabase.from('paper_trading_positions').select('*').eq('user_id', user.id),
    supabase.from('subscriptions').select('*').eq('user_id', user.id),
    supabase.from('billing_transactions').select('*').eq('user_id', user.id),
    supabase.from('forum_topics').select('*').eq('author_id', user.id),
    supabase.from('forum_posts').select('*').eq('author_id', user.id),
    supabase.from('investment_theses').select('*').eq('user_id', user.id),
    supabase.from('notification_prefs').select('*').eq('user_id', user.id),
    supabase.from('auth_events').select('*').eq('user_id', user.id),
    supabase.from('academy_progress').select('*').eq('user_id', user.id),
    supabase.from('academy_notes').select('*').eq('user_id', user.id),
    supabase.from('academy_exam_attempts').select('*').eq('user_id', user.id),
    supabase.from('academy_certificates').select('*').eq('user_id', user.id),
    supabase.from('whatsapp_conversations').select('*').eq('user_id', user.id),
    supabase.from('whatsapp_pairing_codes').select('*').eq('user_id', user.id),
    supabase.from('telegram_conversations').select('*').eq('user_id', user.id),
    supabase.from('telegram_pairing_codes').select('*').eq('user_id', user.id),
    supabase.from('dossier_envois').select('*').eq('user_id', user.id),
    supabase.from('formation_inscriptions').select('*').eq('user_id', user.id),
    // Emails de bienvenue envoyés (migration 0145) — un par motif.
    supabase.from('emails_bienvenue').select('*').eq('user_id', user.id),
    // Accès achetés à l'unité via Chariow (migration 0146).
    supabase.from('user_entitlements').select('*').eq('user_id', user.id),
    // Relevés mensuels du portefeuille (migration 0233). Colonnes listées une à
    // une, et SANS `rendu_jeton_hash` / `rendu_jeton_expire` : ce sont des
    // secrets techniques d'impression, pas des données de la personne (leur
    // SELECT est d'ailleurs refusé au propriétaire).
    supabase
      .from('monthly_reports')
      .select('id, month, report_url, report_json, sent_at, created_at, updated_at')
      .eq('user_id', user.id),
    // Tracés du graphique avancé, par valeur (migration 0249).
    supabase.from('graphique_dessins').select('*').eq('user_id', user.id),
  ]);

  // Messages du formulaire de contact (migration 0158) : la table n'a aucune
  // policy, lecture service_role FILTRÉE sur l'adresse du compte. Seulement si
  // l'adresse est confirmée — sinon un compte créé avec l'adresse d'un tiers
  // exporterait ses messages.
  let contactMessages: unknown[] = [];
  if (user.email && user.email_confirmed_at) {
    const { data } = await getServiceClient()
      .from('contact_messages')
      .select('created_at, prenom, email, page, message, statut, reponse, repondu_at')
      .eq('email', user.email.trim().toLowerCase());
    contactMessages = data ?? [];
  }

  // Rappels vocaux (migration 0250) : numéro et consentement portés par les
  // messages de contact de l'adresse CONFIRMÉE, appels rattachés à ces
  // messages, opposition par empreinte. Lu à part et tolérant : sans la
  // migration, l'export reste complet pour le reste et le dit.
  const rappelsVocaux = await exporterRappelsVocaux(
    getServiceClient(),
    user.email && user.email_confirmed_at ? user.email.trim().toLowerCase() : null,
  );

  // CRM (migration 0172) : tables sans policy, lecture service_role FILTRÉE.
  // L'e-mail ne sert de clé que s'il est confirmé (même règle que contact_messages).
  // Deux requêtes plutôt qu'un `.or()` : une adresse peut légalement contenir
  // `,` ou des parenthèses, qui altéreraient le filtre PostgREST.
  // Jamais exportés : jeton d'opposition, auteur, erreur, resend_id, signaux_json.
  const sbCrm = getServiceClient();
  const emailCrm = user.email && user.email_confirmed_at ? user.email.trim().toLowerCase() : null;
  const colonnesCrm = 'id, type, canal, sujet, contenu, statut, created_at, bonus_code, bonus_at, decision, motif, echeance, livraison, livraison_at, sequence_cle';
  const crmSignaux =
    (await sbCrm.from('crm_signaux').select('type, page, jour, created_at').eq('user_id', user.id)).data ?? [];
  const actionsParCompte = (await sbCrm.from('crm_actions').select(colonnesCrm).eq('user_id', user.id)).data ?? [];
  const actionsParEmail = emailCrm
    ? (await sbCrm.from('crm_actions').select(colonnesCrm).eq('email_norm', emailCrm)).data ?? []
    : [];
  const crmActions = Array.from(
    new Map([...actionsParCompte, ...actionsParEmail].map((a) => [a.id, a])).values(),
  ).map(({ id: _id, ...reste }) => reste);
  const crmOpposition = emailCrm
    ? (await sbCrm.from('crm_oppositions').select('source, created_at').eq('email_norm', emailCrm)).data ?? []
    : [];

  // Rappels de progression Academy (0271/0272) : table sans policy, lecture
  // service_role FILTRÉE sur le compte. Jamais exportés : jeton d'arrêt, resend_id.
  const academyRappels =
    (
      await getServiceClient()
        .from('academy_reminder_logs')
        .select('course_slug, next_lesson_idx, remaining_lessons, mode, statut, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
    ).data ?? [];

  // Bilans hebdomadaires Academy (0299) : table sans policy, lecture service_role
  // FILTRÉE sur le compte. Jamais exportés : jeton d'arrêt, resend_id.
  const academyBilans =
    (
      await getServiceClient()
        .from('academy_bilans')
        .select('semaine, mode, statut, nb_lecons, created_at')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
    ).data ?? [];

  // Sécurité des comptes (0273) : tables sans policy, lecture service_role
  // FILTRÉE sur le compte. Les signaux et décisions vous concernant relèvent du
  // droit d'accès ; le motif interne d'une décision et son auteur n'en sont pas.
  const sbSec = getServiceClient();
  const [secSessions, secFermetures, secSignaux, secDecisions] = await Promise.all([
    sbSec.from('securite_sessions').select('user_agent, reseau, pays, premiere_vue, derniere_vue, fermee_at, fermee_par').eq('user_id', user.id).order('derniere_vue', { ascending: false }),
    sbSec.from('securite_revocations').select('user_agent, derniere_activite, motif, simulee, notifie, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
    sbSec.from('securite_signaux').select('jour, niveau, raisons').eq('user_id', user.id).order('jour', { ascending: false }),
    sbSec.from('securite_decisions').select('type, jusqu_au, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
  ]);

  // Lu à part : table de 0165 ; absente, la lecture renvoie une erreur et
  // l'export reste complet pour le reste.
  const whatsappLiaisons = await supabase.from('whatsapp_liaisons').select('chat_id, telephone, lie_le').eq('user_id', user.id);

  // Renouvellement assisté (0282) : état et raisons de départ, lus serveur, filtrés sur le compte.
  const [renouvellement, renouvellementEvenements] = await Promise.all([
    sbSec.from('renouvellements').select('actif, formule, pause_jusqu_au, reprise_envoyee_le, active_le, modifie_le').eq('user_id', user.id),
    sbSec.from('renouvellement_evenements').select('type, raison, commentaire, formule, created_at').eq('user_id', user.id).order('created_at', { ascending: false }),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    account: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
    },
    profile: profile.data ?? [],
    watchlists: watchlists.data ?? [],
    watchlist_items: items.data ?? [],
    portfolio_positions: positions.data ?? [],
    alerts: alerts.data ?? [],
    notifications_log: notifs.data ?? [],
    report_snapshots: snapshots.data ?? [],
    backtest_runs: backtests.data ?? [],
    push_subscriptions: push.data ?? [],
    paper_trading_accounts: ptAccounts.data ?? [],
    paper_trading_positions: ptPositions.data ?? [],
    subscriptions: subscriptions.data ?? [],
    billing_transactions: transactions.data ?? [],
    forum_topics: forumTopics.data ?? [],
    forum_posts: forumPosts.data ?? [],
    investment_theses: theses.data ?? [],
    notification_prefs: notifPrefs.data ?? [],
    // Journal de connexions (IP, appareil) — donnée personnelle : elle doit
    // figurer dans l'export au titre du droit d'accès.
    auth_events: authEvents.data ?? [],
    academy_progress: academyProgress.data ?? [],
    academy_notes: academyNotes.data ?? [],
    academy_exam_attempts: academyExamAttempts.data ?? [],
    academy_certificates: academyCertificates.data ?? [],
    // Agent conversationnel WhatsApp : contenu des messages échangés (donnée
    // perso, rétention 90 jours) et codes d'appairage du numéro.
    whatsapp_conversations: whatsappConversations.data ?? [],
    whatsapp_pairing_codes: whatsappPairingCodes.data ?? [],
    // WhatsApp liés au compte (migration 0165, au plus 2) : identifiant de
    // conversation, numéro quand WhatsApp le fournit, date de liaison.
    whatsapp_liaisons: whatsappLiaisons.data ?? [],
    // Même agent conversationnel, canal Telegram : contenu des messages
    // (donnée perso, rétention 90 jours) et codes d'appairage. Le chat_id
    // lui-même figure déjà dans notification_prefs ci-dessus.
    telegram_conversations: telegramConversations.data ?? [],
    telegram_pairing_codes: telegramPairingCodes.data ?? [],
    // Journal des envois hebdomadaires de dossiers (migration 0132) : quelles
    // valeurs ont été adressées, quand et par quel canal. Donnée personnelle
    // liée au compte, rétention 90 jours — elle relève du droit d'accès.
    dossier_envois: dossierEnvois.data ?? [],
    renouvellement: renouvellement.data ?? [],
    renouvellement_evenements: renouvellementEvenements.data ?? [],
    formation_inscriptions: formationInscriptions.data ?? [],
    emails_bienvenue: emailsBienvenue.data ?? [],
    user_entitlements: userEntitlements.data ?? [],
    // Relevés mensuels : contenu figé du relevé (valeur, lignes, dividendes) et dates de génération / d'envoi.
    monthly_reports: monthlyReports.data ?? [],
    // Tracés posés sur le graphique avancé (lignes, Fibonacci, annotations), par valeur.
    graphique_dessins: graphiqueDessins.data ?? [],
    // Messages envoyés via le formulaire de contact avec l'adresse du compte.
    contact_messages: contactMessages,
    // Rappels par l'assistant vocal : numéro laissé, consentement, appels et transcriptions (30 j).
    rappels_vocaux: rappelsVocaux,
    // CRM : intérêt pour l'offre, relances et notes vous concernant, opposition.
    crm_signaux: crmSignaux,
    crm_actions: crmActions,
    crm_opposition: crmOpposition,
    // Rappels de progression Academy envoyés (ou simulés) à votre adresse.
    academy_rappels: academyRappels,
    // Bilans hebdomadaires Academy envoyés (ou simulés) : semaine, statut, nombre de leçons.
    academy_bilans: academyBilans,
    // Sécurité des comptes : sessions observées, fermetures, signaux, décisions.
    securite: {
      sessions: secSessions.data ?? [],
      fermetures: secFermetures.data ?? [],
      signaux: secSignaux.data ?? [],
      decisions: secDecisions.data ?? [],
    },
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': `attachment; filename="brvm-analyst-export-${user.id}.json"`,
    },
  });
}
