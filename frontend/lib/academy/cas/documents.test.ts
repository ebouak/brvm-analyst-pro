import { describe, expect, it } from 'vitest';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { annotationsBrutes, extrait, idsDuManifeste, IDS_EXTRAITS, SOURCE_SONATEL_2025 } from './documents';
import { valeurSonatel2025 } from './sonatel2025';
import { TEXTES_ANNOTATIONS, TEXTES_EXTRAITS } from './sonatel2025Textes';
import { formaterChiffre } from './chiffre';

const PUBLIC = join(__dirname, '../../../public');

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}

describe('manifeste des extraits Sonatel 2025 (généré par le script)', () => {
  it('les identifiants du code sont exactement ceux du manifeste', () => {
    expect([...IDS_EXTRAITS].sort()).toEqual(idsDuManifeste().sort());
  });

  it.each(IDS_EXTRAITS)('%s : fichiers présents et légers, zones dans l’image', (id) => {
    const e = extrait(id);
    const taille = statSync(join(PUBLIC, e.fichier)).size;
    expect(taille).toBeGreaterThan(5_000);
    expect(taille).toBeLessThan(300_000);
    if (e.vignette) expect(statSync(join(PUBLIC, e.vignette)).size).toBeLessThan(60_000);
    expect(e.annotations.length).toBeGreaterThan(0);
    for (const a of e.annotations) {
      for (const v of [a.x, a.y, a.x + a.largeur, a.y + a.hauteur]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100.01);
      }
    }
  });

  it('chaque chiffre annoté vaut, dans la source vérifiée, ce que le PDF imprime', () => {
    let verifies = 0;
    for (const id of IDS_EXTRAITS) {
      for (const a of annotationsBrutes(id)) {
        if (!a.donnee) continue;
        expect(valeurSonatel2025(a.donnee[0], a.donnee[1]), a.id).toBe(a.valeurPdf);
        verifies++;
      }
    }
    expect(verifies).toBeGreaterThanOrEqual(30);
  });

  it('chaque annotation a ses mots, et aucun texte n’est orphelin', () => {
    const ids = IDS_EXTRAITS.flatMap((id) => annotationsBrutes(id).map((a) => a.id));
    expect(Object.keys(TEXTES_ANNOTATIONS).sort()).toEqual([...ids].sort());
    expect(Object.keys(TEXTES_EXTRAITS).sort()).toEqual([...IDS_EXTRAITS].sort());
  });

  it('aucun chiffre écrit à la main dans les textes, hors années', () => {
    for (const t of [...textes(TEXTES_EXTRAITS), ...textes(TEXTES_ANNOTATIONS)]) {
      expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
    }
  });

  it('légende et chiffre se construisent depuis le manifeste et la source', () => {
    const cr = extrait('compte-de-resultat');
    expect(cr.legende).toBe(
      `Extrait du communiqué « ${SOURCE_SONATEL_2025.document} », publié le 16 février 2026, page 20 du PDF.`,
    );
    const ca = cr.annotations.find((a) => a.id === 'cr-ca');
    expect(ca?.chiffre).toMatchObject({ valeur: 1923122, unite: 'M FCFA', categorie: 'publie', exercice: '2025' });
    expect(formaterChiffre(ca!.chiffre!)).toMatch(/^1\s923\s122 M FCFA$/);
    const conclusion = extrait('attestation-conclusion').annotations[0];
    expect(conclusion.chiffre).toBeNull();
  });

  it('la source pointe vers le document officiel', () => {
    expect(SOURCE_SONATEL_2025.url).toMatch(/^https:\/\/sonatel\.sn\/.+\.pdf$/);
    expect(SOURCE_SONATEL_2025.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(existsSync(join(PUBLIC, 'academy/documents/sonatel-2025'))).toBe(true);
  });
});
