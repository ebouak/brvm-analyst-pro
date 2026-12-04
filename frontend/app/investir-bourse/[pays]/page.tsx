import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import PublicShell from '@/components/public/PublicShell';
import SignupCta from '@/components/public/SignupCta';
import { BlocFiscalite } from '@/components/seo/BlocsDonnees';
import { FaqListe, faqLd } from '@/components/seo/GuideVue';
import { pagePays, societesParPays, type PagePays } from '@/lib/seo/paysBrvm';
import { PILIER, cheminGuide, type Faq } from '@/lib/seo/guides';
import { donneesSeo, type DonneesSeo, type SgiResume } from '@/lib/seo/donnees';
import type { PaysUemoa } from '@/lib/tax/rates';
import { fmtDateFR, fmtNumber } from '@/lib/format';
import { jsonLdScript } from '@/lib/jsonLd';

/**
 * Pages « Investir en bourse au … » (plan SEO du 2026-12-04) : SGI du pays,
 * sociétés du pays cotées (pays lu dans le code BRVM), impôt sur les dividendes
 * du barème sourcé. Guinée-Bissau en portugais ; diaspora en termes généraux,
 * sans affirmation non sourcée. Liste de paramètres vide (rendu à la première
 * visite, ISR 1 h) ; un pays inconnu répond 404, aucun loading.tsx au-dessus.
 */
export const revalidate = 3600;

export async function generateStaticParams() {
  return [];
}

const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.westbourse.com';

export async function generateMetadata(props: { params: Promise<{ pays: string }> }): Promise<Metadata> {
  const { pays } = await props.params;
  const p = pagePays(pays);
  if (!p) return { title: 'Page introuvable' };
  const url = `/investir-bourse/${p.slug}`;
  return {
    title: { absolute: `${p.title} | WESTBOURSE` },
    description: p.description,
    alternates: { canonical: url },
    openGraph: {
      title: p.title,
      description: p.description,
      url: `${SITE}${url}`,
      type: 'article',
      locale: p.langue === 'pt' ? 'pt_PT' : 'fr_FR',
    },
  };
}

const pilule = 'inline-flex rounded-full border border-border px-3.5 py-1.5 text-sm text-ivory hover:border-accent/60';

/** « au Sénégal » → « le Sénégal », « en Côte d'Ivoire » → « la Côte d'Ivoire ». */
const nomAvecArticle = (dans: string) => dans.replace(/^au /, 'le ').replace(/^en /, 'la ');

function ListeSgi({ sgi }: { sgi: SgiResume[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {sgi.map((s) => (
        <li key={s.slug}>
          <Link href={`/comparateur-sgi/annuaire/${s.slug}`} className="block rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-ivory hover:border-accent/50">
            {s.nom}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Societes({ codes, d, libelle }: { codes: string[]; d: DonneesSeo; libelle: string }) {
  return (
    <figure className="rounded-[28px] border border-border bg-surface p-5">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-[11px] text-faint">
              <th scope="col" className="pb-1 text-left font-normal">Société</th>
              <th scope="col" className="pb-1 text-right font-normal">Cours de clôture</th>
            </tr>
          </thead>
          <tbody>
            {codes.map((code) => {
              const c = d.cours.get(code);
              return (
                <tr key={code} className="border-t border-border/60">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    <Link href={`/societes/${code}`} className="text-muted hover:text-ivory">
                      <span className="tabular text-ivory">{code}</span>
                      {c?.nom ? <span> · {c.nom}</span> : null}
                    </Link>
                  </th>
                  <td className="tabular py-2 text-right text-ivory">{c?.cours != null ? `${fmtNumber(c.cours)} FCFA` : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <figcaption className="mt-3 text-[11px] leading-relaxed text-faint">
        Sociétés dont le code BRVM désigne {libelle} comme pays de cotation
        {d.seance ? ` ; cours de clôture de la séance du ${fmtDateFR(d.seance)}` : ''}. Source : BRVM.
      </figcaption>
    </figure>
  );
}

function Etapes() {
  return (
    <ul className="flex flex-wrap gap-2">
      <li><Link href={cheminGuide('ouvrir-compte-titres-brvm')} className={pilule}>Ouvrir un compte-titres</Link></li>
      <li><Link href={cheminGuide('sgi-brvm')} className={pilule}>Choisir sa SGI</Link></li>
      <li><Link href={cheminGuide('dividendes-brvm')} className={pilule}>Les dividendes</Link></li>
      <li><Link href={PILIER.chemin} className={pilule}>Toute la formation</Link></li>
    </ul>
  );
}

function PagePaysFr({ p, pays, d }: { p: PagePays; pays: PaysUemoa; d: DonneesSeo }) {
  const sgi = d.sgi.filter((s) => s.pays === pays);
  const codes = societesParPays()[pays];
  const faq: Faq[] = [
    {
      q: `Peut-on acheter des actions d’autres pays depuis ${nomAvecArticle(p.dans)} ?`,
      a: 'Oui. La BRVM est une bourse commune aux huit pays de l’UEMOA : une SGI agréée accède à toutes les sociétés cotées, quel que soit leur pays.',
    },
    {
      q: `Quel impôt sur les dividendes ${p.dans} ?`,
      a: 'L’impôt est retenu à la source au taux du pays de la société qui verse le dividende, et non du pays de l’actionnaire. Le tableau de cette page donne le taux applicable aux sociétés du pays, avec sa source.',
    },
  ];
  return (
    <>
      <header className="space-y-4">
        <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">Investir en bourse {p.dans}</h1>
        <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
          La BRVM, bourse régionale des valeurs mobilières, est commune aux huit pays de l’UEMOA. Pour y investir {p.dans},
          on ouvre un compte-titres auprès d’une SGI agréée par l’AMF-UMOA, qu’elle soit installée dans le pays ou
          ailleurs dans l’Union.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Les SGI agréées {p.dans}</h2>
        {sgi.length > 0 ? (
          <>
            <p className="text-[15px] leading-relaxed text-muted">
              <span className="tabular text-ivory">{sgi.length}</span> SGI recensée{sgi.length > 1 ? 's' : ''} {p.dans} dans
              l’annuaire WESTBOURSE, établi à partir des publications de la BRVM et de l’AMF-UMOA.
            </p>
            <ListeSgi sgi={sgi} />
          </>
        ) : (
          <p className="text-[15px] leading-relaxed text-muted">
            Aucune SGI n’est recensée {p.dans} dans l’annuaire WESTBOURSE. Les SGI des autres pays de l’Union sont dans
            l’annuaire complet.
          </p>
        )}
        <Link href="/comparateur-sgi/annuaire" className={pilule}>Annuaire complet des SGI</Link>
      </section>

      {codes.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl text-ivory">Les sociétés cotées du pays</h2>
          <Societes codes={codes} d={d} libelle={nomAvecArticle(p.dans)} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">L’impôt sur les dividendes</h2>
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted">
          Il est retenu à la source au taux du pays de la société qui paie. Pour une société cotée dont le pays est{' '}
          {nomAvecArticle(p.dans)} :
        </p>
        <BlocFiscalite type="dividende_cote" pays={pays} />
        <Link href="/fiscalite" className={pilule}>Simuler l’impôt sur vos dividendes</Link>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Les étapes pour commencer</h2>
        <Etapes />
      </section>

      <FaqListe faq={faq} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(faqLd(faq)) }} />
    </>
  );
}

function PageDiaspora({ d }: { d: DonneesSeo }) {
  const enLigne = d.sgi.filter((s) => s.enLigne);
  return (
    <>
      <header className="space-y-4">
        <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">Investir à la BRVM depuis la France ou l’étranger</h1>
        <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
          Vivre hors de l’UEMOA n’empêche pas d’investir à la BRVM. Il faut, comme pour un résident, un compte-titres
          auprès d’une SGI agréée ; chaque SGI fixe ses propres conditions pour les clients non-résidents.
        </p>
      </header>

      {enLigne.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl text-ivory">SGI qui proposent la bourse en ligne</h2>
          <p className="text-[15px] leading-relaxed text-muted">
            D’après les barèmes relevés par WESTBOURSE, ces SGI mentionnent une plateforme de bourse en ligne. Vérifiez
            auprès de chacune qu’elle ouvre des comptes à distance pour votre pays de résidence.
          </p>
          <ListeSgi sgi={enLigne} />
        </section>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Ce qu’il faut prévoir</h2>
        <ol className="max-w-[68ch] list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted marker:text-faint">
          <li>Les pièces demandées par la SGI, dont un justificatif de domicile dans votre pays de résidence.</li>
          <li>Un virement international pour alimenter le compte, avec les frais de votre banque.</li>
          <li>Les frais de la SGI : courtage, droits de garde, éventuel dépôt minimum.</li>
          <li>La fiscalité : retenue à la source au taux du pays de la société, puis les règles de votre pays de résidence, à vérifier auprès de son administration fiscale.</li>
        </ol>
        <Link href="/comparateur-sgi/simuler" className={pilule}>Comparer les frais des SGI</Link>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">La retenue à la source, pays par pays</h2>
        <BlocFiscalite type="dividende_cote" />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Les étapes pour commencer</h2>
        <Etapes />
      </section>
    </>
  );
}

function PageGuineBissau({ d }: { d: DonneesSeo }) {
  const sgi = d.sgi.filter((s) => s.pays === 'GW');
  return (
    <div lang="pt" className="space-y-10">
      <header className="space-y-4">
        <h1 className="font-display text-3xl leading-tight text-ivory md:text-4xl">Investir na BRVM a partir da Guiné-Bissau</h1>
        <p className="max-w-[62ch] text-[17px] leading-relaxed text-muted">
          A BRVM (Bolsa Regional de Valores Mobiliários) é a bolsa comum aos oito países da UEMOA, incluindo a
          Guiné-Bissau. Para investir, é preciso abrir uma conta de títulos numa SGI (sociedade de gestão e
          intermediação) autorizada pela AMF-UMOA, o regulador do mercado financeiro regional.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">As SGI na Guiné-Bissau</h2>
        {sgi.length > 0 ? (
          <ListeSgi sgi={sgi} />
        ) : (
          <p className="text-[15px] leading-relaxed text-muted">
            O diretório WESTBOURSE não inclui, por enquanto, nenhuma SGI com sede na Guiné-Bissau. As SGI dos outros
            países da UEMOA figuram no diretório completo (em francês).
          </p>
        )}
        <Link href="/comparateur-sgi/annuaire" className={pilule}>Diretório das SGI</Link>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Os passos</h2>
        <ol className="max-w-[68ch] list-decimal space-y-1.5 pl-5 text-[15px] leading-relaxed text-muted marker:text-faint">
          <li>Escolher uma SGI autorizada, comparando as comissões e o depósito mínimo.</li>
          <li>Preencher o contrato de abertura de conta e entregar os documentos pedidos pela SGI.</li>
          <li>Transferir os fundos para a conta e dar a primeira ordem de compra.</li>
        </ol>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Impostos sobre os dividendos</h2>
        <p className="max-w-[62ch] text-[15px] leading-relaxed text-muted">
          Os dividendos são tributados na fonte, à taxa do país da empresa que os paga, e não do país do acionista. A
          tabela abaixo, em francês, indica as taxas e as fontes; uma taxa não confirmada é indicada como tal.
        </p>
        <BlocFiscalite type="dividende_cote" />
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl text-ivory">Para ir mais longe (em francês)</h2>
        <Etapes />
      </section>
    </div>
  );
}

export default async function Page(props: { params: Promise<{ pays: string }> }) {
  const { pays } = await props.params;
  const p = pagePays(pays);
  if (!p) notFound();
  const d = await donneesSeo();

  return (
    <PublicShell filLibelle={p.pays ? (p.langue === 'pt' ? 'Guiné-Bissau' : p.libelle) : 'Depuis l’étranger'}>
      <article className="mx-auto max-w-3xl space-y-10">
        {p.langue === 'pt' ? (
          <PageGuineBissau d={d} />
        ) : p.pays ? (
          <PagePaysFr p={p} pays={p.pays} d={d} />
        ) : (
          <PageDiaspora d={d} />
        )}

        <div className="print:hidden">
          <SignupCta
            titre={p.langue === 'pt' ? 'Siga o mercado com a WESTBOURSE' : 'Suivez le marché avec WESTBOURSE'}
            sousTitre={
              p.langue === 'pt'
                ? 'Conta gratuita: cotações, fichas das empresas e cursos (em francês).'
                : 'Le compte gratuit ouvre les fiches complètes des sociétés et enregistre votre progression dans les cours.'
            }
          />
        </div>

        <p className="border-t border-border/60 pt-4 text-[11px] text-faint" lang={p.langue}>
          {p.langue === 'pt'
            ? 'Conteúdo pedagógico: não constitui um conselho de investimento. A WESTBOURSE não é uma SGI e não executa ordens.'
            : 'Contenu pédagogique : ne constitue pas un conseil en investissement. WESTBOURSE n’est pas une SGI et n’exécute aucun ordre.'}
        </p>
      </article>
    </PublicShell>
  );
}
