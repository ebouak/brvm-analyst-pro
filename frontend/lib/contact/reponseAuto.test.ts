import { describe, expect, it, vi } from 'vitest';
import { traiterReponseAuto, type DepsReponseAuto, type LigneContact, type SortieGeneration } from './reponseAuto';
import type { ModeAuto } from './reponseAutoPur';
import type { ResultatEnvoi } from './envoi';

/**
 * Orchestration de la réponse automatique avec des dépendances factices :
 * on vérifie CE QUI PART, CE QUI EST ÉCRIT et CE QUI EST RAPPORTÉ pour chaque
 * mode et chaque échec — sans base, sans IA, sans envoi.
 */

const ID = '0b9c4c6e-1111-4222-8333-444455556666';

const LIGNE: LigneContact = {
  id: ID,
  prenom: 'Awa',
  email: 'awa@exemple.ci',
  canal: 'email',
  statut: 'nouveau',
  page: '/debutant',
  message: 'Bonjour, comment acheter des actions à la BRVM ? Mon numéro : 07 08 09 10 11.',
  created_at: '2026-11-29T10:00:00.000Z',
};

const BONNE: SortieGeneration = {
  brouillon:
    'Bonjour Awa,\n\nPour acheter des actions à la BRVM, il faut ouvrir un compte-titres auprès d’une SGI agréée par l’AMF-UMOA. La liste officielle est publiée sur https://www.amf-umoa.org/accueil/intervenant.',
  sortiesOutils: [],
  finishReason: 'stop',
};

interface Reglages {
  mode?: ModeAuto;
  erreurMode?: string;
  ligne?: LigneContact | null;
  reponsesAdresse24h?: number;
  tentativesJour?: number;
  generation?: SortieGeneration | Error;
  envoi?: ResultatEnvoi | Error;
  telegramOk?: boolean;
}

function monter(r: Reglages = {}) {
  const journal = {
    reservations: 0,
    generations: [] as Array<{ prenom: string | null; page: string | null; message: string }>,
    envois: [] as Array<{ id: string; texte: string }>,
    ecritures: [] as Array<Record<string, unknown>>,
    audits: [] as Array<{ ok: boolean; metadata: Record<string, unknown> }>,
    rapports: [] as string[],
    debutsTentative: 0,
  };
  const deps: DepsReponseAuto = {
    lireMode: async () => ({ mode: r.mode ?? 'ombre', ...(r.erreurMode ? { erreur: r.erreurMode } : {}) }),
    reserver: async () => {
      journal.reservations++;
      return r.ligne === undefined ? { ...LIGNE } : r.ligne;
    },
    compterReponsesAdresse24h: async () => r.reponsesAdresse24h ?? 0,
    compterTentativesJour: async () => r.tentativesJour ?? 0,
    demarrerTentative: async () => {
      journal.debutsTentative++;
    },
    generer: async (m) => {
      journal.generations.push(m);
      const g = r.generation ?? BONNE;
      if (g instanceof Error) throw g;
      return g;
    },
    envoyer: async (id, texte) => {
      journal.envois.push({ id, texte });
      const e = r.envoi ?? ({ ok: true, id: 're_abc', canal: 'email' } as ResultatEnvoi);
      if (e instanceof Error) throw e;
      return e;
    },
    enregistrer: async (_id, patch) => {
      journal.ecritures.push(patch);
    },
    auditer: async (_id, e) => {
      journal.audits.push({ ok: e.ok, metadata: e.metadata });
    },
    rapporter: async (texte) => {
      journal.rapports.push(texte);
      if (r.telegramOk === false) throw new Error('telegram down');
      return true;
    },
    maintenant: () => new Date('2026-11-29T10:05:00.000Z'),
    plafondJour: 20,
    sourcesFixes: ['Fiche produit : liste officielle des SGI https://www.amf-umoa.org/accueil/intervenant'],
  };
  return { deps, journal };
}

describe('mode off', () => {
  it('ne touche à rien : ni réservation, ni IA, ni envoi, ni rapport', async () => {
    const { deps, journal } = monter({ mode: 'off' });
    expect(await traiterReponseAuto(ID, deps)).toEqual({ issue: 'desactive' });
    expect(journal.reservations).toBe(0);
    expect(journal.generations).toHaveLength(0);
    expect(journal.envois).toHaveLength(0);
    expect(journal.ecritures).toHaveLength(0);
    expect(journal.rapports).toHaveLength(0);
  });
  it('réglage ILLISIBLE : rien n’est tenté, mais l’exploitant est prévenu', async () => {
    const { deps, journal } = monter({ erreurMode: 'XX000' });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('a_traiter');
    expect(journal.reservations).toBe(0);
    expect(journal.envois).toHaveLength(0);
    expect(journal.rapports).toHaveLength(1);
    expect(journal.rapports[0]).toMatch(/^\[À TRAITER\]/);
    expect(journal.rapports[0]).toContain('illisible');
  });
});

describe('mode ombre', () => {
  it('rédige, vérifie, range le brouillon et rapporte — sans JAMAIS envoyer', async () => {
    const { deps, journal } = monter({ mode: 'ombre' });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('ombre');
    expect(journal.envois).toHaveLength(0);
    expect(journal.audits).toHaveLength(0);
    expect(journal.ecritures).toHaveLength(1);
    expect(journal.ecritures[0]).toMatchObject({ auto_statut: 'ombre', auto_raison: null, brouillon: BONNE.brouillon });
    expect(journal.rapports).toHaveLength(1);
    expect(journal.rapports[0]).toMatch(/^\[OMBRE\]/);
    expect(journal.rapports[0]).toContain('NON envoyée');
    expect(journal.rapports[0]).toContain('compte-titres');
  });
  it('l’IA ne voit ni le numéro ni l’adresse du visiteur', async () => {
    const { deps, journal } = monter({ mode: 'ombre', ligne: { ...LIGNE, message: 'Écrivez à awa.diop@exemple.ci ou appelez le +225 07 08 09 10 11' } });
    await traiterReponseAuto(ID, deps);
    const vu = journal.generations[0]!;
    expect(vu.message).not.toContain('awa.diop@exemple.ci');
    expect(vu.message).not.toMatch(/\+225/);
    expect(vu.message).toContain('[adresse masquée]');
  });
  it('le rapport ne contient ni adresse ni numéro', async () => {
    const { deps, journal } = monter({ mode: 'ombre', ligne: { ...LIGNE, message: 'Écrivez à awa.diop@exemple.ci ou appelez le +225 07 08 09 10 11' } });
    await traiterReponseAuto(ID, deps);
    expect(journal.rapports[0]).not.toMatch(/awa\.diop/);
    expect(journal.rapports[0]).not.toMatch(/\+225/);
  });
});

describe('mode actif', () => {
  it('envoie par le module partagé, audite, rapporte « ENVOYÉ » avec l’identifiant', async () => {
    const { deps, journal } = monter({ mode: 'actif' });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('envoye');
    expect(journal.envois).toEqual([{ id: ID, texte: BONNE.brouillon }]);
    expect(journal.audits).toHaveLength(1);
    expect(journal.audits[0]!.ok).toBe(true);
    expect(journal.audits[0]!.metadata).toMatchObject({ resend_id: 're_abc' });
    expect(journal.rapports).toHaveLength(1);
    expect(journal.rapports[0]).toMatch(/^\[ENVOYÉ\]/);
    expect(journal.rapports[0]).toContain('re_abc');
  });
  it('n’envoie qu’avec l’identifiant du message : le destinataire n’est jamais un paramètre', async () => {
    const { deps, journal } = monter({ mode: 'actif' });
    await traiterReponseAuto(ID, deps);
    expect(Object.keys(journal.envois[0]!).sort()).toEqual(['id', 'texte']);
  });
  it('échec d’envoi : le message reste à traiter, rapport « À TRAITER », rien n’est dit « envoyé »', async () => {
    const { deps, journal } = monter({ mode: 'actif', envoi: { ok: false, code: 'echec_envoi', message: 'Envoi refusé par le fournisseur : Resend HTTP 403', erreur: 'Resend HTTP 403' } });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('a_traiter');
    expect(journal.ecritures.at(-1)).toMatchObject({ auto_statut: 'a_traiter' });
    expect(journal.rapports[0]).toMatch(/^\[À TRAITER\]/);
    expect(journal.rapports[0]).toContain('403');
  });
  it('envoi INCERTAIN : signalé, pour ne pas doubler à la main', async () => {
    const { deps, journal } = monter({ mode: 'actif', envoi: { ok: false, code: 'echec_envoi', message: 'Envoi refusé', incertain: true } });
    await traiterReponseAuto(ID, deps);
    expect(journal.rapports[0]).toContain('INCERTAIN');
  });
  it('un humain a répondu entre-temps : pas de double envoi, signalé', async () => {
    const { deps, journal } = monter({ mode: 'actif', envoi: { ok: false, code: 'deja_traite', message: 'Ce message a déjà été traité ou est en cours d’envoi.' } });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('a_traiter');
    expect(journal.rapports[0]).toMatch(/^\[À TRAITER\]/);
  });
});

describe('échecs : le message reste pour la console, l’exploitant est prévenu', () => {
  const CAS: Array<[string, Reglages, RegExp]> = [
    ['conseil dans la réponse', { generation: { ...BONNE, brouillon: 'Bonjour,\n\nJe vous recommande d’acheter SNTS.' } }, /conseil/],
    ['chiffre non sourcé', { generation: { ...BONNE, brouillon: 'Bonjour,\n\nLe cours de SNTS est de 24 750 FCFA.' } }, /chiffres/],
    ['réponse coupée (length)', { generation: { ...BONNE, finishReason: 'length' } }, /troncature/],
    ['texte invalide (Markdown)', { generation: { ...BONNE, brouillon: 'Bonjour, **voici**.' } }, /validation/],
    ['génération vide', { generation: { brouillon: '', raison: 'Aucun fournisseur LLM disponible.', sortiesOutils: [], finishReason: undefined } }, /génération impossible/],
    ['adresse déjà servie dans les 24 h', { reponsesAdresse24h: 1 }, /24 h/],
    ['plafond quotidien atteint', { tentativesJour: 20 }, /plafond/],
    ['message ressemblant à un rebond', { ligne: { ...LIGNE, message: 'Delivery Status Notification (Failure)' } }, /automatique/],
  ];
  for (const mode of ['ombre', 'actif'] as const) {
    it.each(CAS)(`${mode} — %s`, async (_nom, reglages, attendu) => {
      const { deps, journal } = monter({ ...reglages, mode });
      const r = await traiterReponseAuto(ID, deps);
      expect(r.issue).toBe('a_traiter');
      expect(journal.envois).toHaveLength(0);
      // Aucun brouillon rejeté n'est rangé : la console ne doit pas le proposer à l'envoi.
      expect(journal.ecritures.some((e) => 'brouillon' in e)).toBe(false);
      expect(journal.ecritures.at(-1)).toMatchObject({ auto_statut: 'a_traiter' });
      expect(journal.rapports).toHaveLength(1);
      expect(journal.rapports[0]).toMatch(/^\[À TRAITER\]/);
      expect(journal.rapports[0]).toMatch(attendu);
    });
  }
  it('erreur inattendue pendant la génération : prise en charge, jamais levée', async () => {
    const { deps, journal } = monter({ mode: 'actif', generation: new Error('boom') });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('a_traiter');
    expect(journal.envois).toHaveLength(0);
    expect(journal.rapports[0]).toMatch(/^\[À TRAITER\]/);
    expect(journal.rapports[0]).toContain('boom');
  });
  it('la raison ne laisse fuir ni adresse ni numéro', async () => {
    const { deps, journal } = monter({ mode: 'actif', generation: new Error('échec pour awa@exemple.ci au +225 07 08 09 10 11') });
    await traiterReponseAuto(ID, deps);
    expect(journal.rapports[0]).not.toContain('awa@exemple.ci');
    expect(journal.rapports[0]).not.toMatch(/\+225/);
    expect(JSON.stringify(journal.ecritures)).not.toContain('awa@exemple.ci');
  });
});

describe('une seule tentative par message', () => {
  it('message déjà réservé ou introuvable : rien ne se passe', async () => {
    const { deps, journal } = monter({ mode: 'actif', ligne: null });
    expect(await traiterReponseAuto(ID, deps)).toEqual({ issue: 'deja' });
    expect(journal.generations).toHaveLength(0);
    expect(journal.envois).toHaveLength(0);
    expect(journal.rapports).toHaveLength(0);
  });
  it('le début de tentative (plafond journalier) n’est posé qu’une fois éligible', async () => {
    const refuse = monter({ mode: 'ombre', reponsesAdresse24h: 1 });
    await traiterReponseAuto(ID, refuse.deps);
    expect(refuse.journal.debutsTentative).toBe(0);
    const accepte = monter({ mode: 'ombre' });
    await traiterReponseAuto(ID, accepte.deps);
    expect(accepte.journal.debutsTentative).toBe(1);
  });
});

describe('Telegram ne bloque rien', () => {
  it('ombre : un rapport qui échoue (exception) laisse le brouillon rangé', async () => {
    const { deps, journal } = monter({ mode: 'ombre', telegramOk: false });
    const r = await traiterReponseAuto(ID, deps);
    expect(r.issue).toBe('ombre');
    expect(journal.ecritures[0]).toMatchObject({ auto_statut: 'ombre' });
  });
  it('actif : un rapport qui échoue après l’envoi ne change pas l’issue', async () => {
    const { deps } = monter({ mode: 'actif', telegramOk: false });
    expect((await traiterReponseAuto(ID, deps)).issue).toBe('envoye');
  });
  it('rapport non envoyé (false) : simple avertissement', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { deps } = monter({ mode: 'ombre' });
    deps.rapporter = async () => false;
    expect((await traiterReponseAuto(ID, deps)).issue).toBe('ombre');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
