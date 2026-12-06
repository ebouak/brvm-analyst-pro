import Link from 'next/link';
import { requirePermission } from '@/lib/server/rbac';
import { getServiceClient } from '@/lib/billing/serviceClient';
import { MetricCard, PremiumPanel, SectionHeader, StatPill } from '@/components/ui/premium';
import { fmtDateCourte, fmtNumber } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Historique & Audit Data — Administration' };

const CONFIANCE_TONE: Record<string, 'emerald' | 'sapphire' | 'neutral'> = {
  verifie: 'emerald',
  extrait: 'sapphire',
  non_trace: 'neutral',
};

export default async function DataHistoriquePage(
  props: { searchParams: Promise<{ code?: string }> },
) {
  await requirePermission('scraping.read');
  const sp = await props.searchParams;
  const codeFiltre = sp.code?.trim().toUpperCase() || '';

  const db = getServiceClient();

  let qCorr = db
    .from('correction_champ')
    .select('id, table_cible, code, periode, champ, valeur_avant, valeur_apres, motif, source_externe, corrige_le, corrige_par')
    .order('corrige_le', { ascending: false })
    .limit(100);
  if (codeFiltre) qCorr = qCorr.eq('code', codeFiltre);

  let qProv = db
    .from('provenance_exercice')
    .select('id, code, periode, table_cible, publication_id, extrait_le, extracteur, confiance')
    .order('extrait_le', { ascending: false })
    .limit(100);
  if (codeFiltre) qProv = qProv.eq('code', codeFiltre);

  const [corrRes, provRes] = await Promise.all([qCorr, qProv]);

  const corrections = (corrRes.data ?? []) as {
    id: string;
    table_cible: string;
    code: string;
    periode: string;
    champ: string;
    valeur_avant: number | null;
    valeur_apres: number | null;
    motif: string | null;
    source_externe: string | null;
    corrige_le: string | null;
    corrige_par: string | null;
  }[];

  const provenances = (provRes.data ?? []) as {
    id: string;
    code: string;
    periode: string;
    table_cible: string;
    publication_id: string | null;
    extrait_le: string | null;
    extracteur: string | null;
    confiance: string;
  }[];

  const nbVerifies = provenances.filter((p) => p.confiance === 'verifie').length;
  const nbExtraits = provenances.filter((p) => p.confiance === 'extrait').length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeader
          title="Historique & Audit Data"
          subtitle="Traçabilité des corrections chiffrées (correction_champ) et provenances par exercice."
        />
        <form method="GET" action="/admin/data-historique" className="flex items-center gap-2">
          <input
            name="code"
            defaultValue={codeFiltre}
            placeholder="Filtrer par code (ex. STAC)"
            className="w-48 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-ivory placeholder:text-faint"
          />
          <button
            type="submit"
            className="rounded-xl bg-accent px-3.5 py-1.5 text-xs font-semibold text-bg"
          >
            Filtrer
          </button>
          {codeFiltre && (
            <Link href="/admin/data-historique" className="text-xs text-muted hover:text-ivory">
              Réinitialiser
            </Link>
          )}
        </form>
      </div>

      <div className="gold-rule" />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard label="Corrections tracées" value={fmtNumber(corrections.length, 0)} accent="gold" />
        <MetricCard label="Provenances vérifiées" value={fmtNumber(nbVerifies, 0)} accent="emerald" />
        <MetricCard label="Provenances extraites" value={fmtNumber(nbExtraits, 0)} accent="sapphire" />
      </div>

      {/* Corrections champ */}
      <section className="space-y-3">
        <h2 className="overline text-faint">Corrections chiffrées (correction_champ)</h2>
        <PremiumPanel className="overflow-x-auto p-0">
          {corrections.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted">
              Aucune correction enregistrée{codeFiltre ? ` pour ${codeFiltre}` : ''}.
            </p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-faint">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Valeur</th>
                  <th className="px-4 py-3 font-medium">Période</th>
                  <th className="px-4 py-3 font-medium">Table · Champ</th>
                  <th className="px-4 py-3 text-right font-medium">Avant → Après</th>
                  <th className="px-4 py-3 font-medium">Motif</th>
                  <th className="px-4 py-3 font-medium">Par</th>
                </tr>
              </thead>
              <tbody>
                {corrections.map((c) => (
                  <tr key={c.id} className="border-b border-border/40 last:border-0">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted">
                      {c.corrige_le ? fmtDateCourte(c.corrige_le) : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-ivory">
                      <Link href={`/actions/${c.code}`} className="hover:text-accent">{c.code}</Link>
                    </td>
                    <td className="px-4 py-2.5 text-ivory">{c.periode}</td>
                    <td className="px-4 py-2.5 text-muted">
                      {c.table_cible} · <span className="text-ivory">{c.champ}</span>
                    </td>
                    <td className="tabular whitespace-nowrap px-4 py-2.5 text-right">
                      <span className="text-faint">{c.valeur_avant != null ? fmtNumber(c.valeur_avant, 2) : '—'}</span>
                      <span className="mx-1 text-muted">→</span>
                      <span className="font-semibold text-gold">{c.valeur_apres != null ? fmtNumber(c.valeur_apres, 2) : '—'}</span>
                    </td>
                    <td className="max-w-xs truncate px-4 py-2.5 text-muted" title={c.motif ?? undefined}>
                      {c.motif ?? '—'}
                    </td>
                    <td className="px-4 py-2.5 text-faint">{c.corrige_par ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PremiumPanel>
      </section>

      {/* Provenance exercice */}
      <section className="space-y-3">
        <h2 className="overline text-faint">Provenance des exercices (provenance_exercice)</h2>
        <PremiumPanel className="overflow-x-auto p-0">
          {provenances.length === 0 ? (
            <p className="px-4 py-6 text-center text-xs text-muted">
              Aucune provenance trouvée{codeFiltre ? ` pour ${codeFiltre}` : ''}.
            </p>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-faint">
                  <th className="px-4 py-3 font-medium">Extrait le</th>
                  <th className="px-4 py-3 font-medium">Valeur</th>
                  <th className="px-4 py-3 font-medium">Période</th>
                  <th className="px-4 py-3 font-medium">Table cible</th>
                  <th className="px-4 py-3 font-medium">Confiance</th>
                  <th className="px-4 py-3 font-medium">Extracteur</th>
                </tr>
              </thead>
              <tbody>
                {provenances.map((p) => (
                  <tr key={p.id} className="border-b border-border/40 last:border-0">
                    <td className="whitespace-nowrap px-4 py-2.5 text-muted">
                      {p.extrait_le ? fmtDateCourte(p.extrait_le) : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-ivory">
                      <Link href={`/actions/${p.code}`} className="hover:text-accent">{p.code}</Link>
                    </td>
                    <td className="px-4 py-2.5 text-ivory">{p.periode}</td>
                    <td className="px-4 py-2.5 text-muted">{p.table_cible}</td>
                    <td className="px-4 py-2.5">
                      <StatPill tone={CONFIANCE_TONE[p.confiance] ?? 'neutral'}>{p.confiance}</StatPill>
                    </td>
                    <td className="px-4 py-2.5 text-muted">{p.extracteur ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </PremiumPanel>
      </section>
    </div>
  );
}
