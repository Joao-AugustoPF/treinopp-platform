'use client';

import { useState } from 'react';

import { Box, Card, Alert, Stack, Button, Pagination, Typography } from '@mui/material';

import { EmptyContent } from 'src/components/empty-content';

import { erroComunicacao } from './erros';
import { useAcaoAvisos, useHistoricoComunicados } from './dados';
import { tipoAvisoLabel, dataComunicacao, ConfirmarComunicacao } from './aviso-item';

export function HistoricoComunicados() {
  const [pagina, setPagina] = useState(0);
  const [alvo, setAlvo] = useState<number | null>(null);
  const lista = useHistoricoComunicados(pagina, 10, true);
  const acao = useAcaoAvisos();
  return (
    <Stack spacing={2}>
      <Typography variant="h5">Histórico de comunicados</Typography>
      {lista.isError && (
        <Alert severity="error" action={<Button onClick={() => lista.refetch()}>Tentar</Button>}>
          {erroComunicacao(lista.error)}
        </Alert>
      )}
      {lista.isLoading && <Typography>Carregando histórico...</Typography>}
      {lista.data && !lista.data.items.length && (
        <Card sx={{ p: 3 }}>
          <EmptyContent
            sx={{ py: 3 }}
            title="Nenhum comunicado encontrado"
            description="Os comunicados enviados pela academia aparecerão neste histórico."
          />
        </Card>
      )}
      {lista.data?.items.map((item) => (
        <Card key={item.id} sx={{ p: 2.5 }}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1}
            sx={{ justifyContent: 'space-between', alignItems: 'flex-start' }}
          >
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle1">{item.titulo}</Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap' }}>{item.mensagem}</Typography>
              <Typography variant="caption" color="text.secondary">
                {tipoAvisoLabel[item.tipo]} · {dataComunicacao(item.criadoEm)}
                {item.canceladoEm && ' · Cancelado em ' + dataComunicacao(item.canceladoEm)}
              </Typography>
            </Box>
            {!item.canceladoEm && (
              <Button
                variant="outlined"
                color="error"
                onClick={() => {
                  acao.reset();
                  setAlvo(item.id);
                }}
              >
                Cancelar
              </Button>
            )}
          </Stack>
        </Card>
      ))}
      {!!lista.data?.total && (
        <Pagination
          page={pagina + 1}
          count={Math.ceil(lista.data.total / 10)}
          onChange={(_, p) => setPagina(p - 1)}
        />
      )}
      <ConfirmarComunicacao
        titulo="Cancelar comunicado?"
        descricao="O comunicado será removido das caixas e continuará no histórico."
        aberto={alvo !== null}
        ocupado={acao.isPending}
        erro={acao.isError ? erroComunicacao(acao.error) : null}
        fechar={() => {
          setAlvo(null);
          acao.reset();
        }}
        confirmar={() => {
          if (alvo !== null)
            acao.mutate(
              { caminho: '/comunicados/' + alvo, method: 'DELETE' },
              { onSuccess: () => setAlvo(null) }
            );
        }}
      />
    </Stack>
  );
}
