'use client';

import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { request, academyPath } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from './erros';
import {
  competenciaValida,
  destinoMercadoPago,
  formatarCompetencia,
} from '../gym-plans/financeiro-regras';

export function ControleFinanceiroAcademia() {
  const { user } = useAuthContext();
  const academia = user?.profile.tenantId;
  const papel = user?.profile.role;
  if (!academia || papel !== 'OWNER') return null;
  return (
    <ControleDaAcademia
      key={[user?.id, academia, papel].join(':')}
      conta={user?.id ?? ''}
      academia={academia}
      papel={papel}
    />
  );
}

function ControleDaAcademia({
  conta,
  academia,
  papel,
}: {
  conta: string;
  academia: string;
  papel: string;
}) {
  const { data, error, mutate } = useSWR(['mercadopago', conta, academia, papel], () =>
    request<Api['ConexaoMercadoPago']>(academyPath(academia, '/mercadopago'))
  );
  const [dialogo, setDialogo] = useState<'desconectar' | 'gerar' | null>(null);
  const [competencia, setCompetencia] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const executar = async (acao: 'conectar' | 'desconectar' | 'gerar') => {
    if (trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      if (acao === 'conectar') {
        const r = await request<Api['UrlMercadoPago']>(
          academyPath(academia, '/mercadopago/conectar'),
          { method: 'POST' }
        );
        const url = destinoMercadoPago(r.url, 'oauth');
        if (!url) throw new Error('Endereço de autorização inválido.');
        window.location.assign(url);
      } else if (acao === 'desconectar') {
        await request(academyPath(academia, '/mercadopago'), { method: 'DELETE' });
        await mutate({ disponivel: true, conectado: false }, { revalidate: false });
        setDialogo(null);
        setMensagem('Conta desvinculada.');
      } else {
        if (!competenciaValida(competencia)) throw new Error('Informe uma competência válida.');
        const r = await request<Api['ResultadoGeracaoMensalidades']>(
          academyPath(academia, '/mensalidades/gerar'),
          { method: 'POST', body: { competencia } }
        );
        setMensagem(String(r.criadas) + ' mensalidade(s) criada(s).');
        setDialogo(null);
      }
    } catch (e) {
      setErro(mensagemFinanceira(e));
      try {
        await mutate();
      } catch (falha) {
        setErro('Não foi possível atualizar a conexão. ' + mensagemFinanceira(falha));
      }
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  };
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            sx={{ alignItems: { md: 'center' }, justifyContent: 'space-between', gap: 2 }}
          >
            <Stack spacing={0.5} sx={{ minWidth: 0, alignItems: 'flex-start' }}>
              <Typography variant="subtitle1">Financeiro da academia</Typography>
              <Label color={data?.conectado ? 'success' : 'default'}>
                Mercado Pago ·{' '}
                {data
                  ? !data.disponivel
                    ? 'Integração indisponível'
                    : data.conectado
                      ? 'Conectado'
                      : 'Desconectado'
                  : error
                    ? 'Falha na consulta'
                    : 'Consultando conexão'}
              </Label>
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ flexWrap: 'wrap', gap: 1 }}>
              {data?.disponivel &&
                (data.conectado ? (
                  <Button
                    color="error"
                    startIcon={<Iconify icon="solar:forbidden-bold-duotone" />}
                    disabled={ocupado}
                    onClick={() => {
                      setErro('');
                      setDialogo('desconectar');
                    }}
                  >
                    Desvincular
                  </Button>
                ) : (
                  <Button
                    variant="soft"
                    color="primary"
                    disabled={ocupado}
                    onClick={() => executar('conectar')}
                  >
                    Conectar Mercado Pago
                  </Button>
                ))}
              <Button
                variant="outlined"
                disabled={ocupado}
                startIcon={<Iconify icon="solar:history-bold" width={16} />}
                onClick={() => {
                  setErro('');
                  setCompetencia('');
                  setDialogo('gerar');
                }}
              >
                Processar mensalidades
              </Button>
            </Stack>
          </Stack>
          {error && (
            <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
              {mensagemFinanceira(error)}
            </Alert>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
          {mensagem && <Alert severity="success">{mensagem}</Alert>}
          <Dialog
            open={!!dialogo}
            onClose={() => !ocupado && setDialogo(null)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle>
              {dialogo === 'gerar' ? 'Processar competência' : 'Desvincular Mercado Pago'}
            </DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erro && <Alert severity="error">{erro}</Alert>}
                {dialogo === 'gerar' ? (
                  <CampoData
                    tipo="mes"
                    label="Competência"

                    value={competencia}
                    onChange={(valor) => setCompetencia(valor)}
                    helperText={formatarCompetencia(competencia)}
                  />
                ) : (
                  <Typography>Confirma a desvinculação da conta desta academia?</Typography>
                )}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setDialogo(null)}>
                Cancelar
              </Button>
              <Button
                variant="contained"
                color={dialogo === 'desconectar' ? 'error' : 'primary'}
                disabled={ocupado}
                onClick={() => executar(dialogo === 'gerar' ? 'gerar' : 'desconectar')}
              >
                Confirmar
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </CardContent>
    </Card>
  );
}
