import Link from 'next/link';
import { fmtPctSigne } from '@/lib/format';

/**
 * Section « Vos secteurs » du dashboard : perf du JOUR des secteurs favoris de
 * l'utilisateur (légère — dernière séance seulement, pas d'agrégation 1 an).
 * Utilise les cours et secteurs déjà chargés par la page (zéro requête en plus).
 */
export default function FavoriteSectors({
  favorites,
  actions,
  secteursParCode,
}: {
  favorites: string[];
  actions: { code: string; variation_pct: number | null }[];
  secteursParCode: Record<string, string | null>;
}) {
  if (!favorites || favorites.length === 0) {
    return (
      <p className="text-sm text-muted">Aucun secteur suivi pour l&apos;instant. Leur variation du jour s&apos;affichera ici.</p>
    );
  }

  // Agrège la variation du jour par secteur.
  const bySector = new Map<string, { sum: number; n: number; best: { code: string; v: number } | null; worst: { code: string; v: number } | null }>();
  for (const r of actions) {
    const sec = secteursParCode[r.code];
    if (!sec || r.variation_pct == null) continue;
    if (!bySector.has(sec)) bySector.set(sec, { sum: 0, n: 0, best: null, worst: null });
    const s = bySector.get(sec)!;
    s.sum += r.variation_pct; s.n += 1;
    if (!s.best || r.variation_pct > s.best.v) s.best = { code: r.code, v: r.variation_pct };
    if (!s.worst || r.variation_pct < s.worst.v) s.worst = { code: r.code, v: r.variation_pct };
  }

  const cards = favorites
    .map((fav) => ({ name: fav, s: bySector.get(fav) }))
    .filter((c) => c.s && c.s.n > 0);

  const ton = (v: number) => (v > 0 ? 'text-up' : v < 0 ? 'text-down' : 'text-muted');
  if (cards.length === 0) return <p className="text-sm text-muted">Aucune donnée pour vos secteurs sur la dernière séance.</p>;
  // Lignes plates de la surface à filets (spec §12) ; moyenne SIMPLE des valeurs du secteur.
  return (
    <>
      <ul>
        {cards.map(({ name, s }) => {
          const avg = s!.sum / s!.n;
          return (
            <li key={name} className="border-t border-border py-2 first:border-t-0 first:pt-0">
              <Link href={`/actions?secteur=${encodeURIComponent(name)}`} className="flex items-baseline justify-between gap-3 text-[13.5px] text-ivory hover:text-accent-ink">
                <span className="min-w-0 break-words">{name}</span>
                <span className={`tabular whitespace-nowrap ${ton(avg)}`}>{fmtPctSigne(avg)}</span>
              </Link>
              <p className="tabular mt-0.5 flex flex-wrap gap-x-3 text-[11.5px] text-faint">
                {s!.best && <span>meilleure {s!.best.code} <span className={ton(s!.best.v)}>{fmtPctSigne(s!.best.v)}</span></span>}
                {s!.worst && <span>moins bonne {s!.worst.code} <span className={ton(s!.worst.v)}>{fmtPctSigne(s!.worst.v)}</span></span>}
              </p>
            </li>
          );
        })}
      </ul>
      <p className="mt-2 text-xs text-faint">Moyenne simple des variations des valeurs de chaque secteur, dernière séance.</p>
    </>
  );
}
