/**
 * Lecture d'un PDF de publication (comptes, rapport d'activités) par un LLM,
 * scans compris : Claude d'abord, Gemini en repli.
 *
 * Pourquoi Claude en tête (2026-12-05) : depuis au moins le 2026-11-02, Gemini
 * répondait 402 à chaque appel (crédit épuisé), et l'OCR Mistral aussi. Les
 * quatre traitements qui lisent des PDF — comptes intermédiaires, agrégats,
 * complément annuel, nouvel exercice — échouaient donc tous chaque semaine.
 * Claude lit le PDF tel quel (texte ET image de chaque page), ce qui couvre
 * les scans sans OCR séparé.
 *
 * Contrat inchangé pour les appelants : `{ brut, modele }` (JSON NON validé,
 * chaque appelant garde son schéma et ses garde-fous), null si le document ne
 * peut pas être lu (trop lourd, réponse vide), exception si aucun fournisseur
 * n'a répondu. `modele` porte désormais le fournisseur : « claude:… » ou
 * « gemini:… ».
 */
import Anthropic from '@anthropic-ai/sdk';
import { resolveApiKeyForScraper } from '../hebdo/apiKey.js';
import { jsonDepuisPdf as jsonDepuisPdfGemini, jsonTolerant } from './gemini.js';

/** Modèle Claude des extractions : le même que la cascade du site (llmModels.ts). */
export const MODELE_CLAUDE_PDF = 'claude-opus-5-5';

/**
 * Requête plafonnée à 32 Mo par l'API ; le base64 gonfle d'un tiers. Au-delà,
 * Claude rend null et Gemini (qui accepte un dépôt de fichier) prend le relais
 * s'il est disponible.
 */
const PDF_MAX_OCTETS_CLAUDE = 22 * 1024 * 1024;

export interface ClesPdf {
  anthropic: string | null;
  gemini: string | null;
}

/** Clés des deux lecteurs : variable d'environnement, sinon table api_keys. */
export async function resoudreClesPdf(): Promise<ClesPdf> {
  const [anthropic, gemini] = await Promise.all([
    resolveApiKeyForScraper('anthropic'),
    resolveApiKeyForScraper('gemini'),
  ]);
  return { anthropic, gemini };
}

export const aUnLecteurPdf = (c: ClesPdf): boolean => Boolean(c.anthropic || c.gemini);

export type Lecteur = (url: string, systeme: string, consigne: string, cle: string) => Promise<{ brut: unknown; modele: string } | null>;

/** Lecture par Claude. null si le PDF dépasse la taille admise ou si la réponse est vide. */
export const jsonDepuisPdfClaude: Lecteur = async (urlPdf, systeme, consigne, cle) => {
  const pdf = await fetch(urlPdf, { signal: AbortSignal.timeout(60_000) });
  if (!pdf.ok) throw new Error(`PDF HTTP ${pdf.status}`);
  const octets = Buffer.from(await pdf.arrayBuffer());
  if (octets.length > PDF_MAX_OCTETS_CLAUDE) return null;

  const client = new Anthropic({ apiKey: cle, timeout: 600_000, maxRetries: 2 });
  // Flux : un rapport long peut demander plusieurs minutes ; finalMessage()
  // rend le message complet sans gérer les événements un à un.
  const flux = client.beta.messages.stream({
    model: MODELE_CLAUDE_PDF,
    max_tokens: 32_000,
    output_config: { effort: 'medium' },
    // Un refus de sécurité est relancé côté serveur sur le modèle de repli adapté.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    system: systeme,
    messages: [{
      role: 'user',
      content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: octets.toString('base64') } },
        { type: 'text', text: consigne },
      ],
    }],
  });
  const m = await flux.finalMessage();
  if (m.stop_reason === 'refusal') throw new Error(`Claude a refusé le document (${m.stop_details?.category ?? 'sans catégorie'})`);
  if (m.stop_reason === 'max_tokens') throw new Error('Claude : réponse tronquée (max_tokens)');
  const texte = m.content.flatMap((b) => (b.type === 'text' ? [b.text] : [])).join('').trim();
  if (!texte) return null;
  return { brut: jsonTolerant(texte), modele: m.model };
};

/**
 * Claude, puis Gemini. Un lecteur qui lève ou rend null laisse sa place au
 * suivant ; si aucun n'a pu répondre, la DERNIÈRE erreur remonte — jamais un
 * succès vide qui masquerait la panne (CLAUDE.md §9, sept semaines d'e-mails
 * muets). null seulement si au moins un lecteur a répondu sans pouvoir lire.
 */
export async function lirePdfJson(
  urlPdf: string,
  systeme: string,
  consigne: string,
  cles: ClesPdf,
  lecteurs: { claude: Lecteur; gemini: Lecteur } = { claude: jsonDepuisPdfClaude, gemini: jsonDepuisPdfGemini },
): Promise<{ brut: unknown; modele: string } | null> {
  const ordre: { nom: 'claude' | 'gemini'; cle: string | null }[] = [
    { nom: 'claude', cle: cles.anthropic },
    { nom: 'gemini', cle: cles.gemini },
  ];
  // TOUTES les erreurs, pas la dernière : au premier passage en CI, le 402 de
  // Gemini masquait la cause de l'échec de Claude.
  const erreurs: string[] = [];
  let unARepondu = false;
  for (const { nom, cle } of ordre) {
    if (!cle) continue;
    try {
      const r = await lecteurs[nom](urlPdf, systeme, consigne, cle);
      if (r) return { brut: r.brut, modele: `${nom}:${r.modele}` };
      unARepondu = true;
    } catch (e) {
      erreurs.push(`${nom} : ${(e as Error).message}`);
    }
  }
  if (unARepondu) return null;
  throw new Error(erreurs.join(' | ') || 'aucune clé de lecture PDF (ANTHROPIC_API_KEY ou GEMINI_API_KEY)');
}
