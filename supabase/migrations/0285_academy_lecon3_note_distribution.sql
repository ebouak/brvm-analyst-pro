-- ════════════════════════════════════════════════════════════════════════
-- 0285_academy_lecon3_note_distribution.sql
-- Leçon 3 du Niveau 2 « P/B, ROE et rendement » : la note du tableau du cas
-- Sonatel (section d'index 3) précise la base du « taux de distribution ».
-- Le dividende est voté sur le résultat SOCIAL de Sonatel SA, absent du
-- communiqué ; le taux affiché rapporte le dividende total au résultat
-- consolidé part du groupe : convention d'analyste, dite comme telle.
-- Aucun chiffre ne change ; seule la note est complétée (choix de l'exploitant,
-- 2026-11-28). Indépendante de l'activation de l'expérience (0286).
-- Retour arrière : remettre la note d'origine (texte exact de la garde
-- ci-dessous) avec jsonb_set sur '{lessons,10,sections,3,tableau,note}'.
-- ════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_content jsonb;
  v_ancienne text := 'Dividende de l’exercice 2025, par action nouvelle (après le fractionnement du 26 octobre 2026). Source : communiqué Sonatel du 16 février 2026 ; cours de clôture BRVM du 20 novembre 2026.';
  v_ajout text := ' Le taux de distribution rapporte le dividende total (dividende par action × nombre d’actions) au résultat consolidé part du groupe : c’est une convention d’analyste. Le dividende est voté sur le résultat social de Sonatel SA, qui ne figure pas dans ce communiqué, et les actions propres, qui ne touchent pas de dividende, n’en sont pas déduites.';
BEGIN
  SELECT content INTO v_content
  FROM public.academy_courses
  WHERE slug = 'academy-niveau-2-fondamental'
  FOR UPDATE;

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'Cours academy-niveau-2-fondamental introuvable';
  END IF;

  IF (v_content->'lessons'->10->>'titre') IS DISTINCT FROM 'Leçon 3 — P/B, ROE et rendement : les ratios complémentaires' THEN
    RAISE EXCEPTION 'Migration 0285 interrompue : leçon en position 10 inattendue (%)',
      v_content->'lessons'->10->>'titre';
  END IF;

  IF (v_content->'lessons'->10->'sections'->3->'tableau'->>'note') IS DISTINCT FROM v_ancienne THEN
    RAISE EXCEPTION 'Migration 0285 interrompue : note du tableau inattendue (déjà complétée ou modifiée)';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,10,sections,3,tableau,note}', to_jsonb(v_ancienne || v_ajout))
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
