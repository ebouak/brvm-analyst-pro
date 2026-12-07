'use client';

import { useState, useTransition } from 'react';
import { Send, Check, AlertTriangle } from 'lucide-react';
import {
  sauverConfigWhatsappTikTok,
  toutEnvoyerTikTokSurWhatsapp,
} from '@/app/admin/reseaux/tiktok/actions';

export default function ConfigRelaisWhatsapp({
  destinataireInitial,
  source,
  autoInitial,
  wahaPrete,
  nbEnAttente,
}: {
  destinataireInitial: string;
  source: 'reglage' | 'env' | 'compte_admin' | 'aucun';
  autoInitial: boolean;
  wahaPrete: boolean;
  nbEnAttente: number;
}) {
  const [numero, setNumero] = useState(destinataireInitial);
  const [auto, setAuto] = useState(autoInitial);
  const [pendingSave, startSave] = useTransition();
  const [pendingLot, startLot] = useTransition();
  const [retourSave, setRetourSave] = useState<{ ok: boolean; texte: string } | null>(null);
  const [retourLot, setRetourLot] = useState<{ ok: boolean; texte: string } | null>(null);

  const pret = wahaPrete && Boolean(numero.trim());

  return (
    <section className="space-y-3 rounded-panel border border-up/35 bg-up/[0.05] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base text-ivory">
            Relais manuel via mon WhatsApp (contournement TikTok)
          </h2>
          <p className="mt-1 text-xs text-muted">
            Tant que l’API TikTok directe n’est pas autorisée, recevez directement sur votre WhatsApp la vidéo (ou le visuel)
            suivie du texte + hashtags prêt à copier-coller sur TikTok.
          </p>
        </div>
        <span
          className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
            wahaPrete
              ? 'border-up/40 bg-up/15 text-up'
              : 'border-down/40 bg-down/15 text-down'
          }`}
        >
          {wahaPrete ? 'Passerelle WAHA prête' : 'WAHA non configurée'}
        </span>
      </div>

      {!wahaPrete && (
        <p className="flex items-center gap-1.5 text-xs text-down">
          <AlertTriangle size={14} aria-hidden />
          Variables <code>WAHA_URL</code> et <code>WAHA_API_KEY</code> requises côté serveur pour l’envoi WhatsApp.
        </p>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-[240px] flex-1 space-y-1 text-xs text-muted">
          Mon numéro WhatsApp (avec indicatif pays, ex. +225 07… ou +33 7…)
          <input
            type="text"
            value={numero}
            onChange={(e) => setNumero(e.target.value)}
            placeholder="+225 07 00 00 00 00"
            className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ivory"
          />
        </label>

        <button
          type="button"
          disabled={pendingSave}
          onClick={() => {
            setRetourSave(null);
            startSave(async () => {
              const r = await sauverConfigWhatsappTikTok(numero, auto);
              if (r.ok) {
                setRetourSave({
                  ok: true,
                  texte: r.destinataire
                    ? 'Numéro WhatsApp enregistré.'
                    : 'Numéro effacé.',
                });
              } else {
                setRetourSave({ ok: false, texte: r.raison });
              }
            });
          }}
          className="rounded-lg border border-border bg-surface px-4 py-2 text-xs font-semibold text-ivory hover:border-accent/50 disabled:opacity-50"
        >
          {pendingSave ? 'Enregistrement…' : 'Enregistrer'}
        </button>

        {nbEnAttente > 0 && (
          <button
            type="button"
            disabled={pendingLot || !pret}
            onClick={() => {
              setRetourLot(null);
              startLot(async () => {
                const r = await toutEnvoyerTikTokSurWhatsapp();
                setRetourLot({ ok: r.ok, texte: r.message });
              });
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-up px-4 py-2 text-xs font-semibold text-bg transition hover:opacity-90 disabled:opacity-40"
          >
            <Send size={13} aria-hidden />
            {pendingLot ? 'Envoi en cours…' : `Tout envoyer sur mon WhatsApp (${nbEnAttente})`}
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <label className="flex items-center gap-2 text-muted">
          <input
            type="checkbox"
            checked={auto}
            onChange={(e) => setAuto(e.target.checked)}
          />
          Envoyer automatiquement sur mon WhatsApp dès qu’une vidéo de séance ou un article social est prêt
        </label>
        {source === 'compte_admin' && (
          <span className="text-[11px] text-faint">Pré-rempli depuis votre compte WhatsApp lié (cliquez Enregistrer pour activer les crons)</span>
        )}
      </div>

      {retourSave && (
        <p role="status" className={`flex items-center gap-1 text-xs ${retourSave.ok ? 'text-up' : 'text-down'}`}>
          {retourSave.ok && <Check size={13} aria-hidden />}
          {retourSave.texte}
        </p>
      )}
      {retourLot && (
        <p role="status" className={`text-xs font-medium ${retourLot.ok ? 'text-up' : 'text-down'}`}>
          {retourLot.texte}
        </p>
      )}
    </section>
  );
}
