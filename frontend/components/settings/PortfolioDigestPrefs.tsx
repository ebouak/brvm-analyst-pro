'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Préférence d'envoi quotidien du brief portefeuille (migration 0306).
 *
 * Se masque silencieusement tant que la colonne `portfolio_digest` n'est pas
 * encore présente en base (codes 42703 / PGRST204 / PGRST205). N'écrit QUE la
 * colonne `portfolio_digest` (jamais les colonnes de liaison verrouillées 0162).
 */
const ABSENTE = ['42703', 'PGRST204', 'PGRST205'];
type Etat = 'chargement' | 'pret' | 'envoi' | 'erreur' | 'indisponible';

export default function PortfolioDigestPrefs({ userId }: { userId: string }) {
  const [actif, setActif] = useState(true);
  const [etat, setEtat] = useState<Etat>('chargement');
  const [message, setMessage] = useState<string | null>(null);
  const supabase = createClient();

  const charger = useCallback(async () => {
    const { data, error } = await supabase
      .from('notification_prefs')
      .select('portfolio_digest')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      if (ABSENTE.includes(error.code ?? '')) {
        setEtat('indisponible');
        return;
      }
      setEtat('erreur');
      setMessage(error.message);
      return;
    }
    setActif((data as { portfolio_digest?: boolean } | null)?.portfolio_digest ?? true);
    setEtat('pret');
  }, [supabase, userId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const basculer = async (valeur: boolean) => {
    setEtat('envoi');
    setMessage(null);
    const avant = actif;
    setActif(valeur);
    const { error } = await supabase
      .from('notification_prefs')
      .upsert({ user_id: userId, portfolio_digest: valeur }, { onConflict: 'user_id' });
    if (error) {
      setActif(avant);
      setEtat('erreur');
      setMessage(error.message);
      return;
    }
    setEtat('pret');
  };

  if (etat === 'indisponible') return null;

  return (
    <section className="rounded-panel border border-border bg-surface p-5">
      <h2 className="font-display text-lg text-ivory">Brief portefeuille quotidien</h2>
      <label className="mt-4 flex items-start gap-3 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={actif}
          disabled={etat === 'chargement' || etat === 'envoi'}
          onChange={(e) => void basculer(e.target.checked)}
          className="mt-1 h-4 w-4 rounded border-border bg-bg accent-accent"
        />
        <span>
          <span className="font-medium text-ivory block">
            Recevoir le brief de mon portefeuille par e-mail (16:30 UTC, jours de séance)
          </span>
          <span className="text-xs text-muted block mt-1">
            Résumé personnalisé de vos positions et de votre watchlist : variation du jour, meilleure/moins bonne ligne, signaux et actualités. Inclus dans Premium.
          </span>
        </span>
      </label>
      {etat === 'erreur' && message && (
        <p className="mt-3 text-xs text-down">{message}</p>
      )}
    </section>
  );
}
