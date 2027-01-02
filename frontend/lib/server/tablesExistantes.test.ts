import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * /calendrier lisait `brvm_events`, une table qui n'a jamais existé : la base
 * refusait, la page retombait sur une liste vide, et rien ne le signalait.
 * Toute table nommée dans le site doit être créée par une migration.
 */
const RACINE = path.resolve(__dirname, '../..');

function fichiers(dossier: string): string[] {
  return readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dossier, e.name);
    if (e.isDirectory()) return fichiers(p);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

describe('tables lues par le site', () => {
  it('existent toutes dans les migrations', () => {
    const dossierSql = path.resolve(RACINE, '../supabase/migrations');
    const sql = readdirSync(dossierSql)
      .filter((f) => f.endsWith('.sql'))
      .map((f) => readFileSync(path.join(dossierSql, f), 'utf8'))
      .join('\n');
    const creees = new Set(
      [...sql.matchAll(/create\s+(?:or\s+replace\s+)?(?:materialized\s+)?(?:table|view)\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z_0-9]+)/gi)]
        .map((m) => m[1]!.toLowerCase()),
    );
    const absentes: string[] = [];
    for (const f of ['app', 'lib', 'components'].flatMap((d) => fichiers(path.join(RACINE, d)))) {
      // Les buckets (`storage.from('dossiers')`) ne sont pas des tables.
      const code = readFileSync(f, 'utf8').replace(/storage\s*\.from\([^)]*\)/g, '');
      for (const m of code.matchAll(/\.from\('([a-z_0-9]+)'\)/g)) {
        if (!creees.has(m[1]!)) absentes.push(`${path.relative(RACINE, f)} → ${m[1]}`);
      }
    }
    expect(absentes).toEqual([]);
  });
});
