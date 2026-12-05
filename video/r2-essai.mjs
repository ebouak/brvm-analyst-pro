#!/usr/bin/env node
/**
 * Essai réel de R2 : écrit un objet, le relit par le domaine public, le
 * supprime. Code 1 au moindre écart — un run vert prouve la chaîne entière
 * (clés, droits du jeton, domaine public), pas seulement la configuration.
 */
import { configR2, envoyerR2, supprimerR2, urlR2 } from './r2.mjs';

const c = configR2();
if (!c) {
  console.error('Configuration R2 incomplète (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL).');
  process.exit(1);
}
const cle = `essai/r2-${Date.now()}.txt`;
const attendu = `westbourse ${new Date().toISOString()}`;
await envoyerR2(c, cle, attendu, 'text/plain', 0);
console.log('Écriture : ok');
const r = await fetch(urlR2(c, cle), { cache: 'no-store' });
const lu = await r.text();
await supprimerR2(c, cle);
console.log('Suppression : ok');
if (!r.ok || lu !== attendu) {
  console.error(`Lecture publique : ÉCHEC (HTTP ${r.status})`);
  process.exit(1);
}
console.log(`Lecture publique : ok (${urlR2(c, 'essai/…')})`);
