// Chiffrement du transfert unique des clés Vercel → Cloudflare. PUR, sans réseau.
// AES-256-GCM pour le contenu, clé AES enveloppée en RSA-OAEP (SHA-256).
import crypto from 'node:crypto';

export const nouvellePaire = () => crypto.generateKeyPairSync('rsa', {
  modulusLength: 4096,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const oaep = (key) => ({ key, oaepHash: 'sha256', padding: crypto.constants.RSA_PKCS1_OAEP_PADDING });

export function chiffrer(publique, objet) {
  const aes = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', aes, iv);
  const donnees = Buffer.concat([c.update(JSON.stringify(objet), 'utf8'), c.final()]);
  const b = (x) => x.toString('base64');
  return JSON.stringify({ v: 1, cle: b(crypto.publicEncrypt(oaep(publique), aes)), iv: b(iv), sceau: b(c.getAuthTag()), donnees: b(donnees) });
}

export function dechiffrer(privee, texte) {
  const e = JSON.parse(texte);
  const o = (x) => Buffer.from(x, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', crypto.privateDecrypt(oaep(privee), o(e.cle)), o(e.iv));
  d.setAuthTag(o(e.sceau));
  return JSON.parse(Buffer.concat([d.update(o(e.donnees)), d.final()]).toString('utf8'));
}
