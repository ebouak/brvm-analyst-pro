import { describe, expect, it } from 'vitest';
import {
  afficherDestinataireWhatsapp,
  CLE_WHATSAPP_AUTO,
  CLE_WHATSAPP_DESTINATAIRE,
  composerLegendeMedia,
  composerTexteArticleWhatsapp,
  composerTextePublicationManuel,
  HASHTAGS_DEFAUT_BRVM,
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
});
