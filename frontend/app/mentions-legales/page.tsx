import type { Metadata } from 'next';
import { LegalPage } from '@/components/legal/LegalPage';

export const metadata: Metadata = { title: 'Mentions légales' };

export default function MentionsLegalesPage() {
  return (
    <LegalPage title="Mentions légales" updatedAt="2026-12-08">
      <section>
        <h2>Éditeur du service</h2>
        <p>
          Le service <strong>WESTBOURSE</strong> est édité par{' '}
          <strong>Build Outsourcing</strong>, société à responsabilité limitée unipersonnelle
          de droit ivoirien au capital de 1 000 000 FCFA, immatriculée au Registre du commerce
          et du crédit mobilier d&apos;Abidjan sous le numéro CI-ABJ-2019-B-05111, dont le siège
          social est situé à Bingerville, quartier Abatta, lot 1165, îlot 111 — 08 BP 202
          Abidjan 08, Côte d&apos;Ivoire.
        </p>
        <p>
          Adresse e-mail : support@westbourse.com — Téléphone :{' '}
          +33 7 43 65 72 71 (WhatsApp).
        </p>
      </section>

      <section>
        <h2>Directeur de la publication</h2>
        <p>Jean-Yves Akesse.</p>
      </section>

      <section>
        <h2>Hébergement</h2>
        <p>
          Application hébergée par <strong>Vercel Inc.</strong>, 340 S Lemon Ave #4133,
          Walnut, CA 91789, États-Unis (<a href="https://vercel.com">vercel.com</a>).
        </p>
        <p>
          Base de données et authentification hébergées par <strong>Supabase Inc.</strong>
          (<a href="https://supabase.com">supabase.com</a>).
        </p>
      </section>

      <section>
        <h2>Propriété intellectuelle</h2>
        <p>
          L&apos;ensemble des éléments du site (textes, analyses, interface, logos, code) est
          protégé par le droit de la propriété intellectuelle. Toute reproduction ou
          réutilisation non autorisée est interdite.
        </p>
      </section>

      <section>
        <h2>Sources de données</h2>
        <p>
          Les données de marché proviennent de la BRVM et du portail BDFIN. WESTBOURSE
          n&apos;est ni affilié ni endossé par la BRVM. Les données sont fournies sans garantie
          d&apos;exhaustivité ni d&apos;exactitude.
        </p>
      </section>
    </LegalPage>
  );
}
