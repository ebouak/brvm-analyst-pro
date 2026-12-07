/**
 * Emails de bienvenue — QUI reçoit QUOI. Fonction pure, testée.
 *
 * Trois motifs :
 *  - 'inscription' : tout nouveau compte ;
 *  - 'abonnement'  : abonnement payant (jamais le plan gratuit) ;
 *  - 'formation'   : achat de la formation complète (2026-12-07), un
 *    remerciement qui décrit ce que comprend l'achat et renvoie à la vidéo
 *    de présentation.
 * Chacun ne part qu'une fois par compte : la table emails_bienvenue (clé
 * user_id + motif) le garantit, et cette fonction saute tout couple déjà
 * 'envoye' — ou resté en 'envoi' (issue incertaine : jamais de second envoi
 * automatique, migration 0298).
 *
 * UN SEUL ACCUEIL POUR UN SEUL ACHAT. La vente Chariow de la formation ouvre
 * aussi un mois Premium (accorder_achat, 0156) : cet abonnement-là ne déclenche
 * pas l'email 'abonnement', le remerciement 'formation' en tient lieu. Un pass
 * ou un plan payant pris séparément garde son propre email. Limite connue : si
 * un pass prolonge LA MÊME ligne d'abonnement qu'une formation, il ne déclenche
 * pas d'email 'abonnement' — l'acheteur a déjà eu son remerciement.
 *
 * JAMAIS RÉTROACTIF avant la mise en service. Le 24/09/2026, le site a écrit à
 * ses lecteurs « vous ne recevrez plus rien sans l'avoir demandé » : écrire
 * d'un coup à tous les comptes existants romprait cette phrase.
 * EXCEPTION DÉLIBÉRÉE (2026-12-07, demande de l'exploitant) : le motif
 * 'formation' vise aussi les achats faits DEPUIS la mise en service mais avant
 * son ajout — les 4 premiers acheteurs le reçoivent au premier passage. C'est
 * un email transactionnel lié à un achat qu'ils ont fait, pas une campagne.
 * Ne pas « corriger » cette exception en filtrant sur la date d'ajout du motif.
 *
 * EXCLUS : les comptes d'administration et de test (qa_e2e) ne reçoivent rien.
 *
 * Un échec est retenté au passage suivant, au plus MAX_TENTATIVES fois — au
 * delà, l'adresse est probablement invalide et insister n'aide personne.
 */

export type Motif = 'inscription' | 'abonnement' | 'formation';

/** Date de mise en service de l'envoi (2026-09-29). Rien avant n'est visé. */
export const MISE_EN_SERVICE = '2026-09-29T00:00:00Z';
export const MAX_TENTATIVES = 3;

export interface Compte {
  id: string;
  email: string | null;
  created_at: string;
}
export interface Abonnement {
  /** Identifiant de l'abonnement (sert à reconnaître celui ouvert par une formation). */
  id?: string;
  user_id: string;
  status: string;
  started_at: string | null;
  /** Plan payant (prix mensuel > 0). Le plan gratuit n'est pas un abonnement. */
  payant: boolean;
}
/** Achat RÉEL de la formation : droit Chariow actif, transaction payée. */
export interface AchatFormation {
  user_id: string;
  granted_at: string;
  /** Abonnement Premium ouvert par la même vente, s'il y en a un. */
  subscription_id: string | null;
}
export interface Journal {
  user_id: string;
  motif: Motif;
  statut: 'envoi' | 'envoye' | 'echec';
  tentatives: number;
}
export interface Envoi {
  user_id: string;
  email: string;
  motif: Motif;
  /** Tentatives déjà faites (0 si jamais tenté). */
  tentatives: number;
}

const emailValide = (e: string | null | undefined): e is string =>
  typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export function aEnvoyer(entree: {
  comptes: Compte[];
  abonnements: Abonnement[];
  journal: Journal[];
  achatsFormation?: AchatFormation[];
  /** Comptes d'administration ou de test : jamais destinataires. */
  exclus?: Iterable<string>;
  depuis?: string;
}): Envoi[] {
  const depuis = Date.parse(entree.depuis ?? MISE_EN_SERVICE);
  const parCompte = new Map(entree.comptes.map((c) => [c.id, c]));
  const deja = new Map(entree.journal.map((j) => [`${j.user_id}|${j.motif}`, j]));
  const exclus = new Set(entree.exclus ?? []);
  const achats = entree.achatsFormation ?? [];
  const abonnementsFormation = new Set(achats.map((a) => a.subscription_id).filter((s): s is string => !!s));

  const envois: Envoi[] = [];
  const ajouter = (user_id: string, motif: Motif) => {
    if (exclus.has(user_id)) return;
    const compte = parCompte.get(user_id);
    if (!compte || !emailValide(compte.email)) return;
    const j = deja.get(`${user_id}|${motif}`);
    // 'envoi' = peut-être parti : jamais de second envoi automatique.
    if (j?.statut === 'envoye' || j?.statut === 'envoi') return;
    const tentatives = j?.tentatives ?? 0;
    if (tentatives >= MAX_TENTATIVES) return;
    envois.push({ user_id, email: compte.email.trim(), motif, tentatives });
  };

  for (const c of entree.comptes) {
    if (Date.parse(c.created_at) >= depuis) ajouter(c.id, 'inscription');
  }
  const vus = new Set<string>();
  for (const a of entree.abonnements) {
    if (a.status !== 'active' || !a.payant || !a.started_at) continue;
    if (Date.parse(a.started_at) < depuis || vus.has(a.user_id)) continue;
    // L'abonnement ouvert par la vente de la formation : le remerciement
    // 'formation' en tient lieu.
    if (a.id && abonnementsFormation.has(a.id)) continue;
    vus.add(a.user_id);
    ajouter(a.user_id, 'abonnement');
  }
  const acheteurs = new Set<string>();
  for (const a of achats) {
    if (Date.parse(a.granted_at) < depuis || acheteurs.has(a.user_id)) continue;
    acheteurs.add(a.user_id);
    ajouter(a.user_id, 'formation');
  }
  return envois;
}
