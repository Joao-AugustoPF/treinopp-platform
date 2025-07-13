import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import { Tooltip } from '@mui/material';
import Divider from '@mui/material/Divider';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';

import { fDateTime } from 'src/utils/format-time';
import { fCurrency } from 'src/utils/format-number';

import { Iconify } from 'src/components/iconify';
import { DisplayInfo } from 'src/components/display-info';

import { useListTreinos } from 'src/features/treinos/treino/hooks/use-list-treino';
import { useSettingsContext } from 'src/components/settings';

import type { IAluno } from '../types/aluno';
import type { ITreino } from 'src/features/treinos/treino/types';

// ----------------------------------------------------------------------

type Props = {
  info: IAluno;
};

export function AlunoProfileHistory({ info }: Props) {
  const { workspace } = useSettingsContext();
  const tenantId = workspace?.tenantId || workspace?.id || '';

  console.log('info: ', info);

  const { treinos, isLoading } = useListTreinos({
    page: 1,
    limit: 50,
    search: '',
    plan: [],
    aluno: [],
    memberProfileId: info.Id,
    tenantId,
  });

  // Filter treinos for this specific aluno
  const alunoTreinos = treinos.filter((treino) => treino.MemberProfileId === info.Id);
  const renderSystemInfo = () => (
    <Card>
      <CardHeader title="Informações do Sistema" />

      <Stack spacing={2} sx={{ p: 3, typography: 'body2' }}>
        <Tooltip title="Criado em" placement="top" arrow>
          <Box sx={{ display: 'flex' }}>
            <Iconify width={24} icon="mingcute:time-fill" sx={{ mr: 2 }} />
            {fDateTime(info.CreatedAt)}
          </Box>
        </Tooltip>

        {/* {info.CreatedBy && (
          <Tooltip title="Criado por" placement="top" arrow>
            <Box sx={{ display: 'flex' }}>
              <Iconify width={24} icon="mingcute:user-4-fill" sx={{ mr: 2 }} />
              {info.CreatedBy}
            </Box>
          </Tooltip>
        )} */}

        <Tooltip title="Última atualização" placement="top" arrow>
          <Box sx={{ display: 'flex' }}>
            <Iconify width={24} icon="mingcute:time-fill" sx={{ mr: 2 }} />
            {fDateTime(info.UpdatedAt)}
          </Box>
        </Tooltip>

        {/* {info.UpdatedBy && (
          <Tooltip title="Atualizado por" placement="top" arrow>
            <Box sx={{ display: 'flex' }}>
              <Iconify width={24} icon="mingcute:user-4-fill" sx={{ mr: 2 }} />
              {info.UpdatedBy}
            </Box>
          </Tooltip>
        )} */}
      </Stack>
    </Card>
  );

  const renderPaymentHistory = () => (
    <Card>
      <CardHeader title="Histórico de Pagamentos" />

      <Stack spacing={2} sx={{ p: 3 }}>
        {/* {info.Pagamentos?.map((pagamento: any, index: any) => (
          <Stack key={pagamento.Id} spacing={1}>
            <Box sx={{ display: 'flex', alignItems: 'center' }}>
              <Iconify
                width={24}
                icon="solar:dollar-minimalistic-bold"
                sx={{
                  mr: 2,
                  color: pagamento.Status === 'Pago' ? 'success.main' : 'warning.main',
                }}
              />
              <Box>
                <Box sx={{ typography: 'subtitle2' }}>{fCurrency(pagamento.Valor)}</Box>
                <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                  Status: {pagamento.Status}
                </Box>
              </Box>

              <Box
                sx={{
                  typography: 'caption',
                  color: 'text.secondary',
                  ml: 'auto',
                  alignSelf: 'start',
                }}
              >
                {fDateTime(pagamento.Data)}
              </Box>
            </Box>

            {index < (info.Pagamentos?.length || 0) - 1 && (
              <Divider sx={{ borderStyle: 'dashed' }} />
            )}
          </Stack>
        ))} */}
      </Stack>
    </Card>
  );

  const renderWorkoutHistory = () => (
    <Card>
      <CardHeader title="Histórico de Treinos" />

      <Box sx={{ p: 3 }}>
        {isLoading ? (
          <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
            <Iconify icon="solar:loading-bold" width={32} />
            <Typography variant="body2" color="text.secondary">
              Carregando treinos...
            </Typography>
          </Stack>
        ) : alunoTreinos.length === 0 ? (
          <Stack spacing={2} alignItems="center" sx={{ py: 4 }}>
            <Iconify icon="solar:dumbbell-bold" width={48} sx={{ color: 'text.disabled' }} />
            <Typography variant="body2" color="text.secondary">
              Nenhum treino encontrado
            </Typography>
          </Stack>
        ) : (
          <Stack spacing={2}>
            {alunoTreinos.map((treino: ITreino, index: number) => (
              <Stack key={treino.Id} spacing={1}>
                <Box sx={{ display: 'flex', alignItems: 'center' }}>
                  <Iconify
                    width={24}
                    icon="solar:dumbbell-bold"
                    sx={{ mr: 2, color: 'primary.main' }}
                  />
                  <Box>
                    <Box sx={{ typography: 'subtitle2' }}>{treino.Title}</Box>
                    <Box sx={{ typography: 'caption', color: 'text.secondary' }}>
                      Plano: {treino.Plan}
                    </Box>
                  </Box>

                  <Box
                    sx={{
                      typography: 'caption',
                      color: 'text.secondary',
                      ml: 'auto',
                      alignSelf: 'start',
                    }}
                  >
                    {/* {fDateTime(treino.CreatedAt)} */}
                  </Box>
                </Box>

                {index < alunoTreinos.length - 1 && <Divider sx={{ borderStyle: 'dashed' }} />}
              </Stack>
            ))}
          </Stack>
        )}
      </Box>
    </Card>
  );

  return (
    <Grid container spacing={3}>
      <Grid item xs={12} md={4}>
        {renderSystemInfo()}
      </Grid>

      <Grid item xs={12} md={8}>
        <Stack spacing={3}>
          {renderPaymentHistory()}
          {renderWorkoutHistory()}
        </Stack>
      </Grid>
    </Grid>
  );
}
