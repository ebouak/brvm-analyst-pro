import type { DonneesSection } from '@/lib/academy/donneesServer';
import ComparateurMaValeur from './ComparateurMaValeur';

/**
 * Exemples RÉELS d'une leçon (bloc `donnees_reelles`), lus en base au
 * chargement (lib/academy/donneesServer.ts). Étiquetés « Données réelles »,
 * datés, sourcés ; une valeur sans donnée est nommée, jamais complétée.
 */

const nombre = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
const pct = (n: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n)} %`;
/** Écart signé, au dixième : « +4,8 % », « −4,4 % » (vrai signe moins). */
const pctSigne = (n: number) => `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1, signDisplay: 'exceptZero' }).format(n)} %`.replace('-', '−');
const dateFr = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** Date courte pour les cellules étroites : 26/05/2026. */
const dateCourte = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

const SOURCES: Record<string, string> = {
  'brvm-calendrier': 'calendrier de paiement BRVM',
  'brvm-boc': 'Bulletin officiel de la cote (BRVM)',
  richbourse: 'Richbourse',
  sikafinance: 'Sika Finance',
  'sikafinance-societe': 'Sika Finance',
  bdfin: 'BDFIN (BRVM)',
  BRVM: 'BRVM',
};
const libelleSource = (s: string | null) => (s ? SOURCES[s] ?? s : 'source non renseignée');

function Entete({ titre }: { titre: string }) {
  return (
    <div className="lp-figure-tete">
      <p className="lp-figure-titre">{titre}</p>
      <span className="lp-badge lp-badge--reel">Données réelles</span>
    </div>
  );
}

function Manquants({ codes }: { codes: string[] }) {
  if (codes.length === 0) return null;
  return <p className="lp-note">Sans donnée exploitable aujourd’hui : {codes.join(', ')}.</p>;
}

export default function DonneesReelles({ donnees }: { donnees: DonneesSection | null | undefined }) {
  if (!donnees) {
    return (
      <p className="lp-note" role="status">
        Données réelles momentanément indisponibles : la suite de la leçon n’en dépend pas.
      </p>
    );
  }

  if (donnees.vue === 'rendement') {
    const { lignes, dateCours, manquants } = donnees;
    if (lignes.length === 0) return <Manquants codes={manquants} />;
    const actions = lignes[0]?.revenu != null ? Math.round(lignes[0].revenu / lignes[0].dividende) : null;
    const sources = [...new Set(lignes.map((l) => libelleSource(l.source)))];
    const nonVerifiee = lignes.some((l) => !l.baseNette);
    return (
      <figure className="lp-figure">
        <Entete titre="Le même calcul, sur des valeurs de la BRVM" />
        <div className="lp-table-wrap" role="region" tabIndex={0} aria-label="Tableau, défilable">
          <table className="lp-table">
            <caption className="sr-only">Dernier dividende, cours et rendement de valeurs de la BRVM</caption>
            <thead>
              <tr>
                <th scope="col">Société</th>
                <th scope="col" className="lp-num">Dernier dividende net (FCFA)</th>
                <th scope="col" className="lp-num">Cours (FCFA)</th>
                <th scope="col" className="lp-num">Rendement net</th>
                {actions && <th scope="col" className="lp-num">Pour {nombre(actions)} actions (FCFA)</th>}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.code}>
                  <th scope="row" className="lp-ligne-tete">
                    {l.nom}
                    <span className="lp-cellule-detail">{l.code}</span>
                  </th>
                  <td className="lp-num">
                    {nombre(l.dividende)}
                    {!l.baseNette && '*'}
                    <span className="lp-cellule-detail">
                      ex. {l.exercice}
                      {l.paiement ? ` · payé le ${dateCourte(l.paiement)}` : ''}
                    </span>
                  </td>
                  <td className="lp-num">{nombre(l.cours)}</td>
                  <td className="lp-num">{pct(l.rendementPct)}</td>
                  {actions && <td className="lp-num">{l.revenu != null ? nombre(l.revenu) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="lp-hypotheses">
          {dateCours && (
            <li>Dernier cours enregistré, séance du {dateFr(dateCours)} ; le rendement change avec le cours.</li>
          )}
          <li>Dividendes : {sources.join(', ')}, via la base WestBourse. Les dividendes passés ne préjugent pas des dividendes futurs.</li>
          {nonVerifiee && <li>* Montant publié dont la base (brut ou net) n’est pas vérifiée.</li>}
        </ul>
        <Manquants codes={manquants} />
        <ComparateurMaValeur vue="rendement" dejaAffiches={lignes.map((l) => l.code)} />
      </figure>
    );
  }

  if (donnees.vue === 'cours') {
    const { lignes, dateCours, manquants } = donnees;
    if (lignes.length === 0) return <Manquants codes={manquants} />;
    const actions = lignes[0]?.cout != null ? Math.round(lignes[0].cout / lignes[0].cours) : null;
    return (
      <figure className="lp-figure">
        <Entete titre="Le prix d’une action, sur des valeurs de la BRVM" />
        <div className="lp-table-wrap" role="region" tabIndex={0} aria-label="Tableau, défilable">
          <table className="lp-table">
            <caption className="sr-only">Dernier cours de valeurs de la BRVM</caption>
            <thead>
              <tr>
                <th scope="col">Société</th>
                <th scope="col" className="lp-num">Cours d’une action (FCFA)</th>
                {actions && <th scope="col" className="lp-num">Pour {nombre(actions)} actions, hors frais (FCFA)</th>}
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.code}>
                  <th scope="row" className="lp-ligne-tete">
                    {l.nom}
                    <span className="lp-cellule-detail">{l.code}</span>
                  </th>
                  <td className="lp-num">{nombre(l.cours)}</td>
                  {actions && <td className="lp-num">{l.cout != null ? nombre(l.cout) : '—'}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="lp-hypotheses">
          {dateCours && <li>Dernier cours enregistré, séance du {dateFr(dateCours)}. Source : BRVM, via la base WestBourse.</li>}
          <li>Un cours bas ne signifie pas une action bon marché : il dépend du nombre de titres de la société.</li>
        </ul>
        <Manquants codes={manquants} />
        <ComparateurMaValeur vue="cours" dejaAffiches={lignes.map((l) => l.code)} />
      </figure>
    );
  }

  if (donnees.vue === 'ratios') {
    const { lignes, dateCours, manquants } = donnees;
    if (lignes.length === 0) return <Manquants codes={manquants} />;
    const fois = (n: number | null) => (n == null ? '—' : `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(n)}x`);
    return (
      <figure className="lp-figure">
        <Entete titre="Les ratios, calculés sur des valeurs de la BRVM" />
        <div className="lp-table-wrap" role="region" tabIndex={0} aria-label="Tableau, défilable">
          <table className="lp-table">
            <caption className="sr-only">BPA, PER, P/B et ROE de valeurs de la BRVM</caption>
            <thead>
              <tr>
                <th scope="col">Société</th>
                <th scope="col" className="lp-num">Exercice</th>
                <th scope="col" className="lp-num">BPA (FCFA)</th>
                <th scope="col" className="lp-num">PER</th>
                <th scope="col" className="lp-num">P/B</th>
                <th scope="col" className="lp-num">ROE</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.code}>
                  <th scope="row" className="lp-ligne-tete">
                    {l.nom}
                    <span className="lp-cellule-detail">{l.code}</span>
                  </th>
                  <td className="lp-num">{l.exercice}</td>
                  <td className="lp-num">{nombre(Math.round(l.bpa))}</td>
                  <td className="lp-num">{fois(l.per)}</td>
                  <td className="lp-num">{fois(l.pb)}</td>
                  <td className="lp-num">{l.roePct == null ? '—' : pct(Math.round(l.roePct * 10) / 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="lp-hypotheses">
          {dateCours && <li>Cours de la séance du {dateFr(dateCours)} ; résultat et fonds propres du dernier exercice publié. Source : BRVM et comptes des sociétés, via la base WestBourse.</li>}
          <li>Calculés à l’ouverture de la leçon, ils changent avec le cours. Un PER ne se compare qu’entre sociétés du même secteur.</li>
          <li>« — » : ratio sans signification (résultat ou fonds propres négatifs).</li>
        </ul>
        <Manquants codes={manquants} />
        <ComparateurMaValeur vue="ratios" dejaAffiches={lignes.map((l) => l.code)} />
      </figure>
    );
  }

  if (donnees.vue === 'technique') {
    const { lignes, date, manquants } = donnees;
    if (lignes.length === 0) return <Manquants codes={manquants} />;
    const zone = { surachat: 'en surachat (70 ou plus)', survente: 'en survente (30 ou moins)', neutre: 'en zone neutre' } as const;
    return (
      <figure className="lp-figure">
        <Entete titre="Moyennes mobiles et RSI, sur des valeurs de la BRVM" />
        <div className="lp-table-wrap" role="region" tabIndex={0} aria-label="Tableau, défilable">
          <table className="lp-table">
            <caption className="sr-only">Cours, moyennes mobiles 20 et 50 séances et RSI 14 de valeurs de la BRVM</caption>
            <thead>
              <tr>
                <th scope="col">Société</th>
                <th scope="col" className="lp-num">Cours (FCFA)</th>
                <th scope="col" className="lp-num">Moyenne 20 séances</th>
                <th scope="col" className="lp-num">Moyenne 50 séances</th>
                <th scope="col" className="lp-num">RSI 14</th>
                <th scope="col">Lecture</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.code}>
                  <th scope="row" className="lp-ligne-tete">
                    {l.nom}
                    <span className="lp-cellule-detail">{l.code}</span>
                  </th>
                  <td className="lp-num">{nombre(l.cours)}</td>
                  <td className="lp-num">
                    {nombre(Math.round(l.mm20))}
                    <span className="lp-cellule-detail">écart {pctSigne(l.ecart20Pct)}</span>
                  </td>
                  <td className="lp-num">
                    {nombre(Math.round(l.mm50))}
                    <span className="lp-cellule-detail">écart {pctSigne(l.ecart50Pct)}</span>
                  </td>
                  <td className="lp-num">{nombre(Math.round(l.rsi14))}</td>
                  <td>Cours {l.position} moyennes ; RSI {zone[l.zoneRsi]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="lp-hypotheses">
          {date && <li>Calculés sur les clôtures réelles jusqu’à la séance du {dateFr(date)}. Source : BRVM, via la base WestBourse.</li>}
          <li>Écart : (cours − moyenne) ÷ moyenne. Plus il est grand, plus le mouvement récent a été rapide ; il ne dit pas s’il se prolongera.</li>
          <li>Une description de la situation, pas un signal : à la BRVM, des séances sans échange peuvent figer un cours et fausser ces indicateurs.</li>
        </ul>
        <Manquants codes={manquants} />
        <ComparateurMaValeur vue="technique" dejaAffiches={lignes.map((l) => l.code)} />
      </figure>
    );
  }

  if (donnees.vue === 'indices') {
    const { lignes, date, manquants } = donnees;
    if (lignes.length === 0) return <Manquants codes={manquants} />;
    return (
      <figure className="lp-figure">
        <Entete titre="Les indices à la dernière séance" />
        <dl className="lp-chiffres">
          {lignes.map((l) => (
            <div key={l.code} className="lp-chiffre">
              <dt>
                {l.libelle}
                {l.variationPct != null && (
                  <span className="lp-chiffre-detail">
                    {l.variationPct > 0 ? '+' : l.variationPct < 0 ? '−' : ''}
                    {pct(Math.abs(l.variationPct))} sur la séance
                  </span>
                )}
              </dt>
              <dd>{nombre(l.valeur)} pts</dd>
            </div>
          ))}
        </dl>
        <ul className="lp-hypotheses">
          {date && <li>Séance du {dateFr(date)}. Source : BRVM, via la base WestBourse.</li>}
          <li>Un indice mesure les cours : les dividendes n’y entrent pas.</li>
        </ul>
        <Manquants codes={manquants} />
      </figure>
    );
  }

  const { exercices, lignes, manquants } = donnees;
  if (lignes.length === 0) return <Manquants codes={manquants} />;
  const nonVerifiee = lignes.some((l) => l.montants.some((m) => m.montant != null && !m.baseNette));
  return (
    <figure className="lp-figure">
      <Entete titre={`Dividende par action, exercices ${exercices[0]} à ${exercices[exercices.length - 1]}`} />
      <div className="lp-table-wrap" role="region" tabIndex={0} aria-label="Tableau, défilable">
        <table className="lp-table">
          <caption className="sr-only">Historique des dividendes par action de valeurs de la BRVM</caption>
          <thead>
            <tr>
              <th scope="col">Société</th>
              {exercices.map((e) => (
                <th key={e} scope="col" className="lp-num">{e}</th>
              ))}
              <th scope="col" className="lp-num">Baisses</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <tr key={l.code}>
                <th scope="row" className="lp-ligne-tete">{l.nom}</th>
                {l.montants.map((m) => (
                  <td key={m.exercice} className="lp-num">
                    {m.montant != null ? nombre(m.montant) : '—'}
                  </td>
                ))}
                <td className={`lp-num${l.baisses > 0 ? ' lp-alerte' : ''}`}>{l.baisses}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="lp-hypotheses">
        <li>Montants par action, en FCFA, tels qu’enregistrés dans la base WestBourse ; « — » : aucun dividende enregistré.</li>
        {nonVerifiee && <li>Pour les exercices anciens, la base (brut ou net) de certains montants n’est pas vérifiée.</li>}
      </ul>
      <Manquants codes={manquants} />
    </figure>
  );
}
