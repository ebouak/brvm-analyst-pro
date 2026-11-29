-- ============================================================================
-- 0290_contact_reponse_auto.sql
-- Réponse AUTOMATIQUE par IA aux messages du formulaire de contact (canal
-- email). Spec : docs/superpowers/specs/2026-11-29-contact-reponse-auto-design.md
--
-- Livrée en MODE OMBRE : le brouillon est rédigé et vérifié, jamais envoyé ;
-- l'exploitant reçoit le rapport sur Telegram. L'envoi réel ne s'active que
-- par une décision explicite (mode = 'actif').
--
-- 1. Le réglage. `feature_flags.acces` ne connaît que free/premium/pro/disabled :
--    on n'y encode PAS trois états. Colonne `mode` (off | ombre | actif) ;
--    `acces = 'disabled'` (kill switch de /admin/features) force « off ».
--    Ligne absente, mode illisible ou inconnu = off : jamais d'envoi par défaut.
--      Passer en actif : update public.feature_flags set mode = 'actif' where code = 'contact_reponse_auto';
--      Retour en ombre : update public.feature_flags set mode = 'ombre' where code = 'contact_reponse_auto';
--      Couper          : update public.feature_flags set mode = 'off'   where code = 'contact_reponse_auto';
--
-- 2. La trace sur le message : statut automatique, raison, instant de début.
--    RGPD : AUCUNE donnée personnelle nouvelle (ni texte, ni adresse) — un code
--    d'état et une raison technique. Même table, même RLS (service_role seul,
--    aucune policy), même rétention (12 mois après la dernière activité).
--    Le brouillon automatique réutilise la colonne `brouillon` existante.
--
-- Additive et rejouable.
-- Retour arrière :
--   delete from public.feature_flags where code = 'contact_reponse_auto';
--   alter table public.contact_messages drop column if exists auto_statut, drop column if exists auto_raison, drop column if exists auto_at;
--   alter table public.feature_flags drop column if exists mode;
-- ============================================================================

alter table public.feature_flags
  add column if not exists mode text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'feature_flags_mode_chk') then
    alter table public.feature_flags
      add constraint feature_flags_mode_chk check (mode is null or mode in ('off', 'ombre', 'actif'));
  end if;
end $$;

comment on column public.feature_flags.mode is
  'Réglage à trois états pour les fonctions qui ne se résument pas à free/premium/disabled (ex. contact_reponse_auto : off | ombre | actif). NULL = non utilisé. acces = disabled prime toujours.';

-- `on conflict do nothing` : jamais de réécriture d'un réglage déjà choisi.
insert into public.feature_flags (code, label, acces, mode, description) values
  ('contact_reponse_auto', 'Contact : réponse automatique par IA', 'premium', 'ombre',
   'Réponse IA aux messages du formulaire de contact (email). mode = ombre : rédige et vérifie sans jamais envoyer, rapport Telegram ; actif : envoie ; off, ou « disabled » ici : coupé. Se règle par la colonne mode (voir migration 0290).')
on conflict (code) do nothing;

alter table public.contact_messages
  add column if not exists auto_statut text,
  add column if not exists auto_raison text,
  add column if not exists auto_at     timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'contact_messages_auto_statut_chk') then
    alter table public.contact_messages
      add constraint contact_messages_auto_statut_chk
      check (auto_statut is null or auto_statut in ('en_cours', 'ombre', 'envoye', 'a_traiter'));
  end if;
end $$;

-- Plafond journalier (comptage par auto_at).
create index if not exists contact_messages_auto_at_idx
  on public.contact_messages (auto_at) where auto_at is not null;

comment on column public.contact_messages.auto_statut is
  'Réponse automatique : en_cours | ombre (brouillon rédigé, non envoyé) | envoye | a_traiter (une vérification a échoué : à traiter dans la console). NULL = jamais tentée.';
comment on column public.contact_messages.auto_raison is
  'Raison technique d''un a_traiter (code et libellé). Aucun contenu du message.';
comment on column public.contact_messages.auto_at is
  'Début de la tentative de réponse automatique (sert au plafond journalier).';
