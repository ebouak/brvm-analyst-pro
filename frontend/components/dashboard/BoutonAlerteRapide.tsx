'use client';

import { Bell, X } from 'lucide-react';
import { useState, useTransition } from 'react';
import { creerAlerteRapide } from '@/app/dashboard/actions';

export default function BoutonAlerteRapide({
  code,
  cours,
}: {
  code: string;
  cours: number | null;
}) {
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'prix_au_dessus' | 'prix_en_dessous' | 'variation'>('prix_au_dessus');
  const [seuil, setSeuil] = useState(() => (cours && cours > 0 ? String(Math.round(cours)) : ''));
  const [msg, setMsg] = useState<{ ok: boolean; texte: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const val = Number(seuil);
    startTransition(async () => {
      const res = await creerAlerteRapide({ code, type, seuil: val });
      if (res.ok) {
        setMsg({ ok: true, texte: '✓ Alerte enregistrée' });
        setTimeout(() => {
          setOpen(false);
          setMsg(null);
        }, 1200);
      } else {
        setMsg({ ok: false, texte: res.message ?? 'Impossible de créer l’alerte' });
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setMsg(null);
          if (type !== 'variation' && cours && cours > 0 && !seuil) setSeuil(String(Math.round(cours)));
          setOpen(true);
        }}
        aria-label={`Créer une alerte sur ${code}`}
        title={`Créer une alerte sur ${code}`}
        className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-transparent text-faint transition-colors hover:border-border hover:text-accent-ink"
      >
        <Bell size={14} strokeWidth={1.75} aria-hidden />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
          onClick={() => setOpen(false)}
        >
          <form
            onSubmit={submit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-3 rounded-xl border border-border bg-surface p-4 text-left shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ivory">Alerte rapide · {code}</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fermer"
                className="text-muted hover:text-ivory"
              >
                <X size={16} strokeWidth={2} aria-hidden />
              </button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-muted">
                Condition
                <select
                  value={type}
                  onChange={(e) => {
                    const next = e.target.value as typeof type;
                    setType(next);
                    if (next === 'variation') setSeuil('5');
                    else if (cours && cours > 0) setSeuil(String(Math.round(cours)));
                  }}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ivory"
                >
                  <option value="prix_au_dessus">Cours au-dessus de (FCFA)</option>
                  <option value="prix_en_dessous">Cours en dessous de (FCFA)</option>
                  <option value="variation">Variation journalière ≥ (%)</option>
                </select>
              </label>

              <label className="block text-xs text-muted">
                Seuil ({type === 'variation' ? '%' : 'FCFA'})
                <input
                  type="number"
                  step={type === 'variation' ? '0.5' : '1'}
                  min="0.01"
                  required
                  value={seuil}
                  onChange={(e) => setSeuil(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-ivory"
                />
              </label>
            </div>

            {msg && (
              <p className={`text-xs ${msg.ok ? 'text-up' : 'text-down'}`} role="status">
                {msg.texte}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs text-muted hover:text-ivory"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={pending}
                className="rounded-lg bg-accent px-4 py-1.5 text-xs font-semibold text-bg disabled:opacity-50"
              >
                {pending ? 'Création…' : 'Créer l’alerte'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
