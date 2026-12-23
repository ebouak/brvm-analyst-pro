import Link from 'next/link';
import type { Metadata } from 'next';
import { ArrowLeft } from 'lucide-react';
import PublicShell from '@/components/public/PublicShell';
import ScenariosAveugles from '@/components/academy/ScenariosAveugles';

export const metadata: Metadata = {
  title: 'Scénarios BRVM à l’aveugle · WestBourse Academy',
  description:
    'Entraînez votre jugement sur de vrais événements historiques de la BRVM : décidez sans connaître le nom de la société, puis découvrez les faits réels.',
};

export default function ScenariosPage() {
  return (
    <PublicShell fil={false}>
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-3">
          <Link
            href="/formations/academy"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-accent-ink"
          >
            <ArrowLeft size={14} aria-hidden />
            Retour à l’Academy
          </Link>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-ivory sm:text-4xl">
            Scénarios BRVM à l’aveugle
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted sm:text-base">
            Prenez une décision à partir de vrais chiffres sans voir le nom de la société ni la date,
            indiquez votre certitude, puis comparez avec ce qui s’est réellement passé sur la cote.
          </p>
        </div>

        <ScenariosAveugles />

        <p className="text-xs text-faint">
          Contenu pédagogique — pas un conseil en investissement. Tous les chiffres proviennent des
          sources vérifiées de la base WestBourse.
        </p>
      </div>
    </PublicShell>
  );
}
