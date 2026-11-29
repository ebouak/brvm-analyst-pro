import { describe, expect, it } from 'vitest';
import {
  PLAFOND_JOUR_DEFAUT,
  RAPPORT_MAX,
  evaluerEligibilite,
  evaluerPortes,
  formaterRapport,
  masquerPourIa,
  modeDepuisFlag,
  plafondJour,
  ressembleAutomatique,
  semblableTronque,
  type EntreeEligibilite,
} from './reponseAutoPur';

const BASE: EntreeEligibilite = {
  mode: 'ombre',
  canal: 'email',
  email: 'awa@exemple.ci',
  statut: 'nouveau',
  message: 'Bonjour, comment acheter des actions à la BRVM ?',
  reponsesAdresse24h: 0,
  tentativesAujourdhui: 0,
  plafondJour: 20,
};

describe('réglage', () => {
  it('lit les trois états', () => {
    expect(modeDepuisFlag({ acces: 'premium', mode: 'ombre' })).toBe('ombre');
    expect(modeDepuisFlag({ acces: 'premium', mode: 'actif' })).toBe('actif');
    expect(modeDepuisFlag({ acces: 'premium', mode: 'off' })).toBe('off');
  });
  it('tout doute vaut « off » : ligne absente, colonne vide, valeur inconnue', () => {
    expect(modeDepuisFlag(null)).toBe('off');
    expect(modeDepuisFlag(undefined)).toBe('off');
    expect(modeDepuisFlag({ acces: 'premium', mode: null })).toBe('off');
    expect(modeDepuisFlag({ acces: 'premium', mode: 'ACTIF ' })).toBe('off');
    expect(modeDepuisFlag({ acces: 'premium', mode: 'oui' })).toBe('off');
  });
  it('le kill switch de /admin/features (acces = disabled) prime sur le mode', () => {
    expect(modeDepuisFlag({ acces: 'disabled', mode: 'actif' })).toBe('off');
    expect(modeDepuisFlag({ acces: 'disabled', mode: 'ombre' })).toBe('off');
  });
  it('plafond quotidien : 20 par défaut, entier positif sinon ignoré', () => {
    expect(plafondJour(undefined)).toBe(PLAFOND_JOUR_DEFAUT);
    expect(plafondJour('5')).toBe(5);
    expect(plafondJour('0')).toBe(PLAFOND_JOUR_DEFAUT);
    expect(plafondJour('-3')).toBe(PLAFOND_JOUR_DEFAUT);
    expect(plafondJour('abc')).toBe(PLAFOND_JOUR_DEFAUT);
    expect(plafondJour('2.5')).toBe(PLAFOND_JOUR_DEFAUT);
  });
});

describe('messages qui ressemblent à un envoi automatique', () => {
  it.each([
    ['mailer-daemon@googlemail.com', 'Bonjour'],
    ['noreply@banque.ci', 'Votre relevé'],
    ['no-reply+abc@exemple.com', 'x'],
    ['postmaster@exemple.com', 'x'],
    ['notifications@service.com', 'x'],
    ['awa@exemple.ci', 'Delivery Status Notification (Failure)'],
    ['awa@exemple.ci', 'Undeliverable: votre message'],
    ['awa@exemple.ci', 'Out of office until Monday'],
    ['awa@exemple.ci', 'Réponse automatique : absence du bureau'],
    ['awa@exemple.ci', 'Ceci est un message automatique, ne pas répondre à ce message.'],
    ['awa@exemple.ci', 'This is an automated message'],
  ])('%s / %s', (email, message) => {
    expect(ressembleAutomatique({ email, message })).toBe(true);
  });
  it('un visiteur ordinaire n’est pas pris pour une machine', () => {
    expect(ressembleAutomatique({ email: 'awa@exemple.ci', message: 'Comment ouvrir un compte-titres ?' })).toBe(false);
    expect(ressembleAutomatique({ email: 'robert.noreply@exemple.ci', message: 'Bonjour' })).toBe(false);
  });
});

describe('éligibilité', () => {
  it('un message email ordinaire, sans réponse récente, est éligible', () => {
    expect(evaluerEligibilite(BASE)).toEqual({ ok: true });
    expect(evaluerEligibilite({ ...BASE, mode: 'actif' })).toEqual({ ok: true });
  });
  it('mode off : jamais', () => {
    const r = evaluerEligibilite({ ...BASE, mode: 'off' });
    expect(r).toMatchObject({ ok: false, code: 'desactive' });
  });
  it('canal email seulement', () => {
    expect(evaluerEligibilite({ ...BASE, canal: 'whatsapp' })).toMatchObject({ ok: false, code: 'canal' });
  });
  it('adresse absente ou invalide', () => {
    expect(evaluerEligibilite({ ...BASE, email: null })).toMatchObject({ ok: false, code: 'adresse' });
    expect(evaluerEligibilite({ ...BASE, email: 'pas-une-adresse' })).toMatchObject({ ok: false, code: 'adresse' });
    expect(evaluerEligibilite({ ...BASE, email: 'a b@c.d' })).toMatchObject({ ok: false, code: 'adresse' });
  });
  it('seulement un message encore « nouveau »', () => {
    for (const statut of ['envoi', 'repondu', 'clos', 'spam']) {
      expect(evaluerEligibilite({ ...BASE, statut })).toMatchObject({ ok: false, code: 'statut' });
    }
  });
  it('message ressemblant à un rebond : refusé', () => {
    expect(evaluerEligibilite({ ...BASE, message: 'Delivery Status Notification (Failure)' })).toMatchObject({ ok: false, code: 'automatique' });
    expect(evaluerEligibilite({ ...BASE, email: 'mailer-daemon@x.com' })).toMatchObject({ ok: false, code: 'automatique' });
  });
  it('au plus une réponse automatique par adresse et par 24 h', () => {
    expect(evaluerEligibilite({ ...BASE, reponsesAdresse24h: 1 })).toMatchObject({ ok: false, code: 'limite_adresse' });
    expect(evaluerEligibilite({ ...BASE, reponsesAdresse24h: 3 })).toMatchObject({ ok: false, code: 'limite_adresse' });
  });
  it('plafond quotidien global', () => {
    expect(evaluerEligibilite({ ...BASE, tentativesAujourdhui: 19 })).toEqual({ ok: true });
    expect(evaluerEligibilite({ ...BASE, tentativesAujourdhui: 20 })).toMatchObject({ ok: false, code: 'plafond_jour' });
    expect(evaluerEligibilite({ ...BASE, tentativesAujourdhui: 5, plafondJour: 5 })).toMatchObject({ ok: false, code: 'plafond_jour' });
  });
});

describe('masquage avant l’IA', () => {
  it('remplace adresses et numéros, garde les montants', () => {
    const m = masquerPourIa('Écrivez-moi à awa.diop@exemple.ci ou au +225 07 08 09 10 11. Je veux placer 20 000 000 FCFA.');
    expect(m).not.toContain('awa.diop@exemple.ci');
    expect(m).not.toMatch(/\+225/);
    expect(m).toContain('[adresse masquée]');
    expect(m).toContain('[numéro masqué]');
    expect(m).toContain('20 000 000');
  });
  it('masque aussi un numéro local à dix chiffres', () => {
    expect(masquerPourIa('Appelez le 07 08 09 10 11 svp')).not.toMatch(/07 08 09 10 11/);
  });
});

describe('troncature', () => {
  it('une phrase complète n’est pas soupçonnée', () => {
    expect(semblableTronque('Bonjour, voici la réponse.')).toBe(false);
    expect(semblableTronque('Cordialement ?')).toBe(false);
    expect(semblableTronque('Voir https://www.westbourse.com/societes')).toBe(false);
  });
  it('un texte coupé en plein mot l’est', () => {
    expect(semblableTronque('Le dividende de SNTS est de 1 200 FCF')).toBe(true);
    expect(semblableTronque('')).toBe(true);
  });
});

const REPONSE_OK =
  'Bonjour Awa,\n\nPour acheter des actions à la BRVM, il faut ouvrir un compte-titres auprès d’une SGI agréée par l’AMF-UMOA. La liste officielle est publiée sur https://www.amf-umoa.org/accueil/intervenant.\n\nVous pouvez aussi comparer les SGI sur https://www.westbourse.com/comparateur-sgi.';

describe('portes de vérification', () => {
  it('une bonne réponse passe les quatre portes', () => {
    const r = evaluerPortes({ texte: REPONSE_OK, sources: [], finishReason: 'stop' });
    expect(r.ok).toBe(true);
    expect(r.portes.map((p) => p.code)).toEqual(['validation', 'chiffres', 'troncature', 'conseil']);
    expect(r.portes.every((p) => p.ok)).toBe(true);
  });
  it('verrou des chiffres : un chiffre absent des sources est refusé', () => {
    const texte = 'Bonjour,\n\nLe cours de SNTS est de 24 750 FCFA.';
    const r = evaluerPortes({ texte, sources: [], finishReason: 'stop' });
    expect(r.ok).toBe(false);
    expect(r.portes.find((p) => p.code === 'chiffres')!.ok).toBe(false);
  });
  it('verrou des chiffres : accepté s’il figure dans un retour d’outil, la fiche produit ou le message', () => {
    const texte = 'Bonjour,\n\nLe cours de SNTS est de 24 750 FCFA.';
    expect(evaluerPortes({ texte, sources: ['{"cours":24750,"variation_pct":-1.5}'], finishReason: 'stop' }).ok).toBe(true);
    expect(evaluerPortes({ texte, sources: ['Le cours de SNTS est de 24 750 FCFA hier, non ?'], finishReason: 'stop' }).ok).toBe(true);
  });
  it('verrou des chiffres : tolère l’arrondi affiché et l’échelle écrite', () => {
    const texte = 'Bonjour,\n\nLa valeur échangée a atteint 2,55 Md FCFA, soit une baisse de 1,5 %.';
    const r = evaluerPortes({ texte, sources: ['{"valeur":2550000000,"var":-1.53}'], finishReason: 'stop' });
    expect(r.ok).toBe(true);
  });
  it('finish_reason « length » : refusé même si le texte a l’air complet', () => {
    const r = evaluerPortes({ texte: REPONSE_OK, sources: [], finishReason: 'length' });
    expect(r.ok).toBe(false);
    expect(r.portes.find((p) => p.code === 'troncature')!.detail).toContain('length');
  });
  it('fournisseur muet (null) : on se fie à la forme du texte', () => {
    expect(evaluerPortes({ texte: REPONSE_OK, sources: [], finishReason: null }).ok).toBe(true);
    const coupe = 'Bonjour Awa,\n\nPour acheter des actions, il faut ouvrir un compte-titres auprès d’une';
    expect(evaluerPortes({ texte: coupe, sources: [], finishReason: null }).portes.find((p) => p.code === 'troncature')!.ok).toBe(false);
  });
  it('conseil d’achat : refusé', () => {
    const r = evaluerPortes({ texte: 'Bonjour,\n\nJe vous recommande d’acheter des actions SNTS.', sources: [], finishReason: 'stop' });
    expect(r.ok).toBe(false);
    expect(r.portes.find((p) => p.code === 'conseil')!.ok).toBe(false);
  });
  it('validerBrouillon reste appliqué (téléphone, Markdown, préambule)', () => {
    expect(evaluerPortes({ texte: 'Voici la réponse : bonjour.', sources: [], finishReason: 'stop' }).portes[0]!.ok).toBe(false);
    expect(evaluerPortes({ texte: 'Bonjour, **gras**.', sources: [], finishReason: 'stop' }).portes[0]!.ok).toBe(false);
    expect(evaluerPortes({ texte: 'Appelez le +225 07 08 09 10 11.', sources: [], finishReason: 'stop' }).portes[0]!.ok).toBe(false);
  });
  it('toutes les portes sont évaluées : le rapport les montre toutes', () => {
    const r = evaluerPortes({ texte: 'Achetez SNTS à 24 750 FCFA', sources: [], finishReason: 'length' });
    expect(r.portes.filter((p) => !p.ok).map((p) => p.code).sort()).toEqual(['chiffres', 'conseil', 'troncature']);
  });
});

describe('rapport Telegram', () => {
  const portes = evaluerPortes({ texte: REPONSE_OK, sources: [], finishReason: 'stop' }).portes;
  const ID = '0b9c4c6e-1111-4222-8333-444455556666';

  it('OMBRE : étiquette, question, réponse complète, vérifications, lien console', () => {
    const t = formaterRapport({ etat: 'OMBRE', messageId: ID, question: 'Comment acheter des actions ?', reponse: REPONSE_OK, portes });
    expect(t.startsWith('[OMBRE]')).toBe(true);
    expect(t).toContain('Comment acheter des actions ?');
    expect(t).toContain('NON envoyée');
    expect(t).toContain('compte-titres');
    expect(t).toContain('✓ validation');
    expect(t).toContain(`/admin/contact/${ID}`);
  });
  it('ENVOYÉ : porte l’identifiant d’envoi', () => {
    const t = formaterRapport({ etat: 'ENVOYÉ', messageId: ID, question: 'Q', reponse: REPONSE_OK, portes, resendId: 're_123' });
    expect(t.startsWith('[ENVOYÉ]')).toBe(true);
    expect(t).toContain('re_123');
  });
  it('À TRAITER : la raison et la porte en échec', () => {
    const p = evaluerPortes({ texte: 'Achetez SNTS.', sources: [], finishReason: 'stop' }).portes;
    const t = formaterRapport({ etat: 'À TRAITER', messageId: ID, question: 'Q', raison: 'vérification échouée (conseil)', portes: p, reponse: 'Achetez SNTS.' });
    expect(t.startsWith('[À TRAITER]')).toBe(true);
    expect(t).toContain('vérification échouée (conseil)');
    expect(t).toContain('✗ conseil');
  });
  it('aucune adresse e-mail ni numéro de téléphone, même dans la question ou la réponse', () => {
    const t = formaterRapport({
      etat: 'OMBRE',
      messageId: ID,
      question: 'Je suis awa.diop@exemple.ci, rappelez-moi au +225 07 08 09 10 11 ou 07 08 09 10 11.',
      reponse: 'Bonjour, écrivez à support@westbourse.com.',
      portes,
    });
    expect(t).not.toMatch(/@[\w-]+\./);
    expect(t).not.toMatch(/\+225/);
    expect(t).not.toMatch(/07 08 09 10 11/);
  });
  it(`tient sous ${RAPPORT_MAX} caractères quelle que soit la longueur de la question et de la réponse`, () => {
    const long = 'Mot de passe oublié, pouvez-vous me renseigner sur la BRVM ? '.repeat(200);
    for (const etat of ['OMBRE', 'ENVOYÉ', 'À TRAITER'] as const) {
      const t = formaterRapport({ etat, messageId: ID, question: long, reponse: long, portes, raison: 'r'.repeat(5000), resendId: 're_1' });
      expect(t.length).toBeLessThanOrEqual(RAPPORT_MAX);
      expect(t.length).toBeLessThan(3500);
    }
  });
  it('une réponse courte n’est pas tronquée', () => {
    const t = formaterRapport({ etat: 'OMBRE', messageId: ID, question: 'Q', reponse: REPONSE_OK, portes });
    expect(t).toContain(REPONSE_OK.trim().slice(-40));
    expect(t).not.toContain('…');
  });
  it('une réponse très longue est coupée avec une ellipse, la question et les vérifications restent', () => {
    const t = formaterRapport({ etat: 'OMBRE', messageId: ID, question: 'Ma question', reponse: 'x'.repeat(9000), portes });
    expect(t).toContain('…');
    expect(t).toContain('Ma question');
    expect(t).toContain('✓ validation');
    expect(t.length).toBeLessThan(3500);
  });
});
