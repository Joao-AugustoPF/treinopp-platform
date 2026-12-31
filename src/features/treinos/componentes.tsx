'use client';

import type { ReactNode } from 'react';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Link,
  Stack,
  Alert,
  Button,
  Skeleton,
  Typography,
  TablePagination,
} from '@mui/material';

import { mensagemTreinos } from './dados';
import { IconeTreino } from './visual/icone';

export function CreditosMoveKit() {
  return (
    <Typography variant="caption" color="text.secondary" component="p">
      Dados adaptados de{' '}
      <Link href="https://movekit.com" target="_blank" rel="noreferrer">
        MoveKit
      </Link>{' '}
      sob licença{' '}
      <Link href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        CC BY 4.0
      </Link>
      .
    </Typography>
  );
}

export function EstadoConsulta({
  carregando,
  erro,
  vazio,
  atualizar,
  children,
}: {
  carregando: boolean;
  erro: unknown;
  vazio: boolean;
  atualizar: () => void;
  children: ReactNode;
}) {
  if (erro)
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" onClick={atualizar}>
            Tentar novamente
          </Button>
        }
      >
        {mensagemTreinos(erro)}
      </Alert>
    );
  if (carregando)
    return (
      <Box>
        {[1, 2, 3].map((n) => (
          <Skeleton key={n} height={48} />
        ))}
      </Box>
    );
  if (vazio) return <Alert severity="info">Nenhum registro encontrado.</Alert>;
  return <>{children}</>;
}

export function PaginacaoTreino({
  page,
  size,
  total,
  onPage,
  onSize,
}: {
  page: number;
  size: number;
  total: number;
  onPage: (page: number) => void;
  onSize: (size: number) => void;
}) {
  return (
    <TablePagination
      component="div"
      count={total}
      page={page}
      rowsPerPage={size}
      rowsPerPageOptions={[10, 25, 50]}
      labelRowsPerPage="Por página"
      onPageChange={(_, p) => onPage(p)}
      onRowsPerPageChange={(e) => {
        onSize(Number(e.target.value));
        onPage(0);
      }}
    />
  );
}

export function useBuscaPaginada(tamanhoInicial = 10) {
  const [texto, setTexto] = useState('');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(tamanhoInicial);
  useEffect(() => {
    const timer = setTimeout(() => {
      setBusca(texto.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [texto]);
  return { texto, setTexto, busca, page, setPage, size, setSize };
}

// Mantém a contagem entre páginas, mas a descarta quando o escopo da consulta muda.
export function useTotalTreino(escopo: string, total: number | undefined) {
  const anterior = useRef<{ escopo: string; total: number } | null>(null);
  if (total !== undefined) anterior.current = { escopo, total };
  return anterior.current?.escopo === escopo ? anterior.current.total : 0;
}

export function EstadoVazio({
  icone,
  titulo,
  texto,
  acaoSecundaria,
}: {
  icone: 'modelos' | 'alunos';
  titulo: string;
  texto: string;
  acaoSecundaria?: ReactNode;
}) {
  return (
    <Stack
      sx={{
        alignItems: 'center',
        textAlign: 'center',
        py: 7,
        px: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
      }}
    >
      <Box sx={{ color: 'primary.main', mb: 1.5 }}>
        <IconeTreino nome={icone} width={36} />
      </Box>
      <Typography variant="h6">{titulo}</Typography>
      <Typography color="text.secondary" variant="body2">
        {texto}
      </Typography>
      {acaoSecundaria}
    </Stack>
  );
}
