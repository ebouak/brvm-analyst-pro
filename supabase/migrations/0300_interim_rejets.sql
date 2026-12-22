-- ══════════════════════════════════════════════════════════════════════════════
-- 0300_interim_rejets.sql
-- Mémoire des extractions de comptes intermédiaires REJETÉES par les
-- garde-fous (scraper/src/interim/, commande `interim`, cron interim.yml).
--
-- Constat du 2026-12-22 : un rejet n'était pas tracé (seule une extraction
-- écrite l'est, dans provenance_exercice). Les mêmes PDF étaient donc relus,
-- et payés au LLM, à chaque passage, pour le même rejet : 10 relectures sur
-- 11 candidats le 22/12 (NEIC ×5, STBC ×2, PALC, TTLC, STAC).
--
-- Une ligne = une publication rejetée sous une VERSION des contrôles
-- (VERSION_CONTROLES dans extraction.ts), pour une URL et un annuel de
-- référence donnés. Le job ne relit pas une publication déjà rejetée sous la
-- version courante, la même URL et le même annuel N-1 ; changer l'un des trois
-- la fait relire. `interim --relire` passe outre.
-- Seuls les rejets d'un lecteur PDF PRINCIPAL (Claude, Gemini) sont écrits :
-- un rejet de la chaîne de secours (texte → DeepSeek, OCR) peut venir d'une
-- lecture dégradée un soir de panne, il reste relu.
--
-- RGPD : aucune donnée personnelle (documents d'émetteurs cotés, motifs
-- techniques). Accès : service_role seul (RLS sans policy). Pas de purge
-- dédiée : la table suit la vie des publications (cascade) et reste petite
-- (une ligne par document rejeté et par version des contrôles).
-- ══════════════════════════════════════════════════════════════════════════════

BEGIN;

CREATE TABLE IF NOT EXISTS public.interim_rejets (
  publication_id    uuid        NOT NULL REFERENCES public.publications(id) ON DELETE CASCADE,
  version_controles text        NOT NULL,
  source_url        text        NOT NULL,
  -- Annuel N-1 (income_statements.revenu_total) lu au moment du rejet : s'il
  -- est corrigé ensuite, la borne d'ordre de grandeur peut changer d'avis et la
  -- publication est relue.
  ref_revenu_total  bigint,
  motifs            text[]      NOT NULL,
  extracteur        text,
  rejete_le         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (publication_id, version_controles)
);

COMMENT ON TABLE public.interim_rejets IS
  'Extractions de comptes intermédiaires rejetées par les garde-fous, par version des contrôles : évite de relire (et payer) le même PDF pour le même rejet. Écrite et lue par le scraper (service_role) seulement.';

ALTER TABLE public.interim_rejets ENABLE ROW LEVEL SECURITY;
-- Aucune policy : ni anon ni authenticated n'y ont accès.
REVOKE ALL ON public.interim_rejets FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.interim_rejets TO service_role;

COMMIT;
