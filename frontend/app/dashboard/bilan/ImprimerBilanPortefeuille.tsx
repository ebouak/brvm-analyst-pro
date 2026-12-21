'use client';

import Link from 'next/link';
import { Printer } from 'lucide-react';

export default function ImprimerBilanPortefeuille() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
      <Link href="/dashboard" className="text-xs text-accent-ink hover:underline">
        ← Retour au tableau de bord
      </Link>
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-1.5 rounded-xl bg-ivory px-3.5 py-2 text-xs font-semibold text-bg transition-opacity hover:opacity-90"
      >
        <Printer size={14} aria-hidden />
        Imprimer / Enregistrer en PDF
      </button>
    </div>
  );
}
