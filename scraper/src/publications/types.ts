export type PublicationType = 'etats_financiers' | 'ag' | 'rapport' | 'bilan' | 'notation' | 'avis' | 'autre';

export interface Publication {
  code: string;
  date_publication: string;
  libelle: string;
  type_publication: PublicationType;
  source_url: string | null;
  /** Collecteur : BDFIN (bfin.brvm.org) ou les pages « rapports des sociétés cotées » de www.brvm.org. */
  source: 'bdfin' | 'brvm.org';
  dedupe_hash: string;
}
