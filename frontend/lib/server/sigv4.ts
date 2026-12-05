/**
 * Signature AWS SigV4 pour l'API S3 de Cloudflare R2 — sans dépendance.
 * PUR (horloge injectée), testé sur les exemples officiels AWS (sigv4.test.ts).
 *
 * DUPLICATION ASSUMÉE : video/sigv4.mjs en est la copie JS (deux paquets
 * distincts, comme scraper/src/hebdo/pure/). Corriger des deux côtés.
 */
import crypto from 'node:crypto';

export const HASH_VIDE = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

const sha256 = (d: string | Buffer) => crypto.createHash('sha256').update(d).digest('hex');
const hmac = (k: string | Buffer, d: string) => crypto.createHmac('sha256', k).update(d).digest();

/** Encodage URI d'AWS : tout sauf A-Z a-z 0-9 - _ . ~ (et / dans un chemin). */
export function encoder(s: string, garderSlash = false): string {
  const e = encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return garderSlash ? e.replace(/%2F/g, '/') : e;
}

export const horodatage = (d: Date) => d.toISOString().replace(/[:-]|\.\d{3}/g, '');

function cle(secret: string, jour: string, region: string, service: string) {
  return hmac(hmac(hmac(hmac(`AWS4${secret}`, jour), region), service), 'aws4_request');
}

function requeteCanonique(
  methode: string,
  chemin: string,
  query: Record<string, string>,
  entetes: Record<string, string>,
  signes: string[],
  hashCorps: string,
) {
  const q = Object.keys(query).sort().map((k) => `${encoder(k)}=${encoder(query[k])}`).join('&');
  const h = signes.map((k) => `${k}:${entetes[k].trim()}\n`).join('');
  return [methode, encoder(chemin, true), q, h, signes.join(';'), hashCorps].join('\n');
}

export interface Identite {
  cleAcces: string;
  secret: string;
  region?: string;
  service?: string;
}

/** En-têtes signés (dont Authorization). `entetes` doit contenir `host`. */
export function signerEntetes(a: Identite & {
  methode: string;
  chemin: string;
  query?: Record<string, string>;
  entetes: Record<string, string>;
  hashCorps: string;
  date: Date;
}): Record<string, string> {
  const region = a.region ?? 'auto';
  const service = a.service ?? 's3';
  const amz = horodatage(a.date);
  const jour = amz.slice(0, 8);
  const tous: Record<string, string> = {
    ...Object.fromEntries(Object.entries(a.entetes).map(([k, v]) => [k.toLowerCase(), v])),
    'x-amz-content-sha256': a.hashCorps,
    'x-amz-date': amz,
  };
  const signes = Object.keys(tous).sort();
  const portee = `${jour}/${region}/${service}/aws4_request`;
  const canon = requeteCanonique(a.methode, a.chemin, a.query ?? {}, tous, signes, a.hashCorps);
  const aSigner = ['AWS4-HMAC-SHA256', amz, portee, sha256(canon)].join('\n');
  const signature = crypto.createHmac('sha256', cle(a.secret, jour, region, service)).update(aSigner).digest('hex');
  return {
    ...tous,
    authorization: `AWS4-HMAC-SHA256 Credential=${a.cleAcces}/${portee}, SignedHeaders=${signes.join(';')}, Signature=${signature}`,
  };
}

/** Chaîne de requête d'une URL présignée (signe seulement `host`). */
export function presigner(a: Identite & {
  methode?: string;
  hote: string;
  chemin: string;
  date: Date;
  expireSecondes: number;
}): string {
  const region = a.region ?? 'auto';
  const service = a.service ?? 's3';
  const amz = horodatage(a.date);
  const jour = amz.slice(0, 8);
  const portee = `${jour}/${region}/${service}/aws4_request`;
  const query: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${a.cleAcces}/${portee}`,
    'X-Amz-Date': amz,
    'X-Amz-Expires': String(a.expireSecondes),
    'X-Amz-SignedHeaders': 'host',
  };
  const canon = requeteCanonique(a.methode ?? 'GET', a.chemin, query, { host: a.hote }, ['host'], 'UNSIGNED-PAYLOAD');
  const aSigner = ['AWS4-HMAC-SHA256', amz, portee, sha256(canon)].join('\n');
  const signature = crypto.createHmac('sha256', cle(a.secret, jour, region, service)).update(aSigner).digest('hex');
  const q = Object.keys(query).sort().map((k) => `${encoder(k)}=${encoder(query[k])}`).join('&');
  return `${q}&X-Amz-Signature=${signature}`;
}
