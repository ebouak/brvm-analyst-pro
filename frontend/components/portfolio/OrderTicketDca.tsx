'use client';

import { useMemo, useState } from 'react';
import type { PortfolioState } from '@/lib/portfolio/derive';
import { SGI_FRAIS_SEED } from '@/lib/sgi-frais/seed-data';
import {
  calculerTicketOrdre,
  formatTicketTexteSgi,
  planifierDcaMensuel,
  type OrderSide,
} from '@/lib/portfolio/orderTicket';
import { fmtFcfa } from '@/lib/format';

interface Props {
  state: PortfolioState | null;
}

export default function OrderTicketDca({ state }: Props) {
  const equities = useMemo(() => (state?.positions ?? []).filter((p) => !p.isLiquidites), [state]);
  const [selectedCode, setSelectedCode] = useState<string>(equities[0]?.code ?? 'SNTS');
  const [side, setSide] = useState<OrderSide>('achat');
  const [coursManuel, setCoursManuel] = useState<string>('');
  const [quantite, setQuantite] = useState<number>(10);
  const [sgiNom, setSgiNom] = useState<string>(SGI_FRAIS_SEED[0]?.sgiNom ?? '');
  const [tvaPct, setTvaPct] = useState<number>(18);
  const [copied, setCopied] = useState(false);

  const [budgetDca, setBudgetDca] = useState<number>(150_000);

  const selectedSgi = useMemo(
    () => SGI_FRAIS_SEED.find((s) => s.sgiNom === sgiNom) ?? SGI_FRAIS_SEED[0],
    [sgiNom],
  );
  const activePos = useMemo(() => equities.find((p) => p.code === selectedCode), [equities, selectedCode]);
  const coursUtilise = Number(coursManuel) > 0 ? Number(coursManuel) : (activePos?.cours ?? 0);

  const ticket = useMemo(
    () =>
      calculerTicketOrdre({
        code: selectedCode.toUpperCase(),
        side,
        cours: coursUtilise,
        quantite,
        courtagePct: selectedSgi?.courtagePctMax ?? selectedSgi?.courtagePctMin ?? 1.0,
        minimumPerception: selectedSgi?.minimumPerception ?? 0,
        tvaPct,
        detenuQuantite: activePos?.quantite ?? 0,
        detenuPru: activePos?.pru ?? 0,
        valeurPortefeuilleTotale: state?.currentValue ?? 0,
      }),
    [selectedCode, side, coursUtilise, quantite, selectedSgi, tvaPct, activePos, state],
  );

  const dcaPlan = useMemo(() => {
    const candidats = equities.map((p) => ({
      code: p.code,
      cours: p.cours,
      poidsCiblePct: 100 / Math.max(1, equities.length),
    }));
    return planifierDcaMensuel(
      budgetDca,
      candidats,
      selectedSgi?.courtagePctMax ?? selectedSgi?.courtagePctMin ?? 1.0,
      tvaPct,
    );
  }, [budgetDca, equities, selectedSgi, tvaPct]);

  const handleCopy = async () => {
    const text = formatTicketTexteSgi(ticket, selectedSgi?.sgiNom);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      {/* Ticket d'ordre SGI */}
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="font-display text-xl font-medium text-ivory">Préparer un ordre SGI</h3>
          <div className="inline-flex border border-border rounded-md overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setSide('achat')}
              className={`px-3 py-1 transition-colors ${side === 'achat' ? 'bg-elevated text-up font-medium' : 'text-muted hover:text-ivory'}`}
            >
              Achat
            </button>
            <button
              type="button"
              onClick={() => setSide('vente')}
              className={`px-3 py-1 border-l border-border transition-colors ${side === 'vente' ? 'bg-elevated text-down font-medium' : 'text-muted hover:text-ivory'}`}
            >
              Vente
            </button>
          </div>
        </div>

        <div className="border border-border rounded-md bg-surface p-5 space-y-5">
          <div className="grid grid-cols-2 gap-4 text-xs">
            <label className="space-y-1.5">
              <span className="text-muted block">Valeur</span>
              {equities.length > 0 ? (
                <select
                  value={selectedCode}
                  onChange={(e) => { setSelectedCode(e.target.value); setCoursManuel(''); }}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {equities.map((p) => (
                    <option key={p.code} value={p.code}>{p.code}</option>
                  ))}
                </select>
              ) : (
                <input
                  value={selectedCode}
                  onChange={(e) => setSelectedCode(e.target.value.toUpperCase())}
                  className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              )}
            </label>
            <label className="space-y-1.5">
              <span className="text-muted block">Quantité</span>
              <input
                type="number"
                min={1}
                value={quantite}
                onChange={(e) => setQuantite(Math.max(1, Number(e.target.value) || 1))}
                className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-muted block">Cours limite (FCFA)</span>
              <input
                type="number"
                min={0}
                placeholder={activePos ? String(activePos.cours) : '0'}
                value={coursManuel}
                onChange={(e) => setCoursManuel(e.target.value)}
                className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
            <label className="space-y-1.5">
              <span className="text-muted block">TVA sur courtage (%)</span>
              <input
                type="number"
                min={0}
                max={25}
                value={tvaPct}
                onChange={(e) => setTvaPct(Math.max(0, Number(e.target.value) || 0))}
                className="tabular w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </label>
            <label className="col-span-2 space-y-1.5">
              <span className="text-muted block">SGI (barème)</span>
              <select
                value={sgiNom}
                onChange={(e) => setSgiNom(e.target.value)}
                className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {SGI_FRAIS_SEED.map((s) => (
                  <option key={s.sgiNom} value={s.sgiNom}>
                    {s.sgiNom} ({s.courtagePctMax ?? s.courtagePctMin ?? '—'} %)
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="divide-y divide-border text-sm">
            <Row label="Montant brut" value={fmtFcfa(ticket.montantBrut)} />
            <Row label="Courtage SGI" value={fmtFcfa(ticket.courtage)} />
            <Row label="BRVM et DC/BR (0,3 %)" value={fmtFcfa(ticket.fraisReglementaires)} />
            <Row label={`TVA sur courtage (${tvaPct} %)`} value={fmtFcfa(ticket.tvaCourtage)} />
            <div className="pt-3 pb-1 flex justify-between font-semibold text-sm">
              <span className="text-ivory">{side === 'achat' ? 'Total net à débiter' : 'Net estimé encaissé'}</span>
              <span className="tabular text-up">{fmtFcfa(ticket.montantNet)}</span>
            </div>
            {ticket.nouveauPru != null && (
              <Row label="Nouveau PRU projeté" value={fmtFcfa(ticket.nouveauPru)} muted />
            )}
            {ticket.nouveauPoidsPct != null && (
              <Row label="Nouveau poids dans le portefeuille" value={`${ticket.nouveauPoidsPct.toFixed(1)} %`} muted />
            )}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="rounded-md bg-ivory text-bg px-4 py-2 text-sm font-medium transition-colors hover:bg-accent active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {copied ? 'Copié' : "Copier l'instruction pour ma SGI"}
          </button>
        </div>
      </div>

      {/* Plan DCA mensuel */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-medium text-ivory">Plan mensuel (DCA)</h3>
          <input
            type="number"
            min={10000}
            step={25000}
            value={budgetDca}
            onChange={(e) => setBudgetDca(Math.max(0, Number(e.target.value) || 0))}
            aria-label="Budget mensuel DCA en FCFA"
            className="tabular w-32 rounded-md border border-border bg-bg px-3 py-1.5 text-right text-sm text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        {dcaPlan.lignes.length === 0 ? (
          <p className="text-sm text-muted py-6 border-t border-b border-border text-center">
            Ajoutez des actions dans votre portefeuille pour générer un plan DCA.
          </p>
        ) : (
          <div className="space-y-3">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted font-medium">
                  <th className="py-2.5 pr-3">Valeur</th>
                  <th className="py-2.5 px-3 text-right">Cours</th>
                  <th className="py-2.5 px-3 text-right">Titres</th>
                  <th className="py-2.5 pl-3 text-right">Coût total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {dcaPlan.lignes.map((l) => (
                  <tr key={l.code}>
                    <td className="py-3 pr-3 font-medium text-ivory">{l.code}</td>
                    <td className="py-3 px-3 text-right tabular text-muted">{fmtFcfa(l.cours)}</td>
                    <td className="py-3 px-3 text-right tabular">{l.quantite}</td>
                    <td className="py-3 pl-3 text-right tabular">{fmtFcfa(l.montantInvesti + l.fraisEstimes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="divide-y divide-border text-xs pt-2">
              <Row label="Investi (titres)" value={fmtFcfa(dcaPlan.totalInvesti)} />
              <Row label="Frais estimés" value={fmtFcfa(dcaPlan.totalFrais)} />
              <Row label="Reliquat conservé en liquidités" value={fmtFcfa(dcaPlan.reliquatTotal)} muted />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between py-2.5 text-xs">
      <span className="text-muted">{label}</span>
      <span className={`tabular ${muted ? 'text-muted' : 'text-ivory'}`}>{value}</span>
    </div>
  );
}
