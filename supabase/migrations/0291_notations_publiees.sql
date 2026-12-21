-- ============================================================================
-- 0291_notations_publiees.sql
-- Notations LUES dans les notices officielles de la BRVM (PDF déjà rangés dans
-- `publications` par le scraper BDFIN). Une ligne par fichier de notice.
--
-- POURQUOI. La notation affichée (`brvm_instruments.notation_json`) venait de
-- RichBourse, qui refuse les robots depuis le 2026-11-06 ; l'ingestion, jamais
-- planifiée, s'était arrêtée le 2026-06-07. Les notices officielles étaient en
-- base, mais personne ne lisait la note qu'elles contiennent. Le contrôle de
-- cohérence comparait alors un mois de notation à une date de MISE EN LIGNE
-- (faux positifs SPHC, NSBC, BOAS…). Cette table garde, par notice, ce qui a
-- été lu : la note ET la date comparable (début de validité Bloomfield, date
-- de l'acte GCR), et la raison quand la lecture a échoué — jamais deviné.
--
-- Clé : `source_url` (le fichier). BDFIN relistait parfois LE MÊME fichier sous
-- une date plus récente (ORAC, CIEC, SDCC le 2026-04-17) : une seule ligne par
-- fichier, la date de publication la plus ancienne étant gardée.
--
-- Données publiques (notices officielles, déjà affichées sur le site) :
-- lecture ouverte, écriture service_role seule. Aucune donnée personnelle.
-- Rejouable. Retour arrière : drop table public.notations_publiees;
-- ============================================================================

create table if not exists public.notations_publiees (
  source_url          text primary key,
  code                text not null,
  date_publication    date not null,
  libelle             text,
  statut              text not null check (statut in ('lue', 'erreur')),
  erreur              text,
  agence              text check (agence is null or agence in ('Bloomfield', 'GCR')),
  date_reference      date,
  debut_validite      date,
  fin_validite        date,
  date_acte           date,
  note_lt             text,
  note_lt_precedente  text,
  note_ct             text,
  perspective         text,
  version_lecteur     integer not null default 1,
  lue_le              timestamptz not null default now(),
  constraint notations_publiees_lue_complete check (
    statut = 'erreur' or (agence is not null and date_reference is not null and note_lt is not null)
  )
);

create index if not exists notations_publiees_code_ref_idx
  on public.notations_publiees (code, date_reference desc);

comment on table public.notations_publiees is
  'Notations lues dans les notices officielles BRVM (une ligne par fichier). Source de brvm_instruments.notation_json depuis 2026-11-30 (scraper notations:officielles).';
comment on column public.notations_publiees.date_reference is
  'Date comparable à notation_json.date_notation : début de validité (Bloomfield) ou date de l''acte (GCR). Comparée au MOIS.';

alter table public.notations_publiees enable row level security;

drop policy if exists notations_publiees_lecture on public.notations_publiees;
create policy notations_publiees_lecture on public.notations_publiees
  for select to anon, authenticated using (true);

revoke insert, update, delete on public.notations_publiees from public, anon, authenticated;
grant select on public.notations_publiees to anon, authenticated;
