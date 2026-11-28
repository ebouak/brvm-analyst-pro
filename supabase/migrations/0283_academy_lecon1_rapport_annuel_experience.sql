-- ════════════════════════════════════════════════════════════════════════
-- 0283_academy_lecon1_rapport_annuel_experience.sql
-- Leçon 1 du Niveau 2 « Lire un rapport annuel » : expérience premium dédiée.
-- Spec : docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md
-- ⚠️ À appliquer APRÈS déploiement du frontend : un schéma qui ignore
--    'rapport-annuel' refuserait le contenu du cours entier.
-- Seule la clé `experience` est ajoutée ; aucun texte ne change.
-- Retour arrière : content #- '{lessons,8,experience}'.
-- ════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_content jsonb;
BEGIN
  SELECT content INTO v_content
  FROM public.academy_courses
  WHERE slug = 'academy-niveau-2-fondamental'
  FOR UPDATE;

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'Cours academy-niveau-2-fondamental introuvable';
  END IF;

  IF (v_content->'lessons'->8->>'titre') IS DISTINCT FROM 'Leçon 1 — Lire un rapport annuel' THEN
    RAISE EXCEPTION 'Migration 0283 interrompue : leçon en position 8 inattendue (%)',
      v_content->'lessons'->8->>'titre';
  END IF;

  IF coalesce(v_content->'lessons'->8->>'experience', '') <> '' THEN
    RAISE EXCEPTION 'Migration 0283 interrompue : expérience déjà posée (%)',
      v_content->'lessons'->8->>'experience';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,8,experience}', '"rapport-annuel"'::jsonb)
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
