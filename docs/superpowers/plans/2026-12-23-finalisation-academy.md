# Finalisation Academy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Finaliser et livrer les changements Academy non commités sans exposer de donnée fictive ni modifier les données de marché.

**Architecture:** Conserver les modules purs de révision et de scénarios, centraliser les règles de validation du comparateur dans un module Academy pur, et faire rester les routes API en lecture seule. Le lot est vérifié par des tests Vitest ciblés, puis par le typecheck/build Next.

**Tech Stack:** Next.js 15.5, React 19, TypeScript strict, Vitest, Supabase public/client, Tailwind CSS.

## Global Constraints

- Aucun nouveau modèle de données ni aucune migration.
- L'état de révision/scénarios reste dans `localStorage`; aucune donnée personnelle n'est ajoutée au serveur.
- Le comparateur est en lecture seule.
- Une donnée absente reste absente; aucun zéro, cours précédent, ratio neutre ou conclusion ne doit être inventé.
- Ne pas inclure les modifications hors périmètre présentes dans le worktree.
- Les changements suivis et nouveaux fichiers Academy doivent passer `npm run typecheck`.

---

### Task 1: Geler les règles pures du comparateur

**Files:**
- Create: `frontend/lib/academy/comparateur.test.ts`
- Create: `frontend/lib/academy/comparateur.ts`
- Modify: `frontend/app/api/academy/valeur/route.ts`
- Modify: `frontend/components/academy/lecon/ComparateurMaValeur.tsx`

**Interfaces:**
- Consumes: `code` provenant du sélecteur, `vue` parmi `cours`, `rendement`, `ratios`, `technique`.
- Produces:
  - `type VueComparable = 'cours' | 'rendement' | 'ratios' | 'technique'`
  - `validerParametresComparateur(code: string, vue: string): { code: string; vue: VueComparable } | null`
  - `etatVideComparateur(vue: VueComparable): { vue: VueComparable; date: string | null; ligne: null; manquant: true }`
  - `normaliserCodeComparateur(code: string): string`

- [ ] **Step 1: Écrire les tests purs**

```ts
import { describe, expect, it } from 'vitest';
import {
  validerParametresComparateur,
  normaliserCodeComparateur,
  etatVideComparateur,
} from './comparateur';

describe('validerParametresComparateur', () => {
  it('normalise et accepte seulement les vues connues', () => {
    expect(validerParametresComparateur('  snts  ', ' RATIOS ')).toEqual({
      code: 'SNTS',
      vue: 'ratios',
    });
  });

  it('refuse un code non BRVM et une vue inconnue', () => {
    expect(validerParametresComparateur('SNTS!', 'cours')).toBeNull();
    expect(validerParametresComparateur('SNTS', 'conseil')).toBeNull();
  });
});

describe('normaliserCodeComparateur', () => {
  it('supprime les espaces externes et met le code en majuscules', () => {
    expect(normaliserCodeComparateur('  onTbf ')).toBe('ONTBF');
  });
});

describe('etatVideComparateur', () => {
  it('déclare une donnée absente sans fabriquer de ligne', () => {
    expect(etatVideComparateur('cours')).toEqual({
      vue: 'cours',
      date: null,
      ligne: null,
      manquant: true,
    });
  });
});
```

- [ ] **Step 2: Exécuter le test et confirmer qu'il échoue**

Run:
```bash
cd frontend
npm test -- --run lib/academy/comparateur.test.ts
```

Expected: FAIL car `./comparateur` n'existe pas encore.

- [ ] **Step 3: Créer le module pur**

```ts
export type VueComparable = 'cours' | 'rendement' | 'ratios' | 'technique';

const VUES: ReadonlySet<string> = new Set(['cours', 'rendement', 'ratios', 'technique']);
const CODE_BRVM = /^[A-Z0-9]{3,5}$/;

export function normaliserCodeComparateur(code: string): string {
  return code.trim().toUpperCase();
}

export function validerParametresComparateur(
  code: string,
  vue: string,
): { code: string; vue: VueComparable } | null {
  const codeNormalise = normaliserCodeComparateur(code);
  const vueNormalisee = vue.trim().toLowerCase();
  if (!CODE_BRVM.test(codeNormalise) || !VUES.has(vueNormalisee)) return null;
  return { code: codeNormalise, vue: vueNormalisee as VueComparable };
}

export function etatVideComparateur(vue: VueComparable) {
  return { vue, date: null, ligne: null, manquant: true } as const;
}
```

- [ ] **Step 4: Brancher la route API**

Dans `frontend/app/api/academy/valeur/route.ts`, remplacer les constantes locales `VUES` et les validations par:

```ts
import { etatVideComparateur, validerParametresComparateur } from '@/lib/academy/comparateur';

const params = validerParametresComparateur(
  req.nextUrl.searchParams.get('code') ?? '',
  req.nextUrl.searchParams.get('vue') ?? 'cours',
);
if (!params) {
  return NextResponse.json({ error: 'Paramètres invalides' }, { status: 400 });
}
const { code, vue } = params;
```

Pour les trois vues hors technique, conserver le même branchement mais accepter un tableau vide
sans ajouter de ligne fictive. Lorsque `c` est nul, renvoyer `etatVideComparateur(vue)` avec le
header `CACHE`.

- [ ] **Step 5: Brancher le composant sur les règles communes**

Dans `frontend/components/academy/lecon/ComparateurMaValeur.tsx`, importer
`normaliserCodeComparateur`, `VueComparable` et supprimer les imports/redéfinitions locaux de la vue
si ils dupliquent le type. Dans `chargerValeur`, utiliser le code normalisé:

```ts
const net = normaliserCodeComparateur(cible);
setCode(net);
```

Dans le même geste, remettre `setResultat(null)` avant le chargement pour qu'une valeur précédente
ne reste pas affichée pendant la requête suivante.

- [ ] **Step 6: Exécuter les tests ciblés**

Run:
```bash
cd frontend
npm test -- --run lib/academy/comparateur.test.ts lib/academy/revision.test.ts lib/academy/scenarios.test.ts lib/academy/donneesReelles.test.ts
```

Expected: tous les tests passent.

- [ ] **Step 7: Commit du module comparateur**

```bash
git add frontend/lib/academy/comparateur.ts frontend/lib/academy/comparateur.test.ts frontend/app/api/academy/valeur/route.ts frontend/components/academy/lecon/ComparateurMaValeur.tsx
git diff --cached --check
git -c commit.gpgsign=false commit -m "fix(academy): centraliser la validation du comparateur"
```

### Task 2: Vérifier les régressions de révision

**Files:**
- Modify: `frontend/lib/academy/revision.test.ts` if a gap is found
- Test: `frontend/lib/academy/revision.ts`
- Test: `frontend/components/academy/FicheRevision.tsx`

- [ ] **Step 1: Exécuter les tests existants**

Run:
```bash
cd frontend
npm test -- --run lib/academy/revision.test.ts
```

Expected: 5 tests passent déjà.

- [ ] **Step 2: Vérifier les cas limites absents**

Ajouter un test si nécessaire pour vérifier que:

```ts
parseEtatRevision(JSON.stringify({
  ok: {
    palier: 99,
    revues: -2,
    prochaineRevue: BASE.toISOString(),
    derniereRevue: BASE.toISOString(),
  },
})).ok
```

produit `palier = PALIER_MAX` et `revues = 0`.

- [ ] **Step 3: Exécuter et committer uniquement si un changement est nécessaire**

Run:
```bash
cd frontend
npm test -- --run lib/academy/revision.test.ts
```

Si aucun fichier ne change, ne pas créer de commit vide.

### Task 3: Vérifier les régressions des scénarios

**Files:**
- Modify: `frontend/lib/academy/scenarios.test.ts` if a gap is found
- Test: `frontend/lib/academy/scenarios.ts`
- Test: `frontend/components/academy/ScenariosAveugles.tsx`
- Test: `frontend/app/formations/academy/scenarios/page.tsx`

- [ ] **Step 1: Exécuter les tests existants**

Run:
```bash
cd frontend
npm test -- --run lib/academy/scenarios.test.ts
```

Expected: 4 tests passent déjà.

- [ ] **Step 2: Vérifier les liens de navigation**

S'assurer que:

- `frontend/app/formations/page.tsx` contient `/formations/academy/scenarios`;
- `frontend/components/academy/AcademyCatalogCoursera.tsx` contient la même route;
- `/formations/academy/scenarios` rend `ScenariosAveugles`;
- aucun lien ne pointe vers une route supprimée.

- [ ] **Step 3: Commiter un correctif seulement si les tests révèlent une régression**

Ne pas créer de commit vide.

### Task 4: Validation frontend complète

**Files:**
- Verify: all files modified in this plan
- Verify: `frontend/app/formations/page.tsx`
- Verify: `frontend/components/academy/AcademyCatalogCoursera.tsx`
- Verify: `frontend/components/academy/AcademyShell.tsx`
- Verify: `frontend/components/academy/FicheRevision.tsx`
- Verify: `frontend/components/academy/lecon/DonneesReelles.tsx`
- Verify: new untracked API/component files in `frontend/app/api/academy/mes-valeurs/` and `frontend/app/formations/academy/scenarios/`

- [ ] **Step 1: Vérifier les changements à inclure**

Run:
```bash
git --no-pager status --short
git --no-pager diff --stat
git --no-pager diff --check
```

Expected: les changements Academy sont distincts des fichiers marketing, `.claude`, Remotion ou autres modifications hors périmètre.

- [ ] **Step 2: Exécuter le typecheck**

Run:
```bash
cd frontend
npm run typecheck
```

Expected: aucune erreur. Si le process dépasse encore 240 secondes, arrêter avec `stop_powershell`
et noter le PID/shell, puis relancer une seule fois avec une fenêtre plus longue.

- [ ] **Step 3: Exécuter les tests Academy ciblés**

Run:
```bash
cd frontend
npm test -- --run lib/academy/revision.test.ts lib/academy/scenarios.test.ts lib/academy/comparateur.test.ts lib/academy/donneesReelles.test.ts
```

Expected: tous les tests passent.

- [ ] **Step 4: Exécuter le build complet**

Run:
```bash
cd frontend
npm run build
```

Expected: build Next vert. Si une erreur dépend d'une variable d'environnement ou d'une clé
manquante, documenter l'erreur exacte et ne pas la masquer.

- [ ] **Step 5: Committer l’ensemble final**

Inclure uniquement les fichiers de ce lot. Ne jamais inclure `.env.local`, `.claude/`,
`r1.json`, les images marketing, `.remotion/` ou `next-env.d.ts` généré.

```bash
git add docs/superpowers/specs/2026-12-23-finalisation-academy-design.md docs/superpowers/plans/2026-12-23-finalisation-academy.md frontend/app/formations/page.tsx frontend/app/formations/academy/scenarios/page.tsx frontend/app/api/academy/mes-valeurs/route.ts frontend/app/api/academy/valeur/route.ts frontend/components/academy/AcademyCatalogCoursera.tsx frontend/components/academy/AcademyShell.tsx frontend/components/academy/FicheRevision.tsx frontend/components/academy/ScenariosAveugles.tsx frontend/components/academy/lecon/ComparateurMaValeur.tsx frontend/components/academy/lecon/DonneesReelles.tsx frontend/lib/academy/revision.ts frontend/lib/academy/revision.test.ts frontend/lib/academy/scenarios.ts frontend/lib/academy/scenarios.test.ts frontend/lib/academy/comparateur.ts frontend/lib/academy/comparateur.test.ts
git diff --cached --check
git -c commit.gpgsign=false commit -m "feat(academy): finaliser la revision les scenarios et le comparateur"
```
