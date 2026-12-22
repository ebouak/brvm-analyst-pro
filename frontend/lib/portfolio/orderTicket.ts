/**
 * Ticket d'ordre SGI & Plan DCA mensuel — fonctions pures.
 *
 * Réutilise `BRVM_DCBR_PCT` (0,3 %) de `lib/sgi-frais/calculateur.ts`.
 */

import { BRVM_DCBR_PCT } from '@/lib/sgi-frais/calculateur';

export type OrderSide = 'achat' | 'vente';

export interface OrderTicketInput {
  code: string;
  side: OrderSide;
  cours: number;
  quantite: number;
  courtagePct: number; // ex. 0.8 ou 1.0
  minimumPerception?: number;
  tvaPct?: number; // ex. 18 % en UEMOA sur le courtage
  // Contexte portefeuille optionnel pour le PRU projeté
  detenuQuantite?: number;
  detenuPru?: number;
  valeurPortefeuilleTotale?: number;
}

export interface OrderTicketResult {
  code: string;
  side: OrderSide;
  quantite: number;
  cours: number;
  montantBrut: number;
  courtage: number;
  fraisReglementaires: number; // BRVM + DC/BR (0,3 %)
  tvaCourtage: number;
  totalFrais: number;
  fraisPct: number;
  montantNet: number; // débité (achat) ou encaissé (vente)
  nouvelleQuantite: number | null;
  nouveauPru: number | null;
  nouveauPoidsPct: number | null;
}

export function calculerTicketOrdre(input: OrderTicketInput): OrderTicketResult {
  const quantite = Math.max(0, Math.floor(input.quantite));
  const cours = Math.max(0, input.cours);
  const montantBrut = quantite * cours;
  const courtageProp = montantBrut * (Math.max(0, input.courtagePct) / 100);
  const courtage = quantite > 0 ? Math.max(courtageProp, Math.max(0, input.minimumPerception ?? 0)) : 0;
  const fraisReglementaires = montantBrut * (BRVM_DCBR_PCT / 100);
  const tvaPct = Math.max(0, input.tvaPct ?? 0);
  const tvaCourtage = courtage * (tvaPct / 100);
  const totalFrais = courtage + fraisReglementaires + tvaCourtage;
  const montantNet = input.side === 'achat' ? montantBrut + totalFrais : Math.max(0, montantBrut - totalFrais);

  let nouvelleQuantite: number | null = null;
  let nouveauPru: number | null = null;
  if (input.detenuQuantite != null && input.detenuPru != null) {
    if (input.side === 'achat') {
      nouvelleQuantite = input.detenuQuantite + quantite;
      nouveauPru = nouvelleQuantite > 0
        ? (input.detenuQuantite * input.detenuPru + montantNet) / nouvelleQuantite
        : null;
    } else {
      nouvelleQuantite = Math.max(0, input.detenuQuantite - quantite);
      nouveauPru = nouvelleQuantite > 0 ? input.detenuPru : null;
    }
  }

  let nouveauPoidsPct: number | null = null;
  if (input.valeurPortefeuilleTotale != null && input.valeurPortefeuilleTotale > 0 && quantite > 0) {
    const valActuelleLigne = (input.detenuQuantite ?? 0) * cours;
    const valNouvelleLigne = input.side === 'achat'
      ? valActuelleLigne + montantBrut
      : Math.max(0, valActuelleLigne - montantBrut);
    const totalNouveau = input.side === 'achat'
      ? input.valeurPortefeuilleTotale + montantBrut
      : Math.max(0, input.valeurPortefeuilleTotale - montantBrut);
    nouveauPoidsPct = totalNouveau > 0 ? (valNouvelleLigne / totalNouveau) * 100 : null;
  }

  return {
    code: input.code,
    side: input.side,
    quantite,
    cours,
    montantBrut,
    courtage,
    fraisReglementaires,
    tvaCourtage,
    totalFrais,
    fraisPct: montantBrut > 0 ? (totalFrais / montantBrut) * 100 : 0,
    montantNet,
    nouvelleQuantite,
    nouveauPru,
    nouveauPoidsPct,
  };
}

export function formatTicketTexteSgi(ticket: OrderTicketResult, sgiNom?: string): string {
  const sens = ticket.side === 'achat' ? 'ACHAT' : 'VENTE';
  const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR');
  return [
    `Instruction d'ordre BRVM${sgiNom ? ` — ${sgiNom}` : ''}`,
    `Sens : ${sens}`,
    `Valeur : ${ticket.code}`,
    `Quantité : ${fmt(ticket.quantite)} titre(s)`,
    `Cours limite : ${fmt(ticket.cours)} FCFA`,
    `Montant brut : ${fmt(ticket.montantBrut)} FCFA`,
    `Frais estimés (courtage + BRVM/DC-BR + TVA) : ${fmt(ticket.totalFrais)} FCFA (${ticket.fraisPct.toFixed(2)} %)`,
    `${ticket.side === 'achat' ? 'Net à débiter' : 'Net estimé'} : ${fmt(ticket.montantNet)} FCFA`,
  ].join('\n');
}

export interface DcaCandidate {
  code: string;
  cours: number;
  poidsCiblePct: number;
}

export interface DcaAllocationLine {
  code: string;
  cours: number;
  budgetAlloue: number;
  quantite: number;
  montantInvesti: number;
  reliquat: number;
  fraisEstimes: number;
}

export function planifierDcaMensuel(
  budgetMensuel: number,
  candidats: DcaCandidate[],
  courtagePct = 0.8,
  tvaPct = 18,
): { lignes: DcaAllocationLine[]; totalInvesti: number; totalFrais: number; reliquatTotal: number } {
  const actifs = candidats.filter((c) => c.cours > 0 && c.poidsCiblePct > 0);
  if (!(budgetMensuel > 0) || actifs.length === 0) {
    return { lignes: [], totalInvesti: 0, totalFrais: 0, reliquatTotal: Math.max(0, budgetMensuel) };
  }
  const sumPoids = actifs.reduce((s, c) => s + c.poidsCiblePct, 0);
  const coeffFrais = 1 + (Math.max(0, courtagePct) * (1 + Math.max(0, tvaPct) / 100) + BRVM_DCBR_PCT) / 100;

  let totalInvesti = 0;
  let totalFrais = 0;
  const lignes: DcaAllocationLine[] = actifs.map((c) => {
    const budgetAlloue = budgetMensuel * (c.poidsCiblePct / sumPoids);
    const quantite = Math.floor(budgetAlloue / (c.cours * coeffFrais));
    const montantInvesti = quantite * c.cours;
    const courtage = montantInvesti * (Math.max(0, courtagePct) / 100);
    const fraisEstimes = courtage * (1 + Math.max(0, tvaPct) / 100) + montantInvesti * (BRVM_DCBR_PCT / 100);
    totalInvesti += montantInvesti;
    totalFrais += fraisEstimes;
    return {
      code: c.code,
      cours: c.cours,
      budgetAlloue,
      quantite,
      montantInvesti,
      reliquat: Math.max(0, budgetAlloue - montantInvesti - fraisEstimes),
      fraisEstimes,
    };
  });

  return {
    lignes,
    totalInvesti,
    totalFrais,
    reliquatTotal: Math.max(0, budgetMensuel - totalInvesti - totalFrais),
  };
}
