import './finance.css';

/**
 * Une pièce d'un rapport financier : vignette AUTHENTIQUE (jamais reconstituée),
 * ce qu'elle contient, ce qu'il faut y vérifier, et le lien vers sa lecture annotée.
 */
export default function FinancialDocumentCard({
  titre,
  detail,
  verifier,
  vignette,
  lien,
}: {
  titre: string;
  detail?: string;
  verifier?: string;
  vignette?: { src: string; alt: string } | null;
  lien?: { href: string; libelle: string } | null;
}) {
  return (
    <article className="fin-carte">
      {vignette && (
        <div className="fin-carte-vignette">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={vignette.src} alt={vignette.alt} width={560} height={347} loading="lazy" decoding="async" />
        </div>
      )}
      <div className="fin-carte-corps">
        <h3 className="fin-carte-titre">{titre}</h3>
        {detail && <p className="fin-carte-detail">{detail}</p>}
        {verifier && (
          <p className="fin-carte-verifier">
            <b>À vérifier</b> — {verifier}
          </p>
        )}
        {lien && (
          <a className="fin-carte-lien" href={lien.href}>
            {lien.libelle}
          </a>
        )}
      </div>
    </article>
  );
}
