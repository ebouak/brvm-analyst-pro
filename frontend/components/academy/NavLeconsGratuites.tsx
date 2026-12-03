import Link from 'next/link';
import { voisins, type EtapeGratuite } from '@/lib/academy/parcoursGratuit';

/**
 * Précédent / suivant entre les leçons GRATUITES de l'Academy
 * (lib/academy/parcoursGratuit.ts). Rendu serveur, liens ordinaires : le
 * maillage est lisible par les moteurs comme par les assistants IA.
 * Une étape qui exige un compte le dit, jamais de promesse « sans compte » fausse.
 */
function Carte({ e, sens }: { e: EtapeGratuite; sens: 'precedente' | 'suivante' }) {
  return (
    <Link
      href={e.href}
      className={`group flex flex-col rounded-xl border border-border bg-surface/60 p-4 transition-colors hover:border-accent/50 ${
        sens === 'suivante' ? 'sm:items-end sm:text-right' : ''
      }`}
    >
      <span className="text-xs text-muted">
        {sens === 'precedente' ? '← Leçon gratuite précédente' : 'Leçon gratuite suivante →'}
      </span>
      <span className="mt-1 font-display text-base text-ivory transition-colors group-hover:text-accent-ink">{e.titre}</span>
      <span className="mt-1 text-xs text-accent-ink">
        {e.etiquette} · {e.acces === 'public' ? 'gratuite, sans compte' : 'gratuite avec un compte'}
      </span>
    </Link>
  );
}

export function NavLeconsGratuites({ cle, className = '' }: { cle: string; className?: string }) {
  const { precedente, suivante } = voisins(cle);
  if (!precedente && !suivante) return null;
  return (
    <nav aria-label="Formation BRVM gratuite : les autres leçons" className={className}>
      <p className="mb-3 text-sm text-muted">
        Formation BRVM gratuite : continuez avec les autres leçons offertes de la{' '}
        <Link href="/formations" className="underline transition hover:text-accent">WestBourse Academy</Link>.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {precedente ? <Carte e={precedente} sens="precedente" /> : <span aria-hidden className="hidden sm:block" />}
        {suivante && <Carte e={suivante} sens="suivante" />}
      </div>
    </nav>
  );
}
