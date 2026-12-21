-- 0295 — Forum : colonnes de modération, de tri et de réputation protégées.
-- Audit de sécurité du 2026-12-05 (rls:forum:owner-write-unrestricted-columns).
-- Les policies propriétaire de 0047/0077 ne contrôlent que la LIGNE, jamais les
-- colonnes : un auteur pouvait, par PostgREST avec sa session, mettre
-- last_activity_at en 2099 (tête de /forum), s'épingler, gonfler trending_score,
-- se donner is_verified et une reputation_score arbitraire.
-- Méthode de 0180 : un déclencheur BEFORE REMET les colonnes réservées quand
-- l'écriture vient d'anon/authenticated (pas d'erreur : l'application écrit
-- encore ces tables avec la session de l'utilisateur). service_role et les
-- fonctions SECURITY DEFINER (modération, réputation) ne sont pas touchés.

-- 1. Activité d'un sujet : tenue par la base à chaque réponse (la mise à jour
--    applicative n'aboutissait que si le répondant était l'auteur du sujet).
create or replace function public.forum_activite_sujet()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.forum_topics set last_activity_at = now() where id = new.topic_id;
  return new;
end; $$;
drop trigger if exists forum_posts_activite_sujet on public.forum_posts;
create trigger forum_posts_activite_sujet after insert on public.forum_posts
  for each row execute function public.forum_activite_sujet();

-- 2. forum_topics
create or replace function public.forum_topics_garde_colonnes()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.hidden := false; new.created_at := now(); new.last_activity_at := now();
  else
    new.hidden := old.hidden; new.created_at := old.created_at;
    new.last_activity_at := old.last_activity_at; new.author_id := old.author_id;
  end if;
  return new;
end; $$;
drop trigger if exists forum_topics_garde_colonnes on public.forum_topics;
create trigger forum_topics_garde_colonnes before insert or update on public.forum_topics
  for each row execute function public.forum_topics_garde_colonnes();

-- 3. forum_posts
create or replace function public.forum_posts_garde_colonnes()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.hidden := false; new.created_at := now();
    new.is_pinned := false; new.pinned_at := null; new.trending_score := 0;
  else
    new.hidden := old.hidden; new.created_at := old.created_at;
    new.is_pinned := old.is_pinned; new.pinned_at := old.pinned_at;
    new.trending_score := old.trending_score;
    new.topic_id := old.topic_id; new.author_id := old.author_id;
  end if;
  return new;
end; $$;
drop trigger if exists forum_posts_garde_colonnes on public.forum_posts;
create trigger forum_posts_garde_colonnes before insert or update on public.forum_posts
  for each row execute function public.forum_posts_garde_colonnes();

-- 4. author_profiles (réputation tenue par les déclencheurs SECURITY DEFINER de 0077)
create or replace function public.author_profiles_garde_colonnes()
returns trigger language plpgsql set search_path = '' as $$
begin
  if current_user not in ('anon', 'authenticated') then return new; end if;
  if tg_op = 'INSERT' then
    new.is_verified := false; new.reputation_score := 0;
  else
    new.is_verified := old.is_verified; new.reputation_score := old.reputation_score;
    new.user_id := old.user_id;
  end if;
  return new;
end; $$;
drop trigger if exists author_profiles_garde_colonnes on public.author_profiles;
create trigger author_profiles_garde_colonnes before insert or update on public.author_profiles
  for each row execute function public.author_profiles_garde_colonnes();

-- 5. Aucune exécution directe (discipline de 0093).
revoke execute on function public.forum_activite_sujet() from public, anon, authenticated;
revoke execute on function public.forum_topics_garde_colonnes() from public, anon, authenticated;
revoke execute on function public.forum_posts_garde_colonnes() from public, anon, authenticated;
revoke execute on function public.author_profiles_garde_colonnes() from public, anon, authenticated;
