# Leçon 1 premium — Phase 1 (structure et identité) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Donner à la Leçon 1 du Niveau 2 (« Lire un rapport annuel ») son expérience dédiée : bandeau d'ouverture avec un extrait authentique du communiqué Sonatel, barre de navigation collante avec progression, objectifs, ordre de lecture en frise, texte intégral conservé.

**Architecture:** Nouvelle valeur `experience: 'rapport-annuel'` (modèle de la Leçon 7). `LessonContent` aiguille vers `Lecon1RapportAnnuelExperience`, qui rend les 10 sections de la base dans l'ordre (via `SectionLecon`, extrait de `LessonContent`) et y ajoute des composants partagés (`components/academy/premium/`). Les extraits viennent d'un script Python reproductible ; la base ne change que par la migration 0283, appliquée après déploiement.

**Tech Stack:** Next.js 15 / React 19, TypeScript strict, vitest + `react-dom/server` (rendu statique), CSS préfixé, PyMuPDF + Pillow pour les extraits, Supabase (migration SQL).

Spec : `docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md`.
Worktree : `C:/Users/adego/wt/brvm-lecon1` (branche `feat/academy-lecon1-premium`). Les commandes `npm`/`npx` se lancent dans `frontend/`.

---

## Fichiers

| Fichier | Rôle |
|---|---|
| Modifier `frontend/lib/academy/types.ts` | Enum `experience` + `'rapport-annuel'` |
| Créer `frontend/components/academy/lecon/SectionLecon.tsx` | Rendu standard d'une section, sorti de `LessonContent` |
| Modifier `frontend/components/academy/LessonContent.tsx` | Utilise `SectionLecon`, aiguille vers la nouvelle expérience |
| Créer `frontend/components/academy/lecon/rapport-annuel/ancres.ts` (+ test) | Rattachement index + titre des 10 sections |
| Créer `frontend/components/academy/lecon/rapport-annuel/editorial.ts` (+ test) | Objectifs, cas, liens ; aucun chiffre littéral |
| Créer `frontend/lib/academy/premium/contraste.ts` (+ test) | Palette `.ra` et paires texte/fond AA |
| Créer `frontend/lib/academy/premium/reperes.ts` (+ test) | Repères du bandeau, dérivés du contenu |
| Créer `frontend/lib/academy/cas/documents.ts` (+ test) | Manifeste des extraits authentiques |
| Créer `scripts/academy/extraits_sonatel_2025.py` | Production reproductible des extraits |
| Créer `frontend/public/academy/documents/sonatel-2025/compte-de-resultat.webp` | Extrait du bandeau |
| Créer `frontend/components/academy/premium/{LessonHero,LessonStepper,LearningObjectives,LearningTimeline}.tsx`, `useEtapesVisitees.ts` (+ test) | Chrome partagé |
| Créer `frontend/components/academy/lecon/rapport-annuel/{Lecon1RapportAnnuelExperience.tsx,rapport-annuel.css}` (+ test) | Assemblage et identité |
| Créer `supabase/migrations/0283_academy_lecon1_rapport_annuel_experience.sql` | Pose `experience` sur la leçon d'index 8 |
| Modifier `frontend/lib/academy/contenus/niveau2/l01-rapport-annuel.json` | Source alignée (`experience`) |

---

### Task 0: Préparer le worktree

- [ ] **Step 1:** jonction des dépendances (à retirer AVANT tout `git worktree remove`) et variables locales :

```bash
cd C:/Users/adego/wt/brvm-lecon1
cmd //c mklink /J frontend\\node_modules C:\\Users\\adego\\OneDrive\\Documents\\brvm-analyst-pro\\frontend\\node_modules
cp C:/Users/adego/OneDrive/Documents/brvm-analyst-pro/frontend/.env.local frontend/.env.local
```

- [ ] **Step 2:** `cd C:\Users\adego\wt\brvm-lecon1\frontend; npx vitest run lib/academy/illustrations.test.ts` (PowerShell, lecteur en majuscule) → PASS.

### Task 1: Enum `rapport-annuel` et extraction de `SectionLecon`

**Files:** Modify `frontend/lib/academy/types.ts` (ligne `experience: z.enum(['risques'])…`) ; Create `frontend/components/academy/lecon/SectionLecon.tsx` ; Modify `frontend/components/academy/LessonContent.tsx` ; Test `frontend/lib/academy/experience.test.ts`

- [ ] **Step 1: Test qui échoue**

```ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from './types';

const L01 = JSON.parse(readFileSync(join(__dirname, 'contenus/niveau2/l01-rapport-annuel.json'), 'utf8'));

describe('experience de leçon', () => {
  it('accepte rapport-annuel', () => {
    expect(lessonSchema.parse({ ...L01, experience: 'rapport-annuel' }).experience).toBe('rapport-annuel');
  });
  it('refuse une valeur inconnue', () => {
    expect(lessonSchema.safeParse({ ...L01, experience: 'inconnue' }).success).toBe(false);
  });
});
```

- [ ] **Step 2:** `npx vitest run lib/academy/experience.test.ts` → FAIL.
- [ ] **Step 3:** dans `types.ts` : `experience: z.enum(['risques', 'rapport-annuel']).nullable().optional(),`
- [ ] **Step 4:** créer `SectionLecon.tsx` (`'use client'`) et y déplacer TELS QUELS `role()` et `SectionLecon` de `LessonContent.tsx` (`export default function SectionLecon`), avec leurs imports (`Section`, `libelleSection`, `LessonChart`, `ChiffresCles, Encadres, Flux, Formules, Frise, Points, Tableau, Texte`, `SimulationLecon`, `DonneesReelles`, `Illustration`, `DonneesSection`). Dans `LessonContent.tsx` : retirer ces fonctions et les imports devenus inutiles, ajouter `import SectionLecon from './lecon/SectionLecon';`.
- [ ] **Step 5:** `npx vitest run lib/academy/experience.test.ts lib/academy/illustrations.test.ts` et `npx tsc --noEmit` → PASS.
- [ ] **Step 6:** commit `feat(academy): expérience rapport-annuel et rendu de section partagé`.

### Task 2: Rattachement des sections (`ancres.ts`)

**Files:** Create `frontend/components/academy/lecon/rapport-annuel/ancres.ts`, Test `ancres.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANCRES, ancreDe, ancresManquantes } from './ancres';

const L01 = JSON.parse(
  readFileSync(join(__dirname, '../../../../lib/academy/contenus/niveau2/l01-rapport-annuel.json'), 'utf8'),
);

describe('ancres de la Leçon 1', () => {
  it('chaque ancre trouve sa section dans la source', () => {
    for (const a of ANCRES) expect(ancreDe(L01.sections, a.index)?.id).toBe(a.id);
    expect(ancresManquantes(L01.sections)).toEqual([]);
  });
  it('un titre retouché détache l’ancre au lieu de la deviner', () => {
    const sections = L01.sections.map((s: { titre: string }, i: number) => (i === 3 ? { ...s, titre: 'Autre chose' } : s));
    expect(ancreDe(sections, 3)).toBeNull();
    expect(ancresManquantes(sections)).toEqual(['resultat']);
  });
  it('index hors ancres : null', () => {
    expect(ancreDe(L01.sections, 42)).toBeNull();
  });
});
```

- [ ] **Step 2:** lancer → FAIL.
- [ ] **Step 3: Implémenter**

```ts
/**
 * Leçon 1 « Lire un rapport annuel » — rattachement des composants premium aux
 * sections de la base. Index ET titre : si le titre ne correspond plus (contenu
 * retouché), l'ancre est détachée et la section garde son rendu standard.
 */
export type IdAncre =
  | 'pieces' | 'mecanisme' | 'ordre' | 'resultat' | 'bilan'
  | 'tresorerie' | 'attestation' | 'sources' | 'pieges' | 'essentiel';

export interface Ancre {
  id: IdAncre;
  index: number;
  motif: RegExp;
  /** Libellé court de la barre de navigation. */
  court: string;
}

export const ANCRES: readonly Ancre[] = [
  { id: 'pieces', index: 0, motif: /quatre pièces/i, court: 'Les quatre pièces' },
  { id: 'mecanisme', index: 1, motif: /chiffre d.affaires au dividende/i, court: 'Du chiffre d’affaires au dividende' },
  { id: 'ordre', index: 2, motif: /ordre de lecture/i, court: 'Ordre de lecture' },
  { id: 'resultat', index: 3, motif: /compte de résultat/i, court: 'Compte de résultat' },
  { id: 'bilan', index: 4, motif: /bilan/i, court: 'Bilan' },
  { id: 'tresorerie', index: 5, motif: /trésorerie/i, court: 'Trésorerie et dividende' },
  { id: 'attestation', index: 6, motif: /attestation/i, court: 'Attestation' },
  { id: 'sources', index: 7, motif: /où trouver/i, court: 'Où trouver les comptes' },
  { id: 'pieges', index: 8, motif: /pièges/i, court: 'Pièges de lecture' },
  { id: 'essentiel', index: 9, motif: /essentiel/i, court: 'L’essentiel' },
];

export function ancreDe(sections: readonly { titre: string }[], index: number): Ancre | null {
  const a = ANCRES.find((x) => x.index === index);
  if (!a) return null;
  return a.motif.test(sections[index]?.titre ?? '') ? a : null;
}

export function ancresManquantes(sections: readonly { titre: string }[]): IdAncre[] {
  return ANCRES.filter((a) => ancreDe(sections, a.index) === null).map((a) => a.id);
}
```

- [ ] **Step 4:** lancer → PASS. **Step 5:** commit `feat(academy): rattachement des sections de la Leçon 1`.

### Task 3: Palette et contraste

**Files:** Create `frontend/lib/academy/premium/contraste.ts`, Test `contraste.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, expect, it } from 'vitest';
import { contraste, PAIRES_TEXTE, PALETTE_RA } from './contraste';

describe('palette .ra', () => {
  it('bornes du calcul', () => {
    expect(contraste('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
  });
  it.each(PAIRES_TEXTE)('%s sur %s atteint AA (4,5:1)', (texte, fond) => {
    expect(contraste(PALETTE_RA[texte], PALETTE_RA[fond])).toBeGreaterThanOrEqual(4.5);
  });
  it('turquoise et doré restent interdits en texte sur fond clair', () => {
    expect(contraste(PALETTE_RA.turquoise, PALETTE_RA.fond)).toBeLessThan(4.5);
    expect(contraste(PALETTE_RA.dore, PALETTE_RA.fond)).toBeLessThan(4.5);
  });
});
```

- [ ] **Step 2:** lancer → FAIL. **Step 3: Implémenter**

```ts
/** Palette de l'expérience « rapport annuel » (cahier de l'exploitant, 2026-11-28). */
export const PALETTE_RA = {
  nuit: '#071D32',
  profond: '#0B304B',
  turquoise: '#16C7BD',
  dore: '#C6A66A',
  blanc: '#FFFFFF',
  fond: '#F5F7F7',
  gris: '#E9EFF2',
  surNuit: '#B8C7D3',
  accentTexte: '#0a6f83',
  doreTexte: '#8a6a12',
  encre: '#0f1f33',
  texte: '#2b3a4d',
  doux: '#5d6b7d',
} as const;
export type JetonRa = keyof typeof PALETTE_RA;

/** Paires texte/fond réellement employées par rapport-annuel.css. */
export const PAIRES_TEXTE: ReadonlyArray<readonly [JetonRa, JetonRa]> = [
  ['blanc', 'nuit'], ['surNuit', 'nuit'], ['turquoise', 'nuit'], ['dore', 'nuit'],
  ['turquoise', 'profond'], ['blanc', 'profond'],
  ['encre', 'fond'], ['texte', 'fond'], ['doux', 'fond'], ['accentTexte', 'fond'],
  ['doreTexte', 'fond'], ['texte', 'blanc'], ['accentTexte', 'blanc'], ['doux', 'gris'],
];

function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Rapport de contraste WCAG 2 entre deux couleurs #RRGGBB. */
export function contraste(a: string, b: string): number {
  const [clair, sombre] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (clair + 0.05) / (sombre + 0.05);
}
```

- [ ] **Step 4:** lancer → PASS. **Step 5:** commit `feat(academy): palette de la leçon rapport annuel, contrastes vérifiés`.

### Task 4: Éditorial et repères

**Files:** Create `…/rapport-annuel/editorial.ts` (+ `editorial.test.ts`), `frontend/lib/academy/premium/reperes.ts` (+ `reperes.test.ts`)

- [ ] **Step 1: Tests**

```ts
// editorial.test.ts
import { describe, expect, it } from 'vitest';
import * as E from './editorial';

function textes(v: unknown): string[] {
  if (typeof v === 'string') return [v];
  if (Array.isArray(v)) return v.flatMap(textes);
  if (v && typeof v === 'object') return Object.values(v).flatMap(textes);
  return [];
}

describe('éditorial de la Leçon 1', () => {
  it('aucun chiffre écrit à la main, hors années', () => {
    for (const t of textes(E)) {
      expect(t.replace(/\b(19|20)\d{2}\b/g, ''), t).not.toMatch(/\d/);
    }
  });
  it('les liens restent sur le site', () => {
    for (const l of E.LIENS_CAS) expect(l.href.startsWith('/')).toBe(true);
  });
});
```

```ts
// reperes.test.ts
import { describe, expect, it } from 'vitest';
import { reperesLecon } from './reperes';

const base = { duree_min: 22, module: 'Module 1 — Lire et analyser une entreprise', sections: [{ reel: true }], quiz: [{}, {}] };

describe('repères du bandeau', () => {
  it('ne dérive que ce qui existe', () => {
    expect(reperesLecon(base, { cas: 'Sonatel, exercice 2025', extraitAuthentique: true })).toEqual([
      'Module 1 — Lire et analyser une entreprise',
      '22 min de lecture',
      'Cas réel : Sonatel, exercice 2025',
      'Extrait authentique du document officiel',
      'Quiz de 2 questions',
    ]);
  });
  it('omet un repère sans donnée', () => {
    expect(reperesLecon({ sections: [] }, {})).toEqual([]);
  });
  it('accorde une question unique', () => {
    expect(reperesLecon({ sections: [], quiz: [{}] }, {})).toEqual(['Quiz d’une question']);
  });
});
```

- [ ] **Step 2:** lancer → FAIL. **Step 3: Implémenter**

```ts
// editorial.ts
/**
 * Leçon 1 « Lire un rapport annuel » — textes ajoutés par l'expérience premium.
 * AUCUN chiffre ici (test) : les chiffres viennent du document ou des données.
 */
export const OBJECTIFS: readonly string[] = [
  'Reconnaître les quatre pièces d’un rapport annuel et ce que chacune dit.',
  'Suivre le chemin du chiffre d’affaires jusqu’au dividende.',
  'Lire des comptes dans le bon ordre, en commençant par les commissaires aux comptes.',
  'Retrouver chaque étape dans les vrais comptes de Sonatel pour l’exercice 2025.',
  'Éviter les pièges de lecture les plus fréquents.',
];

export const CAS = 'Sonatel, exercice 2025';

export const ANNOTATION_HERO =
  'La ligne à lire en premier : le résultat net de l’ensemble consolidé, surligné par la société elle-même.';

export const LIENS_CAS: readonly { label: string; href: string }[] = [
  { label: 'La fiche Sonatel sur WestBourse', href: '/societes/SNTS' },
];
```

```ts
// reperes.ts
/** Repères du bandeau d'ouverture : chacun n'apparaît que si sa donnée existe. */
export interface LeconPourReperes {
  duree_min?: number | null;
  module?: string | null;
  sections: readonly { reel?: boolean }[];
  quiz?: readonly unknown[] | null;
}

export function reperesLecon(
  lecon: LeconPourReperes,
  opts: { cas?: string; extraitAuthentique?: boolean },
): string[] {
  const r: string[] = [];
  if (lecon.module) r.push(lecon.module);
  if (lecon.duree_min) r.push(`${lecon.duree_min} min de lecture`);
  if (opts.cas && lecon.sections.some((s) => s.reel)) r.push(`Cas réel : ${opts.cas}`);
  if (opts.extraitAuthentique) r.push('Extrait authentique du document officiel');
  const n = lecon.quiz?.length ?? 0;
  if (n === 1) r.push('Quiz d’une question');
  else if (n > 1) r.push(`Quiz de ${n} questions`);
  return r;
}
```

- [ ] **Step 4:** lancer → PASS. **Step 5:** commit `feat(academy): objectifs et repères de la Leçon 1`.

### Task 5: Extrait authentique et manifeste

**Files:** Create `scripts/academy/extraits_sonatel_2025.py`, `frontend/lib/academy/cas/documents.ts` (+ `documents.test.ts`), `frontend/public/academy/documents/sonatel-2025/compte-de-resultat.webp`

- [ ] **Step 1: Script**

```python
"""Extraits authentiques du communiqué « Groupe Sonatel : Résultats financiers 2025 ».

Télécharge le PDF officiel, vérifie son empreinte (un document modifié arrête tout :
recouper les chiffres avant de continuer), recadre les zones et écrit des WebP.
Lancer depuis la racine du dépôt : python -P scripts/academy/extraits_sonatel_2025.py
Dépendances : PyMuPDF, Pillow.
"""
import hashlib
import io
import pathlib
import sys
import urllib.request

import fitz
from PIL import Image

URL = "https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf"
SHA256 = "7adcc2719664c8a1c2294e991fb568b1f23b9fffe0ca7afdb98496cf863306ca"
SORTIE = pathlib.Path(__file__).resolve().parents[2] / "frontend" / "public" / "academy" / "documents" / "sonatel-2025"
ECHELLE = 3
# nom -> (page du PDF, zone en points : x0, y0, x1, y1). Repris dans lib/academy/cas/documents.ts.
EXTRAITS = {
    "compte-de-resultat": (20, (98, 16, 677, 338)),
}


def main() -> None:
    requete = urllib.request.Request(URL, headers={"User-Agent": "WestBourse-Academy/1.0"})
    donnees = urllib.request.urlopen(requete, timeout=60).read()
    empreinte = hashlib.sha256(donnees).hexdigest()
    if empreinte != SHA256:
        sys.exit(f"Empreinte inattendue {empreinte} : le document a changé.")
    doc = fitz.open(stream=donnees, filetype="pdf")
    SORTIE.mkdir(parents=True, exist_ok=True)
    for nom, (page, zone) in EXTRAITS.items():
        pix = doc[page - 1].get_pixmap(matrix=fitz.Matrix(ECHELLE, ECHELLE), clip=fitz.Rect(*zone))
        image = Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")
        image.save(SORTIE / f"{nom}.webp", "WEBP", quality=80, method=6)
        print(nom, image.size)


if __name__ == "__main__":
    main()
```

- [ ] **Step 2:** `PYTHONIOENCODING=utf-8 python -P scripts/academy/extraits_sonatel_2025.py` → `compte-de-resultat (1737, 966)`. Ouvrir l'image : tableau complet, en-tête 2025/2024, ligne du résultat net surlignée en orange par la société.
- [ ] **Step 3: Test du manifeste**

```ts
import { describe, expect, it } from 'vitest';
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { EXTRAITS, SOURCE_SONATEL_2025 } from './documents';

const PUBLIC = join(__dirname, '../../../public');

describe('manifeste des extraits Sonatel 2025', () => {
  it.each(Object.values(EXTRAITS))('$id : fichier présent, léger, zones valides', (e) => {
    const taille = statSync(join(PUBLIC, e.fichier)).size;
    expect(taille).toBeGreaterThan(10_000);
    expect(taille).toBeLessThan(300_000);
    for (const a of e.annotations) {
      for (const v of [a.x, a.y, a.x + a.largeur, a.y + a.hauteur]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });
  it('la source pointe vers le document officiel', () => {
    expect(SOURCE_SONATEL_2025.url).toMatch(/^https:\/\/sonatel\.sn\/.+\.pdf$/);
    expect(SOURCE_SONATEL_2025.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
```

- [ ] **Step 4:** lancer → FAIL. **Step 5: Implémenter**

```ts
/**
 * Extraits authentiques du communiqué Sonatel (produits par
 * scripts/academy/extraits_sonatel_2025.py). Zones d'annotation en % de l'extrait.
 * Ce n'est PAS le rapport annuel complet : pas de notes annexes.
 */
export const SOURCE_SONATEL_2025 = {
  document: 'Groupe Sonatel : Résultats financiers 2025',
  publieLe: '2026-02-16',
  url: 'https://sonatel.sn/wp-content/uploads/2026/03/BRVM-FY-2025-FR-VF.pdf',
  sha256: '7adcc2719664c8a1c2294e991fb568b1f23b9fffe0ca7afdb98496cf863306ca',
} as const;

export interface ZoneAnnotee {
  id: string;
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

export interface Extrait {
  id: string;
  fichier: string;
  largeur: number;
  hauteur: number;
  alt: string;
  legende: string;
  pagePdf: number;
  annotations: readonly ZoneAnnotee[];
}

export const EXTRAITS = {
  compteDeResultat: {
    id: 'compte-de-resultat',
    fichier: '/academy/documents/sonatel-2025/compte-de-resultat.webp',
    largeur: 1737,
    hauteur: 966,
    alt: 'Compte de résultat consolidé de Sonatel pour 2025 et 2024, en millions de FCFA, tel que publié par la société.',
    legende: 'Extrait du communiqué « Groupe Sonatel : Résultats financiers 2025 », publié le 16 février 2026, page 20 du PDF.',
    pagePdf: 20,
    annotations: [{ id: 'resultat-net', x: 0, y: 87, largeur: 100, hauteur: 5 }],
  },
} as const satisfies Record<string, Extrait>;
```

Si le Step 2 a donné d'autres dimensions, reporter les valeurs réelles.

- [ ] **Step 6:** lancer → PASS. **Step 7:** commit script + webp + manifeste : `feat(academy): extrait authentique du compte de résultat Sonatel 2025`.

### Task 6: Composants partagés

**Files:** Create `frontend/components/academy/premium/LessonHero.tsx`, `LessonStepper.tsx`, `useEtapesVisitees.ts`, `LearningObjectives.tsx`, `LearningTimeline.tsx` ; Test `frontend/components/academy/premium/premium.test.ts`

- [ ] **Step 1: Test de rendu**

```ts
import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import LessonHero from './LessonHero';
import LessonStepper from './LessonStepper';
import LearningObjectives from './LearningObjectives';
import LearningTimeline from './LearningTimeline';

describe('chrome premium', () => {
  it('hero : un seul H1, repères, visuel annoté et lien vers l’original', () => {
    const html = renderToStaticMarkup(
      h(LessonHero, {
        titre: 'Leçon 1 — Lire un rapport annuel',
        sousTitre: 'Sous-titre',
        reperes: ['22 min de lecture'],
        visuel: {
          src: '/x.webp', largeur: 10, hauteur: 5, alt: 'Texte alternatif', legende: 'Légende',
          lien: { href: 'https://exemple.org/doc.pdf', libelle: 'Document original' },
          zone: { id: 'z', x: 0, y: 87, largeur: 100, hauteur: 5 }, annotation: 'Ligne clé',
        },
      }),
    );
    expect(html.match(/<h1/g)).toHaveLength(1);
    expect(html).toContain('22 min de lecture');
    expect(html).toContain('alt="Texte alternatif"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('Ligne clé');
  });
  it('stepper : étape active, étapes lues, progression', () => {
    const html = renderToStaticMarkup(
      h(LessonStepper, {
        libelle: 'Plan de la leçon',
        prefixe: 'ra-',
        etapes: [{ id: 's0', court: 'Un' }, { id: 's1', court: 'Deux' }, { id: 's2', court: 'Trois' }],
        active: 's1',
        visitees: new Set(['s0', 's1']),
      }),
    );
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('href="#ra-s2"');
    expect(html).toContain('2 sur 3');
  });
  it('objectifs et frise', () => {
    expect(renderToStaticMarkup(h(LearningObjectives, { objectifs: ['A', 'B'] }))).toContain('<li>B</li>');
    const frise = renderToStaticMarkup(
      h(LearningTimeline, {
        etapes: [
          { titre: 'Commissaires', detail: 'Lire d’abord', cle: true },
          { titre: 'Compte de résultat', detail: 'Ensuite', cle: true },
        ],
      }),
    );
    expect(frise).toContain('Commissaires');
    expect(frise.match(/À lire en premier/g)).toHaveLength(1);
  });
});
```

- [ ] **Step 2:** `npx vitest run components/academy/premium/premium.test.ts` → FAIL.
- [ ] **Step 3: Implémenter** (vérifier d'abord les champs de `etapeSchema`, `types.ts:43`, et ajuster le test si `detail`/`cle` diffèrent)

```tsx
// LessonHero.tsx
import type { ReactNode } from 'react';
import type { ZoneAnnotee } from '@/lib/academy/cas/documents';

export interface VisuelHero {
  src: string;
  largeur: number;
  hauteur: number;
  alt: string;
  legende: string;
  lien?: { href: string; libelle: string };
  zone?: ZoneAnnotee;
  annotation?: string;
}

/** Bandeau d'ouverture d'une leçon premium. Pas de surtitre (charte du site). */
export default function LessonHero({
  titre,
  sousTitre,
  reperes,
  visuel,
  children,
}: {
  titre: string;
  sousTitre?: string | null;
  reperes: readonly string[];
  visuel?: VisuelHero;
  children?: ReactNode;
}) {
  return (
    <header className="ra-hero">
      <div className="ra-hero-texte">
        <h1 className="ra-hero-titre">{titre}</h1>
        {sousTitre && <p className="ra-hero-sous-titre">{sousTitre}</p>}
        {reperes.length > 0 && (
          <ul className="ra-reperes" aria-label="Repères de la leçon">
            {reperes.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        )}
        {children && <div className="ra-hero-resume">{children}</div>}
      </div>
      {visuel && (
        <figure className="ra-hero-visuel">
          <div className="ra-document">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={visuel.src}
              width={visuel.largeur}
              height={visuel.hauteur}
              alt={visuel.alt}
              fetchPriority="high"
              decoding="async"
            />
            {visuel.zone && (
              <span
                className="ra-document-zone"
                aria-hidden="true"
                style={{
                  left: `${visuel.zone.x}%`,
                  top: `${visuel.zone.y}%`,
                  width: `${visuel.zone.largeur}%`,
                  height: `${visuel.zone.hauteur}%`,
                }}
              />
            )}
          </div>
          {visuel.annotation && <p className="ra-hero-annotation">{visuel.annotation}</p>}
          <figcaption className="ra-hero-legende">
            {visuel.legende}
            {visuel.lien && (
              <>
                {' '}
                <a href={visuel.lien.href} target="_blank" rel="noopener noreferrer">
                  {visuel.lien.libelle}
                </a>
              </>
            )}
          </figcaption>
        </figure>
      )}
    </header>
  );
}
```

```ts
// useEtapesVisitees.ts
'use client';

import { useEffect, useState } from 'react';

/** Étape visible et étapes déjà lues (mécanique de la Leçon 7, partagée). */
export function useEtapesVisitees(ids: readonly string[], prefixe: string) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null);
  const [visitees, setVisitees] = useState<ReadonlySet<string>>(() => new Set(ids.slice(0, 1)));
  const cle = ids.join('|');

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const id = e.target.id.slice(prefixe.length);
          setActive(id);
          setVisitees((prev) => (prev.has(id) ? prev : new Set([...prev, id])));
        }
      },
      { rootMargin: '-20% 0px -55% 0px', threshold: 0.05 },
    );
    for (const id of cle.split('|')) {
      const el = document.getElementById(prefixe + id);
      if (el) obs.observe(el);
    }
    return () => obs.disconnect();
  }, [cle, prefixe]);

  return { active, visitees };
}
```

```tsx
// LessonStepper.tsx
export interface EtapeNav {
  id: string;
  court: string;
}

/** Barre de navigation collante : étape active, étapes lues, progression. */
export default function LessonStepper({
  libelle,
  prefixe,
  etapes,
  active,
  visitees,
}: {
  libelle: string;
  prefixe: string;
  etapes: readonly EtapeNav[];
  active: string | null;
  visitees: ReadonlySet<string>;
}) {
  const lues = etapes.filter((e) => visitees.has(e.id)).length;
  const pct = etapes.length ? Math.round((lues / etapes.length) * 100) : 0;
  return (
    <nav aria-label={libelle} className="ra-stepper">
      <div className="ra-stepper-progression">
        <span className="ra-stepper-compte tabular">
          {lues} sur {etapes.length}
        </span>
        <span className="ra-stepper-barre" aria-hidden="true">
          <span style={{ width: `${pct}%` }} />
        </span>
      </div>
      <ol className="ra-stepper-liste">
        {etapes.map((e, i) => (
          <li key={e.id}>
            <a
              href={`#${prefixe}${e.id}`}
              aria-current={active === e.id ? 'step' : undefined}
              className={`ra-etape-lien${visitees.has(e.id) ? ' is-lue' : ''}`}
            >
              <span className="ra-etape-num tabular" aria-hidden="true">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span>{e.court}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
```

```tsx
// LearningObjectives.tsx
export default function LearningObjectives({
  titre = 'Ce que vous saurez faire',
  objectifs,
}: {
  titre?: string;
  objectifs: readonly string[];
}) {
  if (objectifs.length === 0) return null;
  return (
    <section className="ra-objectifs" aria-labelledby="ra-objectifs-titre">
      <h2 id="ra-objectifs-titre" className="ra-objectifs-titre">
        {titre}
      </h2>
      <ol className="ra-objectifs-liste">
        {objectifs.map((o) => (
          <li key={o}>{o}</li>
        ))}
      </ol>
    </section>
  );
}
```

```tsx
// LearningTimeline.tsx
import type { SectionEtape } from '@/lib/academy/types';

/** Ordre de lecture en frise ; la PREMIÈRE étape clé porte une mention en texte. */
export default function LearningTimeline({ etapes }: { etapes: readonly SectionEtape[] }) {
  const premiereCle = etapes.findIndex((e) => e.cle);
  return (
    <ol className="ra-frise">
      {etapes.map((e, i) => (
        <li key={e.titre} className={e.cle ? 'is-cle' : undefined}>
          <span className="ra-frise-num tabular" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            <p className="ra-frise-titre">
              {e.titre}
              {i === premiereCle && <span className="ra-frise-cle">À lire en premier</span>}
            </p>
            {e.detail && <p className="ra-frise-detail">{e.detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
```

- [ ] **Step 4:** lancer → PASS ; `npx tsc --noEmit` → aucune erreur. **Step 5:** commit `feat(academy): composants partagés des leçons premium`.

### Task 7: Assemblage, identité visuelle et aiguillage

**Files:** Create `…/rapport-annuel/Lecon1RapportAnnuelExperience.tsx`, `…/rapport-annuel/rapport-annuel.css` ; Modify `frontend/components/academy/LessonContent.tsx` ; Test `…/rapport-annuel/experience.test.ts`

- [ ] **Step 1: Test**

```ts
import { describe, expect, it } from 'vitest';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lessonSchema } from '@/lib/academy/types';
import Lecon1RapportAnnuelExperience from './Lecon1RapportAnnuelExperience';

const lesson = lessonSchema.parse(
  JSON.parse(readFileSync(join(__dirname, '../../../../lib/academy/contenus/niveau2/l01-rapport-annuel.json'), 'utf8')),
);
const rendre = (l = lesson) =>
  renderToStaticMarkup(h(Lecon1RapportAnnuelExperience, { lesson: l, quizPassed: null, onQuizAnswer: () => {} }));

describe('expérience Leçon 1', () => {
  it('rend le texte intégral : 10 sections, étapes, avertissement, un seul H1', () => {
    const html = rendre();
    for (const s of lesson.sections) expect(html).toContain(s.titre);
    for (const e of lesson.sections[2].etapes) expect(html).toContain(e.titre);
    expect(html).toContain('Ceci n’est pas un conseil en investissement');
    expect(html.match(/<h1/g)).toHaveLength(1);
  });
  it('bandeau, navigation, objectifs, lien vers l’original, fiche société', () => {
    const html = rendre();
    expect(html).toContain('class="ra-hero"');
    expect(html).toContain('aria-label="Plan de la leçon"');
    expect(html).toContain('Ce que vous saurez faire');
    expect(html).toContain('https://sonatel.sn/');
    expect(html).toContain('href="/societes/SNTS"');
  });
  it('titre retouché : la section reste, en rendu standard', () => {
    const sections = lesson.sections.map((s, i) => (i === 2 ? { ...s, titre: 'Lire autrement' } : s));
    const html = rendre({ ...lesson, sections });
    expect(html).toContain('Lire autrement');
    expect(html).not.toContain('class="ra-frise"');
  });
});
```

- [ ] **Step 2:** lancer → FAIL.
- [ ] **Step 3: Assemblage**

```tsx
'use client';

import { useEffect, useMemo, type ReactNode } from 'react';
import type { Lesson } from '@/lib/academy/types';
import type { DonneesSection } from '@/lib/academy/donneesServer';
import QcmBlock from '../../QcmBlock';
import SectionLecon from '../SectionLecon';
import { Texte } from '../Blocs';
import LessonHero from '../../premium/LessonHero';
import LessonStepper, { type EtapeNav } from '../../premium/LessonStepper';
import LearningObjectives from '../../premium/LearningObjectives';
import LearningTimeline from '../../premium/LearningTimeline';
import { useEtapesVisitees } from '../../premium/useEtapesVisitees';
import { reperesLecon } from '@/lib/academy/premium/reperes';
import { EXTRAITS, SOURCE_SONATEL_2025 } from '@/lib/academy/cas/documents';
import { ancreDe, ancresManquantes } from './ancres';
import { ANNOTATION_HERO, CAS, LIENS_CAS, OBJECTIFS } from './editorial';
import '../lecon.css';
import './rapport-annuel.css';

const PREFIXE = 'ra-etape-';

export default function Lecon1RapportAnnuelExperience({
  lesson,
  quizPassed,
  onQuizAnswer,
  exerciseSlot,
  donnees,
}: {
  lesson: Lesson;
  quizPassed: boolean | null;
  onQuizAnswer: (correct: boolean) => void;
  exerciseSlot?: ReactNode;
  donnees?: Record<number, DonneesSection | null>;
}) {
  const questions = lesson.quiz?.length ? lesson.quiz : lesson.qcm ? [lesson.qcm] : [];
  const etapes = useMemo<EtapeNav[]>(() => {
    const liste = lesson.sections.map((s, i) => ({ id: `s${i}`, court: ancreDe(lesson.sections, i)?.court ?? s.titre }));
    return questions.length > 0 ? [...liste, { id: 'quiz', court: 'Quiz' }] : liste;
  }, [lesson.sections, questions.length]);
  const { active, visitees } = useEtapesVisitees(
    etapes.map((e) => e.id),
    PREFIXE,
  );

  useEffect(() => {
    const manquantes = ancresManquantes(lesson.sections);
    if (manquantes.length > 0) {
      console.warn('[Leçon 1 premium] sections non rattachées, rendu standard :', manquantes.join(', '));
    }
  }, [lesson.sections]);

  const hero = EXTRAITS.compteDeResultat;
  const liens = [...(lesson.liens ?? []), ...LIENS_CAS];

  return (
    <article className="lp ra">
      <LessonHero
        titre={lesson.titre}
        sousTitre={lesson.sous_titre}
        reperes={reperesLecon(lesson, { cas: CAS, extraitAuthentique: true })}
        visuel={{
          src: hero.fichier,
          largeur: hero.largeur,
          hauteur: hero.hauteur,
          alt: hero.alt,
          legende: hero.legende,
          lien: { href: SOURCE_SONATEL_2025.url, libelle: 'Consulter le document original' },
          zone: hero.annotations[0],
          annotation: ANNOTATION_HERO,
        }}
      >
        <Texte contenu={lesson.resume} />
      </LessonHero>

      <LessonStepper libelle="Plan de la leçon" prefixe={PREFIXE} etapes={etapes} active={active} visitees={visitees} />

      <LearningObjectives objectifs={OBJECTIFS} />

      {lesson.sections.map((s, i) => {
        const ancre = ancreDe(lesson.sections, i);
        if (ancre?.id === 'ordre' && s.etapes.length > 0) {
          return (
            <section
              key={i}
              id={`${PREFIXE}s${i}`}
              className="lp-section lp-large ra-section"
              aria-labelledby={`lp-s${i}`}
            >
              <div className="lp-col">
                <h2 id={`lp-s${i}`} className="lp-h2">
                  {s.titre}
                </h2>
              </div>
              <div className="lp-col lp-corps">
                <Texte contenu={s.contenu} />
              </div>
              <div className="lp-bloc lp-col">
                <LearningTimeline etapes={s.etapes} />
              </div>
            </section>
          );
        }
        return (
          <div key={i} id={`${PREFIXE}s${i}`} className="ra-etape">
            <SectionLecon s={s} i={i} donnees={donnees?.[i]} />
          </div>
        );
      })}

      {exerciseSlot && <div className="lp-exercice lp-col">{exerciseSlot}</div>}

      {questions.length > 0 && (
        <div id={`${PREFIXE}quiz`}>
          <QcmBlock questions={questions} alreadyPassed={quizPassed} onAnswer={onQuizAnswer} />
        </div>
      )}

      <footer className="ra-conclusion lp-large">
        {liens.length > 0 && (
          <>
            <h2 className="ra-conclusion-titre">Pratiquer sur WestBourse</h2>
            <ul className="ra-conclusion-liens">
              {liens.map((l) => (
                <li key={l.href}>
                  <a href={l.href}>{l.label}</a>
                </li>
              ))}
            </ul>
          </>
        )}
        {lesson.avertissement && (
          <p className="ra-avertissement" role="note">
            {lesson.avertissement}
          </p>
        )}
      </footer>
    </article>
  );
}
```

- [ ] **Step 4: Feuille `rapport-annuel.css`**

```css
/**
 * Leçon 1 « Lire un rapport annuel » — identité premium, portée par `.lp.ra`.
 * Spec : docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md
 * Paires texte/fond vérifiées par lib/academy/premium/contraste.test.ts :
 * turquoise et doré JAMAIS en texte sur fond clair (≈ 2:1).
 */
.lp.ra {
  --ra-nuit: #071D32;
  --ra-profond: #0B304B;
  --ra-turquoise: #16C7BD;
  --ra-dore: #C6A66A;
  --ra-fond: #F5F7F7;
  --ra-gris: #E9EFF2;
  --ra-sur-nuit: #B8C7D3;
  --lp-papier: var(--ra-fond);
  --lp-accent: #0a6f83;
  --lp-trame: #dfe6ea;
  background: var(--lp-papier);
}

/* ── Bandeau d'ouverture ─────────────────────────────────────────── */
.ra-hero {
  display: grid;
  gap: clamp(1.5rem, 4vw, 2.75rem);
  background: var(--ra-nuit);
  color: #fff;
  border-radius: 18px;
  padding: clamp(1.4rem, 4.5vw, 3rem);
  margin-bottom: 1.5rem;
}
@media (min-width: 1024px) {
  .ra-hero { grid-template-columns: 1.05fr 0.95fr; align-items: center; }
}
.ra-hero-titre {
  font-family: var(--font-display);
  font-size: clamp(1.9rem, 4.2vw, 2.9rem);
  line-height: 1.08;
  letter-spacing: -0.01em;
  color: #fff;
  margin: 0;
}
.ra-hero-sous-titre { margin: 0.9rem 0 0; color: var(--ra-sur-nuit); font-size: 1.08rem; line-height: 1.55; }
.ra-reperes { display: flex; flex-wrap: wrap; gap: 0.5rem; list-style: none; margin: 1.25rem 0 0; padding: 0; }
.ra-reperes li {
  border: 1px solid rgb(22 199 189 / 0.45);
  color: var(--ra-turquoise);
  border-radius: 999px;
  padding: 0.3rem 0.75rem;
  font-size: 0.82rem;
}
.ra-hero-resume { margin-top: 1.25rem; }
.ra-hero-resume, .ra-hero-resume p { color: var(--ra-sur-nuit); }

.ra-hero-visuel { margin: 0; }
.ra-document {
  position: relative;
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 24px 60px rgb(0 0 0 / 0.45);
  transform: rotate(-1.6deg);
}
.ra-document img { display: block; width: 100%; height: auto; }
.ra-document-zone {
  position: absolute;
  outline: 2px solid var(--ra-turquoise);
  outline-offset: 1px;
  border-radius: 3px;
  background: rgb(22 199 189 / 0.12);
}
.ra-hero-annotation {
  margin: 1.1rem 0 0;
  padding-left: 0.85rem;
  border-left: 1px solid var(--ra-dore);
  color: var(--ra-dore);
  font-size: 0.95rem;
}
.ra-hero-legende { margin-top: 0.6rem; color: var(--ra-sur-nuit); font-size: 0.78rem; line-height: 1.5; }
.ra-hero-legende a { color: var(--ra-turquoise); text-decoration: underline; text-underline-offset: 2px; }

/* ── Navigation collante (sous l'en-tête du shell : 3.5rem) ──────── */
.ra-stepper {
  position: sticky;
  top: 3.5rem;
  z-index: 20;
  background: var(--ra-profond);
  color: #fff;
  border-radius: 12px;
  padding: 0.6rem 0.75rem 0.7rem;
  margin-bottom: 2rem;
}
.ra-stepper-progression { display: flex; align-items: center; gap: 0.75rem; font-size: 0.78rem; color: #fff; }
.ra-stepper-barre { flex: 1; height: 3px; background: rgb(255 255 255 / 0.18); border-radius: 2px; overflow: hidden; }
.ra-stepper-barre > span { display: block; height: 100%; background: var(--ra-turquoise); transition: width 0.4s ease; }
.ra-stepper-liste {
  display: flex;
  gap: 0.25rem;
  list-style: none;
  margin: 0.5rem 0 0;
  padding: 0;
  overflow-x: auto;
  scrollbar-width: thin;
}
.ra-etape-lien {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  white-space: nowrap;
  padding: 0.35rem 0.6rem;
  border-radius: 8px;
  color: var(--ra-sur-nuit);
  font-size: 0.82rem;
  text-decoration: none;
}
.ra-etape-lien:hover, .ra-etape-lien:focus-visible { color: #fff; background: rgb(255 255 255 / 0.08); }
.ra-etape-lien.is-lue .ra-etape-num { color: var(--ra-turquoise); }
.ra-etape-lien[aria-current='step'] { color: #fff; background: rgb(22 199 189 / 0.16); }
.ra-etape-num { font-size: 0.72rem; color: var(--ra-sur-nuit); }

/* ── Objectifs ───────────────────────────────────────────────────── */
.ra-objectifs {
  max-width: 52rem;
  margin: 0 auto 1rem;
  background: #fff;
  border: 1px solid var(--lp-trame);
  border-radius: 14px;
  padding: clamp(1.1rem, 3vw, 1.75rem);
}
.ra-objectifs-titre { font-family: var(--font-display); font-size: 1.35rem; color: var(--lp-encre); margin: 0 0 0.75rem; }
.ra-objectifs-liste { margin: 0; padding-left: 1.25rem; display: grid; gap: 0.45rem; color: var(--lp-texte); }
.ra-objectifs-liste li::marker { color: var(--lp-accent); font-weight: 600; }

/* ── Ordre de lecture ────────────────────────────────────────────── */
.ra-frise { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; }
.ra-frise > li { display: grid; grid-template-columns: 2.25rem 1fr; gap: 0.9rem; align-items: start; }
.ra-frise-num {
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  border-radius: 999px;
  background: var(--ra-nuit);
  color: #fff;
  font-size: 0.9rem;
}
.ra-frise > li.is-cle .ra-frise-num { background: var(--ra-turquoise); color: var(--ra-nuit); }
.ra-frise-titre { margin: 0.35rem 0 0; font-weight: 600; color: var(--lp-encre); }
.ra-frise-cle {
  margin-left: 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--lp-accent);
  border: 1px solid currentColor;
  border-radius: 999px;
  padding: 0.05rem 0.5rem;
}
.ra-frise-detail { margin: 0.2rem 0 0; color: var(--lp-texte); }

/* ── Conclusion ──────────────────────────────────────────────────── */
.ra-conclusion { margin-top: 3rem; padding-top: 2rem; border-top: 1px solid var(--lp-trame); }
.ra-conclusion-titre { font-family: var(--font-display); font-size: 1.35rem; color: var(--lp-encre); margin: 0 0 0.75rem; }
.ra-conclusion-liens { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.6rem; }
.ra-conclusion-liens a {
  display: inline-block;
  padding: 0.5rem 0.9rem;
  border-radius: 999px;
  background: #fff;
  border: 1px solid var(--lp-trame);
  color: var(--lp-accent);
  text-decoration: none;
}
.ra-conclusion-liens a:hover { border-color: var(--lp-accent); }
.ra-avertissement { margin-top: 1.5rem; font-size: 0.85rem; color: var(--lp-doux); }

@media (prefers-reduced-motion: reduce) {
  .ra-stepper-barre > span { transition: none; }
  .ra-document { transform: none; }
}
@media print {
  .ra-stepper { display: none; }
  .ra-hero { background: #fff; color: #000; }
}
```

- [ ] **Step 5: Aiguillage** dans `LessonContent.tsx`, juste après le bloc `if (lesson.experience === 'risques') { … }` (ajouter `import Lecon1RapportAnnuelExperience from './lecon/rapport-annuel/Lecon1RapportAnnuelExperience';`) :

```tsx
  if (lesson.experience === 'rapport-annuel') {
    return (
      <Lecon1RapportAnnuelExperience
        lesson={lesson}
        quizPassed={quizPassed}
        onQuizAnswer={onQuizAnswer}
        exerciseSlot={
          exercise ? (
            <ExerciseBlock
              exercise={exercise}
              courseId={courseId}
              lessonIdx={lessonIdx}
              alreadyPassed={exercicePassed}
              onResult={onExerciseResult}
            />
          ) : undefined
        }
        donnees={donnees}
      />
    );
  }
```

et, dans le `useEffect` de progression : `if (lesson.experience === 'risques' || lesson.experience === 'rapport-annuel') return;`.

- [ ] **Step 6:** `npx vitest run components/academy lib/academy` puis `npx tsc --noEmit` → PASS.
- [ ] **Step 7:** commit `feat(academy): Leçon 1 premium — bandeau, navigation, objectifs, ordre de lecture`.

### Task 8: Migration et source alignée

**Files:** Create `supabase/migrations/0283_academy_lecon1_rapport_annuel_experience.sql` ; Modify `frontend/lib/academy/contenus/niveau2/l01-rapport-annuel.json`

- [ ] **Step 1: Vérifier le titre en base** (lecture seule) :

```sql
select content->'lessons'->8->>'titre' as titre, content->'lessons'->8->>'experience' as experience
from public.academy_courses where slug = 'academy-niveau-2-fondamental';
```

Expected : `Leçon 1 — Lire un rapport annuel`, `experience` nul. Sinon : STOP.

- [ ] **Step 2: Migration**

```sql
-- ════════════════════════════════════════════════════════════════════════
-- 0283_academy_lecon1_rapport_annuel_experience.sql
-- Leçon 1 du Niveau 2 « Lire un rapport annuel » : expérience premium dédiée.
-- Spec : docs/superpowers/specs/2026-11-28-academy-lecon1-premium-design.md
-- ⚠️ À appliquer APRÈS déploiement du frontend : un schéma qui ignore
--    'rapport-annuel' refuserait le contenu du cours entier.
-- Seule la clé `experience` est ajoutée ; aucun texte ne change.
-- Retour arrière : content #- '{lessons,8,experience}'.
-- ════════════════════════════════════════════════════════════════════════

DO $$
DECLARE
  v_content jsonb;
BEGIN
  SELECT content INTO v_content
  FROM public.academy_courses
  WHERE slug = 'academy-niveau-2-fondamental'
  FOR UPDATE;

  IF v_content IS NULL THEN
    RAISE EXCEPTION 'Cours academy-niveau-2-fondamental introuvable';
  END IF;

  IF (v_content->'lessons'->8->>'titre') IS DISTINCT FROM 'Leçon 1 — Lire un rapport annuel' THEN
    RAISE EXCEPTION 'Migration 0283 interrompue : leçon en position 8 inattendue (%)',
      v_content->'lessons'->8->>'titre';
  END IF;

  IF coalesce(v_content->'lessons'->8->>'experience', '') <> '' THEN
    RAISE EXCEPTION 'Migration 0283 interrompue : expérience déjà posée (%)',
      v_content->'lessons'->8->>'experience';
  END IF;

  UPDATE public.academy_courses
  SET content = jsonb_set(v_content, '{lessons,8,experience}', '"rapport-annuel"'::jsonb)
  WHERE slug = 'academy-niveau-2-fondamental';
END $$;
```

- [ ] **Step 3:** dans `l01-rapport-annuel.json`, ajouter `"experience": "rapport-annuel",` après `"duree_min"`. `npx vitest run lib/academy components/academy` → PASS.
- [ ] **Step 4:** commit `feat(academy): migration 0283 — Leçon 1 en expérience premium`.

### Task 9: Vérification, PR, mise en production

- [ ] **Step 1:** `npx vitest run` (tout vert), `npx tsc --noEmit`, `NODE_OPTIONS=--max-old-space-size=8192 npm run build` (si la mémoire manque : le dire, la CI fera foi).
- [ ] **Step 2: Contrôle visuel local** : la base locale = production, où `experience` n'est pas encore posée. Patch NON commité dans `LessonContent.tsx` : forcer l'expérience quand `lesson.titre.startsWith('Leçon 1 — Lire un rapport annuel')` ; `npm run dev` ; sessions QA (`node scripts/qa-sessions-locales.mjs`) ; captures de `/formations/academy/academy-niveau-2-fondamental?lecon=9` à 1440 et 390 px (bandeau, barre collante après défilement, frise, conclusion) ; console sans erreur. Annuler le patch, fermer les sessions (`--fermer`).
- [ ] **Step 3:** `git grep -i` du nom de l'auteur sur les fichiers ajoutés ; push ; PR (`gh pr create`, description en français, ordre de mise en production).
- [ ] **Step 4:** CI verte → fusion ; attendre le déploiement de production Vercel.
- [ ] **Step 5:** `supabase db query --linked -f supabase/migrations/0283_academy_lecon1_rapport_annuel_experience.sql`, puis relire la requête du Task 8 Step 1 (`experience = rapport-annuel`).
- [ ] **Step 6:** production avec le compte de test : `?lecon=9` montre le bandeau ; visiteur non connecté : aperçu inchangé.
- [ ] **Step 7:** retirer la jonction `frontend/node_modules` avant tout `git worktree remove`.
