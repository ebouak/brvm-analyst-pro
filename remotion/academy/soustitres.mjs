// Découpage des phrases de la voix en sous-titres : partagé entre la composition
// (academy-presentation.tsx) et l'export .srt (academy-presentation.mjs), pour
// que fichier et incrustation disent la même chose aux mêmes instants.
const MAX = 54;

export function decouper(texte) {
  const phrases = texte.match(/[^.!?]+[.!?]?/g)?.map((p) => p.trim()).filter(Boolean) ?? [texte];
  const sortie = [];
  for (const p of phrases) {
    if (p.length <= MAX) { sortie.push(p); continue; }
    // coupe à la virgule / aux deux-points le plus proche du milieu
    let meilleur = -1;
    for (let i = 0; i < p.length; i++) if (/[,:;]/.test(p[i]) && (meilleur < 0 || Math.abs(i - p.length / 2) < Math.abs(meilleur - p.length / 2))) meilleur = i;
    if (meilleur > 12 && meilleur < p.length - 12) {
      sortie.push(p.slice(0, meilleur + 1).trim(), p.slice(meilleur + 1).trim());
    } else {
      const mots = p.split(' ');
      const m = Math.ceil(mots.length / 2);
      sortie.push(mots.slice(0, m).join(' '), mots.slice(m).join(' '));
    }
  }
  return sortie.flatMap((m) => (m.length > MAX + 14 ? decouper(m) : [m]));
}
