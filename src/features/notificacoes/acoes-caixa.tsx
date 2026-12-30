'use client';

import { useState } from 'react';

import { Alert } from '@mui/material';

import { useAcaoAvisos } from './dados';
import { erroComunicacao } from './erros';
import { ConfirmarComunicacao } from './aviso-item';

export function useAcoesCaixa() {
  const acao = useAcaoAvisos();
  const [alvo, setAlvo] = useState<number | 'todos' | null>(null);
  const executar = (caminho: string, method: 'PUT' | 'DELETE', fechar = false) => {
    if (acao.isPending) return;
    acao.mutate(
      { caminho, method },
      {
        onSuccess: () => {
          if (fechar) setAlvo(null);
        },
      }
    );
  };
  const escolher = (valor: number | 'todos') => {
    acao.reset();
    setAlvo(valor);
  };
  const erro = acao.isError ? erroComunicacao(acao.error) : null;
  const dialogo = (
    <ConfirmarComunicacao
      titulo={alvo === 'todos' ? 'Limpar toda a caixa?' : 'Apagar aviso?'}
      descricao={
        alvo === 'todos'
          ? 'Todos os avisos da sua caixa serão apagados.'
          : 'Este aviso será removido da sua caixa.'
      }
      aberto={alvo !== null}
      ocupado={acao.isPending}
      erro={erro}
      fechar={() => {
        setAlvo(null);
        acao.reset();
      }}
      confirmar={() =>
        executar('/notificacoes' + (typeof alvo === 'number' ? '/' + alvo : ''), 'DELETE', true)
      }
    />
  );
  const alerta =
    erro && alvo === null ? (
      <Alert severity="error" onClose={acao.reset}>
        {erro}
      </Alert>
    ) : null;
  return {
    erro,
    ocupado: acao.isPending,
    escolher,
    dialogo,
    alerta,
    ler: (id: number) => executar('/notificacoes/' + id, 'PUT'),
    lerTodas: () => executar('/notificacoes', 'PUT'),
  };
}
