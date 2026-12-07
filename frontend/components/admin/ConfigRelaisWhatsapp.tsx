'use client';

import { useState, useTransition } from 'react';
import { Send, Check, AlertTriangle } from 'lucide-react';
import {
  sauverConfigWhatsappTikTok,
  toutEnvoyerTikTokSurWhatsapp,
} from '@/app/admin/reseaux/tiktok/actions';

export interface LiaisonOption {
  chatId: string;
  libelle: string;
}

export interface ConfigGlobalVue {
  destinataire: string | null;
  auto: boolean;
}

export default function ConfigRelaisWhatsapp({
  peutConfigurer,
  liaisonsAdmin,
  destinationManuelle,
  configGlobal,
  wahaPrete,
  nbARelayer,
}: {
  peutConfigurer: boolean;
  /** Destinations admises pour le relais AUTOMATIQUE (WESTBOURSE + liaisons appairées). */
  liaisonsAdmin: LiaisonOption[];
  /** Destination des envois manuels : le numéro WESTBOURSE seul, null si sa session est indisponible. */
  destinationManuelle: LiaisonOption | null;
  configGlobal: ConfigGlobalVue | null;
  wahaPrete: boolean;
  nbARelayer: number;
}) {
  const liaisonPerso = destinationManuelle;
  const [chatIdChoisi, setChatIdChoisi] = useState(configGlobal?.destinataire ?? '');
  const [auto, setAuto] = useState(configGlobal?.auto ?? false);
  const [pendingSave, startSave] = useTransition();
  const [pendingLot, startLot] = useTransition();
  const [retourSave, setRetourSave] = useState<{ ok: boolean; texte: string } | null>(null);
  const [retourLot, setRetourLot] = useState<{ ok: boolean; texte: string } | null>(null);

  const pretPerso = wahaPrete && Boolean(liaisonPerso);

  return (
    <section className="space-y-4 rounded-panel border border-up/35 bg-up/[0.05] p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base text-ivory">
            Relais manuel via WhatsApp (contournement TikTok)
          </h2>
          <p className="mt-1 text-xs text-muted">
            Recevez sur le WhatsApp WESTBOURSE (conversation « Vous ») la vidéo (ou le visuel) suivie du texte + hashtags prêt à copier-coller sur TikTok.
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

      {/* Action personnelle de l'administrateur connecté */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-bg/40 px-4 py-3">
        <div className="text-xs">
          {liaisonPerso ? (
            <p className="text-ivory">
              Envoi manuel vers : <b className="text-up">{liaisonPerso.libelle}</b>
            </p>
          ) : (
            <p className="text-warn">
              Session WhatsApp WESTBOURSE indisponible (serveur WAHA injoignable ou session non connectée) :
              l’envoi en 1 clic est suspendu, rien ne part vers un autre numéro.
            </p>
          )}
        </div>

        {nbARelayer > 0 && (
          <button
            type="button"
            disabled={pendingLot || !pretPerso}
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
            {pendingLot
              ? 'Envoi en cours…'
              : `Tout envoyer sur WhatsApp (${Math.min(4, nbARelayer)}${nbARelayer > 4 ? ' max / lot' : ''})`}
          </button>
        )}
      </div>

      {retourLot && (
        <p role="status" className={`text-xs font-medium ${retourLot.ok ? 'text-up' : 'text-down'}`}>
          {retourLot.texte}
        </p>
      )}

      {/* Réglage global des crons automatiques : strictement réservé à settings.write */}
      {peutConfigurer && configGlobal && (
        <div className="space-y-3 border-t border-border/60 pt-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[260px] flex-1 space-y-1 text-xs text-muted">
              Relais automatique quotidien (numéro WESTBOURSE ou WhatsApp prouvé par appairage)
              <select
                value={chatIdChoisi}
                onChange={(e) => setChatIdChoisi(e.target.value)}
                className="w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ivory"
              >
                <option value="">Désactivé (aucun envoi automatique)</option>
                {liaisonsAdmin.map((l) => (
                  <option key={l.chatId} value={l.chatId}>
                    {l.libelle}
                  </option>
                ))}
                {configGlobal.destinataire &&
                  !liaisonsAdmin.some((l) => l.chatId === configGlobal.destinataire) && (
                    <option value={configGlobal.destinataire}>
                      Liaison configurée ({configGlobal.destinataire})
                    </option>
                  )}
              </select>
            </label>

            <button
              type="button"
              disabled={pendingSave}
              onClick={() => {
                setRetourSave(null);
                startSave(async () => {
                  const r = await sauverConfigWhatsappTikTok(chatIdChoisi, auto);
                  if (r.ok) {
                    setRetourSave({
                      ok: true,
                      texte: r.destinataire
                        ? 'Relais automatique enregistré.'
                        : 'Relais automatique désactivé.',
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
          </div>

          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              checked={auto && Boolean(chatIdChoisi)}
              disabled={!chatIdChoisi}
              onChange={(e) => setAuto(e.target.checked)}
            />
            Activer l’envoi automatique sur ce WhatsApp dès qu’une vidéo de séance ou un article social est prêt
          </label>

          {retourSave && (
            <p role="status" className={`flex items-center gap-1 text-xs ${retourSave.ok ? 'text-up' : 'text-down'}`}>
              {retourSave.ok && <Check size={13} aria-hidden />}
              {retourSave.texte}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
