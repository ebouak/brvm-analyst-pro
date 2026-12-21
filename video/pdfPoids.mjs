/**
 * pdfPoids.mjs — ce qui pèse dans un PDF imprimé par Chromium. PUR (testé par
 * pdfPoids.test.mjs).
 *
 * POURQUOI. Le 13/12/2026 (SICC) puis le 19/12 (ECOC, SMBC), un dossier valeur
 * est sorti à ~30 Mo au lieu de ~500 ko, et le stockage l'a refusé (413). Le
 * même code, la semaine d'avant ou d'après, sortait normalement : rien dans le
 * journal ne disait ce qui avait gonflé. Chromium (Skia) recopie un JPEG tel
 * quel quand il le peut ; sinon il réécrit l'image en pixels bruts compressés
 * (/FlateDecode), ~4 Mo par photo de 1000 × 1300. Ce module le rend visible.
 */

/**
 * Images embarquées : filtre, dimensions et poids de chaque flux image.
 * @param {Uint8Array} octets
 * @returns {{ total: number, images: { filtre: string, largeur: number|null, hauteur: number|null, octets: number }[], octetsImages: number }}
 */
export function analyserPdf(octets) {
  const texte = Buffer.from(octets).toString('latin1');
  const images = [];
  const motif = /\/Subtype\s*\/Image\b/g;
  let m;
  while ((m = motif.exec(texte))) {
    const debutDict = texte.lastIndexOf('<<', m.index);
    const debutFlux = texte.indexOf('stream', m.index);
    if (debutDict < 0 || debutFlux < 0) continue;
    const dict = texte.slice(debutDict, debutFlux);
    // Données du flux : après « stream » + fin de ligne, jusqu'à « endstream ».
    let donnees = debutFlux + 'stream'.length;
    if (texte[donnees] === '\r') donnees += 1;
    if (texte[donnees] === '\n') donnees += 1;
    const fin = texte.indexOf('endstream', donnees);
    if (fin < 0) continue;
    // La fin de ligne qui précède « endstream » ne fait pas partie des données.
    let finDonnees = fin;
    if (texte[finDonnees - 1] === '\n') finDonnees -= 1;
    if (texte[finDonnees - 1] === '\r') finDonnees -= 1;
    const nombre = (cle) => {
      const t = dict.match(new RegExp(`/${cle}\\s+(\\d+)(?!\\s+\\d+\\s+R)`));
      return t ? Number(t[1]) : null;
    };
    const filtre = dict.match(/\/Filter\s*\[?\s*\/(\w+)/)?.[1] ?? 'aucun';
    images.push({ filtre, largeur: nombre('Width'), hauteur: nombre('Height'), octets: Math.max(0, finDonnees - donnees) });
    motif.lastIndex = fin;
  }
  const octetsImages = images.reduce((s, i) => s + i.octets, 0);
  return { total: octets.length, images, octetsImages };
}

const ko = (n) => `${Math.round(n / 1024)} ko`;

/** Une ligne lisible dans le journal du workflow : les plus grosses images d'abord. */
export function resumerPoids(analyse, max = 4) {
  const { total, images, octetsImages } = analyse;
  const tri = [...images].sort((a, b) => b.octets - a.octets).slice(0, max);
  const detail = tri
    .map((i) => `${i.filtre} ${i.largeur ?? '?'}×${i.hauteur ?? '?'} ${ko(i.octets)}`)
    .join(', ');
  const brutes = images.filter((i) => i.filtre !== 'DCTDecode').length;
  return `PDF ${ko(total)} : ${images.length} image(s) pour ${ko(octetsImages)}` +
    (brutes ? ` dont ${brutes} réécrite(s) hors JPEG` : '') +
    (detail ? ` — ${detail}` : '');
}
