-- 0297 — Forum : pas de récompense sur son propre message (audit 2026-12-06).
--
-- post_interactions accepte un INSERT du propriétaire de la ligne
-- (auth.uid() = user_id, 0077) sans regarder à QUI appartient le message.
-- Le déclencheur SECURITY DEFINER update_reputation_on_award (0077) crédite
-- alors l'auteur du message. Par PostgREST, un auteur pouvait donc se
-- récompenser lui-même (jusqu'à 3 badges par message) et se fabriquer une
-- réputation en multipliant les messages. La garde de colonnes de 0295 ne
-- l'empêche pas : le crédit passe par la fonction SECURITY DEFINER.
--
-- Garde au plus près de la donnée : un déclencheur BEFORE INSERT refuse toute
-- récompense dont l'émetteur est l'auteur du message, quel que soit le
-- chemin (route, PostgREST, service). Les « j'aime » ne sont pas concernés :
-- ils ne créditent rien.

create or replace function public.forum_refuser_auto_recompense()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.interaction_type = 'award' and exists (
    select 1 from public.forum_posts p
    where p.id = new.post_id and p.author_id = new.user_id
  ) then
    raise exception 'Impossible de récompenser son propre message.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists forum_refuser_auto_recompense on public.post_interactions;
create trigger forum_refuser_auto_recompense
  before insert on public.post_interactions
  for each row execute function public.forum_refuser_auto_recompense();

-- Fonctions de déclencheur : jamais appelables directement. `from public` ne
-- suffit pas (grants nominatifs de Supabase, voir CLAUDE.md §11 et 0093).
revoke execute on function public.forum_refuser_auto_recompense()         from public, anon, authenticated;
revoke execute on function public.update_reputation_on_award()            from public, anon, authenticated;
revoke execute on function public.decrement_reputation_on_award_remove()  from public, anon, authenticated;
