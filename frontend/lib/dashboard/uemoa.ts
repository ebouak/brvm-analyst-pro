import { AFRIQUE_FOND, UEMOA_CENTERS, UEMOA_PATHS, UEMOA_VIEWBOX } from './uemoaGeo';

export type CodePaysUemoa = 'CI' | 'SN' | 'BF' | 'BJ' | 'TG' | 'ML' | 'NE' | 'GW';

export { AFRIQUE_FOND, UEMOA_VIEWBOX };

export interface PaysUemoaMeta {
  code: CodePaysUemoa;
  nom: string;
  nomCourt: string;
  path: string;
  cx: number;
  cy: number;
  labelX: number;
  labelY: number;
  alignement?: 'start' | 'middle' | 'end';
  repere?: boolean;
}

/**
 * Carte géographique réelle (projection Web Mercator Natural Earth 50m, viewBox 0 0 640 420)
 * des 8 pays membres de l'UEMOA sur fond du continent africain.
 */
export const PAYS_UEMOA: PaysUemoaMeta[] = [
  {
    code: 'SN',
    nom: 'Sénégal',
    nomCourt: 'SÉNÉGAL',
    path: UEMOA_PATHS.SN,
    cx: UEMOA_CENTERS.SN.cx,
    cy: UEMOA_CENTERS.SN.cy,
    labelX: 112,
    labelY: 201,
    alignement: 'middle',
  },
  {
    code: 'GW',
    nom: 'Guinée-Bissau',
    nomCourt: 'GUINÉE-BISSAU',
    path: UEMOA_PATHS.GW,
    cx: 96,
    cy: 250,
    labelX: 80,
    labelY: 288,
    alignement: 'end',
    repere: true,
  },
  {
    code: 'ML',
    nom: 'Mali',
    nomCourt: 'MALI',
    path: UEMOA_PATHS.ML,
    cx: UEMOA_CENTERS.ML.cx,
    cy: UEMOA_CENTERS.ML.cy,
    labelX: 256,
    labelY: 162,
    alignement: 'middle',
  },
  {
    code: 'NE',
    nom: 'Niger',
    nomCourt: 'NIGER',
    path: UEMOA_PATHS.NE,
    cx: UEMOA_CENTERS.NE.cx,
    cy: UEMOA_CENTERS.NE.cy,
    labelX: 430,
    labelY: 168,
    alignement: 'middle',
  },
  {
    code: 'BF',
    nom: 'Burkina Faso',
    nomCourt: 'BURKINA FASO',
    path: UEMOA_PATHS.BF,
    cx: UEMOA_CENTERS.BF.cx,
    cy: UEMOA_CENTERS.BF.cy,
    labelX: 278,
    labelY: 242,
    alignement: 'middle',
  },
  {
    code: 'CI',
    nom: "Côte d'Ivoire",
    nomCourt: "CÔTE D'IVOIRE",
    path: UEMOA_PATHS.CI,
    cx: UEMOA_CENTERS.CI.cx,
    cy: UEMOA_CENTERS.CI.cy,
    labelX: 225,
    labelY: 304,
    alignement: 'middle',
  },
  {
    code: 'TG',
    nom: 'Togo',
    nomCourt: 'TOGO',
    path: UEMOA_PATHS.TG,
    cx: 311,
    cy: 312,
    labelX: 302,
    labelY: 354,
    alignement: 'middle',
    repere: true,
  },
  {
    code: 'BJ',
    nom: 'Bénin',
    nomCourt: 'BÉNIN',
    path: UEMOA_PATHS.BJ,
    cx: 334,
    cy: 266,
    labelX: 356,
    labelY: 266,
    alignement: 'start',
    repere: true,
  },
];

const PAR_NOM: Record<string, CodePaysUemoa> = {
  CI: 'CI',
  CIV: 'CI',
  "COTE D'IVOIRE": 'CI',
  'COTE DIVOIRE': 'CI',
  SN: 'SN',
  SEN: 'SN',
  SENEGAL: 'SN',
  BF: 'BF',
  BFA: 'BF',
  'BURKINA FASO': 'BF',
  BURKINA: 'BF',
  BJ: 'BJ',
  BEN: 'BJ',
  BENIN: 'BJ',
  TG: 'TG',
  TGO: 'TG',
  TOGO: 'TG',
  ML: 'ML',
  MLI: 'ML',
  MALI: 'ML',
  NE: 'NE',
  NER: 'NE',
  NIGER: 'NE',
  GW: 'GW',
  GNB: 'GW',
  'GUINEE-BISSAU': 'GW',
  'GUINEE BISSAU': 'GW',
};

export function normaliserPaysUemoa(raw: string | null | undefined): CodePaysUemoa | null {
  if (!raw) return null;
  const cle = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’`]/g, "'")
    .trim()
    .toUpperCase();
  return PAR_NOM[cle] ?? null;
}
