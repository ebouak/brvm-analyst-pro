import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, GraduationCap } from 'lucide-react';
import OffresNiveaux from '@/components/billing/OffresNiveaux';
import { accesAcademy } from '@/lib/server/academyAccess';
import { listFormations, type FormationCard } from '@/lib/formations/server';
import { listPublishedCourses, type AcademyCourseCard } from '@/lib/academy/server';
import { listerSessionsAVenir, type SessionPublique } from '@/lib/formations/sessions';
import { listCourses, type VideoCourseCard } from '@/lib/video/server';
import { NIVEAUX } from '@/lib/academy/types';
import { PASS_THRESHOLD } from '@/lib/academy/exam';
import { LECON0 } from '@/lib/academy/lecon0';
import { LeconsGratuites } from '@/components/academy/LeconsGratuites';
import { canAccess } from '@/lib/server/featureAccess';
import type { Metadata } from 'next';
import { AccessGate } from '@/components/premium/AccessGate';
import { urlFormules } from '@/lib/auth/urlsAcces';
import VisiteGuidee, { LIEN_DIAGNOSTIC } from '@/components/academy/VisiteGuidee';
import { jsonLdScript } from '@/lib/jsonLd';
import { TRANSCRIPTION, VISITE_GUIDEE } from '@/lib/academy/visiteGuidee';
import ParcoursDefilant from '@/components/formations/parcours/ParcoursDefilant';

export const metadata: Metadata = {
  title: 'Formations et conférences',
  description:
    'Parcours WESTBOURSE Academy, cours vidéo et conférences en direct pour apprendre à investir à la BRVM : des bases jusqu’à l’analyse fondamentale et technique.',
  alternates: { canonical: '/formations' },
  openGraph: {
    type: 'website',
    url: '/formations',
    siteName: 'WESTBOURSE',
    locale: 'fr_FR',
    title: 'Formations et conférences | WESTBOURSE',
    description:
      'Parcours WESTBOURSE Academy, cours vidéo et conférences en direct pour apprendre à investir à la BRVM.',
  },
};
// Garde par utilisateur (plan Platinium) : rendu dynamique.
export const dynamic = 'force-dynamic';

const TYPE_LABEL: Record<string, string> = { cours: 'Cours', conference: 'Conférence', webinaire: 'Webinaire' };
const NIVEAU_LABEL: Record<string, string> = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé' };
const NIVEAU_COURSE: Record<string, string> = { debutant: 'Débutant', intermediaire: 'Intermédiaire', avance: 'Avancé', expert: 'Expert' };

// Clé de niveau tolérante (casse, accents) : sert à l'affichage et au tri seulement.
const cleNiveau = (n: string | null) =>
  (n ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();
const libelleNiveau = (n: string, table: Record<string, string>) => table[cleNiveau(n)] ?? n;
const rangNiveau = (n: string | null) => {
  const i = (NIVEAUX as readonly string[]).indexOf(cleNiveau(n));
  return i === -1 ? NIVEAUX.length : i;
};
const numeroTitre = (t: string) => Number(/niveau\s*(\d+)/i.exec(t)?.[1] ?? Infinity);

const fmtDate = (d: string | null) =>
  d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Abidjan' }) : null;
// Heure de la place (Abidjan, UTC+0) : un début en soirée ne change pas de
// jour selon le fuseau du serveur.
const fmtJour = (d: string) =>
  new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Abidjan' });

// Données structurées de la Visite guidée (VideoObject) : mêmes URLs et même
// transcription que le lecteur, une seule source (lib/academy/visiteGuidee.ts).
const visiteGuideeLd = {
  '@context': 'https://schema.org',
  '@type': 'VideoObject',
  name: 'Visite guidée de la formation WESTBOURSE',
  description: VISITE_GUIDEE.sousTitre,
  thumbnailUrl: [VISITE_GUIDEE.affiche],
  contentUrl: VISITE_GUIDEE.video,
  uploadDate: '2026-11-29',
  duration: 'PT1M58S',
  inLanguage: 'fr',
  transcript: TRANSCRIPTION.join(' '),
  isAccessibleForFree: true,
};

const pluriel = (n: number, mot: string, motPluriel = `${mot}s`) => `${n} ${n > 1 ? motPluriel : mot}`;

const TITRE_SECTION = 'font-display text-[32px] font-semibold leading-[1.04] tracking-[-0.045em] text-ivory [text-wrap:balance] sm:text-[44px]';
const BOUTON_PLEIN =
  'inline-flex w-full justify-center sm:w-auto min-h-12 items-center gap-2 rounded-xl bg-accent-ink px-5 py-3 text-sm font-semibold text-bg transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-bg';
const BOUTON_FANTOME =
  'inline-flex w-full justify-center sm:w-auto min-h-12 items-center gap-2 rounded-xl border border-border-strong px-5 py-3 text-sm font-medium text-ivory transition hover:border-accent/50 hover:text-accent-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

/** Bande pleine largeur ; le contenu garde la colonne du site. */
function Bande({ children, className = '', label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-labelledby={label} className={className}>
      <div className="mx-auto max-w-6xl px-4 sm:px-6">{children}</div>
    </section>
  );
}

/** Ouverture : la promesse et l'action. Les leçons gratuites suivent aussitôt, en section propre. */
function Ouverture({ abonne }: { abonne: boolean }) {
  return (
    <Bande className="pb-14 pt-12 sm:pb-16 sm:pt-20">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-end lg:gap-16">
        <h1 className="font-display text-[clamp(2.6rem,6vw,5.5rem)] font-semibold leading-[0.96] tracking-[-0.055em] text-ivory [text-wrap:balance]">
          Comprendre la BRVM, puis passer <span className="font-accent">à la pratique.</span>
        </h1>
        <div>
          <p className="text-lg leading-relaxed text-muted">
            Une formation en {NIVEAUX.length} niveaux, construite sur les cours et les comptes réels des sociétés cotées.
            On commence sans payer, à son rythme.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {abonne ? (
              <>
                <Link href="/formations/academy" className={BOUTON_PLEIN}>
                  Ouvrir l’Academy <ArrowRight size={16} aria-hidden />
                </Link>
                <Link href="/formations/sessions" className={BOUTON_FANTOME}>
                  Voir les sessions
                </Link>
              </>
            ) : (
              <>
                <Link href={LECON0.chemin} className={BOUTON_PLEIN}>
                  Commencer la Leçon 0 <ArrowRight size={16} aria-hidden />
                </Link>
                <Link href={LIEN_DIAGNOSTIC} className={BOUTON_FANTOME}>
                  Trouver mon niveau
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </Bande>
  );
}

/** La visite guidée seule sur une bande sombre (sombre dans les deux thèmes). */
function BandeVisite() {
  return (
    <section className="dark-band bg-surface py-16 text-ivory [--color-accent-ink:86_215_253] [color-scheme:dark] sm:py-24">
      {/* Même bord gauche que le reste de la page ; la vidéo garde sa largeur de lecture. */}
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-3xl">
          <VisiteGuidee variante="entete" />
        </div>
      </div>
    </section>
  );
}

/**
 * Le parcours : quatre niveaux, un examen à chacun. Élément signature de la page.
 * Raconté au défilement : le texte de chaque niveau à gauche, une scène Remotion
 * collante à droite (components/formations/parcours/, textes et liens dans
 * lib/formations/parcoursNiveaux.ts).
 */
function Parcours() {
  return (
    <Bande label="h-parcours" className="py-16 sm:py-24">
      <div className="max-w-2xl">
        <h2 id="h-parcours" className={TITRE_SECTION}>
          Quatre niveaux, <span className="font-accent">un examen à chacun.</span>
        </h2>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
          Chaque niveau se valide par un examen : <span className="tabular text-ivory">{PASS_THRESHOLD}&nbsp;%</span> de bonnes
          réponses pour le réussir. Chaque niveau validé donne un certificat à votre nom, vérifiable en ligne.
        </p>
      </div>

      <div className="mt-6 lg:mt-10">
        <ParcoursDefilant />
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-card border border-border bg-surface p-5">
        <div className="max-w-xl">
          <p className="font-display text-lg font-semibold text-ivory">
            S’entraîner sur de vrais cas BRVM, à l’aveugle
          </p>
          <p className="mt-1 text-sm text-muted">
            Prenez une décision sans voir le nom de la société, mesurez votre certitude, puis découvrez les faits réels.
          </p>
        </div>
        <Link
          href="/formations/academy/scenarios"
          className={BOUTON_FANTOME}
        >
          Ouvrir les scénarios <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </Bande>
  );
}

/** Les formats, présentés comme une cote : une ligne par format, le volume à droite. */
function Formats({ lignes }: { lignes: { href: string; titre: string; description: string; volume: string }[] }) {
  return (
    <Bande label="h-formats" className="border-t border-border py-16 sm:py-24">
      <h2 id="h-formats" className={TITRE_SECTION}>
        {lignes.length === 3 ? 'Trois' : 'Deux'} façons d’apprendre
      </h2>
      <ul className="mt-10 border-t border-border">
        {lignes.map((l) => (
          <li key={l.href} className="border-b border-border">
            <Link
              href={l.href}
              className="group grid gap-2 py-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_auto] sm:items-baseline sm:gap-8"
            >
              <span className="font-display text-xl font-semibold tracking-tight text-ivory transition-colors group-hover:text-accent-ink">
                {l.titre}
              </span>
              <span className="max-w-[60ch] text-sm leading-relaxed text-muted">{l.description}</span>
              <span className="inline-flex items-center gap-2 whitespace-nowrap text-sm text-ivory">
                {l.volume}
                <ArrowRight size={16} aria-hidden className="text-accent-ink transition-transform group-hover:translate-x-0.5" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Bande>
  );
}

/**
 * Fin de page commune aux deux états : ce que l'abonnement débloque, une action.
 * Le plan affiché est celui qu'exige la base (feature_flags), jamais supposé.
 */
function FinAbonnement({ plan }: { plan: 'Premium' | 'Platinium' }) {
  return (
    <section
      aria-labelledby="h-abonnement"
      className="dark-band bg-surface py-16 text-ivory [--color-accent-ink:86_215_253] [color-scheme:dark] sm:py-24"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-end justify-between gap-8 px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 id="h-abonnement" className={TITRE_SECTION}>
            Toute l’Academy, <span className="font-accent">avec {plan}.</span>
          </h2>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            L’abonnement ouvre les {NIVEAUX.length} niveaux de l’Academy, les cours, les webinaires et les conférences.
          </p>
        </div>
        {/* Bande sombre dans les deux thèmes : accent cyan local, texte sombre. */}
        <Link
          href={urlFormules('/formations')}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-semibold text-bg transition hover:brightness-110 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface sm:w-auto"
        >
          Passer à {plan} <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </section>
  );
}

export default async function FormationsPage() {
  // Niveau requis LU EN BASE (feature_flags, editable dans /admin/features).
  // La page ne decide rien : elle demande.
  const gate = await canAccess('formations');
  if (!gate.allowed) {
    const acces = await accesAcademy();
    return (
      <>
        {/* Le visiteur sans accès est le premier public de la visite guidée :
            même vidéo, même balisage VideoObject que la version complète. */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(visiteGuideeLd) }} />
        <Ouverture abonne={false} />
        <LeconsGratuites />
        <BandeVisite />
        <Parcours />
        {/* Sans offre en vente, OffresNiveaux ne rend rien : le conteneur disparaît. */}
        <div className="mx-auto max-w-6xl px-4 pb-16 empty:hidden sm:px-6">
          <OffresNiveaux userId={acces.userId} possedes={acces.niveaux} retour="/formations" />
        </div>
        {gate.required === 'disabled' ? (
          <AccessGate required="disabled" feature="Les formations et conférences" />
        ) : (
          <FinAbonnement plan={gate.required === 'pro' ? 'Platinium' : 'Premium'} />
        )}
      </>
    );
  }

  // Sessions et modules : les lecteurs de lib/ rendent [] AUSSI en cas d'erreur
  // Supabase. Une liste vide ne prouve donc pas l'absence : on n'affiche un
  // volume que s'il y a quelque chose à compter, sinon un libellé neutre.
  const [formations, courses, sessions, modules] = await Promise.all([
    listFormations().catch(() => [] as FormationCard[]),
    listPublishedCourses().catch(() => [] as AcademyCourseCard[]),
    listerSessionsAVenir().catch(() => [] as SessionPublique[]),
    listCourses().catch(() => [] as VideoCourseCard[]),
  ]);

  // Volumes : comptés dans les sources qui servent les pages de destination,
  // pour ne jamais annoncer un nombre que la page suivante contredirait.
  const formats = [
    {
      href: '/formations/academy',
      titre: 'WestBourse Academy',
      description: 'Progressez par niveau avec des cas réels, des simulateurs, des fiches mémo, des quiz et des certificats.',
      volume:
        courses.length > 0
          ? `${pluriel(courses.length, 'cours', 'cours')} · ${NIVEAUX.length} niveaux`
          : `${NIVEAUX.length} niveaux`,
    },
    {
      href: '/formations/sessions',
      titre: 'Sessions avec formateur',
      description: 'Travaillez en petit groupe sur des situations de marché, en ligne ou en présentiel, à date fixe.',
      volume:
        sessions.length > 0
          ? `${pluriel(sessions.length, 'date')} · dès le ${fmtJour(sessions[0].debut_at)}`
          : 'Voir le calendrier',
    },
    ...(modules.length > 0
      ? [
          {
            href: '/formations/modules',
            titre: 'Modules vidéo interactifs',
            description: 'Suivez des vidéos chapitrées, validez vos acquis par quiz et reprenez votre progression.',
            volume: pluriel(modules.length, 'module'),
          },
        ]
      : []),
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(visiteGuideeLd) }} />
      <Ouverture abonne />
      <LeconsGratuites />
      <BandeVisite />
      <Parcours />
      <Formats lignes={formats} />

      {courses.length > 0 && (
        <Bande label="h-cours" className="border-t border-border py-16 sm:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="h-cours" className={TITRE_SECTION}>
              Le catalogue de l’Academy
            </h2>
            <Link
              href="/formations/academy"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent-ink hover:underline"
            >
              Tout le catalogue (<span className="tabular">{courses.length}</span>)
              <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <ul className="mt-10 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[...courses]
              .sort((a, b) => rangNiveau(a.niveau) - rangNiveau(b.niveau) || numeroTitre(a.titre) - numeroTitre(b.titre))
              .map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/formations/academy/${c.slug}`}
                    className="group flex h-full flex-col rounded-card border border-border bg-surface p-5 transition-colors hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                  >
                    {c.niveau && <span className="text-xs text-faint">{libelleNiveau(c.niveau, NIVEAU_COURSE)}</span>}
                    <h3 className="mt-1 line-clamp-2 font-display text-base font-semibold text-ivory transition-colors group-hover:text-accent-ink">
                      {c.titre}
                    </h3>
                    {c.resume && <p className="mt-2 line-clamp-3 text-sm text-muted">{c.resume}</p>}
                    <span className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-semibold text-accent-ink">
                      Ouvrir ce cours <ArrowRight size={14} aria-hidden />
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </Bande>
      )}

      {/* Catalogue : replays, webinaires, conférences (masqué si aucun replay publié) */}
      {formations.length > 0 && (
        <Bande label="h-catalogue" className="border-t border-border py-16 sm:py-24">
          <h2 id="h-catalogue" className={TITRE_SECTION}>
            Replays et conférences
          </h2>
          <ul className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {formations.map((f) => (
              <li key={f.id}>
                <Link
                  href={`/premium/formations/${f.id}`}
                  className="group flex h-full flex-col overflow-hidden rounded-card border border-border bg-surface transition-colors hover:border-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                >
                  <div className="aspect-video bg-elevated">
                    {f.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img loading="lazy" decoding="async" src={f.cover_url} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-faint">
                        <GraduationCap size={28} strokeWidth={1.5} aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="line-clamp-2 font-display text-base font-semibold text-ivory transition-colors group-hover:text-accent-ink">
                      {f.titre}
                    </h3>
                    <p className="mt-1 text-xs text-faint">
                      {TYPE_LABEL[f.type] ?? f.type}
                      {f.niveau && <> · {libelleNiveau(f.niveau, NIVEAU_LABEL)}</>}
                      {f.duree_min && (
                        <>
                          {' · '}
                          <span className="tabular">{f.duree_min}</span> min
                        </>
                      )}
                    </p>
                    {f.description && <p className="mt-2 line-clamp-2 text-sm text-muted">{f.description}</p>}
                    <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-xs">
                      <span className="text-faint">{fmtDate(f.date_evenement) ?? ''}</span>
                      <span className="text-muted">Premium</span>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Bande>
      )}

      {/* Proposé seulement à qui n'a pas déjà Premium. */}
      {!gate.ent.isPremium && <FinAbonnement plan="Premium" />}
    </>
  );
}
