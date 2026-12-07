import { describe, expect, it } from 'vitest';
import {
  afficherDestinataireWhatsapp,
  composerLegendeMedia,
  composerTexteArticleWhatsapp,
  composerTextePublicationManuel,
  HASHTAGS_DEFAUT_BRVM,
  normaliserDestinataireWhatsapp,
  urlMediaRelaisAutorisee,
} from './relaisWhatsapp';

describe('relaisWhatsapp', () => {
  it('normalise téléphones internationaux et chatId WAHA', () => {
    expect(normaliserDestinataireWhatsapp('+225 07 12 34 56 78')).toBe('2250712345678@c.us');
    expect(normaliserDestinataireWhatsapp('0033 7 43 65 72 71')).toBe('33743657271@c.us');
    expect(normaliserDestinataireWhatsapp('33743657271@c.us')).toBe('33743657271@c.us');
    expect(normaliserDestinataireWhatsapp('12345@lid')).toBe('12345@lid');
    expect(normaliserDestinataireWhatsapp('abc')).toBeNull();
    expect(normaliserDestinataireWhatsapp('123')).toBeNull();
    expect(afficherDestinataireWhatsapp('2250712345678@c.us')).toBe('+2250712345678');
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
