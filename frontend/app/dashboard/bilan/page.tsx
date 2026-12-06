import Link from 'next/link';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { chargerDerniersDividendes, chargerLiquidite, chargerPortefeuille } from '@/lib/dashboard/chargement';
import { lignesLiquiditePositions } from '@/lib/dashboard/liquiditeBloc';
import { lignesPerfDepuis, secteursValorises, syntheseValorisee } from '@/lib/dashboard/portefeuilleBloc';
import { performanceJour } from '@/lib/dashboard/performanceJour';
import { calculerSantePortefeuille } from '@/lib/dashboard/santePortefeuille';
import { fmtDateFR, fmtFcfa, fmtFcfaSigne, fmtNumber, fmtPctSigne } from '@/lib/format';
import ImprimerBilanPortefeuille from './ImprimerBilanPortefeuille';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Bilan de portefeuille' };

export default async function BilanPortefeuillePage() {
  const sb = createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect('/login');

  const aujourdhui = new Date().toISOString().slice(0, 10);

  const [resPortefeuille, liquidite, dividendes, lastRow, instRes, profRes] = await Promise.all([
    chargerPortefeuille(sb, user.id, aujourdhui),
    chargerLiquidite(sb),
    chargerDerniersDividendes(sb),
    sb.from('brvm_actions_daily').select('date_marche').order('date_marche', { ascending: false }).limit(1).maybeSingle(),
    sb.from('brvm_instruments').select('code, pays'),
    sb.from('profiles').select('display_name').eq('id', user.id).maybeSingle(),
  ]);

  const lastDate = (lastRow.data?.date_marche as string | undefined) ?? aujourdhui;
  const [actionsRes, brvmcRes] = await Promise.all([
    sb.from('brvm_actions_daily').select('code, cours_jour, variation_pct, date_marche').eq('date_marche', lastDate),
    sb.from('brvm_indices_daily').select('variation_pct, date_marche').eq('code', 'BRVMC').eq('date_marche', lastDate).maybeSingle(),
  ]);

  const etat = resPortefeuille?.etat ?? null;
  const positions = etat?.positions ?? [];
  const coursSeance = (actionsRes.data ?? []) as { code: string; cours_jour: number | null; variation_pct: number | null; date_marche: string }[];
  const paysParCode: Record<string, string | null> = {};
  for (const r of (instRes.data ?? []) as { code: string; pays: string | null }[]) {
    paysParCode[r.code] = r.pays;
  }

  const synth = syntheseValorisee(positions);
  const secteurs = secteursValorises(positions);
  const brvmcRow = brvmcRes.data as { variation_pct: number | null; date_marche: string } | null;
  const perf = etat
    ? performanceJour(
        lignesPerfDepuis(positions, coursSeance, lastDate),
        brvmcRow ? { variationPct: brvmcRow.variation_pct, dateMarche: brvmcRow.date_marche } : null,
      )
    : null;

  const sante = calculerSantePortefeuille({
    positions: positions.map((p) => ({
      code: p.code,
      secteur: p.secteur,
      valeur: p.valeur,
      quantite: p.quantite,
      isLiquidites: p.isLiquidites,
    })),
    liquidite: liquidite?.lignes ?? [],
    dividendes,
    paysParCode,
  });

  const lignesLiq = new Map(
    lignesLiquiditePositions(
      positions.filter((p) => !p.isLiquidites).map((p) => ({ code: p.code, valeur: p.cours > 0 ? p.valeur : null })),
      liquidite?.lignes ?? [],
    ).map((l) => [l.code, l]),
  );

  let renteEstimee = 0;
  for (const p of positions) {
    if (p.isLiquidites) continue;
    const d = dividendes[p.code.trim().toUpperCase()];
    if (d && d.montant > 0) renteEstimee += p.quantite * d.montant;
  }

  const nomClient = (profRes.data as { display_name?: string | null } | null)?.display_name?.trim() || user.email || 'Investisseur';
  const editeLe = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-8 print:bg-white print:px-0 print:py-2 print:text-black">
      <ImprimerBilanPortefeuille />

      <header className="border-b border-border pb-4 print:border-neutral-300">
        <p className="text-[11px] uppercase tracking-widest text-gold print:text-neutral-600">
          WESTBOURSE · Bilan de Portefeuille BRVM
        </p>
        <h1 className="mt-1 font-display text-2xl text-ivory print:text-black">
          Synthèse patrimoniale — {nomClient}
        </h1>
        <p className="mt-1 text-xs text-muted print:text-neutral-600">
          Édité le {editeLe} · Valorisation à la séance du {fmtDateFR(lastDate)}
        </p>
      </header>

      {positions.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted print:border-neutral-300 print:bg-transparent">
          Aucune position enregistrée dans votre portefeuille.{' '}
          <Link href="/portefeuille" className="text-accent-ink underline">
            Ajouter des positions →
          </Link>
        </div>
      ) : (
        <>
          {/* 4 KPIs */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <p className="text-xs text-muted print:text-neutral-600">Valeur totale</p>
              <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">{fmtFcfa(synth.valeur)} FCFA</p>
              <p className="text-[11px] text-faint print:text-neutral-500">
                Investi : {fmtFcfa(synth.investi)} FCFA
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <p className="text-xs text-muted print:text-neutral-600">Plus-value latente</p>
              <p className={`tabular mt-1 text-lg font-bold ${synth.pnl >= 0 ? 'text-up' : 'text-down'} print:text-black`}>
                {fmtFcfaSigne(synth.pnl)} FCFA
              </p>
              <p className="text-[11px] text-faint print:text-neutral-500">
                {synth.pnlPct != null ? fmtPctSigne(synth.pnlPct * 100, 1) : '—'}
                {perf?.portefeuillePct != null ? ` · Jour ${fmtPctSigne(perf.portefeuillePct)}` : ''}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <p className="text-xs text-muted print:text-neutral-600">Rente annuelle est.</p>
              <p className="tabular mt-1 text-lg font-bold text-gold print:text-black">{fmtFcfa(renteEstimee)} FCFA</p>
              <p className="text-[11px] text-faint print:text-neutral-500">
                Soit {fmtFcfa(renteEstimee / 12)} FCFA / mois
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <p className="text-xs text-muted print:text-neutral-600">Score Santé</p>
              <p className="tabular mt-1 text-lg font-bold text-ivory print:text-black">
                {sante ? `${sante.score} / 100` : '—'}
              </p>
              <p className="text-[11px] text-faint print:text-neutral-500">
                {sante ? sante.libelleNiveau : 'Non évalué'}
              </p>
            </div>
          </section>

          {/* Diagnostic Santé 4 axes */}
          {sante && (
            <section className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <h2 className="mb-3 text-sm font-semibold text-ivory print:text-black">Diagnostic santé &amp; risque</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {sante.axes.map((a) => (
                  <div key={a.cle} className="rounded-lg border border-border/50 p-3 print:border-neutral-200">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-ivory print:text-black">{a.libelle}</span>
                      <span className="tabular font-semibold text-ivory print:text-black">{a.note} / {a.max}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-muted print:text-neutral-600">{a.constat}</p>
                  </div>
                ))}
              </div>
              {sante.recommandations.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-border/40 pt-2.5 text-xs text-muted print:border-neutral-200 print:text-neutral-700">
                  {sante.recommandations.map((r) => (
                    <li key={r}>• {r}</li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Positions */}
          <section className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
            <h2 className="mb-3 text-sm font-semibold text-ivory print:text-black">Détail des positions</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-faint print:border-neutral-300 print:text-neutral-600">
                    <th className="py-2 font-medium">Valeur</th>
                    <th className="py-2 text-right font-medium">Qté</th>
                    <th className="py-2 text-right font-medium">PRU</th>
                    <th className="py-2 text-right font-medium">Cours</th>
                    <th className="py-2 text-right font-medium">P&amp;L latent</th>
                    <th className="py-2 text-right font-medium">Montant</th>
                    <th className="py-2 text-right font-medium">Sortie est.</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((p, i) => {
                    const sansCours = !p.isLiquidites && !(p.cours > 0);
                    const liq = p.isLiquidites ? null : lignesLiq.get(p.code.trim().toUpperCase());
                    return (
                      <tr key={`${p.code}-${i}`} className="border-b border-border/40 last:border-0 print:border-neutral-200">
                        <td className="py-2 font-semibold text-ivory print:text-black">{p.isLiquidites ? 'Liquidités' : p.code}</td>
                        <td className="tabular py-2 text-right text-muted print:text-neutral-700">{p.isLiquidites ? '—' : fmtNumber(p.quantite, 0)}</td>
                        <td className="tabular py-2 text-right text-muted print:text-neutral-700">{p.isLiquidites ? '—' : fmtFcfa(p.pru)}</td>
                        <td className="tabular py-2 text-right text-muted print:text-neutral-700">{p.isLiquidites || sansCours ? '—' : fmtFcfa(p.cours)}</td>
                        <td className={`tabular py-2 text-right ${p.pnl >= 0 ? 'text-up' : 'text-down'} print:text-black`}>
                          {p.isLiquidites || sansCours ? '—' : fmtFcfaSigne(p.pnl)}
                        </td>
                        <td className="tabular py-2 text-right text-ivory print:text-black">{sansCours ? '—' : fmtFcfa(p.valeur)}</td>
                        <td className="tabular py-2 text-right text-muted print:text-neutral-700">
                          {liq?.duree.seances != null ? `${fmtNumber(liq.duree.seances, 0)} s.` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Répartition sectorielle */}
          {secteurs.length > 0 && (
            <section className="rounded-xl border border-border bg-surface p-4 print:border-neutral-300 print:bg-transparent">
              <h2 className="mb-2 text-sm font-semibold text-ivory print:text-black">Répartition sectorielle</h2>
              <div className="grid gap-2 sm:grid-cols-2">
                {secteurs.map((s) => (
                  <div key={s.secteur} className="flex items-center justify-between text-xs">
                    <span className="text-muted print:text-neutral-700">{s.secteur}</span>
                    <span className="tabular font-medium text-ivory print:text-black">{fmtNumber(s.poids * 100, 1)} %</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      <footer className="border-t border-border pt-3 text-[11px] text-faint print:border-neutral-300 print:text-neutral-600">
        Document informatif généré depuis WESTBOURSE — ne constitue pas un conseil en investissement.
      </footer>
    </div>
  );
}
