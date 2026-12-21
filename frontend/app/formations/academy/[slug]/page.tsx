import OffresNiveaux from '@/components/billing/OffresNiveaux';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { loadCourseForLearning, restreindreAEssai } from '@/lib/academy/learn';
import { videosDisponibles } from '@/lib/academy/videos';
import { peutSuivreNiveau } from '@/lib/server/academyAccess';
import { AccessGate } from '@/components/premium/AccessGate';
import AcademyShell from '@/components/academy/AcademyShell';
import ApercuCours, { type LeconApercu } from '@/components/academy/ApercuCours';
import type { Nouveaute } from '@/lib/academy/nouveaute';
import { accesOffert, leconOuverte, LECONS_OFFERTES } from '@/lib/academy/leconsOffertes';
import { accesCoursGratuit, coursOuvert } from '@/lib/academy/coursGratuits';
import Link from 'next/link';
import { minutesIso, noeudsCoursGratuit } from '@/lib/academy/seoGratuit';
import { cleOffre } from '@/lib/academy/parcoursGratuit';
import { NavLeconsGratuites } from '@/components/academy/NavLeconsGratuites';
import { filigraneUtilisateur } from '@/lib/academy/videoProtection';
import { produitsActifs } from '@/lib/billing/chariow/catalogue';
import { jsonLdScript } from '@/lib/jsonLd';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.westbourse.com';

async function getCard(slug: string) {
  const { data } = await getServiceClient()
    .from('academy_courses')
    .select('titre, resume, published, niveau')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle();
  return data as { titre: string; resume: string | null; published: boolean; niveau: string | null } | null;
}

/** `nouveaute` lue sans confiance (contenu jsonb) : forme exacte ou rien. */
function nouveauteDe(v: unknown): Nouveaute | null {
  if (!v || typeof v !== 'object') return null;
  const { type, depuis } = v as { type?: unknown; depuis?: unknown };
  if ((type !== 'nouveau' && type !== 'mis_a_jour') || typeof depuis !== 'string') return null;
  return { type, depuis };
}

/**
 * Ce que l'aperçu montre d'un cours : titres, sous-titres, résumés, modules,
 * durées, compteurs et titres de sections. Le corps des sections n'est jamais lu ici.
 */
async function getContenuApercu(slug: string): Promise<{ intro: string | null; lessons: LeconApercu[] } | null> {
  const { data } = await getServiceClient()
    .from('academy_courses')
    .select('content')
    .eq('slug', slug)
    .eq('published', true)
    .maybeSingle();
  const c = (data as { content: { intro?: unknown; lessons?: unknown } | null } | null)?.content;
  if (!c || !Array.isArray(c.lessons)) return null;
  const texte = (v: unknown) => (typeof v === 'string' ? v : null);
  const lessons = (c.lessons as Record<string, unknown>[]).map((l) => {
    const secs = Array.isArray(l.sections) ? (l.sections as Record<string, unknown>[]) : [];
    const quizCount = Array.isArray(l.quiz) && l.quiz.length > 0 ? l.quiz.length : l.qcm ? 1 : 0;
    const simCount = secs.reduce(
      (acc, s) => acc + (s.simulation ? 1 : 0) + (Array.isArray(s.simulations) ? s.simulations.length : 0),
      0,
    );
    const hasRealData = secs.some((s) => Boolean(s.donnees_reelles) || Boolean(s.reel));
    return {
      titre: texte(l.titre) ?? 'Leçon',
      module: texte(l.module),
      sous_titre: texte(l.sous_titre),
      resume: texte(l.resume) ?? '',
      duree_min: typeof l.duree_min === 'number' ? l.duree_min : null,
      quizCount,
      simCount,
      hasRealData,
      sections: secs.map((s) => ({ titre: texte(s.titre) ?? '' })).filter((s) => s.titre),
      nouveaute: nouveauteDe(l.nouveaute),
    };
  });
  return { intro: texte(c.intro), lessons };
}

/**
 * Leçon offerte À TOUS affichée par défaut sur la page du cours (sans `?lecon=`) :
 * l'URL canonique du cours EST alors celle de cette leçon gratuite pour un
 * visiteur. C'est le cas de la Leçon 1 du Niveau 1.
 */
function offrePubliqueParDefaut(slug: string) {
  return LECONS_OFFERTES.find((o) => o.slug === slug && o.acces === 'public' && o.numero === 1) ?? null;
}

export async function generateMetadata(props: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await props.params;
  const card = await getCard(params.slug);
  const canonical = `${SITE_URL}/formations/academy/${params.slug}`;
  // Cours offert en entier, ouvert sans compte (lib/academy/coursGratuits.ts).
  if (card && accesCoursGratuit(params.slug) === 'public') {
    const title = `Cours gratuit — ${card.titre}`;
    const description = `Cours gratuit, sans compte, de la WestBourse Academy. ${card.resume ?? ''}`.trim();
    return {
      title,
      description,
      alternates: { canonical },
      openGraph: { title, description, url: canonical, locale: 'fr_FR', type: 'website' },
    };
  }
  const offre = card ? offrePubliqueParDefaut(params.slug) : null;
  if (card && offre) {
    // Angle propre (la Leçon 0 vise « formation gratuite BRVM ») : comprendre la
    // BRVM et le fonctionnement de la bourse, cours gratuit pour débutant.
    const title = `Cours BRVM gratuit — ${offre.debutTitre.replace(/\s*—.*$/, '').trim()} : ${offre.titre}`;
    const description =
      `Cours de bourse gratuit, sans compte, pour débutant : ${offre.resume} ` +
      `Première leçon du parcours « ${card.titre} » de la WestBourse Academy.`;
    return {
      title,
      description,
      alternates: { canonical },
      openGraph: { title, description, url: canonical, locale: 'fr_FR', type: 'website' },
    };
  }
  return {
    title: card ? `${card.titre} · WestBourse Academy` : 'Cours — WestBourse Academy',
    description: card?.resume ?? undefined,
    alternates: { canonical },
  };
}

/**
 * Cours Academy en RENDU NATIF (shell type Coursera).
 * Les leçons offertes (lib/academy/leconsOffertes.ts) s'ouvrent en essai interactif :
 * la Leçon 1 du Niveau 1 pour tous, le cas Sonatel du Niveau 2 avec un compte gratuit.
 */
export default async function AcademyCoursePage(
  props: {
    params: Promise<{ slug: string }>;
    searchParams: Promise<{ lecon?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const card = await getCard(params.slug);
  if (!card) notFound();

  const n = Number.parseInt(searchParams.lecon ?? '1', 10);
  const requestedIdx = Number.isFinite(n) ? Math.max(0, n - 1) : 0;

  // Abonnement premium OU niveau du cours acheté à l'unité (Chariow) OU leçon offerte
  // (lib/academy/leconsOffertes.ts : reconnue à son titre, ouverte à tous ou avec un compte).
  // Cours offert EN ENTIER (lib/academy/coursGratuits.ts) : toutes les leçons
  // s'ouvrent, comme pour un acheteur ; seule la progression exige un compte.
  const gate = await peutSuivreNiveau(card.niveau);
  const connecte = Boolean(gate.acces.userId);
  const coursLibre = !gate.allowed && coursOuvert(params.slug, connecte);
  const allowed = gate.allowed || coursLibre;
  const apercu = allowed ? null : await getContenuApercu(params.slug);
  const offre = apercu ? accesOffert(params.slug, apercu.lessons[requestedIdx]?.titre) : null;
  const freeTrial = !allowed && leconOuverte(offre, connecte);

  const chemin = `/formations/academy/${params.slug}`;
  const parcoursLd: Record<string, unknown> = {
    '@type': 'Course',
    '@id': `${SITE_URL}${chemin}#parcours`,
    name: card.titre,
    description: card.resume ?? card.titre,
    url: `${SITE_URL}${chemin}`,
    inLanguage: 'fr',
    provider: { '@id': `${SITE_URL.replace(/\/$/, '')}/#organization` },
  };
  const graphe: Record<string, unknown>[] = [parcoursLd];
  // La leçon gratuite par défaut (Leçon 1 du Niveau 1) : nœud `Course` gratuit,
  // durée lue en base (duree_min, affichée dans l'aperçu), jamais saisie.
  const gratuite = offrePubliqueParDefaut(params.slug);
  if (gratuite) {
    const [noeud] = noeudsCoursGratuit({
      site: SITE_URL,
      chemin,
      nom: `Cours BRVM gratuit — ${gratuite.titre}`,
      description: gratuite.resume,
      duree: minutesIso(apercu?.lessons[gratuite.numero - 1]?.duree_min),
    });
    graphe.push(noeud);
    parcoursLd.hasPart = { '@id': noeud['@id'] };
  }
  if (accesCoursGratuit(params.slug) === 'public') {
    const [noeud] = noeudsCoursGratuit({
      site: SITE_URL,
      chemin,
      nom: `Cours gratuit — ${card.titre}`,
      description: card.resume ?? card.titre,
    });
    graphe.push(noeud);
    parcoursLd.hasPart = { '@id': noeud['@id'] };
  }
  const courseLd = { '@context': 'https://schema.org', '@graph': graphe };
  // Précédent / suivant entre leçons gratuites, sous une leçon offerte seulement.
  const cle = cleOffre(params.slug, requestedIdx + 1);
  const navGratuite = cle && (freeTrial || offre === 'compte') ? (
    <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6">
      <NavLeconsGratuites cle={cle} />
    </div>
  ) : null;

  if (!allowed && !freeTrial) {
    const required = gate.acces.abonnement.required;
    const [formations, modules] = await Promise.all([produitsActifs('formation'), produitsActifs('module')]);
    const offreAchat = formations.length + modules.length > 0;
    const lecons = apercu?.lessons ?? [];
    const offertes = lecons.flatMap((l, n) => (accesOffert(params.slug, l.titre) ? [n] : []));
    return (
      <>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(courseLd) }} />
        <ApercuCours
          titre={card.titre}
          intro={apercu?.intro ?? null}
          lecons={lecons}
          indexDemande={requestedIdx}
          slug={params.slug}
          offertes={offertes}
          invitationCompte={offre === 'compte' ? `/formations/academy/${params.slug}?lecon=${requestedIdx + 1}` : null}
        />
        {navGratuite}
        {offreAchat ? (
          <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-6 sm:px-6">
            <OffresNiveaux userId={gate.acces.userId} possedes={gate.acces.niveaux} retour={`/formations/academy/${params.slug}`} />
            <p className="mt-3 text-sm text-muted">La formation est aussi incluse dans l’abonnement Premium.</p>
          </div>
        ) : (
          <AccessGate
            required={required === 'free' ? 'premium' : required}
            feature="La WestBourse Academy"
            hint="Cours interactifs, progression, quiz et certificats."
          />
        )}
      </>
    );
  }

  const [complet, videos] = await Promise.all([loadCourseForLearning(params.slug), videosDisponibles(params.slug)]);
  if (!complet) notFound();
  // Essai gratuit : seule la leçon ouverte quitte le serveur. Masquer les
  // autres côté client ne suffit pas, la charge RSC est lisible par tous.
  const data = freeTrial ? restreindreAEssai(complet, requestedIdx) : complet;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(courseLd) }} />
      <AcademyShell
        data={data}
        initialLesson={requestedIdx}
        videos={videos}
        niveau={card.niveau ?? null}
        freeTrial={freeTrial}
        essaiAvecCompte={freeTrial && offre === 'compte'}
        watermark={filigraneUtilisateur(gate.acces.userId)}
        porteEmail={freeTrial && !connecte}
      />
      {navGratuite}
      {coursLibre && !connecte && (
        <div className="mx-auto w-full max-w-5xl px-4 pb-10 pt-6 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-5 py-4">
            <p className="text-sm text-muted">
              <span className="font-semibold text-ivory">Ce cours est gratuit, en entier.</span> Créez un compte gratuit
              pour enregistrer votre progression et vos réponses aux quiz.
            </p>
            <Link
              href={`/signup?next=${encodeURIComponent(chemin)}`}
              className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-bg hover:bg-gold-2"
            >
              Créer un compte gratuit
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
