/** Repères du bandeau d'ouverture : chacun n'apparaît que si sa donnée existe. */
export interface LeconPourReperes {
  duree_min?: number | null;
  module?: string | null;
  sections: readonly { reel?: boolean }[];
  quiz?: readonly unknown[] | null;
}

export function reperesLecon(
  lecon: LeconPourReperes,
  opts: { cas?: string; extraitAuthentique?: boolean },
): string[] {
  const r: string[] = [];
  if (lecon.module) r.push(lecon.module);
  if (lecon.duree_min) r.push(`${lecon.duree_min} min de lecture`);
  if (opts.cas && lecon.sections.some((s) => s.reel)) r.push(`Cas réel : ${opts.cas}`);
  if (opts.extraitAuthentique) r.push('Extrait authentique du document officiel');
  const n = lecon.quiz?.length ?? 0;
  if (n === 1) r.push('Quiz d’une question');
  else if (n > 1) r.push(`Quiz de ${n} questions`);
  return r;
}
