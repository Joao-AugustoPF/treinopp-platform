'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';

import {
  Box,
  Chip,
  Alert,
  Button,
  Dialog,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { pages, request, academyPath, errorMessage } from 'src/lib/treinopp';

export type ContextoLoja = { academia: number; escopo: string; fuso: string };

export function GradeLoja({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0, 1fr))' },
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
      label={
        {
          pendente: 'Pendente',
          acertada: 'Acertada',
          estornada: 'Estornada',
          realizada: 'Realizada',
        }[status]
      }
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
  function limpar() {
    setErro('');
    setSucesso('');
  }
  const chaves = useRef(new Map<string, string>());
  const executando = useRef(false);
  async function executar(
    path: string,
    body: unknown,
    method: 'POST' | 'PUT' = 'POST',
    idempotente = false,
    mensagem = 'Operação concluída.'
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
      const resultado = await request<{ id?: number } | undefined>(
        academyPath(ctx.academia, path),
        {
          method,
          body,
          idempotencyKey: idempotente ? chave : undefined,
        }
      );
      chaves.current.delete(assinatura);
      setSucesso(mensagem);
      try {
        await mutate(
          (key) => Array.isArray(key) && key[0] === 'central-loja' && key[1] === ctx.escopo
        );
      } catch (e) {
        setErro('Operação concluída. Falha ao atualizar a lista. ' + errorMessage(e));
      }
      return resultado ?? {};
    } catch (e) {
      setErro(errorMessage(e));
      return false;
    } finally {
      executando.current = false;
      setOcupado(false);
    }
  }
  return { executar, limpar, ocupado, erro, sucesso };
}

export function MensagemLoja({ acao }: { acao: ReturnType<typeof useAcaoLoja> }) {
  return (
    <>
      {acao.erro && (
        <Alert severity="error" onClose={acao.limpar}>
          {acao.erro}
        </Alert>
      )}
      {!acao.erro && acao.sucesso && (
        <Alert severity="success" role="status" onClose={acao.limpar}>
          {acao.sucesso}
        </Alert>
      )}
    </>
  );
}

export { Paginas as PaginacaoLoja } from '../gestao/consulta';

export function ConfirmarLoja({
  aberto,
  titulo,
  ocupado,
  perigo = false,
  confirmavel = true,
  rotulo = 'Confirmar',
  fechar,
  confirmar,
  children,
}: {
  aberto: boolean;
  titulo: string;
  ocupado: boolean;
  perigo?: boolean;
  confirmavel?: boolean;
  rotulo?: string;
  fechar: () => void;
  confirmar: () => void;
  children: React.ReactNode;
}) {
  return (
    <Dialog
      open={aberto}
      onClose={(_, motivo) => {
        if (!ocupado && motivo === 'escapeKeyDown') fechar();
      }}
      fullWidth
      maxWidth="xs"
    >
      <DialogTitle>{titulo}</DialogTitle>
      <DialogContent sx={{ overflowWrap: 'anywhere' }}>{children}</DialogContent>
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
          {rotulo}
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

export type AcaoLoja = ReturnType<typeof useAcaoLoja>;
