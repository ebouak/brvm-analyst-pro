import type { SupabaseClient } from '@supabase/supabase-js';
import { buildSystemPrompt } from '@/lib/whatsappAgent/systemPrompt';
import { callAgentLlm, type ChatMessage } from '@/lib/whatsappAgent/callAgentLlm';
import { CASCADE_EMAIL } from '@/lib/server/redacteur';
import { OUTILS, executerOutil } from '@/lib/agent/outils';
import { FICHE_PRODUIT } from './ficheProduit';
import { validerBrouillon } from './validerBrouillon';
import { composerMessageIa } from './champsIa';

/**
 * Brouillon de réponse à un message du formulaire de contact. Il n'est JAMAIS
 * envoyé tel quel : l'exploitant le relit, le corrige et clique « Envoyer »
 * (décision du 2026-10-21).
 *
 * Outils : marché seulement. L'auteur du message n'est pas authentifié — un
 * outil de compte (portefeuille, alertes) n'a aucun sens ici, et il est refusé
 * à l'exécution même si un modèle le réclamait.
 */
const OUTILS_MARCHE = new Set([
  'cours_valeur',
  'historique_valeur',
  'dividendes_valeur',
  'actualites_valeur',
  'liquidite_valeur',
  'palmares_seance',
]);

export interface MessageContact {
  prenom: string | null;
  page: string | null;
  message: string;
}

/**
 * Ce que la réponse automatique doit pouvoir relire après la génération :
 * les retours d'outils (seule source admise pour les chiffres) et la fin du
 * dernier appel (texte coupé ou non). Facultatif : la console n'en a pas besoin.
 */
export interface TraceGeneration {
  sortiesOutils: string[];
  finishReason: string | null | undefined;
}

export interface OptionsBrouillon {
  /** Instant (ms epoch) au-delà duquel plus aucun appel IA n'est lancé. */
  echeance?: number;
  trace?: TraceGeneration;
}

export type ResultatBrouillon = { brouillon: string } | { brouillon: ''; raison: string };

export async function genererBrouillon(db: SupabaseClient, m: MessageContact, options: OptionsBrouillon = {}): Promise<ResultatBrouillon> {
  const systeme = [
    buildSystemPrompt({ watchlist: [], canal: 'email', outils: true }),
    FICHE_PRODUIT,
  ]
    .filter(Boolean)
    .join('\n\n');

  const messages: ChatMessage[] = [
    { role: 'system', content: systeme },
    {
      role: 'user',
      content: composerMessageIa(m),
    },
  ];

  const outils = {
    definitions: OUTILS.filter((o) => OUTILS_MARCHE.has(o.function.name)),
    executer: async (nom: string, args: Record<string, unknown>) => {
      const resultat = OUTILS_MARCHE.has(nom)
        ? await executerOutil(db, '', nom, args)
        : { erreur: 'Outil indisponible dans ce contexte.' };
      options.trace?.sortiesOutils.push(JSON.stringify(resultat));
      return resultat;
    },
  };

  let raison = 'Aucun fournisseur LLM disponible.';
  for (let essai = 0; essai < 2; essai++) {
    // Claude en tête pour les e-mails (réponses très structurées, choix de
    // l'exploitant du 2026-11-29), la cascade habituelle derrière.
    const sortie = await callAgentLlm(messages, outils, {
      fournisseurs: CASCADE_EMAIL,
      effortClaude: 'medium',
      ...(options.echeance !== undefined ? { echeance: options.echeance } : {}),
      surFin: (fin) => {
        if (options.trace) options.trace.finishReason = fin;
      },
    });
    if (!sortie) return { brouillon: '', raison };
    const verdict = validerBrouillon(sortie);
    if (verdict.ok) return { brouillon: verdict.texte };
    raison = verdict.raison;
    // Une seule seconde chance, avec la raison du refus.
    messages.push(
      { role: 'assistant', content: sortie },
      { role: 'user', content: `Ce brouillon est refusé : ${verdict.raison} Réécris-le entièrement en respectant les règles.` },
    );
  }
  return { brouillon: '', raison };
}
