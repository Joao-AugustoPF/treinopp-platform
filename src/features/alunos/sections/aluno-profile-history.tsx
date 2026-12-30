import { Card, Stack, CardHeader, Typography } from '@mui/material';

import { fDateTime } from 'src/utils/format-time';

import type { IAluno } from '../types/aluno';

export function AlunoProfileHistory({ info }: { info: IAluno }) {
  return (
    <Card>
      <CardHeader title="Informações do Sistema" />
      <Stack
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 180px), 1fr))',
          gap: 2,
          p: 3,
        }}
      >
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            Criado em
          </Typography>
          <Typography variant="body2">{fDateTime(info.CreatedAt)}</Typography>
        </Stack>
        <Stack spacing={0.5}>
          <Typography variant="caption" color="text.secondary">
            Última atualização
          </Typography>
          <Typography variant="body2">{fDateTime(info.UpdatedAt)}</Typography>
        </Stack>
      </Stack>
    </Card>
  );
}
