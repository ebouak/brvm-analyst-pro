// frontend/lib/whatsappAgent/callAgentLlm.ts
import 'server-only';
import { accepteOutils, redacteursDisponibles, CASCADE_REDACTION, type FournisseurRedaction } from '@/lib/server/redacteur';
import { appelerFournisseur } from '@/lib/server/appelFournisseur';
import type { BlocClaude } from '@/lib/llm/claudeTraduction';
import type { DefinitionOutil } from '@/lib/agent/outils';
import { delaiAppel } from './delai';
import { reponseTronquee } from './troncature';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string | null;
  /* Champs du protocole d'outils (compatible OpenAI : DeepSeek, Gemini, Grok).
     Absents des messages ordinaires. */
  tool_calls?: Array<{
    id: string;
    type: 'function';
    function: { name: string; arguments: string };
  }>;
  tool_call_id?: string;
  /** Blocs d'origine d'une réponse de Claude (réflexion comprise), à lui renvoyer tels quels. */
  claude_blocs?: BlocClaude[];
}

export interface BoiteAOutils {
  definitions: DefinitionOutil[];
  executer: (nom: string, args: Record<string, unknown>) => Promise<unknown>;
}

/**
 * Nombre maximal d'allers-retours modèle ↔ outils pour UN message utilisateur.
 * Borne stricte et non négociable : sans elle, un modèle qui boucle sur un
 * outil renvoyant toujours la même chose consommerait des appels payants
 * jusqu'au délai d'expiration de la fonction. Trois tours suffisent largement
 * — « mon portefeuille et le cours de SNTS » en demande deux.
 */
const MAX_TOURS = 3;

/**
 * Cascade commune (lib/server/redacteur : DeepSeek → Claude → Gemini → Grok →
 * OpenAI), adaptée à une conversation multi-tour. Chaque appel passe par
 * appelerFournisseur, qui parle Chat Completions ou l'API Messages de Claude.
 *
 * Le message de l'assistant portant des appels d'outils est réinjecté TEL QUEL
 * (plus bas) : Gemini y range une signature de pensée et refuse le tour
 * suivant si on la retire — mesuré le 2026-10-05.
 *
 * Le second paramètre est FACULTATIF : sans lui, le comportement est
 * exactement celui d'avant (un aller-retour, aucun outil). C'est ce qui permet
 * d'activer les outils sur Telegram sans rien changer au chemin WhatsApp, qui
 * est en production et que je ne peux pas éprouver ici.
 */
/**
 * Ce que la cascade a réellement fait, pour le compte rendu à l'exploitant.
 * Objet MUTABLE passé par l'appelant : le type de retour (string | null) reste
 * celui d'avant, donc aucun autre appelant n'est touché. Jamais de clé ni de contenu.
 */
export interface TraceAgentLlm {
  /** Fournisseur dont la réponse a été retenue ; null tant qu'aucun n'a abouti. */
  fournisseur: string | null;
  /** Noms des outils appelés (hors fournisseurs abandonnés). */
  outils: string[];
}

export interface OptionsAgentLlm {
  /** Rempli au fil de l'appel (voir TraceAgentLlm). */
  trace?: TraceAgentLlm;
  /**
   * Instant (ms epoch) au-delà duquel plus aucun appel n'est lancé. Chaque
   * appel reçoit le temps restant (≤ 60 s) au lieu de 30 s fixes — voir delai.ts.
   */
  echeance?: number;
  /** Ordre des fournisseurs (défaut : CASCADE_REDACTION ; e-mails : CASCADE_EMAIL). */
  fournisseurs?: readonly FournisseurRedaction[];
  /** Profondeur de réflexion de Claude (défaut : low). */
  effortClaude?: 'low' | 'medium' | 'high';
  /**
   * Appelé avec le `finish_reason` du fournisseur quand une réponse finale est
   * renvoyée (« stop », « length »…), null s'il n'en donne pas. Absent = aucun
   * changement. Sert à détecter un texte COUPÉ : callAgentLlm ne renvoie que le
   * contenu, et un texte tronqué par la limite de jetons a l'air d'une réponse.
   */
  surFin?: (finishReason: string | null) => void;
}

export async function callAgentLlm(
  messages: ChatMessage[],
  outils?: BoiteAOutils,
  options: OptionsAgentLlm = {},
): Promise<string | null> {
  // Une boucle d'outils saute les fournisseurs qui ne savent pas appeler
  // d'outils par Chat Completions (OpenAI, voir accepteOutils).
  const providers = (await redacteursDisponibles(options.fournisseurs ?? CASCADE_REDACTION)).filter(
    (r) => !outils || accepteOutils(r.fournisseur),
  );

  for (const p of providers) {
    try {
      /* Chaque fournisseur repart de la conversation d'origine : un historique
         d'outils à moitié construit par un fournisseur tombé en panne serait
         incohérent pour le suivant. */
      const fil: ChatMessage[] = [...messages];
      const outilsDuFournisseur: string[] = [];

      for (let tour = 0; tour < MAX_TOURS; tour++) {
        const delai = delaiAppel(Date.now(), options.echeance);
        if (delai === null) {
          console.warn(`[agent-llm] échéance atteinte avant ${p.fournisseur} (tour ${tour + 1})`);
          return null;
        }
        const rep = await appelerFournisseur(p, {
          messages: fil,
          temperature: 0.3,
          maxTokens: 2000,
          outils: outils?.definitions,
          effortClaude: options.effortClaude,
          timeoutMs: delai,
        });
        // Chaque abandon est journalisé (fournisseur + raison, jamais la clé) :
        // un repli qui échoue en silence ne se voit que le jour où il sert.
        if (!rep.ok) {
          console.warn(`[agent-llm] ${p.fournisseur} : ${rep.motif}`);
          break; // fournisseur suivant
        }
        // Réponse coupée par la limite de jetons : échec de CE fournisseur (jamais
        // de texte tronqué envoyé), on passe au suivant — comme lib/server/redacteur.ts.
        if (reponseTronquee(rep.finish_reason ?? undefined)) {
          console.warn(`[agent-llm] ${p.fournisseur} : réponse tronquée (finish_reason=length)`);
          break;
        }
        const msg = rep.message as ChatMessage;

        const appels = msg.tool_calls;
        if (!outils || !appels || appels.length === 0) {
          if (msg.content) {
            options.surFin?.(rep.finish_reason);
            if (options.trace) {
              options.trace.fournisseur = p.fournisseur;
              options.trace.outils = outilsDuFournisseur;
            }
            return msg.content;
          }
          console.warn(`[agent-llm] ${p.fournisseur} : réponse vide`);
          break;
        }
        if (tour === MAX_TOURS - 1) console.warn(`[agent-llm] ${p.fournisseur} : ${MAX_TOURS} tours d'outils sans réponse`);

        // Le message de l'assistant PORTANT les appels doit être réinjecté tel
        // quel : les fournisseurs rejettent un résultat d'outil orphelin.
        fil.push(msg);

        for (const appel of appels) {
          let args: Record<string, unknown> = {};
          try {
            args = JSON.parse(appel.function.arguments || '{}');
          } catch {
            /* Arguments illisibles : on exécute quand même avec un objet vide,
               l'outil répondra « erreur » plutôt que de faire échouer le tour. */
          }
          outilsDuFournisseur.push(appel.function.name);
          const resultat = await outils.executer(appel.function.name, args);
          fil.push({
            role: 'tool',
            tool_call_id: appel.id,
            content: JSON.stringify(resultat),
          });
        }
      }
    } catch (e) {
      const nom = (e as Error).name;
      console.warn(`[agent-llm] ${p.fournisseur} : ${nom === 'TimeoutError' || nom === 'AbortError' ? 'délai dépassé' : `erreur (${nom})`}`);
    }
  }
  return null;
}
