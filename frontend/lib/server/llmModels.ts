/**
 * Noms de modèles des fournisseurs de repli — référence unique.
 *
 * POURQUOI CE FICHIER EXISTE. Le 2026-09-26, un rapport de production affichait
 * « tous les fournisseurs ont échoué ». Mesuré fournisseur par fournisseur :
 * DeepSeek était à court de crédit, et les DEUX replis étaient appelés avec des
 * noms de modèles qui n'existent plus. Le produit tournait donc depuis un
 * moment sur DeepSeek seul, sans filet, sans que rien ne le signale — les
 * replis échouaient en silence puisqu'un échec de repli ne se voit que le jour
 * où le premier tombe aussi.
 *
 * Constaté en interrogeant les API, pas en supposant :
 *   mistral-large-latest   403  « not available in your subscription tier »
 *   pixtral-large-latest   400  « Invalid model »
 *   grok-2-latest          404
 *   grok-2-vision-latest   404
 *
 * ⚠️ CES NOMS SE PÉRIMENT. Les fournisseurs retirent des modèles sans préavis,
 * et un nom retiré ne casse RIEN de visible tant que le fournisseur prioritaire
 * répond. C'est la panne la plus discrète de cette architecture. Les vérifier
 * par un appel réel — `GET /v1/models` chez Mistral et xAI les liste — et non
 * par la documentation.
 *
 * ⚠️ MISTRAL EST SUR UN PALIER GRATUIT : même espacés de deux secondes, les
 * appels reviennent en 429. Le modèle est bon, le débit ne l'est pas. Compter
 * sur lui comme premier repli est une illusion ; xAI répond, lui.
 */

/** Un seul modèle par fournisseur : chez Mistral comme chez xAI, les modèles
 *  retenus traitent le texte ET l'image, il n'y a plus de variante « vision ». */
export const MODELE_LLM = {
  /** Prioritaire. Le seul à ne jamais avoir changé de nom. */
  deepseek: 'deepseek-chat',
  /** `mistral-small-latest` porte la capacité vision d'après /v1/models. */
  mistral: 'mistral-small-latest',
  /** grok-4.x est nativement multimodal. */
  xai: 'grok-4.6',
  /**
   * Flash stable le plus récent au 2026-10-05 (`gemini-3.1-pro-preview` testé :
   * 62 s et réponse tronquée). Appelé avec `reasoning_effort: 'low'` — sans lui,
   * le modèle dépense son budget de jetons en réflexion et rend 12 mots.
   */
  gemini: 'gemini-3.8-flash',
  /**
   * Revendeur compatible OpenAI, en tête du SEUL diagnostic (choix produit du
   * 2026-10-07, contre l'avis technique). Testé ce jour-là : « gpt-5.5 » et
   * « gemma-2-2b » au tokenizer identique, prompt système caché d'environ
   * 300 jetons, max_tokens ignoré — rien ne prouve que ce soit Claude. Le
   * rapport l'enregistre donc sous « codecraft/… », jamais sous le nom seul.
   * Flux mesuré : premier mot à 18 s, ~22 mots/s.
   */
  codecraft: 'claude-opus-5.5',
  /**
   * Claude, API officielle (SDK Anthropic) : repli juste après DeepSeek et
   * premier fournisseur des réponses aux e-mails (2026-11-29). Même modèle que
   * le diagnostic (redacteurClaude.ts).
   */
  anthropic: 'claude-opus-5-5',
  /**
   * Dernier repli. Modèle recommandé par la documentation OpenAI au
   * 2026-11-29 pour un usage courant ; nom NON ENCORE ÉPROUVÉ par un appel réel
   * (aucune clé à ce jour) — le contrôle quotidien sante:llm le vérifie dès
   * qu'une clé existe. Les outils exigent chez lui l'API Responses : voir
   * `accepteOutils` (redacteur.ts).
   */
  openai: 'gpt-6.2-sol',
} as const;

export const URL_LLM = {
  deepseek: 'https://api.deepseek.com/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
  xai: 'https://api.x.ai/v1/chat/completions',
  /** Endpoint compatible OpenAI de l'API Gemini officielle (Bearer). */
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  codecraft: 'https://codecraftapi.com/v1/chat/completions',
  /** Non utilisée : Claude passe par le SDK (appelFournisseur.ts). */
  anthropic: 'https://api.anthropic.com/v1/messages',
  openai: 'https://api.openai.com/v1/chat/completions',
} as const;
