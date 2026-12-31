'use client';

import { Alert, CircularProgress } from '@mui/material';

import { useAcademiaAtual } from 'src/features/academias/gestao-dados';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { EstoqueLoja } from './estoque';
import { ComissoesLoja } from './comissoes';

export function LojaCentral({ secao }: { secao: 'estoque' | 'comissoes' }) {
  const { account, selection, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const dados = useAcademiaAtual();
  if (!academia || !account || selection?.role !== 'OWNER')
    return <Alert severity="warning">Apenas administradores podem acessar esta seção.</Alert>;
  if (dados.error) return <Alert severity="error">Não foi possível consultar o espaço.</Alert>;
  if (!dados.data) return <CircularProgress aria-label="Carregando espaço" />;
  const ctx = {
    academia: Number(academia),
    escopo: JSON.stringify([account.id, academia, selection.role]),
    fuso: dados.data.fuso,
  };
  return secao === 'estoque' ? (
    <EstoqueLoja key={ctx.escopo} ctx={ctx} />
  ) : (
    <ComissoesLoja key={ctx.escopo} ctx={ctx} />
  );
}
