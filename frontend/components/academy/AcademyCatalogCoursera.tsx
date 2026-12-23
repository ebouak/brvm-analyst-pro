'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Compass,
  Lock,
  PlayCircle,
  Search,
  Sparkles,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  OBJECTIFS_LEARNING,
  construireFiltresCapsules,
  filtrerCours,
  formatDuree,
  recommanderPourObjectif,
  type ActiviteCalendrier,
  type CapsuleFiltreId,
  type HubCourseEnriched,
  type ObjectifId,
} from '@/lib/academy/capsules';
import { NIVEAUX, NIVEAU_LABEL } from '@/lib/academy/types';
import { EMPTY_ACTIVITY_SNAPSHOT, evaluerMissions, type ResumeMissions } from '@/lib/academy/missions';
import { LECONS_OFFERTES, lienOffre, offreDuCours } from '@/lib/academy/leconsOffertes';
import { aUnAccesPayant, accesCoursGratuit, coursGratuitsPublics } from '@/lib/academy/coursGratuits';
import { Lecon0Carte, SimulateurSgiCarte } from './Lecon0Carte';
const MissionsPratiques = dynamic(() => import('./MissionsPratiques'), { ssr: false });
const QuizPlacement = dynamic(() => import('./QuizPlacement'), { ssr: false });
import VisiteGuidee, { ActionsVisite } from './VisiteGuidee';

type TabId = 'explorer' | 'en_cours' | 'missions' | 'termines' | 'certificats';

export interface CertificatEtat {
  id: string;
  niveau: string;
  display_name: string;
  consent_at: string;
  revoked: boolean;
}

interface Props {
  courses: HubCourseEnriched[];
  displayName: string | null;
  resumeTarget: { slug: string; lessonIdx: number } | null;
  calendrier: ActiviteCalendrier;
  certificats: CertificatEtat[];
  examensReussis: string[];
  missions?: ResumeMissions;
  complet: boolean;
  accessibleSlugs?: string[];
  isLoggedIn?: boolean;
}

const GOAL_KEY = 'wb_academy_goal';
const WEEKLY_KEY = 'wb_academy_weekly_goal';
const WEEKLY_OPTIONS = [2, 3, 5] as const;

const NIVEAU_VISUEL: Record<string, { badge: string; accent: string }> = {
  debutant: { badge: 'Niveau 1', accent: 'from-accent/20 via-elevated to-surface' },
  intermediaire: { badge: 'Niveau 2', accent: 'from-up/20 via-elevated to-surface' },
  avance: { badge: 'Niveau 3', accent: 'from-warn/20 via-elevated to-surface' },
  expert: { badge: 'Niveau 4', accent: 'from-purple/25 via-elevated to-surface' },
};

const DEFAULT_COVER_BY_SLUG: Record<string, string> = {
  'academy-niveau-2-fondamental': '/academy/cover-niveau-2-fondamental.svg',
  'academy-niveau-3-technique': '/academy/cover-niveau-3-technique.svg',
  'academy-niveau-4-expert': '/academy/cover-niveau-4-expert.svg',
};

function capsuleStyle(ton: 'up' | 'accent' | 'purple' | 'neutre'): string {
  if (ton === 'up') return 'bg-up/15 text-up border border-up/25';
  if (ton === 'accent') return 'bg-accent/15 text-accent-ink border border-accent/25';
  if (ton === 'purple') return 'bg-purple/15 text-purple border border-purple/25';
  return 'border border-border bg-elevated/60 text-muted';
}

/** Leçon offerte du Niveau 2 (cas Sonatel), mise en avant dans le bandeau d'essai. */
const OFFRE_NIVEAU_2 = offreDuCours('academy-niveau-2-fondamental');

export default function AcademyCatalogCoursera({
  courses,
  displayName,
  resumeTarget,
  calendrier,
  certificats,
  examensReussis,
  missions: missionsProp,
  complet,
  accessibleSlugs,
  isLoggedIn = true,
}: Props) {
  const missions = useMemo(
    () => missionsProp ?? evaluerMissions(EMPTY_ACTIVITY_SNAPSHOT),
    [missionsProp],
  );
  const [tab, setTab] = useState<TabId>('explorer');
  const [filtre, setFiltre] = useState<CapsuleFiltreId>('tous');
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [goal, setGoal] = useState<ObjectifId | null>(null);
  const [goalPickerOpen, setGoalPickerOpen] = useState(false);
  const [placementOpen, setPlacementOpen] = useState(false);
  const [weeklyGoal, setWeeklyGoal] = useState<number>(3);

  const accessSet = useMemo(
    () => new Set(accessibleSlugs ?? courses.map((c) => c.slug)),
    [accessibleSlugs, courses],
  );
  // Accès ACQUIS seulement : un cours gratuit est accessible à tout visiteur (cf. aUnAccesPayant).
  const hasAnyAccess = aUnAccesPayant(accessSet);
  // « Commencer ici » : compte connecté avec accès, qui n'a encore ouvert aucune
  // leçon. Calculé sur les données du serveur (pas de localStorage) : aucun
  // changement de mise en page après l'hydratation.
  const aucuneProgression = !courses.some((c) => c.progress.done > 0);

  // Ouvre le diagnostic « Trouver mon niveau » depuis la visite guidée (fin de
  // film, bandeaux) ou depuis un lien /formations/academy?diagnostic=1.
  const ouvrirDiagnostic = () => {
    setPlacementOpen(true);
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  };
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get('diagnostic') === '1') setPlacementOpen(true);
    } catch {
      // URL illisible : le diagnostic reste fermé.
    }
  }, []);

  useEffect(() => {
    try {
      const savedGoal = window.localStorage.getItem(GOAL_KEY) as ObjectifId | null;
      if (savedGoal && OBJECTIFS_LEARNING.some((o) => o.id === savedGoal)) {
        setGoal(savedGoal);
      } else {
        setGoalPickerOpen(true);
      }
      const savedWeekly = Number(window.localStorage.getItem(WEEKLY_KEY));
      if (WEEKLY_OPTIONS.includes(savedWeekly as 2 | 3 | 5)) {
        setWeeklyGoal(savedWeekly);
      }
    } catch {
      // localStorage indisponible : valeurs par défaut conservées.
    }
  }, []);

  const chooseGoal = (id: ObjectifId) => {
    setGoal(id);
    setGoalPickerOpen(false);
    try {
      window.localStorage.setItem(GOAL_KEY, id);
    } catch {
      // ignorer
    }
  };

  const cycleWeeklyGoal = () => {
    const next = WEEKLY_OPTIONS[(WEEKLY_OPTIONS.indexOf(weeklyGoal as 2 | 3 | 5) + 1) % WEEKLY_OPTIONS.length] ?? 3;
    setWeeklyGoal(next);
    try {
      window.localStorage.setItem(WEEKLY_KEY, String(next));
    } catch {
      // ignorer
    }
  };

  const filtres = useMemo(() => construireFiltresCapsules(courses), [courses]);
  const recommandes = useMemo(() => recommanderPourObjectif(courses, goal), [courses, goal]);

  const accessibleCourses = useMemo(
    () => courses.filter((c) => accessSet.has(c.slug)),
    [courses, accessSet],
  );
  const enCoursList = useMemo(() => filtrerCours(accessibleCourses, { tab: 'en_cours' }), [accessibleCourses]);
  const terminesList = useMemo(() => filtrerCours(accessibleCourses, { tab: 'termines' }), [accessibleCourses]);

  const visibleCourses = useMemo(() => {
    if (tab === 'certificats' || tab === 'missions') return [];
    const pool = tab === 'explorer' ? courses : accessibleCourses;
    const list = filtrerCours(pool, { tab, filtre, query });
    if (goal && tab === 'explorer' && filtre === 'tous' && !query.trim()) {
      return [...list].sort((a, b) => Number(recommandes.has(b.slug)) - Number(recommandes.has(a.slug)));
    }
    return list;
  }, [courses, accessibleCourses, tab, filtre, query, goal, recommandes]);

  const featuredResumeCourse = useMemo(() => {
    if (resumeTarget) {
      const found = accessibleCourses.find((c) => c.slug === resumeTarget.slug);
      if (found) return found;
    }
    return enCoursList[0] ?? null;
  }, [accessibleCourses, resumeTarget, enCoursList]);

  const totalStats = useMemo(
    () => ({
      courses: courses.length,
      lessons: courses.reduce((s, c) => s + c.lessonsCount, 0),
      sims: courses.reduce((s, c) => s + c.simulatorsCount, 0),
      quiz: courses.reduce((s, c) => s + c.quizCount, 0),
    }),
    [courses],
  );

  const initials = (displayName ?? 'WB')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const activeGoalObj = OBJECTIFS_LEARNING.find((o) => o.id === goal) ?? null;
  const certsActifs = certificats.filter((c) => !c.revoked);

  const displayedExplorer =
    tab === 'explorer' && !showAll && !query.trim() && visibleCourses.length > 6
      ? visibleCourses.slice(0, 6)
      : visibleCourses;

  return (
    <div className="space-y-8">
      {/* ── En-tête personnalisé + recherche + diagnostic ── */}
      <header className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/formations" className="text-sm text-muted transition-colors hover:text-ivory">
            ← Formations
          </Link>
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            <button
              type="button"
              onClick={() => setPlacementOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3.5 py-2 text-xs font-semibold text-accent-ink transition hover:bg-accent/20"
            >
              <Compass size={14} aria-hidden />
              <span>{placementOpen ? 'Fermer le diagnostic' : 'Trouver mon niveau · 2 min'}</span>
            </button>
            <div className="relative flex-1 sm:w-72">
              <Search
                aria-hidden
                size={16}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-faint"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (tab === 'certificats' || tab === 'missions') setTab('explorer');
                }}
                placeholder="Que souhaitez-vous apprendre ?"
                aria-label="Rechercher un cours ou un module"
                className="w-full rounded-full border border-border bg-surface py-2 pl-10 pr-9 text-sm text-ivory placeholder:text-faint transition focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Effacer la recherche"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-faint hover:text-ivory"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div
              aria-hidden
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-accent/30 bg-accent/15 font-display text-base font-semibold text-accent-ink"
            >
              {initials || 'WB'}
            </div>
            <div>
              <h1 className="font-display text-2xl font-medium tracking-tight text-ivory sm:text-3xl">
                {displayName ? `Bon retour, ${displayName}` : 'WestBourse Academy'}
              </h1>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <span>
                  {activeGoalObj ? (
                    <>
                      Objectif actif : <strong className="font-medium text-ivory">{activeGoalObj.titre}</strong>
                    </>
                  ) : (
                    'Cours interactifs BRVM avec données réelles de marché, simulateurs et certificats.'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setGoalPickerOpen((v) => !v)}
                  className="font-medium text-accent-ink hover:underline"
                >
                  {goalPickerOpen ? 'Fermer' : activeGoalObj ? 'Modifier l’objectif' : 'Définir mon objectif'}
                </button>
              </p>
            </div>
          </div>
        </div>

        {placementOpen && (
          <QuizPlacement onApplyGoal={chooseGoal} onClose={() => setPlacementOpen(false)} />
        )}

        {/* Bandeau intelligent : capsules d'objectif */}
        {goalPickerOpen && (
          <div className="rounded-2xl border border-border bg-surface/90 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-ivory">
                <Sparkles size={16} className="shrink-0 text-accent-ink" aria-hidden />
                <span>Quel est votre objectif principal à la BRVM ? Les cours correspondants seront mis en avant.</span>
              </div>
              {goal && (
                <button
                  type="button"
                  onClick={() => setGoalPickerOpen(false)}
                  aria-label="Masquer le sélecteur d'objectif"
                  className="text-faint hover:text-ivory"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {OBJECTIFS_LEARNING.map((o) => {
                const actif = goal === o.id;
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => chooseGoal(o.id)}
                    className={`rounded-xl border px-3.5 py-3 text-left transition ${
                      actif
                        ? 'border-accent bg-accent/10 text-ivory'
                        : 'border-border bg-bg/60 text-muted hover:border-border-strong hover:text-ivory'
                    }`}
                  >
                    <p className="text-sm font-semibold text-ivory">{o.titre}</p>
                    <p className="mt-1 text-xs leading-relaxed text-muted">{o.description}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* ── Onglets soulignés ── */}
      <nav aria-label="Vues de l'Academy" className="border-b border-border">
        <div className="-mb-px flex gap-6 overflow-x-auto" role="tablist">
          {(
            [
              ['explorer', 'Explorer', courses.length],
              ...(hasAnyAccess
                ? [
                    ['en_cours', 'En cours', enCoursList.length] as const,
                    ['termines', 'Terminés', terminesList.length] as const,
                  ]
                : []),
              ['missions', 'Missions pratiques', `${missions.done}/${missions.total}`],
              ['certificats', 'Certificats', certsActifs.length],
            ] as const
          ).map(([id, label, count]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`flex shrink-0 items-center gap-2 border-b-2 pb-3 pt-1 text-sm font-medium transition ${
                  active ? 'border-accent text-ivory' : 'border-transparent text-muted hover:text-ivory'
                }`}
              >
                <span>{label}</span>
                <span
                  className={`tabular rounded-full px-2 py-0.5 text-[11px] ${
                    active ? 'bg-accent/15 text-accent-ink' : 'bg-elevated text-faint'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ── Bandeau essai gratuit pour les visiteurs sans accès ── */}
      {!hasAnyAccess && tab === 'explorer' && !query.trim() && (
        <section className="grid gap-5 rounded-2xl border border-accent/35 bg-accent/[0.05] p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start">
          <div className="space-y-4">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-up/15 px-2.5 py-0.5 text-[11px] font-semibold text-up">
                Essai libre inclus
              </p>
              <h2 className="mt-2 font-display text-xl text-ivory">
                Découvrez la méthode gratuitement : vidéo d’ouverture, Leçon 1 et un cas réel
              </h2>
              <p className="mt-1 text-sm text-muted">
                Testez un cours complet avec graphiques réels BRVM, simulateur de variation et quiz interactif à 10 questions avant de débloquer les niveaux.
                Avec un compte gratuit, lisez aussi les vrais comptes 2025 de Sonatel (Niveau 2).
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/formations/academy/academy-niveau-1-initiation?lecon=1"
                className="rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:bg-gold-2"
              >
                Essayer la Leçon 1 gratuite →
              </Link>
              {OFFRE_NIVEAU_2 && (
                <Link
                  href={lienOffre(OFFRE_NIVEAU_2)}
                  className="rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-ivory transition hover:border-accent/40"
                >
                  Cas Sonatel (Niveau 2)
                </Link>
              )}
              <Link
                href="/formations/academy/lecon-0"
                className="rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-ivory transition hover:border-accent/40"
              >
                Leçon 0 gratuite (vidéo)
              </Link>
              <Link
                href="/formations/academy/simulateur-sgi"
                className="rounded-lg border border-border-strong bg-surface px-4 py-2.5 text-sm font-medium text-ivory transition hover:border-accent/40"
              >
                Guide Simulateur SGI
              </Link>
            </div>
          </div>
          <VisiteGuidee variante="bandeau" onTrouverNiveau={ouvrirDiagnostic} />
        </section>
      )}

      {/* ── « Commencer ici » : compte connecté, aucune progression. Disparaît à la première leçon ouverte. ── */}
      {isLoggedIn && hasAnyAccess && aucuneProgression && tab === 'explorer' && !query.trim() && (
        <section
          aria-labelledby="commencer-ici"
          className="grid gap-5 rounded-2xl border border-accent/35 bg-accent/[0.05] p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start"
        >
          <div className="space-y-4">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">
                Première visite
              </p>
              <h2 id="commencer-ici" className="mt-2 font-display text-xl text-ivory">
                Commencer ici
              </h2>
              <p className="mt-1 text-sm text-muted">
                Deux minutes pour voir comment la formation est organisée, puis la Leçon 0, gratuite, pour poser les bases.
                Le diagnostic vous indique le niveau qui vous convient.
              </p>
            </div>
            <ActionsVisite variante="bandeau" onTrouverNiveau={ouvrirDiagnostic} />
          </div>
          <VisiteGuidee variante="bandeau" onTrouverNiveau={ouvrirDiagnostic} />
        </section>
      )}

      {/* ── Section "Mon apprentissage" : Reprendre + Calendrier d'activité ── */}
      {hasAnyAccess && (tab === 'en_cours' || (tab === 'explorer' && featuredResumeCourse && !query.trim())) && (
        <section aria-label="Mon apprentissage" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          {featuredResumeCourse ? (
            <div className="flex flex-col justify-between rounded-2xl border border-border-strong bg-surface p-5 sm:p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">
                    <PlayCircle size={13} aria-hidden />
                    Reprendre où vous en étiez
                  </span>
                  {featuredResumeCourse.niveau && (
                    <span className="text-xs text-muted">
                      {NIVEAU_LABEL[featuredResumeCourse.niveau as keyof typeof NIVEAU_LABEL] ??
                        featuredResumeCourse.niveau}
                    </span>
                  )}
                </div>
                <h2 className="mt-3 font-display text-xl font-medium text-ivory">{featuredResumeCourse.titre}</h2>
                <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="tabular font-medium text-ivory">{featuredResumeCourse.progress.pct} % terminé</span>
                  <span aria-hidden>·</span>
                  <span className="tabular">
                    {featuredResumeCourse.progress.done} / {featuredResumeCourse.lessonsCount} leçons
                  </span>
                  {featuredResumeCourse.totalMinutes > 0 && (
                    <>
                      <span aria-hidden>·</span>
                      <span className="tabular">{formatDuree(featuredResumeCourse.totalMinutes)} au total</span>
                    </>
                  )}
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${featuredResumeCourse.progress.pct}%` }}
                  />
                </div>
              </div>

              {featuredResumeCourse.nextLessonTitle && (
                <div className="mt-5 flex flex-col justify-between gap-4 rounded-xl border border-border bg-sunken/70 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-faint">Prochaine leçon</p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-ivory">
                      {featuredResumeCourse.nextLessonTitle}
                    </p>
                    {featuredResumeCourse.nextLessonCapsules.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {featuredResumeCourse.nextLessonCapsules.slice(0, 4).map((cap, i) => (
                          <span
                            key={i}
                            className="rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] text-muted"
                          >
                            {cap.label}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <Link
                    href={`/formations/academy/${featuredResumeCourse.slug}?lecon=${featuredResumeCourse.progress.nextIdx + 1}`}
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-bg transition hover:bg-gold-2 active:scale-[0.98]"
                  >
                    <span>Reprendre</span>
                    <ChevronRight size={16} aria-hidden />
                  </Link>
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-6">
              <div>
                <h2 className="font-display text-lg text-ivory">Aucun cours en cours pour l’instant</h2>
                <p className="mt-1 text-sm text-muted">
                  Démarrez par la Leçon 0 vidéo ou ouvrez le Niveau 1 : votre progression, vos quiz et vos notes seront
                  sauvegardés automatiquement.
                </p>
              </div>
              <div className="mt-5 space-y-3">
                <Lecon0Carte />
                <SimulateurSgiCarte />
                <Link
                  href="/formations/academy/scenarios"
                  className="group flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-elevated/60 p-4 transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <div className="min-w-0">
                    <p className="font-display text-base font-semibold text-ivory transition-colors group-hover:text-accent-ink">
                      Scénarios BRVM à l’aveugle
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      4 vrais cas historiques sans le nom de la société : décidez, mesurez votre certitude, puis découvrez les faits.
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent-ink">
                    S’entraîner <ChevronRight size={14} aria-hidden />
                  </span>
                </Link>
              </div>
            </div>
          )}

          <CalendrierActiviteCard
            calendrier={calendrier}
            weeklyGoal={weeklyGoal}
            onCycleWeeklyGoal={cycleWeeklyGoal}
          />
        </section>
      )}

      {hasAnyAccess && tab === 'explorer' && !query.trim() && missions.nextMission && (
        <section
          aria-label="Prochaine mission pratique"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:px-5"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-up/15 px-2.5 py-0.5 text-[11px] font-semibold text-up">
                Apprendre → Pratiquer
              </span>
              <span className="tabular font-medium text-muted">
                {missions.done} / {missions.total} missions validées ({missions.pct} %)
              </span>
            </div>
            <p className="truncate text-sm font-semibold text-ivory">
              Prochaine action : {missions.nextMission.titre}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              href={missions.nextMission.href}
              className="rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-bg transition hover:bg-gold-2"
            >
              {missions.nextMission.cta} →
            </Link>
            <button
              type="button"
              onClick={() => setTab('missions')}
              className="rounded-lg border border-border bg-bg px-3.5 py-2 text-xs font-medium text-ivory hover:border-border-strong"
            >
              Voir les {missions.total} missions
            </button>
          </div>
        </section>
      )}

      {tab === 'missions' && (
        <section aria-label="Missions pratiques de l'Academy">
          <MissionsPratiques resume={missions} isLoggedIn={isLoggedIn} />
        </section>
      )}

      {/* ── ONGLET EXPLORER : Panneau Catalogue Coursera à capsules intelligentes ── */}
      {tab === 'explorer' && (
        <section
          aria-labelledby="h-catalogue-coursera"
          className="rounded-2xl border border-border bg-sunken/70 p-5 sm:p-7"
        >
          <div className="grid gap-7 lg:grid-cols-[240px_minmax(0,1fr)]">
            <aside className="flex flex-col justify-between gap-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-accent-ink">Programme structuré</p>
                <h2
                  id="h-catalogue-coursera"
                  className="mt-2 font-display text-2xl font-medium leading-tight text-ivory [text-wrap:balance]"
                >
                  Maîtriser la BRVM étape par étape
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  <span className="tabular font-medium text-ivory">{totalStats.courses} parcours</span> regroupant{' '}
                  <span className="tabular">{totalStats.lessons} leçons</span>,{' '}
                  <span className="tabular">{totalStats.sims} simulateurs</span> interactifs et{' '}
                  <span className="tabular">{totalStats.quiz} questions</span> de quiz sur données réelles de marché.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href="/formations/sessions"
                    className="inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline"
                  >
                    Sessions en direct <ChevronRight size={15} aria-hidden />
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Accès libre</p>
                <p className="mt-1 text-sm font-medium text-ivory">Cours gratuits d’initiation</p>
                <p className="mt-0.5 text-xs text-muted">Pour découvrir la méthode sans rien acheter.</p>
                <div className="mt-2.5 flex flex-col gap-1.5">
                  <Link
                    href="/formations/academy/lecon-0"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
                  >
                    Formation BRVM gratuite : leçon 0 →
                  </Link>
                  <Link
                    href="/formations/academy/simulateur-sgi"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-up hover:underline"
                  >
                    Guide Simulateur SGI (4 min 15) →
                  </Link>
                  {LECONS_OFFERTES.map((o) => (
                    <Link
                      key={o.slug}
                      href={lienOffre(o)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
                    >
                      {o.niveau}, {o.acces === 'public' ? 'Leçon 1 offerte' : 'cas Sonatel (compte gratuit)'} →
                    </Link>
                  ))}
                  {coursGratuitsPublics().map((c) => (
                    <Link
                      key={c.slug}
                      href={`/formations/academy/${c.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
                    >
                      Cours gratuit : {c.titre} →
                    </Link>
                  ))}
                </div>
              </div>
            </aside>

            <div className="min-w-0 space-y-5">
              {/* Barre de capsules filtrantes intelligentes */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1" role="group" aria-label="Filtrer par capsule">
                <SlidersHorizontal size={14} className="mr-1 shrink-0 text-faint" aria-hidden />
                {filtres.map((f) => {
                  const actif = filtre === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      aria-pressed={actif}
                      onClick={() => {
                        setFiltre(f.id);
                        setShowAll(false);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                        actif
                          ? 'bg-ivory text-bg font-semibold'
                          : 'border border-border bg-surface text-muted hover:border-border-strong hover:text-ivory'
                      }`}
                    >
                      <span>{f.label}</span>
                      <span className={`tabular text-[11px] ${actif ? 'opacity-75' : 'text-faint'}`}>{f.count}</span>
                    </button>
                  );
                })}
              </div>

              {displayedExplorer.length === 0 ? (
                <div className="rounded-xl border border-border bg-surface px-6 py-10 text-center">
                  <p className="text-sm font-medium text-ivory">Aucun cours ne correspond à cette sélection.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setFiltre('tous');
                      setQuery('');
                    }}
                    className="mt-3 rounded-lg border border-border px-3.5 py-1.5 text-xs font-medium text-accent-ink hover:border-accent/40"
                  >
                    Réinitialiser les filtres
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {displayedExplorer.map((course) => (
                      <CourseraCourseCard
                        key={course.slug}
                        course={course}
                        recommended={recommandes.has(course.slug)}
                        unlocked={accessSet.has(course.slug)}
                      />
                    ))}
                  </div>
                  {visibleCourses.length > 6 && !showAll && !query.trim() && (
                    <div>
                      <button
                        type="button"
                        onClick={() => setShowAll(true)}
                        className="rounded-lg border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-accent-ink transition hover:border-accent/50"
                      >
                        Afficher {visibleCourses.length - 6} autre(s)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── ONGLET EN COURS / TERMINÉS ── */}
      {(tab === 'en_cours' || tab === 'termines') && (
        <section className="space-y-4">
          {visibleCourses.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface px-6 py-10 text-center">
              <p className="text-sm font-medium text-ivory">
                {tab === 'termines'
                  ? 'Aucun parcours terminé à 100 % pour le moment.'
                  : 'Aucun parcours en cours pour le moment.'}
              </p>
              <button
                type="button"
                onClick={() => setTab('explorer')}
                className="mt-3 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg hover:bg-gold-2"
              >
                Explorer le catalogue →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleCourses.map((course) => (
                <CourseraCourseCard
                  key={course.slug}
                  course={course}
                  recommended={recommandes.has(course.slug)}
                  unlocked={accessSet.has(course.slug)}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── ONGLET CERTIFICATS ── */}
      {tab === 'certificats' && (
        <section aria-label="Examens et certificats par niveau" className="space-y-4">
          {!isLoggedIn && (
            <div className="rounded-2xl border border-border bg-surface p-5 text-sm text-muted">
              Chaque niveau certifiant se termine par un examen de 20 questions (seuil 70 %) donnant accès à un certificat
              public vérifiable et exportable sur LinkedIn.
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {NIVEAUX.map((niv) => {
              const c = courses.find((x) => x.niveau === niv && x.slug.startsWith('academy-niveau-'));
              const unlocked = c ? accessSet.has(c.slug) : false;
              const cert = certsActifs.find((x) => x.niveau === niv);
              const passed = examensReussis.includes(niv);
              const lessonsOk = unlocked && c ? c.progress.pct === 100 : false;
              return (
                <div
                  key={niv}
                  className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-accent-ink">
                        <Award size={14} aria-hidden />
                        {NIVEAU_LABEL[niv]}
                      </span>
                      {cert ? (
                        <span className="rounded-full bg-up/15 px-2.5 py-0.5 text-[11px] font-semibold text-up">
                          Certificat délivré
                        </span>
                      ) : passed ? (
                        <span className="rounded-full bg-accent/15 px-2.5 py-0.5 text-[11px] font-semibold text-accent-ink">
                          Examen réussi
                        </span>
                      ) : lessonsOk ? (
                        <span className="rounded-full bg-warn/15 px-2.5 py-0.5 text-[11px] font-semibold text-warn">
                          Prêt pour l’examen
                        </span>
                      ) : unlocked ? (
                        <span className="rounded-full bg-elevated px-2.5 py-0.5 text-[11px] text-faint">
                          En progression
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-elevated px-2.5 py-0.5 text-[11px] text-faint">
                          <Lock size={10} aria-hidden /> Aperçu
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 font-display text-lg text-ivory">
                      {c?.titre ?? `Parcours ${NIVEAU_LABEL[niv]}`}
                    </h3>
                    {c && unlocked && (
                      <div className="mt-3">
                        <div className="flex justify-between text-xs text-muted">
                          <span>Leçons validées</span>
                          <span className="tabular">
                            {c.progress.done} / {c.lessonsCount} ({c.progress.pct} %)
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border">
                          <div className="h-full rounded-full bg-accent" style={{ width: `${c.progress.pct}%` }} />
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-5 flex flex-wrap gap-2 pt-2">
                    {cert ? (
                      <Link
                        href={`/certificat/${cert.id}`}
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg hover:bg-gold-2"
                      >
                        Voir mon certificat →
                      </Link>
                    ) : passed ? (
                      <Link
                        href={`/formations/academy/certificat?niveau=${niv}`}
                        className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg hover:bg-gold-2"
                      >
                        Générer mon certificat →
                      </Link>
                    ) : lessonsOk ? (
                      <Link
                        href={`/formations/academy/examen/${niv}`}
                        className="rounded-lg border border-accent/40 bg-accent/10 px-4 py-2 text-xs font-semibold text-accent-ink hover:bg-accent/20"
                      >
                        Passer l’examen →
                      </Link>
                    ) : c && unlocked ? (
                      <Link
                        href={`/formations/academy/${c.slug}?lecon=${c.progress.nextIdx + 1}`}
                        className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-ivory hover:border-accent/40"
                      >
                        Continuer les leçons →
                      </Link>
                    ) : c ? (
                      <Link
                        href={`/formations/academy/${c.slug}`}
                        className="rounded-lg border border-border px-4 py-2 text-xs font-medium text-muted hover:text-ivory"
                      >
                        Voir le programme →
                      </Link>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {complet && (
        <Link
          href="/formations/academy/integrale"
          className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-4 transition hover:border-accent/30"
        >
          <div>
            <p className="text-sm font-semibold text-ivory">Édition intégrale · version classique</p>
            <p className="text-xs text-muted">Format de lecture continu regroupant les 4 niveaux.</p>
          </div>
          <span aria-hidden className="text-muted">→</span>
        </Link>
      )}
    </div>
  );
}

function CourseraCourseCard({
  course,
  recommended,
  unlocked,
}: {
  course: HubCourseEnriched;
  recommended: boolean;
  unlocked: boolean;
}) {
  const offre = unlocked ? null : offreDuCours(course.slug);
  const href = offre
    ? lienOffre(offre)
    : `/formations/academy/${course.slug}${
        unlocked && course.progress.done > 0 ? `?lecon=${course.progress.nextIdx + 1}` : ''
      }`;
  const visuel = course.niveau ? NIVEAU_VISUEL[course.niveau] : null;
  const coverSrc = course.cover ?? DEFAULT_COVER_BY_SLUG[course.slug] ?? null;
  const nivLabel = course.niveau ? NIVEAU_LABEL[course.niveau as keyof typeof NIVEAU_LABEL] ?? course.niveau : 'Parcours';

  const capsules: { id: string; label: string; ton: 'up' | 'accent' | 'purple' | 'neutre' }[] = [
    ...(offre ? [{ id: 'offre', label: offre.badge, ton: 'up' as const }] : []),
    ...(accesCoursGratuit(course.slug) ? [{ id: 'gratuit', label: 'Cours gratuit', ton: 'up' as const }] : []),
    ...(recommended ? [{ id: 'rec', label: 'Recommandé pour vous', ton: 'purple' as const }] : []),
    ...course.capsules,
  ].slice(0, 3);

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-surface transition hover:border-accent/50">
      <Link href={href} className="flex flex-1 flex-col">
        <div className="relative aspect-[16/9] w-full overflow-hidden bg-elevated">
          {coverSrc ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverSrc}
              alt=""
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div
              className={`flex h-full w-full flex-col justify-between bg-gradient-to-br p-4 ${
                visuel?.accent ?? 'from-accent/15 via-elevated to-surface'
              }`}
            >
              <span className="inline-flex w-fit items-center gap-1.5 rounded-md border border-border-strong bg-bg/70 px-2 py-0.5 text-[11px] font-semibold text-ivory">
                <Compass size={12} aria-hidden className="text-accent-ink" />
                {visuel?.badge ?? 'Atelier'}
              </span>
              <p className="line-clamp-2 font-display text-sm font-medium text-ivory/90">{course.titre}</p>
            </div>
          )}

          {unlocked && course.progress.done > 0 ? (
            <span
              className={`tabular absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur ${
                course.progress.pct >= 100 ? 'bg-up/90 text-bg' : 'border border-border bg-bg/85 text-ivory'
              }`}
            >
              {course.progress.pct >= 100 ? (
                <>
                  <Check size={12} strokeWidth={2.5} aria-hidden /> Terminé
                </>
              ) : (
                `${course.progress.pct} %`
              )}
            </span>
          ) : !unlocked ? (
            <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full border border-border bg-bg/85 px-2.5 py-0.5 text-[11px] font-medium text-ivory backdrop-blur">
              {offre ? (
                <span className="text-up">{offre.acces === 'compte' ? 'Offert avec un compte' : 'Essai libre'}</span>
              ) : (
                <>
                  <Lock size={11} aria-hidden /> Aperçu
                </>
              )}
            </span>
          ) : null}
        </div>

        <div className="flex flex-1 flex-col p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted">
            <span className="flex min-w-0 items-center gap-2">
              <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-border bg-elevated text-[10px] font-bold text-accent-ink">
                WB
              </span>
              <span className="truncate font-medium">WESTBOURSE Academy</span>
            </span>
            <span className="shrink-0 text-[11px] text-faint">
              {course.format === 'parcours' ? 'Parcours' : 'Atelier'}
            </span>
          </div>

          <h3 className="mt-2 line-clamp-2 font-display text-base font-semibold leading-snug text-ivory transition-colors group-hover:text-accent-ink">
            {course.titre}
          </h3>

          {course.resume && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted">{course.resume}</p>}

          <p className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-faint">
            <span>{nivLabel}</span>
            <span aria-hidden>·</span>
            <span className="tabular">{course.lessonsCount} leçons</span>
            {course.totalMinutes > 0 && (
              <>
                <span aria-hidden>·</span>
                <span className="tabular inline-flex items-center gap-1">
                  <Clock size={11} aria-hidden />
                  {formatDuree(course.totalMinutes)}
                </span>
              </>
            )}
          </p>

          {capsules.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {capsules.map((cap) => (
                <span
                  key={cap.id}
                  className={`rounded-md px-2 py-0.5 text-[11px] font-medium leading-tight ${capsuleStyle(cap.ton)}`}
                >
                  {cap.label}
                </span>
              ))}
            </div>
          )}

          <div className="mt-auto pt-4">
            {unlocked && (
              <div className="h-1 w-full overflow-hidden rounded-full bg-border">
                <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${course.progress.pct}%` }} />
              </div>
            )}
            <div className="mt-2.5 flex items-center justify-between text-xs">
              <span className="font-semibold text-accent-ink">
                {!unlocked
                  ? offre
                    ? offre.cta
                    : 'Voir le programme →'
                  : course.progress.pct === 0
                    ? 'Commencer le cours →'
                    : course.progress.pct >= 100
                      ? 'Revoir le cours →'
                      : 'Reprendre →'}
              </span>
              {course.modulesCount > 1 && (
                <span className="tabular inline-flex items-center gap-1 text-faint">
                  <BookOpen size={11} aria-hidden />
                  {course.modulesCount} modules
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>

      {unlocked && course.niveau && course.progress.pct === 100 && course.slug.startsWith('academy-niveau-') && (
        <div className="border-t border-border/60 bg-elevated/30 px-4 py-2.5">
          <Link
            href={`/formations/academy/examen/${course.niveau}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent-ink hover:underline"
          >
            Passer l’examen de certification →
          </Link>
        </div>
      )}
    </article>
  );
}

function CalendrierActiviteCard({
  calendrier,
  weeklyGoal,
  onCycleWeeklyGoal,
}: {
  calendrier: ActiviteCalendrier;
  weeklyGoal: number;
  onCycleWeeklyGoal: () => void;
}) {
  const actifsSet = new Set(calendrier.joursActifs);
  const blanks = Array.from({ length: calendrier.premierJourSemaine });
  const days = Array.from({ length: calendrier.nbJours }, (_, i) => i + 1);

  return (
    <aside className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-sm font-semibold capitalize text-ivory">
            <Calendar size={15} className="text-accent-ink" aria-hidden />
            {calendrier.moisLabel}
          </p>
          <button
            type="button"
            onClick={onCycleWeeklyGoal}
            title="Cliquer pour ajuster votre objectif hebdomadaire"
            className="tabular rounded-full border border-border bg-elevated/70 px-2.5 py-0.5 text-[11px] font-medium text-muted hover:border-accent/40 hover:text-ivory"
          >
            Semaine : {calendrier.leconsSemaine}/{weeklyGoal}
          </button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-faint">
          {['lu', 'ma', 'me', 'je', 've', 'sa', 'di'].map((d) => (
            <span key={d} className="py-1 font-medium">
              {d}
            </span>
          ))}
          {blanks.map((_, i) => (
            <span key={`b-${i}`} aria-hidden />
          ))}
          {days.map((day) => {
            const active = actifsSet.has(day);
            const today = day === calendrier.jourCourant;
            return (
              <span
                key={day}
                className={`tabular mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                  active
                    ? 'bg-accent font-semibold text-bg'
                    : today
                      ? 'border border-accent font-semibold text-accent-ink'
                      : 'text-muted'
                }`}
              >
                {day}
              </span>
            );
          })}
        </div>
      </div>

      <p className="mt-3 border-t border-border/60 pt-2.5 text-xs text-muted">
        {calendrier.leconsAujourdhui > 0 ? (
          <>
            <strong className="text-up">✓ {calendrier.leconsAujourdhui}</strong> leçon
            {calendrier.leconsAujourdhui > 1 ? 's' : ''} validée{calendrier.leconsAujourdhui > 1 ? 's' : ''} aujourd’hui.
          </>
        ) : (
          'Validez une leçon aujourd’hui pour allumer la case du jour.'
        )}
      </p>
    </aside>
  );
}
