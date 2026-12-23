export type VueComparable = 'cours' | 'rendement' | 'ratios' | 'technique';

const VUES: ReadonlySet<string> = new Set(['cours', 'rendement', 'ratios', 'technique']);
const CODE_BRVM = /^[A-Z0-9]{3,5}$/;

export function normaliserCodeComparateur(code: string): string {
  return code.trim().toUpperCase();
}

export function validerParametresComparateur(
  code: string,
  vue: string,
): { code: string; vue: VueComparable } | null {
  const codeNormalise = normaliserCodeComparateur(code);
  const vueNormalisee = vue.trim().toLowerCase();
  if (!CODE_BRVM.test(codeNormalise) || !VUES.has(vueNormalisee)) return null;
  return { code: codeNormalise, vue: vueNormalisee as VueComparable };
}

export function etatVideComparateur(vue: VueComparable) {
  return { vue, date: null, ligne: null, manquant: true } as const;
}
