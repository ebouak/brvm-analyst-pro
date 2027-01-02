/**
 * 1re étape de `cf:build` : rend « à la demande » les tables de pages d'OpenNext.
 *
 * Chaque page de Next a une table de ses composants client. OpenNext les écrit
 * toutes en objets créés d'un coup au chargement du programme : 68 000 objets
 * pour ~380 adresses, alors qu'une visite n'en lit qu'une. Chacune devient une
 * fonction, appelée par la seule page concernée. Next garde ensuite le résultat.
 * Elles sont aussi compressées : 9 Mo de texte en moins dans le programme.
 *
 * Retouche de node_modules, refaite à chaque construction. Si OpenNext change
 * son code, on s'arrête ici au lieu de livrer un programme à moitié retouché.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const FICHIER = 'node_modules/@opennextjs/cloudflare/dist/cli/build/patches/plugins/load-manifest.js';
const RETOUCHES = [
  ['import crypto from "node:crypto";', 'import crypto from "node:crypto";\nimport { deflateRawSync as comprimer } from "node:zlib";'],
  // Sans cette étape, chaque table est du JSON pur : elle peut être compressée.
  ['    factorObjectValues(factoredObjects, factoredValues, prefixMap);\n', '    for (const o of factoredObjects.values()) JSON.parse(o.source);\n'],
  ['`const ${varName} = ${source};`', '`const ${varName} = () => JSON.parse(require("node:zlib").inflateRawSync(Buffer.from("${comprimer(JSON.stringify(JSON.parse(source)), { level: 9 }).toString("base64")}", "base64")).toString("utf8"));`'],
  ['pair.replace(`${JSON.stringify(key)}: ${varName}`)', 'pair.replace(`${JSON.stringify(key)}: ${varName}()`)'],
];

let code = readFileSync(FICHIER, 'utf8');
for (const [avant, apres] of RETOUCHES) {
  if (code.includes(apres)) continue;
  if (code.split(avant).length !== 2) throw new Error(`[cf-manifestes] OpenNext a changé, retouche introuvable : ${avant}`);
  code = code.replace(avant, () => apres);
}
writeFileSync(FICHIER, code);
console.log('[cf-manifestes] tables de pages chargées à la demande');
