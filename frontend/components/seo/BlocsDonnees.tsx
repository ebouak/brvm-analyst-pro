import Link from 'next/link';
import { BAREME, PAYS_LABELS, type PaysUemoa, type TauxFiscal } from '@/lib/tax/rates';
import { fmtDateFR, fmtNumber } from '@/lib/format';
import type { BlocDonnees } from '@/lib/seo/guides';
import type { DonneesSeo } from '@/lib/seo/donnees';
import type { Fourchette } from '@/lib/seo/agregats';

/**
 * Blocs chiffrés des pages SEO. Chaque chiffre vient de la base (annuaire et
 * barèmes des SGI, dernière séance) ou du barème fiscal sourcé ; chaque bloc
 * porte sa source et sa date. Donnée absente → le bloc ne s'affiche pas.
 */

const PAYS: PaysUemoa[] = ['BJ', 'BF', 'CI', 'GW', 'ML', 'NE', 'SN', 'TG'];

const pct = (v: number, d = 2) => `${fmtNumber(v, d)} %`;
const fcfa = (v: number) => `${fmtNumber(v)} FCFA`;
const taux = (t: number) => {
  const p = t * 100;
  return pct(p, Number.isInteger(Math.round(p * 10) / 10) ? 0 : 1);
};

function Cadre({ titre, source, children }: { titre: string; source: React.ReactNode; children: React.ReactNode }) {
  return (
    <figure className="my-5 rounded-[28px] border border-border bg-surface p-5">
      <figcaption className="text-sm font-medium text-ivory">{titre}</figcaption>
      <div className="mt-3 overflow-x-auto">{children}</div>
      <p className="mt-3 text-[11px] leading-relaxed text-faint">{source}</p>
    </figure>
  );
}

function LigneFourchette({ libelle, f, rendu }: { libelle: string; f: Fourchette | null; rendu: (v: number) => string }) {
  if (!f) return null;
  return (
    <tr className="border-t border-border/60">
      <th scope="row" className="py-2 pr-4 text-left font-normal text-muted">{libelle}</th>
      <td className="tabular py-2 text-right text-ivory">
        {f.min === f.max ? rendu(f.min) : `${rendu(f.min)} à ${rendu(f.max)}`}
      </td>
      <td className="tabular py-2 pl-4 text-right text-faint">{f.n} SGI</td>
    </tr>
  );
}

export function BlocFrais({ d }: { d: DonneesSeo }) {
  const f = d.frais;
  if (!f) return null;
  return (
    <Cadre
      titre="Frais relevés dans les barèmes des SGI"
      source={
        <>
          Barèmes publiés par les SGI, relevés par WESTBOURSE
          {f.verifieLe ? `, dernière vérification le ${fmtDateFR(f.verifieLe)}` : ''}. Le détail par SGI figure dans le{' '}
          <Link href="/comparateur-sgi/comparer" className="underline">comparateur</Link>.
        </>
      }
    >
      <table className="w-full text-sm">
        <tbody>
          <LigneFourchette libelle="Courtage par ordre" f={f.courtagePct} rendu={(v) => pct(v)} />
          <LigneFourchette libelle="Droits de garde annuels" f={f.gardePct} rendu={(v) => pct(v)} />
          <LigneFourchette libelle="Dépôt minimum à l’ouverture" f={f.depotMinimum} rendu={fcfa} />
        </tbody>
      </table>
    </Cadre>
  );
}

export function BlocSgiParPays({ d }: { d: DonneesSeo }) {
  if (d.sgiParPays.length === 0) return null;
  const total = d.sgiParPays.reduce((s, x) => s + x.n, 0);
  return (
    <Cadre
      titre={`${total} SGI dans l’annuaire, par pays`}
      source={
        <>
          Annuaire WESTBOURSE des SGI agréées, établi à partir des publications de la BRVM et de l’AMF-UMOA.{' '}
          <Link href="/comparateur-sgi/annuaire" className="underline">Voir l’annuaire</Link>.
        </>
      }
    >
      <ul className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-sm sm:grid-cols-4">
        {d.sgiParPays.map(({ pays, n }) => (
          <li key={pays} className="flex justify-between gap-2 border-b border-border/40 py-1">
            <span className="text-muted">{PAYS_LABELS[pays]}</span>
            <span className="tabular text-ivory">{n}</span>
          </li>
        ))}
      </ul>
    </Cadre>
  );
}

function SourcesFiscales({ refs }: { refs: TauxFiscal[] }) {
  const uniques = [...new Map(refs.map((r) => [r.source, r])).values()];
  return (
    <>
      Sources :{' '}
      {uniques.map((r, i) => (
        <span key={r.source}>
          {i > 0 ? ' ; ' : ''}
          {r.sourceUrl ? (
            <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="underline">{r.source}</a>
          ) : (
            r.source
          )}
          {r.verifieLe ? ` (vérifié le ${fmtDateFR(r.verifieLe)})` : ''}
        </span>
      ))}
      . Un taux non confirmé est signalé comme tel, jamais supposé.
    </>
  );
}

export function BlocFiscalite({ type, pays }: { type: 'dividende_cote' | 'obligation_etat'; pays?: PaysUemoa }) {
  const liste = pays ? [pays] : PAYS;
  const lignes = liste.map((p) => ({ p, t: BAREME[p][type], prive: BAREME[p].obligation_privee }));
  const refs: TauxFiscal[] = lignes.flatMap((l) => (type === 'obligation_etat' ? [l.t, l.prive] : [l.t]));
  return (
    <Cadre
      titre={type === 'dividende_cote' ? 'Impôt retenu à la source sur les dividendes (IRVM)' : 'Impôt sur les intérêts des obligations cotées'}
      source={<SourcesFiscales refs={refs} />}
    >
      <table className="w-full text-sm">
        <thead>
          <tr className="text-[11px] text-faint">
            <th scope="col" className="pb-1 text-left font-normal">Pays de l’émetteur</th>
            {type === 'dividende_cote' ? (
              <th scope="col" className="pb-1 text-right font-normal">Taux</th>
            ) : (
              <>
                <th scope="col" className="pb-1 text-right font-normal">Emprunts d’État</th>
                <th scope="col" className="pb-1 pl-4 text-right font-normal">Emprunts privés</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ p, t, prive }) => (
            <tr key={p} className="border-t border-border/60 align-top">
              <th scope="row" className="py-2 pr-4 text-left font-normal text-muted">{PAYS_LABELS[p]}</th>
              <td className="tabular py-2 text-right text-ivory">
                {t.taux == null ? 'non confirmé' : taux(t.taux)}
                {type === 'dividende_cote' && t.tauxPersonneMorale != null && (
                  <span className="block text-[11px] text-faint">personnes morales : {taux(t.tauxPersonneMorale)}</span>
                )}
              </td>
              {type === 'obligation_etat' && (
                <td className="tabular py-2 pl-4 text-right text-ivory">{prive.taux == null ? 'non confirmé' : taux(prive.taux)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </Cadre>
  );
}

export function BlocPlusPetitsCours({ d }: { d: DonneesSeo }) {
  if (d.plusPetits.length === 0 || !d.seance) return null;
  return (
    <Cadre
      titre="Les cours les plus bas de la dernière séance"
      source={
        <>
          Cours de clôture de la BRVM, séance du {fmtDateFR(d.seance)}. Un petit prix ne veut pas dire une action bon
          marché : le prix d’une action ne dit rien, seul, de sa valorisation.
        </>
      }
    >
      <table className="w-full text-sm">
        <tbody>
          {d.plusPetits.map((c) => (
            <tr key={c.code} className="border-t border-border/60">
              <th scope="row" className="py-2 pr-4 text-left font-normal">
                <Link href={`/societes/${c.code}`} className="text-muted hover:text-ivory">
                  <span className="tabular text-ivory">{c.code}</span>
                  {c.nom ? <span> · {c.nom}</span> : null}
                </Link>
              </th>
              <td className="tabular py-2 text-right text-ivory">{fcfa(c.cours)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Cadre>
  );
}

export default function BlocsDonnees({ bloc, d }: { bloc: BlocDonnees; d: DonneesSeo }) {
  switch (bloc) {
    case 'frais-sgi':
      return <BlocFrais d={d} />;
    case 'sgi-par-pays':
      return <BlocSgiParPays d={d} />;
    case 'fiscalite-dividendes':
      return <BlocFiscalite type="dividende_cote" />;
    case 'fiscalite-obligations':
      return <BlocFiscalite type="obligation_etat" />;
    case 'plus-petits-cours':
      return <BlocPlusPetitsCours d={d} />;
  }
}
