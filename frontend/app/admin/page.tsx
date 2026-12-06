import { requireAdmin } from '@/lib/server/rbac';
import { loadAttention } from '@/lib/admin/attention';
import { loadAdminCockpit } from '@/lib/admin/cockpit';
import AdminCockpit from '@/components/admin/AdminCockpit';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Administration' };

export default async function AdminPage() {
  // Même garde que le layout (admin + 2FA) : un rendu partiel RSC peut contourner
  // le layout, donc la page se garde elle-même.
  await requireAdmin();

  const [cockpit, attention] = await Promise.all([loadAdminCockpit(), loadAttention()]);

  return <AdminCockpit data={cockpit} attention={attention} />;
}
