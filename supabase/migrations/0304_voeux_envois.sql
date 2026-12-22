-- ══════════════════════════════════════════════════════════════════════════════
-- 0304_voeux_envois.sql
-- Cartes de vœux Noël 2026 / Nouvel An 2027 (route /api/cron/voeux,
-- workflow voeux.yml).
--
-- RGPD
--   Données : campagne, adresse e-mail normalisée, statut d'envoi, jeton
--     d'opposition (48 hex aléatoires), identifiant Resend, erreur technique,
--     horodatage.
--   Finalité : envoyer UNE carte de vœux par campagne et par adresse ; éviter
--     tout doublon ; rattacher le lien « Se désabonner » de la carte à
--     l'adresse (opposition enregistrée dans crm_oppositions).
--   Base légale : intérêt légitime (message de courtoisie aux clients et aux
--     abonnés, sans offre commerciale) ; opposition respectée avant l'envoi et
--     possible depuis chaque carte (lien + en-tête List-Unsubscribe).
--   Conservation : 60 jours (purge_rgpd_retention).
--   Droits : opposition (lien de la carte, /parametres/compte) ; journal
--     technique sans rectification utile ; purgé à 60 jours.
--   Accès : service_role seul (RLS sans policy).
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.voeux_envois (
  campagne          text        NOT NULL CHECK (campagne IN ('noel-2026', 'nouvel-an-2027')),
  email_norm        text        NOT NULL,
  statut            text        NOT NULL DEFAULT 'envoi' CHECK (statut IN ('envoi', 'envoye', 'echec')),
  jeton_opposition  text        NOT NULL UNIQUE CHECK (jeton_opposition ~ '^[a-f0-9]{48}$'),
  resend_id         text,
  erreur            text,
  cree_le           timestamptz NOT NULL DEFAULT now(),
  maj_le            timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campagne, email_norm)
);

COMMENT ON TABLE public.voeux_envois IS
  'Journal et verrou des cartes de vœux (0304) : une ligne par campagne et adresse, insérée AVANT l''envoi. ''envoi'' resté tel quel = issue incertaine, jamais renvoyée. Purgé à 60 jours.';

ALTER TABLE public.voeux_envois ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.voeux_envois FROM anon, authenticated;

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
  -- Cartes de vœux (0304) : 60 jours.
  delete from public.voeux_envois          where cree_le < now() - interval '60 days';
end;
$function$;

REVOKE EXECUTE ON FUNCTION public.purge_rgpd_retention() FROM public, anon, authenticated;

COMMIT;
