import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import { Box, Card, Chip, Stack, Button, Typography, LinearProgress } from '@mui/material';

import { Label } from 'src/components/label';
import { EmptyContent } from 'src/components/empty-content';

import { usePeriodo } from './periodo';
import { descreverAcao } from './regras';
import { Erro, Paginas, useCentral } from './consulta';

const papeis = { admin: 'Administrador', recepcao: 'Recepção', treinador: 'Treinador' };

export function Auditoria() {
  const { espaco, mes, campo } = usePeriodo();
  const [autor, filtrar] = useState<{ id: number; nome: string }>();
  return (
    <Card>
      <Stack
        sx={{ gap: 2, alignItems: { sm: 'center' }, justifyContent: 'space-between', p: 2.5 }}
        direction={{ xs: 'column', sm: 'row' }}
      >
        <Typography component="h2" variant="h6">
          Ações da equipe
        </Typography>
        {autor && <Chip label={autor.nome} onDelete={() => filtrar(undefined)} />}
        {campo}
      </Stack>
      {espaco.error ? (
        <Erro erro={espaco.error} repetir={espaco.mutate} />
      ) : !espaco.data ? (
        <LinearProgress />
      ) : (
        mes && (
          <Acoes
            key={mes + '-' + autor?.id}
            mes={mes}
            autor={autor?.id}
            filtrar={filtrar}
            fuso={espaco.data.fuso}
          />
        )
      )}
    </Card>
  );
}

function Acoes({
  mes,
  autor,
  filtrar,
  fuso,
}: {
  mes: string;
  autor?: number;
  filtrar: (a: { id: number; nome: string }) => void;
  fuso: string;
}) {
  const [page, mudar] = useState(0);
  const { data, error, mutate } = useCentral<Api['CentralAuditoria']>(
    '/auditoria?mes=' + mes + '&page=' + page + (autor ? '&autorId=' + autor : '')
  );
  const dataHora = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    dateStyle: 'short',
    timeStyle: 'medium',
  });
  if (error) return <Erro erro={error} repetir={mutate} />;
  if (!data) return <LinearProgress aria-label="Carregando ações" />;
  if (!data.total) return <EmptyContent title="Nenhuma ação neste mês" />;
  return (
    <>
      {data.items.map((e) => {
        const { modulo, acao } = descreverAcao(e);
        const nome = e.autor || papeis[e.papel] + ' #' + e.autorId;
        return (
          <Box
            key={e.id}
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', md: '1.1fr 1.7fr 1fr' },
              gap: 1,
              alignItems: 'center',
              py: 1.75,
              px: 2.5,
              borderTop: 1,
              borderColor: 'divider',
              overflowWrap: 'anywhere',
            }}
          >
            <Box>
              <Button
                color="inherit"
                size="small"
                aria-label={'Filtrar por ' + nome}
                onClick={() => filtrar({ id: e.autorId, nome })}
              >
                {nome}
              </Button>
            </Box>
            <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
              <Label
                color={e.metodo === 'DELETE' ? 'error' : e.metodo === 'POST' ? 'success' : 'info'}
              >
                {acao}
              </Label>
              <Typography variant="body2">
                {modulo}
                {e.recursoId ? ' #' + e.recursoId : ''}
              </Typography>
            </Stack>
            <Typography
              variant="caption"
              color="text.secondary"
              component="time"
              dateTime={e.registradaEm}
              sx={{ textAlign: { md: 'right' } }}
            >
              {dataHora.format(new Date(e.registradaEm))}
            </Typography>
          </Box>
        );
      })}
      <Paginas total={data.total} page={page} mudar={mudar} />
    </>
  );
}
