'use client';

import useSWR from 'swr';

import { request, type Api, academyPath } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { validarFuso } from './gestao-regras';

export function useEspacoAtual(habilitado = true) {
  const { account, selection, membership } = useAuthContext();
  const id = academiaDoVinculo(selection, account, membership);
  return useSWR(
    habilitado && id && account && selection
      ? (['espaco', account.id, selection.academyId, selection.role] as const)
      : null,
    async ([, , academia]) => {
      const dados = await request<Api['Academia']>(academyPath(academia));
      if (dados.id !== academia || !validarFuso(dados.fuso))
        throw new Error('Dados inválidos do espaço selecionado.');
      return dados;
    }
  );
}
