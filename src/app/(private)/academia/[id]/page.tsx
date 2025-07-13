'use client';

import { AcademiaDetailsView } from 'src/features/academias/academia/sections/view/academia-details-view';
import { TeamBasedGuard } from 'src/auth/guard';

type AcademiaDetailsPageProps = {
  params: {
    id: string;
  };
};

export const dynamic = 'force-dynamic';

export default function AcademiaDetailsPage({ params }: AcademiaDetailsPageProps) {
  return (
    <TeamBasedGuard
      hasContent
      acceptRoles={['OWNER', 'SUPPORT']}
      requiredTeamId={params.id} // Verifica permissão específica para esta academia
      sx={{ py: 10 }}
    >
      <AcademiaDetailsView id={params.id} />
    </TeamBasedGuard>
  );
}
