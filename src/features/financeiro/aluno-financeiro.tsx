'use client';

import useSWR, { useSWRConfig } from 'swr';
import { useRef, useState, useEffect, useCallback } from 'react';

import { Alert, Stack, Button, CircularProgress } from '@mui/material';

import { ApiError } from 'src/lib/treinopp';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from './erros';
import { ListaMensalidades } from './listas-financeiras';
import { ListaAssinaturas } from './matriculas/matriculas';
import { AcaoFinanceiraDialog } from './acao-financeira-dialog';
import { consultarAluno, solicitarCheckout } from './dados-financeiros';
import {
  checkoutDisponivel,
  destinoMercadoPago,
  chaveAlunoDaAcademia,
} from '../gym-plans/financeiro-regras';

import type { AcaoFinanceira } from './acoes';

export function AlunoFinanceiro({ alunoId }: { alunoId: number }) {
  const { user } = useAuthContext();
  const academia = user?.profile.tenantId;
  const papel = user?.profile.role ?? '';
  const conta = user?.id ?? '';
  const autorizado = papel === 'OWNER' || papel === 'SUPPORT';
  const { data, error, isLoading, mutate } = useEspacoAtual(autorizado);
  if (!autorizado || !academia)
    return <Alert severity="warning">Acesso financeiro restrito.</Alert>;
  if (isLoading) return <CircularProgress />;
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={() => mutate()}>Tentar novamente</Button>}>
        {mensagemFinanceira(error)}
      </Alert>
    );
  if (!data) return null;
  return (
    <FinanceiroDoAluno
      key={conta + ':' + academia + ':' + papel + ':' + alunoId}
      academia={academia}
      conta={conta}
      alunoId={alunoId}
      papel={papel}
      fuso={data.fuso}
    />
  );
}

function FinanceiroDoAluno({
  alunoId,
  academia,
  conta,
  papel,
  fuso,
}: {
  alunoId: number;
  academia: string;
  conta: string;
  papel: string;
  fuso: string;
}) {
  const { mutate: invalidar } = useSWRConfig();
  const { data, error, isLoading, mutate } = useSWR(
    Number.isSafeInteger(alunoId) && alunoId > 0
      ? ['financeiro', academia, alunoId, conta, papel]
      : null,
    () => consultarAluno(academia, alunoId),
    { revalidateOnFocus: false }
  );
  const [acao, setAcao] = useState<AcaoFinanceira | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const travaCheckout = useRef(false);
  const [link, setLink] = useState<{ mensalidade: number; url: string } | null>(null);

  const atualizar = useCallback(async () => {
    try {
      await mutate();
      await invalidar(
        (key) =>
          Array.isArray(key) &&
          ((key[0] === 'financeiro' &&
            key[1] === academia &&
            key[2] === 'pagamentos' &&
            String(key[4]) === conta &&
            key[5] === papel) ||
            (chaveAlunoDaAcademia(key, academia) && String(key[1]) === conta && key[3] === papel))
      );
    } catch (e) {
      setErro('Não foi possível atualizar o financeiro. ' + mensagemFinanceira(e));
    }
  }, [academia, conta, papel, invalidar, mutate]);

  useEffect(() => {
    const foco = () => {
      void atualizar();
    };
    window.addEventListener('focus', foco);
    return () => window.removeEventListener('focus', foco);
  }, [atualizar]);

  useEffect(() => {
    if (link && data && !checkoutDisponivel(link.mensalidade, data[1])) setLink(null);
  }, [data, link]);

  const checkout = async (id: number) => {
    if (travaCheckout.current) return;
    travaCheckout.current = true;
    setOcupado(true);
    setErro('');
    setLink(null);
    try {
      const resposta = await solicitarCheckout(academia, id);
      const url = destinoMercadoPago(resposta.url, 'checkout');
      if (!url) throw new Error('Endereço de pagamento inválido.');
      setLink({ mensalidade: id, url });
    } catch (e) {
      setErro(
        e instanceof ApiError && e.status === 409
          ? 'Cobrança indisponível. Pode haver um pagamento automático ou checkout em andamento. Consulte a situação.'
          : mensagemFinanceira(e)
      );
      await atualizar();
    } finally {
      travaCheckout.current = false;
      setOcupado(false);
    }
  };
  const abrir = (a: AcaoFinanceira) => {
    setErro('');
    setAcao(a);
  };
  if (isLoading) return <CircularProgress />;
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={() => mutate()}>Tentar novamente</Button>}>
        {mensagemFinanceira(error)}
      </Alert>
    );
  const assinaturas = data?.[0] ?? [];
  const mensalidades = data?.[1] ?? [];
  const linkDisponivel = link && checkoutDisponivel(link.mensalidade, mensalidades);
  return (
    <Stack spacing={3}>
      {erro && <Alert severity="error">{erro}</Alert>}
      {linkDisponivel && link && (
        <Alert severity="info">
          O pagamento será confirmado após consulta à API.{' '}
          <Button
            variant="contained"
            color="primary"
            sx={{ m: 0.5 }}
            component="a"
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Abrir Checkout Pro
          </Button>
        </Alert>
      )}
      <ListaAssinaturas
        assinaturas={assinaturas}
        emAtraso={mensalidades.reduce(
          (total, m) => (m.status === 'atrasado' ? total + m.valorCentavos : total),
          0
        )}
        aluno={alunoId}
        atualizar={() => {
          setErro('');
          return atualizar();
        }}
        fuso={fuso}
        abrir={abrir}
        academia={academia}
        conta={conta}
        papel={papel}
      />
      <ListaMensalidades
        atual={assinaturas.find((a) => a.ativa && !a.canceladaEm)?.id}
        atualizar={atualizar}
        mensalidades={mensalidades}
        academia={academia}
        fuso={fuso}
        papel={papel}
        abrir={abrir}
        checkout={checkout}
        ocupado={ocupado}
      />
      {acao && (
        <AcaoFinanceiraDialog
          key={acao.tipo + ('id' in acao ? acao.id : '')}
          acao={acao}
          assinaturas={assinaturas}
          mensalidades={mensalidades}
          academia={academia}
          aluno={alunoId}
          fuso={fuso}
          fechar={() => setAcao(null)}
          atualizar={atualizar}
        />
      )}
    </Stack>
  );
}
