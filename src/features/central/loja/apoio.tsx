'use client';

import type { Api, Page } from 'src/lib/treinopp';

import { useRef, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';

import {
  Box,
  Card,
  Chip,
  Stack,
  Alert,
  Button,
  Dialog,
  Typography,
  DialogTitle,
  CardContent,
  DialogActions,
  DialogContent,
  CircularProgress,
} from '@mui/material';

import { pages, request, academyPath, errorMessage } from 'src/lib/treinopp';

export type ContextoLoja = { academia: number; escopo: string; fuso: string };

export function SecaoLoja({
  titulo,
  children,
  acao,
}: {
  titulo: string;
  children: React.ReactNode;
  acao?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
          >
            <Typography variant="h6" component="h2">
              {titulo}
            </Typography>
            {acao}
          </Stack>
          {children}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function GradeLoja({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
      }}
    >
      {children}
    </Box>
  );
}

export function StatusLoja({
  status,
}: {
  status: 'pendente' | 'acertada' | 'estornada' | 'realizada';
}) {
  const cor = {
    pendente: 'warning',
    acertada: 'success',
    estornada: 'error',
    realizada: 'info',
  } as const;
  return (
    <Chip
      size="small"
      variant="soft"
      color={cor[status]}
      label={status}
      sx={{ alignSelf: 'flex-start' }}
    />
  );
}

export function useListaLoja<T>(ctx: ContextoLoja, path: string | null) {
  return useSWR(path ? ['central-loja', ctx.escopo, path] : null, () =>
    request<T>(academyPath(ctx.academia, path!))
  );
}

export function useEquipeLoja(ctx: ContextoLoja) {
  return useSWR(['central-loja', ctx.escopo, '/equipe'], () =>
    pages<Api['MembroEquipe']>(academyPath(ctx.academia, '/equipe'))
  );
}

export function useTreinadoresLoja(ctx: ContextoLoja) {
  return useSWR(['central-loja', ctx.escopo, '/treinadores'], () =>
    pages<Api['Treinador']>(academyPath(ctx.academia, '/treinadores'))
  );
}

export function useAcaoLoja(ctx: ContextoLoja) {
  const { mutate } = useSWRConfig();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const chaves = useRef(new Map<string, string>());
  const executando = useRef(false);
  async function executar(
    path: string,
    body: unknown,
    method: 'POST' | 'PUT' = 'POST',
    idempotente = false
  ) {
    if (executando.current) return false;
    executando.current = true;
    setOcupado(true);
    setErro('');
    setSucesso('');
    const assinatura = JSON.stringify([path, body]);
    let chave = chaves.current.get(assinatura);
    if (idempotente && !chave) {
      chave = crypto.randomUUID();
      chaves.current.set(assinatura, chave);
    }
    try {
      await request(academyPath(ctx.academia, path), {
        method,
        body,
        idempotencyKey: idempotente ? chave : undefined,
      });
      chaves.current.delete(assinatura);
      setSucesso('Operação concluída.');
      try {
        await mutate(
          (key) => Array.isArray(key) && key[0] === 'central-loja' && key[1] === ctx.escopo
        );
      } catch (e) {
        setErro('Operação concluída. Falha ao atualizar a lista. ' + errorMessage(e));
      }
      return true;
    } catch (e) {
      setErro(errorMessage(e));
      return false;
    } finally {
      executando.current = false;
      setOcupado(false);
    }
  }
  return { executar, ocupado, erro, sucesso };
}

export function MensagemLoja({ acao }: { acao: ReturnType<typeof useAcaoLoja> }) {
  return (
    <>
      {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
      {acao.sucesso && <Alert severity="success">{acao.sucesso}</Alert>}
    </>
  );
}

export function EstadoLoja({
  loading,
  error,
  repetir,
  vazio,
}: {
  loading: boolean;
  error?: unknown;
  repetir: () => void;
  vazio: boolean;
}) {
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={repetir}>Tentar novamente</Button>}>
        {errorMessage(error)}
      </Alert>
    );
  if (loading) return <CircularProgress size={24} aria-label="Carregando" />;
  if (vazio) return <Alert severity="info">Nenhum registro encontrado.</Alert>;
  return null;
}

export function PaginacaoLoja({
  page,
  total,
  mudar,
}: {
  page: number;
  total: number;
  mudar: (p: number) => void;
}) {
  if (!page && total <= 10) return null;
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', justifyContent: 'end', flexWrap: 'wrap' }}
    >
      <Button disabled={page === 0} onClick={() => mudar(page - 1)}>
        Anterior
      </Button>
      <Typography variant="body2">Página {page + 1}</Typography>
      <Button disabled={(page + 1) * 10 >= total} onClick={() => mudar(page + 1)}>
        Próxima
      </Button>
    </Stack>
  );
}

export function ConfirmarLoja({
  aberto,
  titulo,
  ocupado,
  perigo = false,
  confirmavel = true,
  fechar,
  confirmar,
  children,
}: {
  aberto: boolean;
  titulo: string;
  ocupado: boolean;
  perigo?: boolean;
  confirmavel?: boolean;
  fechar: () => void;
  confirmar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog open={aberto} onClose={ocupado ? undefined : fechar} fullWidth maxWidth="xs">
      <DialogTitle>{titulo}</DialogTitle>
      <DialogContent>{children}</DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color={perigo ? 'error' : 'primary'}
          disabled={ocupado || !confirmavel}
          onClick={confirmar}
        >
          Confirmar
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function useProdutosLoja(ctx: ContextoLoja) {
  return useSWR(['central-loja', ctx.escopo, '/produtos/todos'], () =>
    pages<Api['ProdutoLoja']>(academyPath(ctx.academia, '/produtos'))
  );
}

export function paginaLoja(page: number) {
  return '?pageSize=10&page=' + page;
}

export type PaginaLoja<T> = Page<T>;
