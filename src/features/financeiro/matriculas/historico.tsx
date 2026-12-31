import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Dialog,
  Typography,
  Pagination,
  DialogTitle,
  DialogActions,
  DialogContent,
  LinearProgress,
} from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';
import { formatarDataCivil } from 'src/features/gym-plans/financeiro-regras';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { acoes } from './regras';

const rotulos = {
  trancar: 'Trancamento',
  congelar: 'Congelamento',
  reativar: 'Reativação',
  transferir: 'Transferência',
  trocar: 'Troca de plano',
  receber: 'Transferência recebida',
  iniciar: 'Início do novo plano',
};

export function HistoricoMatricula({
  id,
  fechar,
  fuso,
}: {
  id: number;
  fechar: () => void;
  fuso: string;
}) {
  const { selection } = useAuthContext();
  const [pagina, mudar] = useState(1);
  const { data, error, mutate } = useSWR(
    selection
      ? ([
          'movimentos-matricula',
          selection.accountId,
          selection.academyId,
          selection.role,
          id,
          pagina,
        ] as const)
      : null,
    ([, , a]) =>
      request<Api['PaginaMovimentosMatricula']>(
        academyPath(a, '/assinaturas/' + id + '/movimentos?pageSize=5&page=' + (pagina - 1))
      ),
    { dedupingInterval: 0 }
  );
  const formatar = new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: fuso,
  });
  return (
    <Dialog
      open
      onClose={fechar}
      fullWidth
      maxWidth="sm"
      aria-labelledby="titulo-historico"
      sx={{
        '& .MuiDialog-paper': { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: 1 } },
      }}
    >
      <DialogTitle id="titulo-historico">Histórico da matrícula</DialogTitle>
      <DialogContent dividers>
        {error ? (
          <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
            {errorMessage(error)}
          </Alert>
        ) : !data ? (
          <LinearProgress aria-label="Buscando histórico" />
        ) : (
          <Stack>
            {!data.total && (
              <Typography color="text.secondary" variant="body2">
                Nenhuma alteração nesta matrícula.
              </Typography>
            )}
            {data.items.map((m, i) => (
              <Stack key={m.id} direction="row" spacing={1.5}>
                <Stack sx={{ alignItems: 'center' }}>
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      display: 'grid',
                      placeItems: 'center',
                      borderRadius: '50%',
                      bgcolor: 'background.neutral',
                      color:
                        m.acao === 'reativar'
                          ? 'success.main'
                          : m.acao === 'trancar'
                            ? 'warning.dark'
                            : 'primary.main',
                    }}
                  >
                    <Iconify
                      icon={
                        m.acao === 'iniciar'
                          ? 'solar:layers-linear'
                          : m.acao === 'receber'
                            ? 'solar:user-id-bold-duotone'
                            : acoes[m.acao].icone
                      }
                    />
                  </Box>
                  {i < data.items.length - 1 && (
                    <Box
                      aria-hidden
                      sx={{ my: 0.5, borderLeft: 2, borderColor: 'divider', flexGrow: 1 }}
                    />
                  )}
                </Stack>
                <Stack
                  spacing={0.5}
                  sx={{ overflowWrap: 'anywhere', alignItems: 'flex-start', pb: 2.5, minWidth: 0 }}
                >
                  <Typography variant="subtitle2">{rotulos[m.acao]}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {formatar.format(new Date(m.registradoEm))} ·{' '}
                    {m.autor || 'Usuário #' + m.autorId}
                  </Typography>
                  <Typography variant="body2">
                    {m.detalhe}
                    {m.retorno ? ' · ' + formatarDataCivil(m.retorno) : ''}
                  </Typography>
                  {m.fim !== m.fimAnterior && (
                    <Typography variant="body2">
                      Fim · {formatarDataCivil(m.fimAnterior)} → {formatarDataCivil(m.fim)}
                    </Typography>
                  )}
                  {m.motivo && (
                    <Typography variant="body2" color="text.secondary">
                      {m.motivo}
                    </Typography>
                  )}
                </Stack>
              </Stack>
            ))}
            {data.total > 5 && (
              <Pagination
                size="small"
                count={Math.ceil(data.total / 5)}
                page={pagina}
                onChange={(_, valor) => mudar(valor)}
              />
            )}
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={fechar}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}
