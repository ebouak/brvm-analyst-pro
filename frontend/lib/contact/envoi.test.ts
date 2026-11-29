import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import type { SupabaseClient } from '@supabase/supabase-js';
import { ENTETE_AUTO, EXPEDITEUR, envoyerReponseContact, type DepsEnvoi } from './envoi';
import { MENTION_AUTOMATIQUE } from './rendu';

/**
 * Module d'envoi partagé entre la console et la réponse automatique :
 * destinataire relu dans la ligne, transition atomique, en-tête machine
 * seulement pour l'automatique, statut rendu si rien n'est parti.
 */

type Ligne = Record<string, unknown>;

function fauxDb(ligne: Ligne) {
  const ecritures: Ligne[] = [];
  const db = {
    from: () => ({
      update: (patch: Ligne) => {
        const filtres: Record<string, unknown> = {};
        const q = {
          eq(c: string, v: unknown) {
            filtres[c] = v;
            return q;
          },
          select: () => q,
          maybeSingle: async () => {
            // Transition conditionnelle : ne s'applique que si les filtres collent.
            for (const [c, v] of Object.entries(filtres)) if (ligne[c] !== v) return { data: null, error: null };
            Object.assign(ligne, patch);
            ecritures.push(patch);
            return { data: { ...ligne }, error: null };
          },
          then: (resolve: (v: { error: null }) => void) => {
            Object.assign(ligne, patch);
            ecritures.push(patch);
            resolve({ error: null });
          },
        };
        return q;
      },
    }),
  } as unknown as SupabaseClient;
  return { db, ecritures };
}

const LIGNE = (): Ligne => ({
  id: 'm1',
  statut: 'nouveau',
  canal: 'email',
  email: 'awa@exemple.ci',
  whatsapp_chat_id: null,
  message: 'Comment acheter des actions ?',
  created_at: '2026-11-29T10:00:00.000Z',
});

const TEXTE = 'Bonjour Awa,\n\nPour acheter des actions à la BRVM, il faut ouvrir un compte-titres auprès d’une SGI.';

function deps(r: { ok?: boolean; error?: string; incertain?: boolean; offre?: { montant: number; devise: string } | null } = {}) {
  const envoyes: Array<Record<string, unknown>> = [];
  const d: DepsEnvoi = {
    envoyerEmail: vi.fn(async (m) => {
      envoyes.push(m as unknown as Record<string, unknown>);
      return r.ok === false ? { ok: false, sent: 0, error: r.error ?? 'Resend HTTP 500', ...(r.incertain ? { incertain: true } : {}) } : { ok: true, sent: 1, id: 're_1' };
    }),
    envoyerWhatsapp: vi.fn(async () => ({ ok: true, id: 'w1' })),
    offre: async () => r.offre ?? null,
    maintenant: () => new Date('2026-11-29T10:05:00.000Z'),
  };
  return { d, envoyes };
}

describe('envoi partagé — chemin console (inchangé)', () => {
  it('écrit à l’adresse de la ligne, depuis support@, sans en-tête machine ni mention automatique', async () => {
    const { db, ecritures } = fauxDb(LIGNE());
    const { d, envoyes } = deps();
    const res = await envoyerReponseContact(db, 'm1', TEXTE, { userId: 'u-admin' }, d);
    expect(res).toMatchObject({ ok: true, id: 're_1', canal: 'email' });
    expect(envoyes).toHaveLength(1);
    const mail = envoyes[0]!;
    expect(mail.to).toBe('awa@exemple.ci');
    expect(mail.from).toBe(EXPEDITEUR);
    expect(mail.replyTo).toBe('support@westbourse.com');
    expect(mail.headers).toBeUndefined();
    expect(String(mail.text)).toContain('Comment acheter des actions ?');
    expect(String(mail.text)).not.toContain(MENTION_AUTOMATIQUE);
    expect(String(mail.html)).not.toContain('rédigée automatiquement');
    const final = ecritures.at(-1)!;
    expect(final).toMatchObject({ statut: 'repondu', repondu_par: 'u-admin', resend_id: 're_1', livraison: 'envoye' });
  });
  it('revalide le texte côté serveur : un texte refusé ne déclenche ni transition ni envoi', async () => {
    const { db, ecritures } = fauxDb(LIGNE());
    const { d, envoyes } = deps();
    const res = await envoyerReponseContact(db, 'm1', 'Voici une version mise à jour : bonjour.', { userId: 'u' }, d);
    expect(res).toMatchObject({ ok: false, code: 'invalide' });
    expect(envoyes).toHaveLength(0);
    expect(ecritures).toHaveLength(0);
  });
  it('message déjà pris : un seul envoi possible', async () => {
    const ligne = LIGNE();
    ligne.statut = 'envoi';
    const { db } = fauxDb(ligne);
    const { d, envoyes } = deps();
    const res = await envoyerReponseContact(db, 'm1', TEXTE, { userId: 'u' }, d);
    expect(res).toMatchObject({ ok: false, code: 'deja_traite', message: 'Ce message a déjà été traité ou est en cours d’envoi.' });
    expect(envoyes).toHaveLength(0);
  });
  it('échec du fournisseur : le message redevient « nouveau », jamais « répondu »', async () => {
    const ligne = LIGNE();
    const { db } = fauxDb(ligne);
    const { d } = deps({ ok: false, error: 'Resend HTTP 403' });
    const res = await envoyerReponseContact(db, 'm1', TEXTE, { userId: 'u' }, d);
    expect(res).toMatchObject({ ok: false, code: 'echec_envoi', message: 'Envoi refusé par le fournisseur : Resend HTTP 403' });
    expect(ligne.statut).toBe('nouveau');
  });
  it('un envoi incertain est signalé à l’appelant', async () => {
    const { db } = fauxDb(LIGNE());
    const { d } = deps({ ok: false, error: 'timeout', incertain: true });
    expect(await envoyerReponseContact(db, 'm1', TEXTE, { userId: 'u' }, d)).toMatchObject({ ok: false, code: 'echec_envoi', incertain: true });
  });
  it('la réponse WhatsApp repart par WhatsApp', async () => {
    const ligne = { ...LIGNE(), canal: 'whatsapp', email: null, whatsapp_chat_id: '2250700000000@c.us' };
    const { db } = fauxDb(ligne);
    const { d, envoyes } = deps();
    const res = await envoyerReponseContact(db, 'm1', TEXTE, { userId: 'u' }, d);
    expect(res).toMatchObject({ ok: true, canal: 'whatsapp' });
    expect(envoyes).toHaveLength(0);
    expect(d.envoyerWhatsapp).toHaveBeenCalledOnce();
  });
});

describe('envoi partagé — chemin automatique', () => {
  it('pose Auto-Submitted: auto-replied et la mention fixe, et reste adressé à la ligne', async () => {
    const { db, ecritures } = fauxDb(LIGNE());
    const { d, envoyes } = deps();
    const res = await envoyerReponseContact(db, 'm1', TEXTE, { userId: null, auto: true, champsSucces: { auto_statut: 'envoye', auto_raison: null } }, d);
    expect(res.ok).toBe(true);
    const mail = envoyes[0]!;
    expect(mail.to).toBe('awa@exemple.ci');
    expect(String(mail.text)).not.toContain('Comment acheter des actions ?');
    expect(String(mail.html)).not.toContain('Comment acheter des actions ?');
    expect(mail.headers).toEqual({ ...ENTETE_AUTO });
    expect(mail.headers).toEqual({ 'Auto-Submitted': 'auto-replied' });
    expect(String(mail.text)).toContain(MENTION_AUTOMATIQUE);
    expect(String(mail.html)).toContain('rédigée automatiquement');
    // « répondu » et « répondu automatiquement » s'écrivent dans UNE seule mise à jour.
    expect(ecritures.at(-1)).toMatchObject({ statut: 'repondu', repondu_par: null, auto_statut: 'envoye', auto_raison: null });
  });
  it('le bloc d’offre fixe reste ajouté quand le catalogue le confirme', async () => {
    const { db } = fauxDb(LIGNE());
    const { d, envoyes } = deps({ offre: { montant: 9000, devise: 'XOF' } });
    await envoyerReponseContact(db, 'm1', TEXTE, { userId: null, auto: true }, d);
    expect(String(envoyes[0]!.text)).toContain('9 000 FCFA');
  });
  it('un échec n’écrit pas auto_statut « envoye »', async () => {
    const ligne = LIGNE();
    const { db, ecritures } = fauxDb(ligne);
    const { d } = deps({ ok: false });
    await envoyerReponseContact(db, 'm1', TEXTE, { userId: null, auto: true, champsSucces: { auto_statut: 'envoye' } }, d);
    expect(ecritures.some((e) => e.auto_statut === 'envoye')).toBe(false);
    expect(ligne.statut).toBe('nouveau');
  });
});
