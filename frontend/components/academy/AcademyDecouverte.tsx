import Link from 'next/link';
import { NIVEAU_LABEL, NIVEAUX } from '@/lib/academy/types';
import { PASS_THRESHOLD } from '@/lib/academy/exam';
import type { HubCourseEnriched } from '@/lib/academy/capsules';
import { FaqListe, faqLd } from '@/components/seo/GuideVue';
import { jsonLdScript } from '@/lib/jsonLd';
import { PILIER, type Faq } from '@/lib/seo/guides';

/**
 * Découverte de l'Academy pour qui n'a pas l'accès complet (benchmark du
 * 2026-12-04) : feuille de route des quatre niveaux, « Étudier · Simuler ·
 * Certifier » et une FAQ factuelle, posés AVANT les offres. Chaque compte est
 * tiré des cours publiés (`courses`, déjà chargés par la page) : rien n'est
 * saisi à la main. Le bloc d'essai gratuit reste celui du catalogue.
 */

const somme = (cs: HubCourseEnriched[], k: 'lessonsCount' | 'quizCount' | 'simulatorsCount') =>
  cs.reduce((s, c) => s + (c[k] ?? 0), 0);

export const FAQ_ACADEMY: readonly Faq[] = [
  {
    q: 'Que peut-on suivre sans payer ?',
    a: 'Le cours « Les fondations de l’investisseur » en entier, la Leçon 0 en vidéo, la première leçon du Niveau 1 et le guide du simulateur de SGI. Un compte gratuit enregistre votre progression.',
  },
  {
    q: 'Combien de temps garde-t-on l’accès à un niveau acheté ?',
    a: 'À vie : leçons, examens et certificats. Une refonte majeure publiée plus de douze mois après l’achat ne serait pas incluse ; les certificats obtenus restent acquis.',
  },
  {
    q: 'Comment obtient-on un certificat ?',
    a: `Chaque niveau se termine par un examen tiré au hasard dans une banque de questions. Il est réussi à partir de ${PASS_THRESHOLD} % de bonnes réponses, et les tentatives ne sont pas limitées. Le certificat porte une adresse publique qui permet à quiconque de le vérifier.`,
  },
  {
    q: 'WESTBOURSE est-elle une SGI ?',
    a: 'Non. WESTBOURSE forme et publie des données ; elle n’exécute aucun ordre et ne garde aucun titre. Pour investir, il faut un compte-titres auprès d’une SGI agréée.',
  },
];

export default function AcademyDecouverte({ courses }: { courses: HubCourseEnriched[] }) {
  const parcours = courses.filter((c) => c.format === 'parcours');
  const parNiveau = NIVEAUX.map((n) => ({ n, c: parcours.find((c) => c.niveau === n) ?? null }));
  const lecons = somme(parcours, 'lessonsCount');
  const quiz = somme(parcours, 'quizCount');
  const simulateurs = somme(parcours, 'simulatorsCount');

  return (
    <div className="space-y-10">
      {parcours.length > 0 && (
        <section aria-labelledby="h-feuille-route" className="space-y-4">
          <h2 id="h-feuille-route" className="font-display text-2xl text-ivory">Le parcours certifiant, niveau par niveau</h2>
          <ol className="grid gap-3 md:grid-cols-4">
            {parNiveau.map(({ n, c }, i) =>
              c ? (
                <li key={n}>
                  <Link
                    href={`/formations/academy/${c.slug}`}
                    className="flex h-full flex-col gap-2 rounded-[28px] border border-border bg-surface p-5 transition-colors hover:border-accent/50"
                  >
                    <span className="tabular text-sm text-faint">{String(i + 1).padStart(2, '0')}</span>
                    <span className="font-medium text-ivory">{NIVEAU_LABEL[n]}</span>
                    <span className="text-sm leading-relaxed text-muted">{c.titre}</span>
                    <span className="tabular mt-auto text-xs text-faint">
                      {c.lessonsCount} leçon{c.lessonsCount > 1 ? 's' : ''}
                      {c.quizCount > 0 ? ` · ${c.quizCount} quiz` : ''}
                    </span>
                  </Link>
                </li>
              ) : null,
            )}
          </ol>
        </section>
      )}

      {parcours.length > 0 && (
        <section aria-label="Étudier, simuler, certifier" className="grid gap-3 md:grid-cols-3">
          <div className="rounded-[28px] border border-border bg-surface p-5">
            <p className="font-medium text-ivory">Étudier</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              <span className="tabular text-ivory">{lecons}</span> leçons dans les niveaux certifiants, illustrées par les
              cours et les comptes réels des sociétés cotées.
            </p>
          </div>
          <div className="rounded-[28px] border border-border bg-surface p-5">
            <p className="font-medium text-ivory">Simuler</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              {simulateurs > 0 ? (
                <>
                  <span className="tabular text-ivory">{simulateurs}</span> simulateurs et{' '}
                </>
              ) : null}
              <span className="tabular text-ivory">{quiz}</span> quiz pour vérifier chaque notion avant d’avancer.
            </p>
          </div>
          <div className="rounded-[28px] border border-border bg-surface p-5">
            <p className="font-medium text-ivory">Certifier</p>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Un examen par niveau, réussi à partir de <span className="tabular text-ivory">{PASS_THRESHOLD} %</span>, et un
              certificat vérifiable en ligne.
            </p>
          </div>
        </section>
      )}

      <p className="text-sm text-muted">
        Vous débutez en bourse ? La{' '}
        <Link href={PILIER.chemin} className="text-accent-ink underline-offset-2 hover:underline">
          formation bourse BRVM gratuite
        </Link>{' '}
        présente les étapes dans l’ordre, du budget au premier ordre.
      </p>

      <FaqListe faq={FAQ_ACADEMY} titre="Questions sur l’Academy" />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqLd(FAQ_ACADEMY)) }} />
    </div>
  );
}
