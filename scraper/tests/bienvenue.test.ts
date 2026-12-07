import { describe, it, expect } from 'vitest';
import { aEnvoyer, MAX_TENTATIVES, type Compte, type Abonnement } from '../src/bienvenue/selection.js';
import { composer, composerFormation, dateLongue } from '../src/bienvenue/message.js';

const DEPUIS = '2026-09-29T00:00:00Z';
const compte = (id: string, created_at = '2026-09-30T08:00:00Z', email: string | null = `${id}@exemple.ci`): Compte =>
  ({ id, email, created_at });
const abo = (user_id: string, o: Partial<Abonnement> = {}): Abonnement =>
  ({ user_id, status: 'active', started_at: '2026-10-01T10:00:00Z', payant: true, ...o });

describe('aEnvoyer — qui reçoit quoi', () => {
  it('un nouveau compte reçoit l’email d’inscription', () => {
    const r = aEnvoyer({ comptes: [compte('u1')], abonnements: [], journal: [], depuis: DEPUIS });
    expect(r).toEqual([{ user_id: 'u1', email: 'u1@exemple.ci', motif: 'inscription', tentatives: 0 }]);
  });

  it('JAMAIS RÉTROACTIF : un compte créé avant la mise en service ne reçoit rien', () => {
    const r = aEnvoyer({ comptes: [compte('ancien', '2026-09-20T08:00:00Z')], abonnements: [], journal: [], depuis: DEPUIS });
    expect(r).toEqual([]);
  });

  it('déjà envoyé → sauté : relancer le job ne réécrit à personne', () => {
    const r = aEnvoyer({
      comptes: [compte('u1')], abonnements: [],
      journal: [{ user_id: 'u1', motif: 'inscription', statut: 'envoye', tentatives: 1 }], depuis: DEPUIS,
    });
    expect(r).toEqual([]);
  });

  it('un échec est retenté, avec le compteur de tentatives, jusqu’au plafond', () => {
    const j = (t: number) => [{ user_id: 'u1', motif: 'inscription' as const, statut: 'echec' as const, tentatives: t }];
    expect(aEnvoyer({ comptes: [compte('u1')], abonnements: [], journal: j(1), depuis: DEPUIS })[0].tentatives).toBe(1);
    expect(aEnvoyer({ comptes: [compte('u1')], abonnements: [], journal: j(MAX_TENTATIVES), depuis: DEPUIS })).toEqual([]);
  });

  it('adresse absente ou invalide → rien (on ne devine pas de destinataire)', () => {
    const r = aEnvoyer({ comptes: [compte('u1', undefined, null), compte('u2', undefined, 'pas-une-adresse')], abonnements: [], journal: [], depuis: DEPUIS });
    expect(r).toEqual([]);
  });

  it('un abonnement PAYANT actif démarré après la mise en service reçoit l’email d’abonnement', () => {
    const ancien = compte('u9', '2026-01-01T00:00:00Z');
    const r = aEnvoyer({ comptes: [ancien], abonnements: [abo('u9')], journal: [], depuis: DEPUIS });
    expect(r).toEqual([{ user_id: 'u9', email: 'u9@exemple.ci', motif: 'abonnement', tentatives: 0 }]);
  });

  it('le plan gratuit, un abonnement inactif ou démarré avant la mise en service ne déclenchent rien', () => {
    const c = compte('u9', '2026-01-01T00:00:00Z');
    for (const a of [abo('u9', { payant: false }), abo('u9', { status: 'canceled' }), abo('u9', { started_at: '2026-09-01T00:00:00Z' }), abo('u9', { started_at: null })]) {
      expect(aEnvoyer({ comptes: [c], abonnements: [a], journal: [], depuis: DEPUIS })).toEqual([]);
    }
  });

  it('deux abonnements actifs du même compte → un seul email', () => {
    const r = aEnvoyer({ comptes: [compte('u9', '2026-01-01T00:00:00Z')], abonnements: [abo('u9'), abo('u9')], journal: [], depuis: DEPUIS });
    expect(r).toHaveLength(1);
  });
});

describe('composer — ce qui est écrit', () => {
  const liens = { lecon: 'https://www.westbourse.com/formations/academy/lecon-0', affiche: 'https://x.supabase.co/a.jpg', sgi: 'https://www.westbourse.com/comparateur-sgi', debutant: 'https://www.westbourse.com/debutant' };

  it('les deux motifs pointent vers la leçon 0, en HTML comme en texte', () => {
    for (const motif of ['inscription', 'abonnement'] as const) {
      const m = composer(motif, liens);
      expect(m.texte).toContain(liens.lecon);
      expect(m.html).toContain(`href="${liens.lecon}"`);
      expect(m.html).toContain(`src="${liens.affiche}"`);
      expect(m.texte).toContain('pas un conseil en investissement');
    }
  });

  it('aucun chiffre de marché dans le corps ni le sujet', () => {
    const m = composer('inscription', { ...liens, lecon: 'https://w.example/lecon', sgi: 'https://w.example/sgi' });
    // « leçon 0 » est le NOM de la leçon, pas un chiffre : seule exception tolérée.
    const sansLecon = (t: string) => t.replace(/leçon 0/gi, 'leçon');
    expect(sansLecon(m.texte)).not.toMatch(/\d/);
    expect(sansLecon(m.sujet)).not.toMatch(/\d/);
  });

  it('les sujets distinguent inscription et abonnement', () => {
    expect(composer('inscription', liens).sujet).not.toBe(composer('abonnement', liens).sujet);
  });
});

describe('aEnvoyer — remerciement formation (2026-12-07)', () => {
  const achat = (user_id: string, o: Partial<{ granted_at: string; subscription_id: string | null }> = {}) =>
    ({ user_id, granted_at: '2026-10-19T10:00:00Z', subscription_id: `sub-${user_id}`, ...o });
  const ancien = (id: string) => compte(id, '2026-01-01T00:00:00Z');

  it('formation seule : remerciement « formation », PAS d’email « abonnement » pour le mois offert', () => {
    const r = aEnvoyer({
      comptes: [ancien('u1')], abonnements: [{ ...abo('u1'), id: 'sub-u1' }],
      achatsFormation: [achat('u1')], journal: [], depuis: DEPUIS,
    });
    expect(r.map((e) => e.motif)).toEqual(['formation']);
  });

  it('pass payant SÉPARÉ puis formation : l’email « abonnement » du pass reste dû', () => {
    const r = aEnvoyer({
      comptes: [ancien('u1')], abonnements: [{ ...abo('u1'), id: 'sub-pass' }],
      achatsFormation: [achat('u1', { subscription_id: 'sub-formation' })], journal: [], depuis: DEPUIS,
    });
    expect(r.map((e) => e.motif).sort()).toEqual(['abonnement', 'formation']);
  });

  it('les acheteurs déjà accueillis par « abonnement » reçoivent le remerciement (rattrapage délibéré)', () => {
    const r = aEnvoyer({
      comptes: [ancien('u1')], abonnements: [], achatsFormation: [achat('u1')],
      journal: [{ user_id: 'u1', motif: 'abonnement', statut: 'envoye', tentatives: 1 }], depuis: DEPUIS,
    });
    expect(r).toEqual([{ user_id: 'u1', email: 'u1@exemple.ci', motif: 'formation', tentatives: 0 }]);
  });

  it('achat avant la mise en service : rien', () => {
    const r = aEnvoyer({ comptes: [ancien('u1')], abonnements: [], achatsFormation: [achat('u1', { granted_at: '2026-09-01T00:00:00Z' })], journal: [], depuis: DEPUIS });
    expect(r).toEqual([]);
  });

  it('remboursé avant le passage (droit absent de la liste) : rien', () => {
    expect(aEnvoyer({ comptes: [ancien('u1')], abonnements: [], achatsFormation: [], journal: [], depuis: DEPUIS })).toEqual([]);
  });

  it('deux droits pour le même acheteur : un seul remerciement', () => {
    const r = aEnvoyer({ comptes: [ancien('u1')], abonnements: [], achatsFormation: [achat('u1'), achat('u1')], journal: [], depuis: DEPUIS });
    expect(r).toHaveLength(1);
  });

  it('trace « envoi » (issue incertaine) : JAMAIS de second envoi automatique', () => {
    const r = aEnvoyer({
      comptes: [ancien('u1')], abonnements: [], achatsFormation: [achat('u1')],
      journal: [{ user_id: 'u1', motif: 'formation', statut: 'envoi', tentatives: 1 }], depuis: DEPUIS,
    });
    expect(r).toEqual([]);
  });

  it('comptes exclus (administration, test) : aucun motif', () => {
    const r = aEnvoyer({
      comptes: [compte('adm')], abonnements: [abo('adm')], achatsFormation: [achat('adm')],
      journal: [], exclus: ['adm'], depuis: DEPUIS,
    });
    expect(r).toEqual([]);
  });
});

describe('composerFormation — ce qui est écrit', () => {
  const liens = {
    formation: 'https://www.westbourse.com/formations/academy',
    video: 'https://media.westbourse.com/academy-lecon0/visite-guidee/v1/visite-guidee.mp4',
    affiche: 'https://media.westbourse.com/academy-lecon0/visite-guidee/v1/affiche.jpg',
  };

  it('renvoie vers la vidéo et vers la formation, en HTML comme en texte', () => {
    const m = composerFormation(liens, null);
    expect(m.texte).toContain(liens.video);
    expect(m.texte).toContain(liens.formation);
    expect(m.html).toContain(`href="${liens.video}"`);
    expect(m.html).toContain(`src="${liens.affiche}"`);
    expect(m.html).toContain(`href="${liens.formation}"`);
    expect(m.texte).toContain('pas un conseil en investissement');
  });

  it('strictement transactionnel : aucun lien vers une offre ni un autre produit', () => {
    const m = composerFormation(liens, '2026-12-20T10:00:00Z');
    for (const t of [m.texte, m.html]) {
      expect(t).not.toMatch(/pricing|tarif|abonnez|promo|réduction|offre spéciale/i);
      const urls = t.match(/https?:\/\/[^\s"<]+/g) ?? [];
      expect(urls.every((u) => [liens.video, liens.formation, liens.affiche].includes(u))).toBe(true);
    }
  });

  it('mois Premium : sa date de fin réelle s’il court, rien s’il a expiré', () => {
    expect(composerFormation(liens, '2026-12-20T10:00:00Z').texte).toContain('20 décembre 2026');
    expect(composerFormation(liens, null).texte).not.toMatch(/premium/i);
  });

  it('la date de fin est lue en UTC', () => {
    expect(dateLongue('2026-12-23T23:30:00Z')).toBe('23 décembre 2026');
  });
});
