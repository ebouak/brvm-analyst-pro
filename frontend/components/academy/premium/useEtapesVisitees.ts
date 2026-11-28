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
