import 'server-only';
import { resolveApiKey } from '@/lib/server/apiKeys';
import { MODELE_LLM, URL_LLM } from '@/lib/server/llmModels';
import { avecCharte, avecFormatFr, LecteurSse, type MessageLlm } from '@/lib/llm/redaction';
import { appelerFournisseur, corpsChatCompletions } from '@/lib/server/appelFournisseur';
import { redigerClaudeEnFlux } from '@/lib/server/redacteurClaude';

/**
 * Cascade UNIQUE de rédaction : DeepSeek → Claude → Gemini Flash → Grok → OpenAI.
 *
 * Avant ce module, chaque route portait sa propre liste de fournisseurs, en
 * dur, et elles avaient divergé (Mistral seul ici, Grok absent là). Mesuré le
 * 2026-10-05 sur un même commentaire : DeepSeek 1,9 s en bon français,
 * Gemini 3.8 Flash 1 s une fois la réflexion bridée, Grok 4.6 correct mais
 * 65 s. Mistral sort de la rédaction : son palier gratuit répond 429 presque
 * toujours, il ne servait de repli qu'en apparence.
 *
 * L'ordre ne dit pas « le meilleur d'abord » : sur des données fournies et des
 * consignes strictes, ils écrivent un texte équivalent. Il dit « le plus
 * rapide et le moins cher d'abord, des secours réels derrière ».
 *
 * CLAUDE ET OPENAI (choix de l'exploitant, 2026-11-29). Claude (API officielle,
 * SDK Anthropic — voir appelFournisseur.ts) prend la main dès que DeepSeek
 * tombe (crédit épuisé, panne), et passe EN TÊTE des réponses aux e-mails
 * (`CASCADE_EMAIL`). OpenAI ferme la marche. Un fournisseur sans clé est
 * simplement absent de la cascade, comme avant.
 */
export type FournisseurRedaction = 'codecraft' | 'deepseek' | 'anthropic' | 'gemini' | 'xai' | 'openai';

/** Cascade par défaut : Claude → Gemini → DeepSeek → OpenAI → xAI (les clés actives en tête). */
export const CASCADE_REDACTION: readonly FournisseurRedaction[] = ['anthropic', 'gemini', 'deepseek', 'openai', 'xai'];

/** Réponses aux e-mails : Claude → Gemini → DeepSeek → OpenAI → xAI. */
export const CASCADE_EMAIL: readonly FournisseurRedaction[] = ['anthropic', 'gemini', 'deepseek', 'openai', 'xai'];

/**
 * Peut-il appeler des outils par Chat Completions ? Pas OpenAI : sur ses
 * modèles GPT-6.2, l'appel d'outils exige l'API Responses (documentation
 * OpenAI, 2026-11). Une boucle d'outils le saute ; Claude couvre ce repli.
 */
export function accepteOutils(f: FournisseurRedaction): boolean {
  return f !== 'openai';
}

export interface Redacteur {
  fournisseur: FournisseurRedaction;
  modele: string;
  url: string;
  cle: string;
}

export interface OptionsRedaction {
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  /** Ajoute la consigne de nombres à la française (défaut : oui). */
  formatFr?: boolean;
  /**
   * Ajoute la charte de rédaction (lib/llm/redaction, défaut : oui). À couper
   * seulement pour une sortie qui n'est pas lue par un humain (routage JSON).
   */
  charte?: boolean;
  /** Profondeur de réflexion de Claude (défaut : low). */
  effortClaude?: 'low' | 'medium' | 'high';
  /** Demande une sortie JSON (`response_format: json_object`). */
  json?: boolean;
  /**
   * Garde-fou appliqué à la sortie. Une sortie refusée fait passer au
   * fournisseur SUIVANT plutôt que d'échouer : un autre modèle peut respecter
   * la règle que le premier a enfreinte.
   */
  accepter?: (texte: string) => boolean;
  /**
   * Sous-ensemble de la cascade, DANS L'ORDRE DONNÉ (CASCADE_EMAIL met Claude
   * en tête). Pour un texte attendu dans une
   * page, Grok (65 s mesurées) ferait attendre le lecteur : mieux vaut le repli
   * déterministe.
   */
  fournisseurs?: readonly FournisseurRedaction[];
}

export interface Redaction {
  texte: string;
  fournisseur: FournisseurRedaction;
  modele: string;
}

/** Fournisseurs dont la clé est configurée, dans l'ordre de la cascade. */
export async function redacteursDisponibles(
  fournisseurs: readonly FournisseurRedaction[] = CASCADE_REDACTION,
): Promise<Redacteur[]> {
  const ordre = fournisseurs.filter((f, i) => fournisseurs.indexOf(f) === i);
  const cles = await Promise.all(ordre.map((f) => resolveApiKey(f)));
  return ordre.flatMap((f, i) => {
    const cle = cles[i];
    return cle ? [{ fournisseur: f, modele: MODELE_LLM[f], url: URL_LLM[f], cle }] : [];
  });
}

/** Paramètres propres à un fournisseur, à fusionner dans le corps de requête. */
export function parametresFournisseur(f: FournisseurRedaction): Record<string, unknown> {
  // Sans ce réglage, Gemini 3.8 Flash consomme `max_tokens` en réflexion et
  // rend une réponse tronquée (mesuré : 12 jetons utiles sur 300).
  return f === 'gemini' ? { reasoning_effort: 'low' } : {};
}

function consignes(messages: MessageLlm[], o: OptionsRedaction): MessageLlm[] {
  const avecStyle = o.charte === false ? messages : avecCharte(messages);
  return o.formatFr === false ? avecStyle : avecFormatFr(avecStyle);
}

/**
 * Rédaction complète (non diffusée). Renvoie null si aucun fournisseur n'a
 * produit un texte accepté — à l'appelant de retomber sur son texte
 * déterministe.
 */
export async function rediger(
  messages: MessageLlm[],
  options: OptionsRedaction = {},
): Promise<Redaction | null> {
  for (const r of await redacteursDisponibles(options.fournisseurs)) {
    const rep = await appelerFournisseur(r, {
      messages: consignes(messages, options),
      maxTokens: options.maxTokens,
      temperature: options.temperature,
      json: options.json,
      effortClaude: options.effortClaude,
      timeoutMs: options.timeoutMs ?? 60_000,
    });
    if (!rep.ok) {
      // Le motif dit QUI refuse (fournisseur, Cloudflare…), jamais la clé.
      console.warn(`[redacteur] ${r.fournisseur} : ${rep.motif}`);
      continue;
    }
    const texte = rep.message.content?.trim();
    // Une réponse coupée par la limite de jetons n'est pas un texte : elle
    // s'arrête au milieu d'une phrase et passerait les garde-fous.
    if (!texte || rep.finish_reason === 'length') continue;
    if (options.accepter && !options.accepter(texte)) {
      console.warn(`[redacteur] ${r.fournisseur} : sortie refusée par le garde-fou`);
      continue;
    }
    return { texte, fournisseur: r.fournisseur, modele: r.modele };
  }
  return null;
}

export interface RedactionEnFlux {
  fournisseur: FournisseurRedaction;
  modele: string;
  fragments: AsyncGenerator<string>;
}

/**
 * Rédaction diffusée. La cascade ne joue qu'AVANT le premier octet : une fois
 * qu'un fournisseur a accepté la requête, le texte part vers le lecteur et ne
 * peut plus être repris par un autre.
 */
export async function redigerEnFlux(
  messages: MessageLlm[],
  options: OptionsRedaction = {},
): Promise<RedactionEnFlux | null> {
  for (const r of await redacteursDisponibles(options.fournisseurs)) {
    if (r.fournisseur === 'anthropic') {
      // Claude diffuse par le SDK (événements typés, pas de SSE brut).
      const flux = await redigerClaudeEnFlux(consignes(messages, options), {
        maxTokens: options.maxTokens ?? 1500,
        timeoutMs: options.timeoutMs ?? 110_000,
        effort: options.effortClaude,
        consignesAppliquees: true,
      });
      if (flux) return flux;
      continue;
    }
    try {
      const resp = await fetch(r.url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${r.cle}` },
        body: JSON.stringify(
          corpsChatCompletions(
            r,
            { messages: consignes(messages, options), maxTokens: options.maxTokens, temperature: options.temperature, json: options.json },
            true,
          ),
        ),
        signal: AbortSignal.timeout(options.timeoutMs ?? 110_000),
      });
      if (!resp.ok || !resp.body) {
        // Le début de la réponse dit QUI refuse : un 403 de CodeCraft depuis
        // Vercel (2026-10-07) pouvait venir de Cloudflare ou du revendeur.
        const motif = (await resp.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 160);
        console.warn(`[redacteur] ${r.fournisseur} HTTP ${resp.status} ${motif}`);
        continue;
      }
      const corpsFlux = resp.body;
      async function* fragments() {
        const lecteur = corpsFlux.getReader();
        const dec = new TextDecoder();
        const sse = new LecteurSse();
        while (!sse.fini) {
          const { done, value } = await lecteur.read();
          if (done) {
            yield* sse.terminer();
            break;
          }
          yield* sse.lire(dec.decode(value, { stream: true }));
        }
        await lecteur.cancel().catch(() => undefined);
      }
      return { fournisseur: r.fournisseur, modele: r.modele, fragments: fragments() };
    } catch (e) {
      console.warn(`[redacteur] ${r.fournisseur} : ${(e as Error).name}`);
    }
  }
  return null;
}
