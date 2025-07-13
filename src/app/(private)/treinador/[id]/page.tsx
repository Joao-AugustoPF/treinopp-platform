'use client';

import { TreinadorDetailsView } from 'src/features/treinadores/treinador/sections/view/treinador-detalhes-view';
import { TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

type TreinadorDetailsPageProps = {
  params: {
    id: string;
  };
};

export const dynamic = 'force-dynamic';

export default function TreinadorDetailsPage({ params }: TreinadorDetailsPageProps) {
  const { user } = useAuthContext();

  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT', 'TRAINER']} sx={{ py: 10 }}>
      <TreinadorDetailsView id={params.id} />
    </TeamBasedGuard>
  );
}
