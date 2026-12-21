import { chiffresEtrangers, masquerDonneesPersonnelles } from './chiffres';
import { faitsProduit } from './produit';
import { formaterAlerteRepli, type MotifRepli, type RapportIA } from './rapport';
import {
  codeCite,
  consigneReecriture,
  FENETRE_AVERTISSEMENT_MS,
  piedPour,
  texteQuota,
  TEXTE_PLAFOND_INCONNU,
  texteSansChiffre,
  versWhatsapp,
  offrePremierContact,
  type Palier,
} from './textes';

/**
 * Réponse de l'assistant WhatsApp à un message libre (spec §1 étape 6).
 * Orchestration PURE : toutes les entrées-sorties sont injectées.
 * Issue 'console' ⇒ l'appelant transmet le message à un humain : jamais perdu.
 */

export interface MessageLlm {
  role: 'system' | 'user' | 'assistant';
  content: string;
  /** Horodatage (ms) d'un message relu en mémoire : sert à la règle des 24 h, jamais envoyé à l'IA. */
  at?: number;
}

export interface Identite {
  palier: Palier;
  userId: string | null;
  /** Outils personnels (portefeuille, alertes) : Premium lié ET agent_optin. */
  perso: boolean;
}

export interface ResultatLlm {
  texte: string | null;
  /** Retours d'outils sérialisés : seule source admise pour les chiffres. */
  sources: string[];
  /** Fournisseur retenu et outils appelés, pour le compte rendu à l'exploitant. */
  fournisseur?: string | null;
  outils?: string[];
}

export interface DepsChatbot {
  identifier(): Promise<Identite>;
  /** true = autorisé (et consommé). */
  quota(id: Identite): Promise<boolean>;
  budget(id: Identite): Promise<'ok' | 'plafond_inconnu' | 'refuse' | 'erreur'>;
  historique(): Promise<MessageLlm[]>;
  systeme(id: Identite): Promise<string>;
  llm(messages: MessageLlm[], id: Identite): Promise<ResultatLlm>;
  enregistrer(id: Identite, lignes: MessageLlm[]): Promise<void>;
  envoyer(texte: string): Promise<boolean>;
  /** Codes d'événement seulement : jamais le texte ni le numéro. */
  journal(evenement: string): void;
  /** Compte rendu d'une réponse IA envoyée. Fire-and-forget : ne bloque ni n'échoue jamais. */
  rapporter?(r: RapportIA): void;
  /** Alerte d'exploitation quand l'assistant renonce et passe la main à la console. Idem. */
  alerter?(motif: MotifRepli, texte: string): void;
  /** Horloge injectable (tests). */
  maintenant?(): number;
}

export type IssueChatbot = 'repondu' | 'limite' | 'console';

export interface OptionsChatbot {
  /** Note vocale : la question a déjà été décomptée avant la transcription. */
  quotaDejaPris?: boolean;
}

const VIDE: ResultatLlm = { texte: null, sources: [] };

/** Un compte rendu ou une alerte ne casse jamais la réponse à l'utilisateur. */
function sansEchec(f: () => void): void {
  try {
    f();
  } catch {
    /* Telegram est un confort d'exploitation */
  }
}

export async function repondreChatbot(texte: string, deps: DepsChatbot, o: OptionsChatbot = {}): Promise<IssueChatbot> {
  const id = await deps.identifier();

  if (!o.quotaDejaPris && !(await deps.quota(id).catch(() => true))) {
    await deps.envoyer(texteQuota(id.palier)).catch(() => false);
    return 'limite';
  }

  const renoncer = (motif: MotifRepli) => sansEchec(() => deps.alerter?.(motif, formaterAlerteRepli(motif, id.palier)));

  const budget = await deps.budget(id).catch(() => 'erreur' as const);
  if (budget === 'plafond_inconnu') {
    await deps.envoyer(TEXTE_PLAFOND_INCONNU).catch(() => false);
    return 'limite';
  }
  if (budget !== 'ok') {
    const motif = budget === 'refuse' ? 'plafond_global' : 'budget_indisponible';
    deps.journal(motif);
    renoncer(motif);
    return 'console';
  }

  const historique = await deps.historique().catch(() => [] as MessageLlm[]);
  const question = masquerDonneesPersonnelles(texte);
  const systeme = await deps.systeme(id);
  // L'horodatage ne part jamais chez le fournisseur d'IA : seulement rôle et contenu.
  const base: MessageLlm[] = [
    { role: 'system', content: systeme },
    ...historique.map(({ role, content }) => ({ role, content })),
    { role: 'user', content: question },
  ];
  // Les nombres de la fiche produit sont licites (ex. « 4 niveaux »), comme ceux de la conversation.
  const autorises = [question, ...historique.map((h) => h.content), ...faitsProduit()];

  const r = await deps.llm(base, id).catch(() => VIDE);
  if (!r.texte) {
    deps.journal('llm_echec');
    renoncer('llm_echec');
    return 'console';
  }

  let finale = r.texte;
  let fournisseur = r.fournisseur ?? null;
  let outils = r.outils ?? [];
  let sourcesFinales = r.sources;
  const refuses = chiffresEtrangers(r.texte, [...autorises, ...r.sources]);
  if (refuses.length > 0) {
    deps.journal('chiffre_etranger');
    const r2 = await deps
      .llm([...base, { role: 'assistant', content: r.texte }, { role: 'user', content: consigneReecriture(refuses) }], id)
      .catch(() => VIDE);
    const sources = [...r.sources, ...r2.sources];
    sourcesFinales = sources;
    outils = [...outils, ...(r2.outils ?? [])];
    if (r2.texte && chiffresEtrangers(r2.texte, [...autorises, ...sources]).length === 0) {
      finale = r2.texte;
      fournisseur = r2.fournisseur ?? fournisseur;
    } else {
      deps.journal('chiffre_etranger_repli');
      finale = texteSansChiffre(codeCite(sources));
    }
  }

  finale = versWhatsapp(finale);
  // L'offre est gardée en mémoire avec la réponse : c'est ce qui évite de la répéter.
  const offre = offrePremierContact(id.palier, historique);
  await deps
    .enregistrer(id, [
      { role: 'user', content: question },
      { role: 'assistant', content: `${finale}${offre}` },
    ])
    .catch(() => deps.journal('memoire_non_ecrite'));

  // Avertissement : pied complet au premier échange ; ensuite dès que la réponse parle de
  // marché, et au moins une fois par 24 h (aucun échange récent = aucun rappel récent).
  const maintenant = (deps.maintenant ?? Date.now)();
  const echangeRecent = historique.some((h) => h.at !== undefined && maintenant - h.at < FENETRE_AVERTISSEMENT_MS);
  const pied = piedPour({ texte: finale, sources: sourcesFinales, premierEchange: historique.length === 0, echangeRecent });

  const envoye = await deps.envoyer(`${finale}${pied}${offre}`).catch(() => false);
  if (!envoye) {
    deps.journal('envoi_echec');
    renoncer('envoi_echec');
    return 'console';
  }
  sansEchec(() => deps.rapporter?.({ palier: id.palier, question, reponse: finale, fournisseur, outils }));
  return 'repondu';
}
