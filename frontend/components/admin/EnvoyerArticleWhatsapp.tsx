'use client';

import { useState, useTransition } from 'react';
import { Send } from 'lucide-react';
import { envoyerArticleSurMonWhatsapp } from '@/app/admin/articles/actions';

/** Envoie le visuel carré + texte + hashtags d'un article publié sur le WhatsApp exploitant. */
export default function EnvoyerArticleWhatsapp({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);

  return (
    <div className="space-y-1">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setMsg(null);
          start(async () => {
            const r = await envoyerArticleSurMonWhatsapp(id);
            setMsg({ ok: r.ok, texte: r.message });
          });
        }}
        className="inline-flex items-center gap-1.5 rounded-lg border border-up/40 px-3 py-1.5 text-xs text-up transition hover:bg-up/10 disabled:opacity-40"
      >
        <Send size={12} aria-hidden />
        {pending ? 'Envoi WhatsApp…' : 'Envoyer sur mon WhatsApp'}
      </button>
      {msg && (
        <p role="status" className={`text-[11px] ${msg.ok ? 'text-up' : 'text-down'}`}>
          {msg.texte}
        </p>
      )}
    </div>
  );
}
