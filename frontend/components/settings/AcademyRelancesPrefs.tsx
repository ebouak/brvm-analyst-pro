'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * E-mails de l'Academy : rappels de progression (0272) et bilan hebdomadaire (0299).
 *
 * RGPD.
 *  - Rappels : après 5 jours sans activité, la leçon suivante d'un parcours
 *    commencé — au plus un e-mail tous les 14 jours, sans offre commerciale.
 *    Base légale : intérêt légitime.
 *  - Bilan : le lundi, aux inscrits de la formation complète, seulement les
 *    semaines où une leçon a été terminée. Base légale : exécution du contrat
 *    (suivi d'une formation payée) et intérêt légitime.
 * D'où des cases COCHÉES par défaut, retirables ici et depuis chaque e-mail
 * (lien d'arrêt + désabonnement « un clic »), qui écrivent les mêmes colonnes.
 *
 * Ce composant n'écrit QUE `academy_relances` et `academy_bilan` : jamais les
 * colonnes de liaison (telegram_chat_id, whatsapp_*) que le verrou 0162
 * réserve au serveur.
 */

type Colonne = 'academy_relances' | 'academy_bilan';
type Etat = 'chargement' | 'pret' | 'envoi' | 'erreur' | 'indisponible';

const ABSENTE = ['42703', 'PGRST204', 'PGRST205'];

export default function AcademyRelancesPrefs({ userId }: { userId: string }) {
  const [valeurs, setValeurs] = useState<Record<Colonne, boolean>>({ academy_relances: true, academy_bilan: true });
  // Colonne academy_bilan présente (0299 appliquée) ?
  const [bilanDispo, setBilanDispo] = useState(true);
  const [etat, setEtat] = useState<Etat>('chargement');
  const [message, setMessage] = useState<string | null>(null);
  const supabase = createClient();

  const charger = useCallback(async () => {
    let res = await supabase
      .from('notification_prefs')
      .select('academy_relances, academy_bilan')
      .eq('user_id', userId)
      .maybeSingle();
    let avecBilan = true;
    if (res.error && ABSENTE.includes(res.error.code ?? '')) {
      // 0299 pas encore appliquée : seule la case des rappels est montrée.
      avecBilan = false;
      res = (await supabase
        .from('notification_prefs')
        .select('academy_relances')
        .eq('user_id', userId)
        .maybeSingle()) as typeof res;
    }
    if (res.error) {
      // Colonne absente (0272 non appliquée) : on se tait plutôt que d'afficher une erreur technique.
      if (ABSENTE.includes(res.error.code ?? '')) {
        setEtat('indisponible');
        return;
      }
      setEtat('erreur');
      setMessage(res.error.message);
      return;
    }
    // Pas de ligne = valeurs par défaut des colonnes (vrai).
    const d = res.data as Partial<Record<Colonne, boolean>> | null;
    setValeurs({ academy_relances: d?.academy_relances ?? true, academy_bilan: d?.academy_bilan ?? true });
    setBilanDispo(avecBilan);
    setEtat('pret');
  }, [supabase, userId]);

  useEffect(() => {
    void charger();
  }, [charger]);

  const enregistrer = async (colonne: Colonne, valeur: boolean) => {
    setEtat('envoi');
    setMessage(null);
    const avant = valeurs[colonne];
    setValeurs((v) => ({ ...v, [colonne]: valeur }));
    // Une seule colonne par écriture (jamais les colonnes de liaison, verrou 0162).
    const { error } =
      colonne === 'academy_bilan'
        ? await supabase.from('notification_prefs').upsert({ user_id: userId, academy_bilan: valeur }, { onConflict: 'user_id' })
        : await supabase
            .from('notification_prefs')
            .upsert({ user_id: userId, academy_relances: valeur }, { onConflict: 'user_id' });
    if (error) {
      setValeurs((v) => ({ ...v, [colonne]: avant }));
      setEtat('erreur');
      setMessage(error.message);
      return;
    }
    setEtat('pret');
  };

  if (etat === 'indisponible') return null;

  return (
    <section className="rounded-panel border border-border bg-surface p-5">
      <h2 className="font-display text-lg text-ivory">Academy</h2>
      <label className="mt-4 flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={valeurs.academy_relances}
          disabled={etat !== 'pret'}
          onChange={(e) => void enregistrer('academy_relances', e.target.checked)}
          className="mt-1 h-4 w-4 accent-accent"
        />
        <span>
          <span className="text-ivory">Rappels de progression par e-mail</span>
          <span className="mt-0.5 block text-xs text-faint">
            Après 5 jours sans activité sur un parcours commencé, un e-mail indique la leçon suivante. Au plus un
            tous les 14 jours, jamais une fois l&apos;examen du niveau réussi.
          </span>
        </span>
      </label>
      {bilanDispo && (
        <label className="mt-4 flex items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={valeurs.academy_bilan}
            disabled={etat !== 'pret'}
            onChange={(e) => void enregistrer('academy_bilan', e.target.checked)}
            className="mt-1 h-4 w-4 accent-accent"
          />
          <span>
            <span className="text-ivory">
              Bilan hebdomadaire de votre formation (le lundi, seulement les semaines où vous avez terminé une leçon)
            </span>
            <span className="mt-0.5 block text-xs text-faint">
              Réservé aux inscrits de la formation complète : les leçons terminées dans la semaine, votre avancement
              par cours et la leçon suivante.
            </span>
          </span>
        </label>
      )}
      {etat === 'erreur' && message && <p className="mt-3 text-xs text-down">Enregistrement impossible : {message}</p>}
    </section>
  );
}
