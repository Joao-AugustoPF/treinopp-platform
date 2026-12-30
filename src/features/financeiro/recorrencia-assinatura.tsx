'use client';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Alert,
  Stack,
  Button,
  Dialog,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { ApiError } from 'src/lib/treinopp';

import { mensagemFinanceira } from './erros';
import { urlAutorizacao, podeIniciarRecorrencia } from '../caixa/caixa-regras';
import { cancelarRecorrencia, consultarOuIniciarRecorrencia } from './recorrencia-dados';

const rotulos = {
  inativa: 'Inativo',
  pendente: 'Aguardando autorização do aluno',
  autorizada: 'Autorizado',
  pausada: 'Pausado',
  cancelando: 'Cancelamento em andamento',
  cancelada: 'Cancelado',
};

export function RecorrenciaAssinatura({
  academia,
  conta,
  assinatura,
  papel,
  permiteIniciar,
}: {
  academia: string;
  conta: string;
  assinatura: number;
  papel: string;
  permiteIniciar: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [confirmacao, setConfirmacao] = useState<'iniciar' | 'cancelar' | null>(null);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [falhaConsulta, setFalhaConsulta] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const { data, error, isLoading, mutate } = useSWR(
    aberto && papel === 'OWNER' ? ['recorrencia', conta, academia, papel, assinatura] : null,
    () => consultarOuIniciarRecorrencia(academia, assinatura, 'GET'),
    { revalidateOnFocus: false }
  );
  if (papel !== 'OWNER') return null;
  const url = data?.situacao === 'pendente' && data.url ? urlAutorizacao(data.url) : null;

  async function consultar() {
    setFalhaConsulta('');
    try {
      await mutate();
    } catch (e) {
      setFalhaConsulta('Não foi possível consultar a situação. ' + mensagemFinanceira(e));
    }
  }

  async function executar() {
    if (trava.current || !confirmacao) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    setAviso('');
    try {
      if (confirmacao === 'iniciar') {
        const resultado = await consultarOuIniciarRecorrencia(academia, assinatura, 'POST');
        await mutate(resultado, { revalidate: false });
        setAviso(
          'Solicitação registrada. A autorização depende do aluno e a conciliação pode estar pendente.'
        );
      } else {
        await cancelarRecorrencia(academia, assinatura);
        await mutate({ situacao: 'cancelada' }, { revalidate: false });
        setAviso('Cancelamento solicitado. Confira a situação e a conciliação das parcelas.');
        await consultar();
      }
      setConfirmacao(null);
    } catch (e) {
      setErro(
        e instanceof ApiError && e.status === 409
          ? 'Conflito com uma recorrência ou cobrança existente. Consulte a situação antes de tentar novamente.'
          : mensagemFinanceira(e)
      );
      await consultar();
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  async function copiar() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Link de autorização copiado.');
    } catch {
      setErro('Não foi possível copiar. Abra o link de autorização para compartilhá-lo.');
    }
  }
  return (
    <Stack spacing={1} sx={{ flexWrap: 'wrap' }}>
      <Button
        size="small"
        sx={{ alignSelf: 'flex-start' }}
        onClick={() => setAberto(!aberto)}
        aria-expanded={aberto}
      >
        {aberto ? 'Ocultar pagamento automático' : 'Pagamento automático'}
      </Button>
      {aberto && (
        <>
          {isLoading && <Typography variant="body2">Consultando recorrência…</Typography>}
          {error && (
            <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
              {mensagemFinanceira(error)}
            </Alert>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
          {falhaConsulta && <Alert severity="warning">{falhaConsulta}</Alert>}
          {aviso && <Alert severity="info">{aviso}</Alert>}
          {data && (
            <>
              <Typography variant="body2">Mercado Pago · {rotulos[data.situacao]}</Typography>
              {!!data.parcelasPendentes && (
                <Alert severity="warning">
                  {data.parcelasPendentes} parcela(s) com conciliação pendente.
                </Alert>
              )}
              {data.situacao === 'pendente' && !url && (
                <Alert severity="warning">
                  Endereço de autorização indisponível. Consulte novamente.
                </Alert>
              )}
              {url && (
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                  <Button component="a" href={url} target="_blank" rel="noopener noreferrer">
                    Abrir autorização
                  </Button>
                  <Button onClick={copiar}>Copiar link</Button>
                </Stack>
              )}
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                {podeIniciarRecorrencia(data.situacao) ? (
                  permiteIniciar && (
                    <Button
                      disabled={ocupado}
                      onClick={() => {
                        setErro('');
                        setAviso('');
                        setConfirmacao('iniciar');
                      }}
                    >
                      Iniciar débito
                    </Button>
                  )
                ) : (
                  <Button
                    color="error"
                    disabled={ocupado}
                    onClick={() => {
                      setErro('');
                      setAviso('');
                      setConfirmacao('cancelar');
                    }}
                  >
                    Interromper débito
                  </Button>
                )}
                <Button
                  disabled={ocupado}
                  onClick={async () => {
                    setErro('');
                    setAviso('');
                    await consultar();
                  }}
                >
                  Consultar situação
                </Button>
              </Stack>
              <Typography variant="caption" color="text.secondary">
                O retorno do navegador não confirma pagamento. Consulte a situação para acompanhar a
                conciliação.
              </Typography>
            </>
          )}
        </>
      )}
      <Dialog
        open={!!confirmacao}
        onClose={() => !ocupado && setConfirmacao(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {confirmacao === 'iniciar'
            ? 'Iniciar pagamento automático?'
            : 'Interromper pagamento automático?'}
        </DialogTitle>
        <DialogContent>
          {erro && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {erro}
            </Alert>
          )}
          {falhaConsulta && (
            <Alert severity="warning" sx={{ mb: 1 }}>
              {falhaConsulta}
            </Alert>
          )}
          <Typography>
            {confirmacao === 'iniciar'
              ? 'O aluno precisará autorizar o débito no Mercado Pago. Confirme que deseja solicitar a autorização.'
              : 'O débito automático será interrompido. A assinatura e o plano continuam vigentes.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupado} onClick={() => setConfirmacao(null)}>
            Voltar
          </Button>
          <Button variant="contained" disabled={ocupado} onClick={executar}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
