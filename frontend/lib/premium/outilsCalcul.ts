/** Calculs d'Outils Pro (/premium/outils). Module PUR : aucune lecture ici. */

/** Sous ce nombre de séances, un « plus bas 52 semaines » ne veut rien dire (même seuil que range52). */
const MIN_SEANCES = 20;

export interface LigneCours {
  code: string;
  date_marche: string;
  cours_jour: number | null;
}

export interface ActionProcheBas {
  code: string;
  designation: string;
  secteur: string | null;
  cours_actuel: number;
  cours_bas_52s: number;
  distance_pct: number;   // % au-dessus du plus bas (0 = au plus bas)
  cours_haut_52s: number;
  signal: string | null;
}

/** Valeurs classées de la plus proche à la plus éloignée de leur plus bas. L'ordre des lignes reçues est indifférent. */
export function prochesDuPlusBas(
  lignes: readonly LigneCours[],
  instruments: readonly { code: string; designation: string | null; secteur: string | null }[],
  signaux: readonly { code: string; signal: string; date_marche: string }[],
): ActionProcheBas[] {
  const parCode = new Map<string, { n: number; date: string; cours: number; bas: number; haut: number }>();
  for (const l of lignes) {
    const c = l.cours_jour;
    if (c == null || c <= 0) continue; // un zéro est un trou de collecte, pas un cours
    const v = parCode.get(l.code);
    if (!v) { parCode.set(l.code, { n: 1, date: l.date_marche, cours: c, bas: c, haut: c }); continue; }
    v.n += 1;
    v.bas = Math.min(v.bas, c);
    v.haut = Math.max(v.haut, c);
    if (l.date_marche > v.date) { v.date = l.date_marche; v.cours = c; }
  }

  const dernierSignal = new Map<string, { signal: string; date: string }>();
  for (const s of signaux) {
    const v = dernierSignal.get(s.code);
    if (!v || s.date_marche > v.date) dernierSignal.set(s.code, { signal: s.signal, date: s.date_marche });
  }

  const infos = new Map(instruments.map((i) => [i.code, i]));
  return [...parCode]
    .filter(([, v]) => v.n >= MIN_SEANCES)
    .map(([code, v]) => ({
      code,
      designation: infos.get(code)?.designation ?? code,
      secteur: infos.get(code)?.secteur ?? null,
      cours_actuel: v.cours,
      cours_bas_52s: v.bas,
      cours_haut_52s: v.haut,
      distance_pct: ((v.cours - v.bas) / v.bas) * 100,
      signal: dernierSignal.get(code)?.signal ?? null,
    }))
    .sort((a, b) => a.distance_pct - b.distance_pct || a.code.localeCompare(b.code));
}

/** Une société publie souvent plusieurs documents le même jour : une seule réaction de cours à mesurer. */
export function publicationsUniques(
  evenements: readonly { instrument_code: string | null; event_date: string }[],
): { code: string; date: string }[] {
  const vues = new Map<string, { code: string; date: string }>();
  for (const e of evenements) {
    if (e.instrument_code) vues.set(`${e.instrument_code}|${e.event_date}`, { code: e.instrument_code, date: e.event_date });
  }
  return [...vues.values()];
}
