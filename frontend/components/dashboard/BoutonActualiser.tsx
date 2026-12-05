'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

export default function BoutonActualiser({ className = '' }: { className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      onClick={() => startTransition(() => router.refresh())}
      disabled={pending}
      className={className}
    >
      {pending ? 'Actualisation…' : 'Actualiser'}
    </button>
  );
}
