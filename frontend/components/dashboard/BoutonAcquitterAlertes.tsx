'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { acquitterAlertes } from '@/app/dashboard/actions';

export default function BoutonAcquitterAlertes() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          const res = await acquitterAlertes();
          if (res.ok) router.refresh();
        });
      }}
      className="rounded border border-down/40 px-2 py-0.5 text-xs font-medium text-down transition-colors hover:bg-down/20 disabled:opacity-50"
      title="Masquer ces notifications du bandeau tout en gardant vos alertes actives"
    >
      {pending ? 'Acquittement…' : 'Tout marquer lu'}
    </button>
  );
}
