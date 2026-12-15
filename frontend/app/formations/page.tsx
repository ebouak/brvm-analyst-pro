import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight, ArrowUpRight, GraduationCap } from 'lucide-react';
import OffresNiveaux from '@/components/billing/OffresNiveaux';
import { accesAcademy } from '@/lib/server/academyAccess';
import { listFormations, type FormationCard } from '@/lib/formations/server';
import { listPublishedCourses, type AcademyCourseCard } from '@/lib/academy/server';
import { listerSessionsAVenir, type SessionPublique } from '@/lib/formations/sessions';
import { listCourses, type VideoCourseCard } from '@/lib/video/server';
import { NIVEAUX } from '@/lib/academy/types';
import { PASS_THRESHOLD } from '@/lib/academy/exam';
import { LECON0 } from '@/lib/academy/lecon0';
import { LeconsOffertesCartes, Lecon0Carte, SimulateurSgiCarte } from '@/components/academy/Lecon0Carte';
import { canAccess } from '@/lib/server/featureAccess';
import { AccessGate } from '@/components/premium/AccessGate';
import { urlFormules } from '@/lib/auth/urlsAcces';
import VisiteGuidee, { LIEN_DIAGNOSTIC } from '@/components/academy/VisiteGuidee';
import { jsonLdScript } from '@/lib/jsonLd';
import { TRANSCRIPTION, VISITE_GUIDEE } from '@/lib/academy/visiteGuidee';

export const metadata = { title: 'Formations et conférences' };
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

/**
 * Les quatre niveaux, dans l'ordre de l'examen de placement. Contenus repris de
 * lib/academy/placement.ts (recommandations du diagnostic) et du titre du cours
 * Expert (migration 0230) ; slugs = cours publiés. Rien d'ajouté.
 */
const PARCOURS = [
  {
    n: 1,
    nom: 'Initiation à la BRVM',
    contenu: 'Les acteurs (BRVM, AMF-UMOA, SGI, DC/BR), les frais réels, le détachement du dividende et un premier budget.',
    href: '/formations/academy/academy-niveau-1-initiation',
  },
  {
    n: 2,
    nom: 'Analyse fondamentale',
    contenu: 'Les états financiers, les banques de l’UEMOA, le PER, le ROE et les dividendes.',
    href: '/formations/academy/academy-niveau-2-fondamental',
  },
  {
    n: 3,
    nom: 'Analyse technique',
    contenu: 'La lecture des graphiques, la liquidité de la BRVM, le RSI, le MACD et le risque.',
    href: '/formations/academy/academy-niveau-3-technique',
  },
  {
    n: 4,
    nom: 'Expert',
    contenu: 'La régulation du marché et le marché primaire, jusqu’aux introductions en bourse.',
    href: '/formations/academy/academy-niveau-4-expert',
  },
] as const;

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

/** Ouverture : la promesse, l'action, et les portes d'entrée gratuites à côté. */
function Ouverture({ abonne }: { abonne: boolean }) {
  return (
    <Bande className="border-b border-border pb-16 pt-10 sm:pb-20 sm:pt-16">
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-16">
        <div className="lg:pt-4">
          <h1 className="font-display text-[clamp(2.6rem,4.4vw,4.25rem)] font-semibold leading-[0.98] tracking-[-0.05em] text-ivory [text-wrap:balance]">
            Comprendre la BRVM, puis passer <span className="font-accent">à la pratique.</span>
          </h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-muted sm:text-xl">
            Une formation en {NIVEAUX.length} niveaux, construite sur les cours et les comptes réels des sociétés cotées.
            On commence sans payer, à son rythme.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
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
                  Commencer la Leçon 0, gratuite <ArrowRight size={16} aria-hidden />
                </Link>
                <Link href={LIEN_DIAGNOSTIC} className={BOUTON_FANTOME}>
                  Trouver mon niveau
                </Link>
              </>
            )}
          </div>
        </div>

        <div>
          <h2 id="h-gratuit" className="text-sm font-medium text-muted">
            Pour commencer, sans payer
          </h2>
          <div className="mt-3 grid gap-3">
            {/* Le visiteur a déjà la Leçon 0 en bouton principal : pas de doublon. */}
            {abonne && <Lecon0Carte />}
            <SimulateurSgiCarte />
            <LeconsOffertesCartes />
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

/** Le parcours : quatre niveaux, un examen à chacun. Élément signature de la page. */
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

      <ol className="mt-12 border-t border-border lg:grid lg:grid-cols-4">
        {PARCOURS.map((p) => (
          <li key={p.n} className="border-b border-border lg:border-b-0 lg:border-r lg:last:border-r-0">
            <Link
              href={p.href}
              className="group grid h-full grid-cols-[3.5rem_minmax(0,1fr)] gap-x-4 py-7 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent lg:flex lg:flex-col lg:px-6 lg:py-8"
            >
              <span
                aria-hidden
                className="tabular text-[56px] font-semibold leading-[0.85] tracking-[-0.06em] text-faint transition-colors group-hover:text-accent-ink lg:text-[96px]"
              >
                {p.n}
              </span>
              <span className="flex min-w-0 flex-col lg:mt-8 lg:flex-1">
                <span className="sr-only">Niveau {p.n} : </span>
                <span className="font-display text-xl font-semibold tracking-tight text-ivory transition-colors group-hover:text-accent-ink">
                  {p.nom}
                </span>
                <span className="mt-2 text-sm leading-relaxed text-muted">{p.contenu}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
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
              <ArrowUpRight size={14} aria-hidden />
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
                      Ouvrir ce cours <ArrowUpRight size={14} aria-hidden />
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
