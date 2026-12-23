import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage } from '@/components/legal/LegalPage';
import { FINANCIAL_DISCLAIMER } from '@/lib/legal/disclaimer';

export const metadata: Metadata = { title: "Conditions générales d'utilisation" };

export default function CguPage() {
  return (
    <LegalPage title="Conditions générales d'utilisation" updatedAt="2026-12-23">
      <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4">
        <p className="text-amber-200">
          <strong>Avertissement important.</strong> {FINANCIAL_DISCLAIMER}
        </p>
      </div>

      <section>
        <h2>1. Objet</h2>
        <p>
          Les présentes conditions générales d&apos;utilisation (« CGU ») régissent l&apos;accès et
          l&apos;utilisation du service WESTBOURSE (« le Service »), édité par{' '}
          Build Outsourcing SARL, société de droit ivoirien. En utilisant le Service, l&apos;utilisateur
          accepte sans réserve les présentes CGU.
        </p>
      </section>

      <section>
        <h2>2. Accès au Service et inscription</h2>
        <p>
          Le Service est accessible en partie gratuitement. Certaines fonctionnalités
          nécessitent la création d&apos;un compte via une adresse e-mail (connexion par code à
          usage unique ou via un fournisseur d&apos;identité tiers). L&apos;utilisateur s&apos;engage à
          fournir des informations exactes.
        </p>
      </section>

      <section>
        <h2>3. Compte utilisateur</h2>
        <p>
          L&apos;utilisateur est responsable de la confidentialité de l&apos;accès à son compte et de
          toute activité réalisée depuis celui-ci. Il peut demander la suppression de son
          compte à tout moment.
        </p>
        <p>
          Le compte est personnel. Il ne peut être ni partagé, ni prêté, ni cédé, ni mis à la
          disposition d&apos;un tiers, à titre gratuit comme payant, et les codes de connexion ne
          doivent être communiqués à personne.
        </p>
        <p>
          Un abonnement Premium peut rester connecté sur trois appareils au plus en même temps.
          Une connexion sur un appareil supplémentaire ferme la session de l&apos;appareil le moins
          récemment utilisé ; l&apos;utilisateur en est informé par e-mail lorsque cet appareil a
          servi au cours des quatorze derniers jours, et retrouve ses appareils connectés dans la
          page Sécurité de son compte.
        </p>
        <p>
          Pour protéger les comptes et prévenir les abus, WESTBOURSE observe les appareils, les
          réseaux et les pays de connexion, dans les conditions décrites par la politique de
          confidentialité. Lorsqu&apos;un usage paraît contraire au caractère personnel du compte,
          WESTBOURSE peut, après examen par une personne et information de l&apos;utilisateur,
          déconnecter les appareils du compte, lui adresser un avertissement, puis suspendre
          temporairement l&apos;accès Premium. L&apos;utilisateur peut contester toute mesure en
          répondant au message qui la lui notifie ; la mesure est alors réexaminée.
        </p>
      </section>

      <section>
        <h2>4. Abonnement premium</h2>
        <p>
          Le Service propose une offre payante « Premium » donnant accès à des
          fonctionnalités avancées. Le prix applicable est celui affiché sur la page{' '}
          <Link href="/pricing">Tarifs</Link> au moment de la souscription, payable selon la
          périodicité choisie.
        </p>
        <ul>
          <li>Le paiement s&apos;effectue via les prestataires Chariow ou CinetPay.</li>
          <li>L&apos;abonnement prend effet à la confirmation du paiement et reste actif jusqu&apos;à la fin de la période payée.</li>
          <li>À l&apos;issue de la période payée, l&apos;abonnement cesse sans démarche ni frais. Aucun prélèvement automatique n&apos;est effectué : le renouvellement se fait par un nouveau paiement, à votre initiative.</li>
          <li>Une demande de remboursement peut être adressée à support@westbourse.com dans les 7 jours suivant le paiement. Elle est examinée au cas par cas ; un remboursement accordé met fin à l&apos;accès correspondant (abonnement ou niveau de l&apos;Academy).</li>
        </ul>
      </section>

      <section>
        <h2>5. Disponibilité et maintenance</h2>
        <p>
          L&apos;éditeur s&apos;efforce d&apos;assurer la disponibilité du Service sans pouvoir la garantir
          de manière continue. Des interruptions pour maintenance ou cas de force majeure
          peuvent survenir.
        </p>
      </section>

      <section>
        <h2>6. Avertissement sur les risques d&apos;investissement</h2>
        <p>
          Les analyses, notes (A–F), signaux, scores, simulations et contenus du Service sont
          fournis à titre purement informatif et pédagogique. <strong>Ils ne constituent en
          aucun cas un conseil en investissement, une recommandation personnalisée, une
          sollicitation ou une offre d&apos;achat ou de vente d&apos;instruments financiers.</strong>{' '}
          Les performances passées ne préjugent pas des performances futures. Tout
          investissement comporte un risque de perte en capital. L&apos;utilisateur reste seul
          responsable de ses décisions et est invité à consulter un conseiller agréé.
        </p>
      </section>

      <section>
        <h2>7. Responsabilité</h2>
        <p>
          L&apos;éditeur ne saurait être tenu responsable des pertes ou dommages résultant de
          l&apos;utilisation du Service, de l&apos;inexactitude ou de l&apos;indisponibilité des données, ni
          des décisions prises sur la base des contenus fournis.
        </p>
      </section>

      <section>
        <h2>8. Données personnelles</h2>
        <p>
          Le traitement des données personnelles est décrit dans notre{' '}
          <Link href="/confidentialite">Politique de confidentialité</Link>.
        </p>
      </section>

      <section>
        <h2>9. Propriété intellectuelle</h2>
        <p>
          Tous les éléments du Service sont protégés. Toute reproduction non autorisée est
          interdite.
        </p>
      </section>

      <section>
        <h2>10. Droit applicable et juridiction</h2>
        <p>
          Les présentes CGU sont régies par le droit en vigueur en{' '}
          <strong>République de Côte d&apos;Ivoire</strong> et par les actes uniformes de l&apos;OHADA.
          En cas de litige, et à défaut de résolution amiable préalable, compétence est
          attribuée aux <strong>tribunaux compétents d&apos;Abidjan</strong>.
        </p>
      </section>
    </LegalPage>
  );
}
