-- ════════════════════════════════════════════════════════════════════════
-- 0284_academy_lecon2_per_experience.sql
-- Leçon 2 du Niveau 2 « Le PER : évaluer la cherté d'une action » :
-- expérience premium dédiée (modèle de la Leçon 1, migration 0283).
-- ⚠️ À appliquer APRÈS déploiement du frontend : un schéma qui ignore 'per'
--    refuserait le contenu du cours entier.
-- Seule la clé `experience` est ajoutée ; aucun texte ne change.
-- Retour arrière : content #- '{lessons,9,experience}'.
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

  IF (v_content->'lessons'->9->>'titre') IS DISTINCT FROM 'Leçon 2 — Le PER : évaluer la cherté d’une action' THEN
    RAISE EXCEPTION 'Migration 0284 interrompue : leçon en position 9 inattendue (%)',
      v_content->'lessons'->9->>'titre';
  END IF;

  IF coalesce(v_content->'lessons'->9->>'experience', '') <> '' THEN
    RAISE EXCEPTION 'Migration 0284 interrompue : expérience déjà posée (%)',
      v_content->'lessons'->9->>'experience';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,9,experience}', '"per"'::jsonb)
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
