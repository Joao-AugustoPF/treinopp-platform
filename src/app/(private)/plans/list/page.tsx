'use client';

// ----------------------------------------------------------------------
import { PlanListView } from 'src/features/gym-plans/sections/view/plan-list-view';

import { TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';
import { useSettingsContext } from 'src/components/settings';

// ----------------------------------------------------------------------

export default function PlansPage() {
  const { user } = useAuthContext();
  const { workspace } = useSettingsContext();

  const tenantId = workspace?.id || workspace?.tenantId || '';

  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT']} sx={{ py: 10 }}>
      <PlanListView />
    </TeamBasedGuard>
  );
}
