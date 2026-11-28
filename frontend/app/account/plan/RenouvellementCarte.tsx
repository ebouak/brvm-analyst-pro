'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { EtatRenouvellement } from '@/lib/billing/renouvellement';
import { fmtDateCourte } from '@/lib/format';

/**
 * Option « renouvellement assisté » (spec 2026-11-28) : décochée par défaut, rien n'est
 * jamais prélevé ; on envoie seulement un lien de paiement prêt 7 jours avant l'échéance.
 */
export function RenouvellementCarte({
  etat,
  echeance,
  pauseJusquAu,
}: {
  etat: EtatRenouvellement;
  echeance: string | null;
  pauseJusquAu: string | null;
}) {
  const router = useRouter();
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  async function activer() {
    setEnvoi(true);
    setErreur(null);
    const r = await fetch('/api/account/renouvellement', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'activer' }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; erreur?: string } | null;
    setEnvoi(false);
    if (!j?.ok) {
      setErreur(j?.erreur ?? 'Action impossible pour le moment.');
      return;
    }
    router.refresh();
  }

  return (
    <section aria-labelledby="h-renouvellement" className="space-y-3 rounded-panel border border-border bg-surface p-5">
      <h2 id="h-renouvellement" className="font-display text-lg text-ivory">
        Renouvellement assisté
      </h2>
      {etat === 'inactif' && (
        <>
          <p className="max-w-[65ch] text-sm text-muted">
            Recevez, 7 jours avant l’échéance{echeance ? ` (le ${fmtDateCourte(echeance)})` : ''}, un lien de paiement prêt
            pour votre formule. Rien n’est prélevé sans votre validation, et vous pouvez l’arrêter à tout moment.
          </p>
          <button
            type="button"
            onClick={activer}
            disabled={envoi}
            className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:bg-gold-2 disabled:opacity-60"
          >
            {envoi ? 'Activation…' : 'Activer le renouvellement assisté'}
          </button>
        </>
      )}
      {etat === 'actif' && (
        <>
          <p className="max-w-[65ch] text-sm text-muted">
            Activé : vous recevrez un lien de paiement 7 jours avant l’échéance
            {echeance ? ` du ${fmtDateCourte(echeance)}` : ''}. Rien n’est prélevé sans votre validation.
          </p>
          <Link href="/account/renouvellement/arreter" className="inline-block text-sm text-accent-ink underline">
            Arrêter le renouvellement
          </Link>
        </>
      )}
      {etat === 'en_pause' && (
        <>
          <p className="max-w-[65ch] text-sm text-muted">
            En pause jusqu’au {fmtDateCourte(pauseJusquAu)} : aucun rappel d’ici là, puis un seul message pour reprendre.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={activer}
              disabled={envoi}
              className="rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-ivory transition hover:border-accent disabled:opacity-60"
            >
              {envoi ? 'Reprise…' : 'Reprendre maintenant'}
            </button>
            <Link href="/account/renouvellement/arreter" className="text-sm text-accent-ink underline">
              Arrêter le renouvellement
            </Link>
          </div>
        </>
      )}
      {erreur && (
        <p role="alert" className="text-sm text-down">
          {erreur}
        </p>
      )}
    </section>
  );
}
