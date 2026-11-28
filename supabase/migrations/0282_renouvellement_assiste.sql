-- 0282_renouvellement_assiste.sql
-- Renouvellement assisté (spec docs/superpowers/specs/2026-11-28-renouvellement-assiste-design.md).
--
-- WESTBOURSE n'a AUCUN prélèvement automatique (CGU) : un abonnement payant s'arrête seul
-- à l'échéance. Le « renouvellement assisté » est une OPTION que l'abonné active : à J-7, on
-- lui envoie un lien de paiement prêt pour sa formule. Rien n'est jamais prélevé sans lui.
-- L'arrêter suit un parcours court (détails, raison facultative, options, confirmation) ;
-- le bouton de confirmation est toujours visible : aucune obstruction.
--
-- RGPD : finalité = proposer le renouvellement et comprendre les départs ; base légale =
-- consentement (option décochée par défaut) et intérêt légitime pour la raison du départ.
-- Conservation : état tant que le compte existe (cascade auth.users) ; événements et
-- commentaires 12 mois (purge par le job `pass`). Export : /api/account/export.
-- RLS : lecture par le propriétaire seulement ; écritures par le serveur (service_role).

create table if not exists public.renouvellements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  actif boolean not null default false,
  -- Formule à renouveler (code de subscription_plans) : peut être inférieure à la formule en cours.
  formule text,
  -- Pause : aucun rappel tant que la date n'est pas passée ; puis un seul e-mail de reprise.
  pause_jusqu_au date,
  reprise_envoyee_le timestamptz,
  active_le timestamptz,
  modifie_le timestamptz not null default now()
);

create table if not exists public.renouvellement_evenements (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('active', 'desactive', 'pause', 'formule_inferieure')),
  raison text check (raison in ('prix', 'temps', 'fonctionnalites', 'donnees', 'pause_marche', 'autre')),
  commentaire text check (char_length(commentaire) <= 500),
  formule text,
  created_at timestamptz not null default now()
);

create index if not exists renouvellement_evenements_user_idx on public.renouvellement_evenements (user_id, created_at desc);
create index if not exists renouvellement_evenements_date_idx on public.renouvellement_evenements (created_at);

alter table public.renouvellements enable row level security;
alter table public.renouvellement_evenements enable row level security;

drop policy if exists renouvellements_lecture_proprietaire on public.renouvellements;
create policy renouvellements_lecture_proprietaire on public.renouvellements
  for select to authenticated using (user_id = auth.uid());

drop policy if exists renouvellement_evenements_lecture_proprietaire on public.renouvellement_evenements;
create policy renouvellement_evenements_lecture_proprietaire on public.renouvellement_evenements
  for select to authenticated using (user_id = auth.uid());

-- Aucune écriture par la clé publique ni par la session : le serveur écrit (service_role).
revoke insert, update, delete on public.renouvellements from anon, authenticated;
revoke insert, update, delete on public.renouvellement_evenements from anon, authenticated;
revoke all on public.renouvellements from anon;
revoke all on public.renouvellement_evenements from anon;
revoke all on sequence public.renouvellement_evenements_id_seq from anon, authenticated;
