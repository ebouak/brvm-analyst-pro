'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type { DailyDigestResult } from '@/lib/portfolio/dailyDigest';

export default function PortfolioDigestCard() {
  const [digest, setDigest] = useState<DailyDigestResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/portfolio/digest', { cache: 'no-store' });
      if (res.ok) setDigest(await res.json());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const copyWhatsapp = async () => {
    if (!digest) return;
    try {
      await navigator.clipboard.writeText(digest.texteWhatsapp);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return <div className="h-24 rounded-md bg-elevated animate-pulse" />;
  }
  if (!digest) return null;

  return (
    <div className="space-y-3 pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h3 className="font-display text-xl font-medium text-ivory">Brief du soir</h3>
          <Link
            href="/parametres/alertes"
            className="text-xs text-muted underline-offset-2 hover:text-ivory hover:underline transition-colors"
          >
            Gérer l&apos;envoi quotidien
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={load}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted hover:text-ivory hover:border-muted transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Actualiser
          </button>
          <button
            type="button"
            onClick={copyWhatsapp}
            className="rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ivory hover:border-accent transition-colors active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {copied ? 'Copié' : 'Copier pour WhatsApp'}
          </button>
        </div>
      </div>
      <pre className="whitespace-pre-wrap rounded-md border border-border bg-surface p-4 text-xs font-mono text-ivory leading-relaxed">
        {digest.texteWhatsapp}
      </pre>
    </div>
  );
}
