import Link from 'next/link';
import { fmtFcfa, fmtNumber, fmtPctSigne } from '@/lib/format';
import { CadreBloc, EtatVide, Indisponible } from './Cadre';
import BoutonAlerteRapide from '../BoutonAlerteRapide';

export interface WatchlistItemView {
  code: string;
  designation: string | null;
  cours: number | null;
  variation: number | null;
  volume: number | null;
  signal: string | null;
}

const LIB_SIGNAL: Record<string, string> = { BUY: 'Haussier', SELL: 'Baissier', HOLD: 'Neutre' };
const sens = (v: number | null) => (v == null ? 'text-muted' : v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-ivory');

/**
 * Widget « Ma watchlist » : valeurs suivies par l'utilisateur, cours de la
 * séance, variation et signal (Premium).
 */
export default function BlocWatchlist({
  nom,
  items,
  dateSeance,
  isPremium,
}: {
  nom: string | null;
  items: WatchlistItemView[] | null | undefined;
  dateSeance: string;
  isPremium: boolean;
}) {
  if (items === null) {
    return (
      <CadreBloc id="bloc-watchlist" titre="Ma watchlist" dateReference={null}>
        <Indisponible />
      </CadreBloc>
    );
  }

  const titre = nom ? `Ma watchlist · ${nom}` : 'Ma watchlist';

  if (items === undefined || items.length === 0) {
    return (
      <CadreBloc id="bloc-watchlist" titre={titre} dateReference={null} sansDate lien={{ href: '/portefeuille', label: 'Gérer' }}>
        <EtatVide
          message="Aucune valeur suivie dans votre watchlist pour le moment."
          actions={[
            { href: '/actions', label: 'Explorer les valeurs' },
            { href: '/portefeuille', label: 'Gérer ma watchlist' },
          ]}
        />
      </CadreBloc>
    );
  }

  return (
    <CadreBloc
      id="bloc-watchlist"
      titre={titre}
      dateReference={dateSeance}
      legendeDate="Séance du"
      lien={{ href: '/portefeuille', label: 'Gérer' }}
    >
      <div className="-mx-1 overflow-x-auto" role="region" tabIndex={0} aria-label="Valeurs de la watchlist">
        <table className="w-full min-w-[28rem] text-sm" aria-labelledby="bloc-watchlist">
          <thead className="text-[11px] text-faint">
            <tr className="border-b border-border">
              <th scope="col" className="px-1 py-2 text-left font-medium">Valeur</th>
              <th scope="col" className="px-1 py-2 text-right font-medium">Cours</th>
              <th scope="col" className="px-1 py-2 text-right font-medium">Variation</th>
              <th scope="col" className="px-1 py-2 text-right font-medium">Volume</th>
              {isPremium && <th scope="col" className="px-1 py-2 text-right font-medium">Signal</th>}
              <th scope="col" className="px-1 py-2 text-right font-medium"><span className="sr-only">Alerte</span></th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.code} className="border-b border-border/40 last:border-0">
                <th scope="row" className="px-1 py-2 text-left font-normal">
                  <Link href={`/actions/${it.code}`} className="font-semibold text-ivory hover:text-accent-ink">
                    {it.code}
                  </Link>
                  {it.designation && (
                    <span className="ml-2 hidden text-xs text-faint sm:inline">{it.designation}</span>
                  )}
                </th>
                <td className="tabular px-1 py-2 text-right text-ivory">
                  {it.cours != null ? `${fmtFcfa(it.cours)} FCFA` : '—'}
                </td>
                <td className={`tabular px-1 py-2 text-right font-medium ${sens(it.variation)}`}>
                  {it.variation != null ? fmtPctSigne(it.variation) : '—'}
                </td>
                <td className="tabular px-1 py-2 text-right text-muted">
                  {it.volume != null ? fmtNumber(it.volume, 0) : '—'}
                </td>
                {isPremium && (
                  <td className="px-1 py-2 text-right">
                    {it.signal ? (
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                          it.signal === 'BUY'
                            ? 'border-up/40 text-up'
                            : it.signal === 'SELL'
                              ? 'border-down/40 text-down'
                              : 'border-border text-muted'
                        }`}
                      >
                        {LIB_SIGNAL[it.signal] ?? it.signal}
                      </span>
                    ) : (
                      <span className="text-xs text-faint">—</span>
                    )}
                  </td>
                )}
                <td className="px-1 py-2 text-right">
                  <BoutonAlerteRapide code={it.code} cours={it.cours} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CadreBloc>
  );
}
