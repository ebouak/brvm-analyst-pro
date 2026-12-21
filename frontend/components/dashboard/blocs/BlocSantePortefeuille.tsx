import Link from 'next/link';
import { FileDown, ShieldCheck } from 'lucide-react';
import type { ResultatSantePortefeuille } from '@/lib/dashboard/santePortefeuille';
import { CadreBloc, EtatVide } from './Cadre';

const COULEUR_NIVEAU: Record<ResultatSantePortefeuille['niveau'], { stroke: string; badge: string }> = {
  solide: { stroke: '#10b981', badge: 'border-up/40 bg-up/10 text-up' },
  equilibre: { stroke: '#d6b25e', badge: 'border-gold/40 bg-gold/10 text-gold' },
  vigilance: { stroke: '#f59e0b', badge: 'border-warn/40 bg-warn/10 text-warn' },
  concentre: { stroke: '#ef4444', badge: 'border-down/40 bg-down/10 text-down' },
};

const COULEUR_STATUT = {
  ok: 'bg-up',
  warn: 'bg-gold',
  risk: 'bg-down',
};

export default function BlocSantePortefeuille({
  sante,
  dateSeance,
}: {
  sante: ResultatSantePortefeuille | null;
  dateSeance: string;
}) {
  if (!sante) {
    return (
      <CadreBloc id="bloc-sante" titre="Santé & risque du portefeuille" dateReference={null} sansDate>
        <EtatVide
          message="Ajoutez au moins une position pour obtenir votre score de santé (0–100) et votre bilan PDF."
          actions={[
            { href: '/portefeuille', label: 'Créer mon portefeuille' },
            { href: '/portefeuille/import', label: 'Importer un relevé' },
          ]}
        />
      </CadreBloc>
    );
  }

  const theme = COULEUR_NIVEAU[sante.niveau];
  const r = 34;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - sante.score / 100);

  return (
    <section
      id="bloc-sante"
      aria-labelledby="titre-sante-portefeuille"
      className="my-3 rounded-2xl border border-gold/35 bg-gradient-to-br from-[#171923] via-surface to-[#0c111b] p-5 shadow-sm lg:mx-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
            <svg viewBox="0 0 84 84" className="h-20 w-20 -rotate-90" aria-hidden>
              <circle cx="42" cy="42" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="7" />
              <circle
                cx="42"
                cy="42"
                r={r}
                fill="none"
                stroke={theme.stroke}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circ}
                strokeDashoffset={offset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="tabular text-xl font-bold text-ivory">{sante.score}</span>
              <span className="text-[10px] text-faint">/ 100</span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="titre-sante-portefeuille" className="flex items-center gap-1.5 text-base font-semibold text-ivory">
                <ShieldCheck size={16} className="text-gold" aria-hidden />
                Santé &amp; risque du portefeuille
              </h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}>
                {sante.libelleNiveau}
              </span>
            </div>
            <p className="text-xs text-muted">
              Diagnostic sur 4 axes BRVM (séance du {dateSeance}) : concentration, liquidité de sortie, dividendes et exposition UEMOA.
            </p>
          </div>
        </div>

        <Link
          href="/dashboard/bilan"
          className="inline-flex items-center gap-1.5 rounded-xl bg-ivory px-3.5 py-2 text-xs font-semibold text-bg transition-opacity hover:opacity-90"
        >
          <FileDown size={14} aria-hidden />
          Générer mon bilan PDF →
        </Link>
      </div>

      {/* Grille 2×2 des 4 axes */}
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {sante.axes.map((axe) => (
          <div key={axe.cle} className="rounded-xl border border-border/60 bg-bg/45 p-3">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-medium text-ivory">{axe.libelle}</span>
              <span className="tabular font-semibold text-ivory">
                {axe.note} <span className="font-normal text-faint">/ {axe.max}</span>
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-border">
              <div
                className={`h-full rounded-full ${COULEUR_STATUT[axe.statut]}`}
                style={{ width: `${(axe.note / axe.max) * 100}%` }}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-muted">{axe.constat}</p>
          </div>
        ))}
      </div>

      {sante.recommandations.length > 0 && (
        <ul className="mt-4 space-y-1 border-t border-border/50 pt-3 text-xs text-muted">
          {sante.recommandations.map((rec) => (
            <li key={rec} className="flex items-start gap-2">
              <span className="text-gold" aria-hidden>•</span>
              <span>{rec}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-3 text-[11px] text-faint">
        Diagnostic quantitatif indicatif — ne constitue pas un conseil en investissement.
      </p>
    </section>
  );
}
