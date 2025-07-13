'use client';

import { Box, Alert, Typography } from '@mui/material';

import { AcademiaSelect } from 'src/features/academias/academia/sections/academia-select';
import { TreinadorListView } from 'src/features/treinadores/treinador/sections/view/treinador-list-view';
import { useAcademiaListViewStore } from 'src/features/academias/academia/stores/academia-list-view.store';

import { TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';

// ----------------------------------------------------------------------

export default function Page() {
  const { user } = useAuthContext();

  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT']} sx={{ py: 10 }}>
      <TreinadorListView />
    </TeamBasedGuard>
  );
}
