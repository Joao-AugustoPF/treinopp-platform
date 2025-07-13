'use client';

import { Box, Alert, Typography } from '@mui/material';

import { AlunoListView } from 'src/features/alunos/sections/view/aluno-list-view';
import { AcademiaSelect } from 'src/features/academias/academia/sections/academia-select';
import { useAcademiaListViewStore } from 'src/features/academias/academia/stores/academia-list-view.store';

import { RoleBasedGuard, TeamBasedGuard } from 'src/auth/guard';
import { useAuthContext } from 'src/auth/hooks';
import { useSettingsContext } from 'src/components/settings';

// ----------------------------------------------------------------------

export default function Page() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'TRAINER', 'SUPPORT']} sx={{ py: 10 }}>
      <AlunoListView />
    </TeamBasedGuard>
  );
}
