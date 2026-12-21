import { describe, expect, it } from 'vitest';
import {
  afficherDestinataireWhatsapp,
  CLE_WHATSAPP_AUTO,
  CLE_WHATSAPP_DESTINATAIRE,
  composerLegendeMedia,
  composerTexteArticleWhatsapp,
  composerTextePublicationManuel,
  composerDestinationsRelais,
  estContenuRelais,
  HASHTAGS_DEFAUT_BRVM,
  LIBELLE_WHATSAPP_WESTBOURSE,
  resoudreConfigRelaisPure,
  urlMediaRelaisAutorisee,
} from './relaisWhatsapp';

describe('relaisWhatsapp', () => {
  it('résout les réglages avec auto=false par défaut et refuse groupes / numéros non prouvés', () => {
    expect(resoudreConfigRelaisPure([], null)).toEqual({
      destinataire: null,
      source: 'aucun',
      auto: false,
    });

    // Repli env accepté seulement si conversation privée valide et si aucune clé DB n'existe
    expect(resoudreConfigRelaisPure([], '33743657271@c.us')).toEqual({
      destinataire: '33743657271@c.us',
      source: 'env',
      auto: false,
    });
    expect(resoudreConfigRelaisPure([], '+33743657271').destinataire).toBeNull();
    expect(resoudreConfigRelaisPure([], '123456@g.us').destinataire).toBeNull();
    expect(resoudreConfigRelaisPure([], '123456@newsletter').destinataire).toBeNull();

    // Clé présente à "" = désactivation explicite (bloque le repli env)
    expect(
      resoudreConfigRelaisPure(
        [
          { cle: CLE_WHATSAPP_DESTINATAIRE, valeur: '' },
          { cle: CLE_WHATSAPP_AUTO, valeur: true },
        ],
        '33743657271@c.us',
      ),
    ).toEqual({
      destinataire: null,
      source: 'aucun',
      auto: false,
    });

    // Liaison privée valide + auto=true
    expect(
      resoudreConfigRelaisPure(
        [
          { cle: CLE_WHATSAPP_DESTINATAIRE, valeur: '2250712345678@c.us' },
          { cle: CLE_WHATSAPP_AUTO, valeur: true },
        ],
        null,
      ),
    ).toEqual({
      destinataire: '2250712345678@c.us',
      source: 'reglage',
      auto: true,
    });

    expect(afficherDestinataireWhatsapp('2250712345678@c.us')).toBe('+2250712345678');
    expect(afficherDestinataireWhatsapp('12345@lid', '+225 07 12 34 56 78')).toBe('+225 07 12 34 56 78');
  });

  it('ajoute les hashtags BRVM uniquement s’ils sont absents', () => {
    const sansTags = composerTextePublicationManuel({
      titre: 'BRVM — séance du 6 décembre 2026',
      description: '',
      type: 'video',
    });
    expect(sansTags).toContain('BRVM — séance du 6 décembre 2026');
    expect(sansTags).toContain(HASHTAGS_DEFAUT_BRVM);

    const avecTags = composerTextePublicationManuel({
      titre: 'Sonatel : résultats T3',
      description: 'Croissance solide.\n\n#BRVM #SNTS #WESTBOURSE',
      type: 'photo',
    });
    expect(avecTags).toContain('Sonatel : résultats T3');
    expect(avecTags).toContain('#SNTS');
    expect(avecTags).not.toContain('#Abidjan');
  });

  it('compose texte article et légende média sans dépasser les bornes WhatsApp', () => {
    const article = composerTexteArticleWhatsapp({
      titre: 'SGBC : dividende confirmé',
      chapo: 'Hausse du PNB et rendement attractif.',
      slug: 'sgbc-dividende-2026',
      site: 'https://www.westbourse.com/',
    });
    expect(article).toContain('https://www.westbourse.com/actualites/sgbc-dividende-2026');
    expect(article).toContain('Information de marché, pas un conseil en investissement.');
    expect(article).toContain('#BRVM');

    const legende = composerLegendeMedia({
      cible: 'video',
      cibleId: '2026-12-06',
      type: 'video',
      titre: 'BRVM séance du jour',
    });
    expect(legende).toContain('2026-12-06');
    expect(legende.length).toBeLessThanOrEqual(1024);

    expect(urlMediaRelaisAutorisee('https://www.westbourse.com/api/seance/2026-12-06/video.mp4')).toBe(true);
    expect(urlMediaRelaisAutorisee('https://media.westbourse.com/seance/x.mp4', 'https://media.westbourse.com')).toBe(true);
    expect(urlMediaRelaisAutorisee('https://evil.example/video.mp4')).toBe(false);
  });

  it('place le WhatsApp WESTBOURSE en tête, puis les liaisons appairées, sans doublon ni groupe', () => {
    const liaisons = [
      { chatId: '111222333444@lid', libelle: '+225 07 00' },
      { chatId: '33743657271@c.us', libelle: 'doublon du numéro WESTBOURSE' },
      { chatId: '120363000000000000@g.us', libelle: 'groupe' },
    ];
    expect(composerDestinationsRelais('33743657271@c.us', liaisons)).toEqual([
      { chatId: '33743657271@c.us', libelle: LIBELLE_WHATSAPP_WESTBOURSE, westbourse: true },
      { chatId: '111222333444@lid', libelle: '+225 07 00', westbourse: false },
    ]);
  });

  it('sans session WAHA lisible, ne garde que les liaisons appairées', () => {
    const liaisons = [{ chatId: '111222333444@lid', libelle: 'perso' }];
    expect(composerDestinationsRelais(null, liaisons)).toEqual([
      { chatId: '111222333444@lid', libelle: 'perso', westbourse: false },
    ]);
    // Un compte de session qui n'est pas une conversation privée est écarté.
    expect(composerDestinationsRelais('120363000000000000@newsletter', [])).toEqual([]);
    expect(composerDestinationsRelais('', [])).toEqual([]);
  });

  it('reconnaît tout contenu du relais, jamais un auto-test tapé à la main', () => {
    // Textes réellement produits par le relais
    expect(estContenuRelais(composerLegendeMedia({ cible: 'video', cibleId: '2026-12-07', type: 'video', titre: 'Séance' }))).toBe(true);
    expect(estContenuRelais(composerTextePublicationManuel({ titre: 'Séance du jour' }))).toBe(true);
    expect(
      estContenuRelais(composerTexteArticleWhatsapp({ titre: 'T', chapo: null, slug: 's', site: 'https://www.westbourse.com' })),
    ).toBe(true);
    // Texte du collecteur (scraper/src/social/texte.ts) et de la vidéo de séance (video/publie.mjs)
    expect(estContenuRelais('Titre\n\nChapô\n\n#BRVM #Bourse #UEMOA #Investissement')).toBe(true);
    expect(estContenuRelais('🎬 Vidéo TikTok prête · séance du 7 décembre\n⬇️ Enregistrez la vidéo puis copiez le message suivant.')).toBe(true);
    // Auto-tests de l'exploitant : traités normalement
    expect(estContenuRelais('COURS SNTS')).toBe(false);
    expect(estContenuRelais('RECAP')).toBe(false);
    expect(estContenuRelais('Que vaut la BRVM aujourd’hui ?')).toBe(false);
    expect(estContenuRelais('#BRVMX')).toBe(false);
    expect(estContenuRelais(null)).toBe(false);
  });
});
