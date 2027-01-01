/**
 * Étape de `cf:build` : écrit en ASCII (\uXXXX) les caractères accentués du programme construit.
 *
 * Mesuré le 2027-01-01 : 153 caractères hors Latin-1 (esbuild n'échappe pas les
 * expressions régulières) suffisent pour que le moteur garde TOUT le programme,
 * 40 Mo, sur deux octets par caractère. L'écrire en ASCII libère 40 Mo, sur une
 * limite de 128 Mo par instance. Le sens du code ne change pas.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const enAscii = (s) =>
  s.replace(/[^\x00-\x7f]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);

function traiter(dossier) {
  let n = 0;
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const p = join(dossier, e.name);
    if (e.isDirectory()) n += e.name === 'assets' ? 0 : traiter(p);
    else if (/\.(js|mjs|cjs)$/.test(e.name)) {
      const avant = readFileSync(p, 'utf8');
      const apres = enAscii(avant);
      if (apres !== avant) { writeFileSync(p, apres); n += 1; }
    }
  }
  return n;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  console.log(`[cf-ascii] ${traiter('.open-next')} fichiers réécrits en ASCII.`);
}
