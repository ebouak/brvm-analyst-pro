-- ══════════════════════════════════════════════════════════════════════════════
-- 0299_academy_bilan_hebdo.sql
-- Bilan hebdomadaire WESTBOURSE Academy (route /api/cron/academy-bilan,
-- workflow academy-bilan.yml, le lundi 06:00 UTC).
--
-- RGPD
--   Données : identifiant utilisateur, semaine ISO rapportée, mode (simulation
--     / réel), statut d'envoi, nombre de leçons terminées, identifiant Resend,
--     jeton d'arrêt (48 hex aléatoires), message d'erreur technique, horodatage.
--     L'adresse e-mail n'est PAS stockée : elle est lue dans auth.users au
--     moment de l'envoi. Nouvelle colonne academy_progress.completed_at :
--     date à laquelle une leçon a été terminée (même finalité que la
--     progression existante).
--   Finalité : envoyer aux ACHETEURS de la formation complète
--     (academy:integrale), les semaines où ils ont terminé au moins une leçon,
--     un point de leurs leçons terminées et de leur avancement ; éviter les
--     doublons (une ligne par personne et par semaine).
--   Base légale : exécution du contrat (suivi d'une formation payée) et
--     intérêt légitime (rappel pédagogique, aucune offre commerciale).
--   Opposition : notification_prefs.academy_bilan (vrai par défaut),
--     décochable dans /parametres/alertes ou depuis chaque e-mail (lien d'arrêt
--     /academy/rappels/arret et désabonnement « un clic » RFC 8058). Une
--     opposition CRM (crm_oppositions) l'emporte aussi.
--   Conservation : 6 mois (purge_rgpd_retention) ; suppression du compte par
--     cascade (auth.users).
--   Droits : export (/api/account/export, sans jeton ni identifiant Resend),
--     suppression (cascade), rectification sans objet (journal d'envoi).
--   Accès : service_role seul (RLS sans policy).
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

-- ── 1. Préférence distincte des rappels J+5 ──────────────────────────────────
ALTER TABLE public.notification_prefs
  ADD COLUMN IF NOT EXISTS academy_bilan boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.notification_prefs.academy_bilan IS
  'Bilan hebdomadaire Academy par e-mail (route /api/cron/academy-bilan). Vrai par défaut, retirable depuis /parametres/alertes ou le lien d''arrêt de chaque bilan. Distinct de academy_relances.';

-- ── 2. Date de fin d'une leçon ───────────────────────────────────────────────
-- Posée par le déclencheur ci-dessous au SEUL passage completed false → true,
-- remise à NULL si completed repasse à false. Les lignes existantes restent
-- NULL : leur date de fin est inconnue, elles ne sont jamais comptées.
-- updated_at ne convient pas : un QCM, une note ou une migration de contenu
-- (décalage d'indices, 0258) le déplacent sans qu'aucune leçon soit terminée.
ALTER TABLE public.academy_progress
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

COMMENT ON COLUMN public.academy_progress.completed_at IS
  'Passage de completed à vrai (déclencheur academy_progress_completed_at, 0299). NULL = inconnu (lignes antérieures) ou leçon non terminée. Non modifiable par le client : le déclencheur l''écrase.';

CREATE INDEX IF NOT EXISTS idx_academy_progress_completed_at
  ON public.academy_progress (completed_at)
  WHERE completed_at IS NOT NULL;

CREATE OR REPLACE FUNCTION public.academy_progress_completed_at()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    -- Valeur fournie par le client ignorée : seule la base date une fin de leçon.
    new.completed_at := case when new.completed is true then now() else null end;
  elsif new.completed is distinct from true then
    new.completed_at := null;
  elsif old.completed is distinct from true then
    new.completed_at := now();
  else
    -- Déjà terminée : la date d'origine est conservée (y compris NULL = inconnue).
    new.completed_at := old.completed_at;
  end if;
  return new;
end;
$function$;

REVOKE EXECUTE ON FUNCTION public.academy_progress_completed_at() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS trg_academy_progress_completed_at ON public.academy_progress;
CREATE TRIGGER trg_academy_progress_completed_at
  BEFORE INSERT OR UPDATE ON public.academy_progress
  FOR EACH ROW EXECUTE FUNCTION public.academy_progress_completed_at();

-- ── 3. Journal des bilans ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.academy_bilans (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  -- Semaine ISO RAPPORTÉE (la semaine écoulée), pas celle de l'envoi.
  semaine     text NOT NULL CHECK (semaine ~ '^[0-9]{4}-W[0-9]{2}$'),
  mode        text NOT NULL CHECK (mode IN ('simulation', 'actif')),
  statut      text NOT NULL CHECK (statut IN ('simulation', 'envoi', 'envoye', 'echec')),
  jeton_arret text CHECK (jeton_arret IS NULL OR jeton_arret ~ '^[a-f0-9]{48}$'),
  resend_id   text,
  nb_lecons   smallint CHECK (nb_lecons IS NULL OR nb_lecons >= 0),
  erreur      text CHECK (erreur IS NULL OR char_length(erreur) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT academy_bilans_jeton_arret_key UNIQUE (jeton_arret),
  -- Une simulation ne porte que le statut simulation, un envoi réel jamais.
  CONSTRAINT academy_bilans_mode_statut CHECK ((mode = 'simulation') = (statut = 'simulation')),
  -- Aucun envoi réel sans moyen d'arrêter.
  CONSTRAINT academy_bilans_jeton_si_actif CHECK (mode = 'simulation' OR jeton_arret IS NOT NULL)
);

-- Pas de double envoi : un seul bilan réel non échoué par personne et par semaine.
-- Un `echec` (Resend a répondu non) n'empêche pas une reprise ; un `envoi`
-- (issue inconnue, « peut-être parti ») l'empêche.
CREATE UNIQUE INDEX IF NOT EXISTS academy_bilans_actif_uidx
  ON public.academy_bilans (user_id, semaine)
  WHERE mode = 'actif' AND statut <> 'echec';

CREATE UNIQUE INDEX IF NOT EXISTS academy_bilans_simulation_uidx
  ON public.academy_bilans (user_id, semaine, mode)
  WHERE mode = 'simulation';

CREATE INDEX IF NOT EXISTS idx_academy_bilans_user_date
  ON public.academy_bilans (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_academy_bilans_semaine
  ON public.academy_bilans (semaine);

ALTER TABLE public.academy_bilans ENABLE ROW LEVEL SECURITY;
-- Aucune policy : service_role uniquement.
REVOKE ALL ON public.academy_bilans FROM public, anon, authenticated;

-- ── 4. Rétention ─────────────────────────────────────────────────────────────
-- Définition reprise de 0273_securite_comptes.sql (dernière à la redéfinir),
-- plus la ligne academy_bilans.
CREATE OR REPLACE FUNCTION public.purge_rgpd_retention()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  delete from public.admin_audit_logs where created_at < now() - interval '12 months';
  delete from public.notifications_log  where created_at < now() - interval '12 months';
  delete from public.auth_events        where created_at < now() - interval '12 months';
  delete from public.whatsapp_conversations where created_at < now() - interval '90 days';
  delete from public.whatsapp_conversations where user_id is null and created_at < now() - interval '30 days';
  delete from public.whatsapp_pairing_codes where expires_at < now() - interval '1 day';
  delete from public.telegram_conversations where created_at < now() - interval '90 days';
  delete from public.telegram_pairing_codes where expires_at < now() - interval '1 day';
  delete from public.dossier_envois         where created_at < now() - interval '90 days';
  delete from public.formation_inscriptions i
   using public.formation_sessions s
   where s.id = i.session_id and s.debut_at < now() - interval '3 years';
  delete from public.payment_webhook_events where received_at < now() - interval '12 months';
  delete from public.contact_messages       where derniere_activite_at < now() - interval '12 months';
  delete from public.crm_signaux            where created_at < now() - interval '90 days';
  delete from public.crm_actions            where created_at < now() - interval '24 months';
  delete from public.academy_exam_sessions  where created_at < now() - interval '7 days';
  delete from public.recherche_societes_cache  where cree_le < now() - interval '24 hours';
  delete from public.recherche_societes_budget where jour < current_date - 30;
  delete from public.whatsapp_aiguillages      where created_at < now() - interval '90 days';
  delete from public.jev_budget                where jour < current_date - 30;
  -- Appels vocaux (0250) : la voix est passée chez un sous-traitant américain,
  -- la transcription ne vit que 30 jours ; les métadonnées 12 mois.
  update public.appels_vocaux
     set transcription = null, transcription_purgee_le = now(), maj_le = now()
   where transcription is not null and cree_le < now() - interval '30 days';
  delete from public.appels_vocaux          where cree_le < now() - interval '12 months';
  -- Compteur d'acquisition (0251) : agrégé, sans donnée personnelle, 24 mois.
  delete from public.acquisition_compteurs  where jour < current_date - interval '24 months';
  -- Relances de progression Academy (0271/0272) : 6 mois.
  delete from public.academy_reminder_logs  where created_at < now() - interval '6 months';
  -- Sécurité des comptes (0273) : 6 mois, décisions 12 mois.
  delete from public.securite_sessions     where derniere_vue < now() - interval '6 months';
  delete from public.securite_revocations  where created_at < now() - interval '6 months';
  delete from public.securite_signaux      where jour < current_date - interval '6 months';
  delete from public.securite_rapports     where jour < current_date - interval '6 months';
  delete from public.securite_decisions    where created_at < now() - interval '12 months';
  -- Bilan hebdomadaire Academy (0299) : 6 mois.
  delete from public.academy_bilans        where created_at < now() - interval '6 months';
end;
$function$;

REVOKE EXECUTE ON FUNCTION public.purge_rgpd_retention() FROM public, anon, authenticated;

COMMIT;
