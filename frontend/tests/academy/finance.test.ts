import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import FinancialDocumentViewer from '@/components/academy/finance/FinancialDocumentViewer';
import FinancialDocumentCard from '@/components/academy/finance/FinancialDocumentCard';
import EtiquetteDonnee from '@/components/academy/finance/EtiquetteDonnee';
import ResourceLibrary from '@/components/academy/premium/ResourceLibrary';
import { extrait } from '@/lib/academy/cas/documents';

const sansCommentaires = (html: string) => html.replace(/<!-- -->/g, '');

describe('visionneuse de documents', () => {
  const html = sansCommentaires(
    renderToStaticMarkup(
      h(FinancialDocumentViewer, {
        titre: 'Le document : le bilan consolidé',
        extraits: [extrait('bilan-actif'), extrait('bilan-passif')],
        source: { href: 'https://exemple.org/doc.pdf', libelle: 'Consulter le document original' },
      }),
    ),
  );

  it('deux pages en onglets, la première sélectionnée', () => {
    expect(html).toContain('role="tablist"');
    expect(html.match(/role="tab"/g)).toHaveLength(2);
    expect(html).toMatch(/aria-selected="true"[^>]*>Actif</);
    expect(html).toContain('role="tabpanel"');
  });

  it('une note par annotation, avec la valeur publiée et son étiquette', () => {
    const actif = extrait('bilan-actif');
    expect(html.match(/class="fv-note"/g)).toHaveLength(actif.annotations.length);
    expect(html).toMatch(/3\s270\s175 M FCFA/);
    expect(html).toContain('Publié');
    expect(html).toContain('exercice 2025');
  });

  it('les repères de l’image ne sont pas annoncés deux fois', () => {
    const zones = html.match(/class="fv-zone/g)?.length ?? 0;
    const reperes = html.match(/class="fv-repere/g)?.length ?? 0;
    expect(zones).toBeGreaterThan(0);
    expect(html.match(/aria-hidden="true" class="fv-zone/g)).toHaveLength(zones);
    expect(html.match(/aria-hidden="true" class="fv-repere/g)).toHaveLength(reperes);
  });

  it('zoom dans un dialogue natif, lien vers l’original', () => {
    expect(html).toContain('Agrandir le document');
    expect(html).toContain('<dialog');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('page 22 du PDF');
    // Aucune image préchargée d'office : celle du zoom n'existe que dialogue ouvert.
    expect(html).not.toContain('rel="preload"');
  });

  it('une seule page : pas d’onglets', () => {
    const seule = renderToStaticMarkup(
      h(FinancialDocumentViewer, {
        titre: 'Compte de résultat',
        extraits: [extrait('compte-de-resultat')],
        source: { href: '#', libelle: 'x' },
      }),
    );
    expect(seule).not.toContain('role="tablist"');
  });
});

describe('carte, étiquette, ressources', () => {
  it('carte : vignette authentique différée, titre, à vérifier, lien', () => {
    const html = renderToStaticMarkup(
      h(FinancialDocumentCard, {
        titre: 'Le bilan',
        detail: 'Une photographie',
        verifier: 'Les capitaux propres',
        vignette: { src: '/v.webp', alt: 'Aperçu' },
        lien: { href: '#ra-etape-s4', libelle: 'Voir le document annoté' },
      }),
    );
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('<h3 class="fin-carte-titre">Le bilan</h3>');
    expect(html).toContain('À vérifier');
    expect(html).toContain('href="#ra-etape-s4"');
  });

  it('étiquette : la nature du chiffre est écrite', () => {
    const html = renderToStaticMarkup(
      h(EtiquetteDonnee, { chiffre: { categorie: 'calcule', exercice: '2025', perimetre: 'Groupe' } }),
    );
    expect(html).toContain('Calculé par WestBourse');
    expect(html).toContain('exercice 2025 · Groupe');
  });

  it('ressources : lien externe isolé, liens internes simples', () => {
    const html = renderToStaticMarkup(
      h(ResourceLibrary, {
        titre: 'Où lire ces documents',
        idTitre: 't',
        ressources: [
          { titre: 'Officiel', description: 'd', href: 'https://sonatel.sn/x.pdf', nature: 'Document officiel', externe: true },
          { titre: 'Fiche', description: 'd', href: '/societes/SNTS', nature: 'Sur WestBourse' },
        ],
      }),
    );
    expect(html).toMatch(/href="https:\/\/sonatel\.sn\/x\.pdf" target="_blank" rel="noopener noreferrer"/);
    expect(html).toMatch(/href="\/societes\/SNTS">/);
  });
});
