'use client';

import Link from 'next/link';
import { useState } from 'react';
import { offresPour, RAISONS, type Offre, type Raison } from '@/lib/billing/renouvellement';
import { fmtDateCourte } from '@/lib/format';

const ETAPES = ['Confirmer les détails', 'Partager votre avis', 'Vérifier les options', 'Arrêt confirmé'] as const;

type Fin = { type: 'arret' } | { type: 'pause'; jusquAu: string | null } | { type: 'formule_inferieure' };

/**
 * Arrêt du renouvellement assisté en quatre étapes (spec 2026-11-28). Une seule offre de
 * rétention, toujours à côté d'un bouton « Confirmer l'arrêt » visible : aucune obstruction.
 */
export function ArretClient({
  formuleCode,
  formuleNom,
  echeance,
  alertesActives,
}: {
  formuleCode: string | null;
  formuleNom: string;
  echeance: string | null;
  alertesActives: number;
}) {
  const [etape, setEtape] = useState(0);
  const [raison, setRaison] = useState<Raison | null>(null);
  const [commentaire, setCommentaire] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [fin, setFin] = useState<Fin | null>(null);

  async function envoyer(corps: Record<string, unknown>, issue: (j: { pauseJusquAu?: string | null }) => Fin) {
    setEnvoi(true);
    setErreur(null);
    const r = await fetch('/api/account/renouvellement', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...corps, raison, commentaire }),
    }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; erreur?: string; pauseJusquAu?: string | null } | null;
    setEnvoi(false);
    if (!j?.ok) {
      setErreur(j?.erreur ?? 'Action impossible pour le moment. Réessayez.');
      return;
    }
    setFin(issue(j));
    setEtape(3);
  }

  const offres = offresPour(raison, formuleCode);
  const libelleOffre = (o: Offre) =>
    o.type === 'pause' ? `Mettre en pause ${o.mois} mois` : 'Renouveler plutôt en Premium, moins cher';
  const choisirOffre = (o: Offre) =>
    o.type === 'pause'
      ? envoyer({ action: 'pause', mois: o.mois }, (j) => ({ type: 'pause', jusquAu: j.pauseJusquAu ?? null }))
      : envoyer({ action: 'formule_inferieure' }, () => ({ type: 'formule_inferieure' }));

  const btnPrincipal = 'rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-bg transition hover:bg-gold-2 disabled:opacity-60';
  const btnSecond = 'rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-ivory transition hover:border-accent disabled:opacity-60';

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-6">
      <div className="grid gap-6 rounded-panel border border-border bg-surface p-5 md:grid-cols-[220px_minmax(0,1fr)] md:p-8">
        <nav aria-label="Étapes" className="rounded-lg bg-sunken p-4">
          <p className="text-sm text-muted">Arrêter le renouvellement</p>
          <ol className="mt-3 space-y-3">
            {ETAPES.map((e, i) => (
              <li key={e} className="flex items-center gap-2 text-sm" aria-current={i === etape ? 'step' : undefined}>
                <span
                  className={`tabular flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs ${
                    i <= etape ? 'border-accent-ink text-accent-ink' : 'border-border text-faint'
                  }`}
                >
                  {i + 1}
                </span>
                <span className={i === etape ? 'font-semibold text-ivory' : 'text-muted'}>{e}</span>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 space-y-5">
          {etape === 0 && (
            <>
              <h1 className="font-display text-2xl text-ivory">Avant d’arrêter, voici ce qui se passe</h1>
              <ul className="space-y-2 text-sm text-muted">
                <li>
                  Votre formule <span className="text-ivory">{formuleNom}</span> reste ouverte jusqu’au{' '}
                  <span className="text-ivory">{fmtDateCourte(echeance)}</span>.
                </li>
                <li>Vous ne recevrez plus de lien de paiement avant l’échéance.</li>
                <li>Rien ne vous est prélevé, avec ou sans renouvellement assisté.</li>
              </ul>
              <div className="flex flex-wrap gap-3">
                <button type="button" className={btnPrincipal} onClick={() => setEtape(1)}>
                  Continuer
                </button>
                <Link href="/account/plan" className={btnSecond}>
                  Garder mon renouvellement
                </Link>
              </div>
            </>
          )}

          {etape === 1 && (
            <>
              <h1 className="font-display text-2xl text-ivory">Pourquoi arrêtez-vous ? (facultatif)</h1>
              <fieldset className="space-y-2">
                <legend className="sr-only">Raison de l’arrêt</legend>
                {RAISONS.map((r) => (
                  <label key={r.code} className="flex cursor-pointer items-center gap-2 text-sm text-ivory">
                    <input
                      type="radio"
                      name="raison"
                      value={r.code}
                      checked={raison === r.code}
                      onChange={() => setRaison(r.code)}
                    />
                    {r.libelle}
                  </label>
                ))}
              </fieldset>
              <label className="block text-sm text-muted">
                Un mot de plus ? (facultatif, 500 caractères au plus)
                <textarea
                  value={commentaire}
                  onChange={(e) => setCommentaire(e.target.value.slice(0, 500))}
                  rows={3}
                  className="mt-1 w-full rounded-lg border border-border bg-bg p-2 text-sm text-ivory"
                />
              </label>
              <div className="flex flex-wrap gap-3">
                <button type="button" className={btnPrincipal} onClick={() => setEtape(2)}>
                  Continuer
                </button>
                <button type="button" className={btnSecond} onClick={() => setEtape(0)}>
                  Retour
                </button>
              </div>
            </>
          )}

          {etape === 2 && (
            <>
              <h1 className="font-display text-2xl text-ivory">Une autre option vous conviendrait-elle ?</h1>
              <div className="rounded-lg border border-border/70 p-4 text-sm">
                <p className="font-medium text-ivory">Sans renouvellement, à partir du {fmtDateCourte(echeance)} :</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
                  {alertesActives > 0 && (
                    <li>
                      vos <span className="tabular text-ivory">{alertesActives}</span> alerte{alertesActives > 1 ? 's' : ''} de
                      cours ne vous seront plus envoyée{alertesActives > 1 ? 's' : ''} ;
                    </li>
                  )}
                  <li>les dossiers PDF de vos valeurs et les analyses Premium se ferment ;</li>
                  <li>vos niveaux de l’Academy achetés restent acquis.</li>
                </ul>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {offres.map((o) => (
                  <button
                    key={o.type === 'pause' ? `pause-${o.mois}` : 'inferieure'}
                    type="button"
                    disabled={envoi}
                    onClick={() => choisirOffre(o)}
                    className={btnSecond}
                  >
                    {libelleOffre(o)}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  disabled={envoi}
                  onClick={() => envoyer({ action: 'desactiver' }, () => ({ type: 'arret' }))}
                  className="rounded-lg border border-down px-4 py-2 text-sm font-medium text-down transition hover:bg-down/10 disabled:opacity-60"
                >
                  {envoi ? 'Enregistrement…' : 'Confirmer l’arrêt du renouvellement'}
                </button>
                <Link href="/account/plan" className={btnSecond}>
                  Garder mon renouvellement
                </Link>
              </div>
              {erreur && (
                <p role="alert" className="text-sm text-down">
                  {erreur}
                </p>
              )}
            </>
          )}

          {etape === 3 && fin && (
            <>
              <h1 className="font-display text-2xl text-ivory">
                {fin.type === 'arret'
                  ? 'Le renouvellement assisté est arrêté'
                  : fin.type === 'pause'
                    ? 'Le renouvellement est en pause'
                    : 'C’est noté : vous renouvellerez en Premium'}
              </h1>
              <p className="text-sm text-muted">
                {fin.type === 'arret' &&
                  `Votre formule reste ouverte jusqu’au ${fmtDateCourte(echeance)}. Vous pouvez réactiver le renouvellement à tout moment depuis votre compte.`}
                {fin.type === 'pause' &&
                  `Aucun rappel jusqu’au ${fmtDateCourte(fin.jusquAu)}. Nous vous enverrons alors un seul message pour reprendre ; vous pouvez reprendre plus tôt depuis votre compte.`}
                {fin.type === 'formule_inferieure' &&
                  `Votre formule actuelle reste ouverte jusqu’au ${fmtDateCourte(echeance)} ; le lien de renouvellement vous proposera Premium.`}
              </p>
              <Link href="/account/plan" className={btnPrincipal}>
                Revenir à mon abonnement
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
