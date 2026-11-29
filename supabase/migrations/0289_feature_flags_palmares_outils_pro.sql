-- 0289 — Palmarès et Outils Pro déclarés Premium (décision de l'exploitant, 2026-11-29).
-- Le menu les marquait Premium mais aucune page ne vérifiait l'accès. Les pages
-- appellent désormais canAccess('palmares') / canAccess('outils_pro') ; ces lignes
-- les rendent pilotables dans /admin/features. Sans elles, le défaut « non
-- déclaré » vaut déjà premium : la migration ne relâche aucun accès.
-- Retour arrière : delete from public.feature_flags where code in ('palmares', 'outils_pro');
insert into public.feature_flags (code, label, acces, description) values
  ('palmares', 'Palmarès', 'premium', 'Classement des valeurs par critère (/premium/classements).'),
  ('outils_pro', 'Outils Pro', 'premium', 'Hub Outils Pro et ses outils : anomalies, corrélations, classes d''actifs (/premium/outils, /premium/anomalies, /premium/correlations, /premium/comparateur).')
on conflict (code) do nothing;
