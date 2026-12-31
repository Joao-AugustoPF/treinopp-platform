import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Tooltip,
  Typography,
  IconButton,
  LinearProgress,
} from '@mui/material';

import { moeda } from 'src/features/caixa/caixa-regras';
import { dataCivilNoFuso, formatarDataCivil } from 'src/features/gym-plans/financeiro-regras';

import { Label } from 'src/components/label';
import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { PlanoAtual } from './plano-atual';
import { mensagemFinanceira } from '../erros';
import { OperacaoMatricula } from './operacao';
import { useRegrasMatricula } from './politica';
import { MenuMatricula } from './menu-matricula';
import { HistoricoMatricula } from './historico';
import { situacao, acoesDisponiveis } from './regras';
import { RecorrenciaAssinatura } from '../recorrencia-assinatura';

import type { AcaoMatricula } from './regras';
import type { AcaoFinanceira } from '../acoes';

type Props = {
  assinaturas: Api['Assinatura'][];
  emAtraso: number;
  fuso: string;
  academia: string;
  conta: string;
  papel: string;
  aluno: number;
  abrir: (acao: AcaoFinanceira) => void;
  atualizar: () => Promise<void>;
};

export function ListaAssinaturas({ assinaturas, ...ctx }: Props) {
  const { account, membership } = useAuthContext();
  const { data: regras, error, mutate } = useRegrasMatricula(assinaturas.length > 0);
  const [movimento, mover] = useState<{ acao: AcaoMatricula; atual: Api['Assinatura'] }>();
  const [historico, ver] = useState<number>();
  const { academia, aluno, papel, fuso, conta, abrir, atualizar } = ctx;
  const hoje = dataCivilNoFuso(new Date(), fuso);
  const unidades =
    regras?.transferirUnidade && papel === 'OWNER' && membership?.tipo === 'academia'
      ? (account?.vinculos ?? []).filter(
          (v) =>
            v.tipo === 'academia' && v.papeis.includes('admin') && v.academiaId !== Number(academia)
        )
      : [];
  const vigentes = assinaturas.filter((a) => a.ativa || a.pausa);
  const outras = assinaturas.filter((a) => !a.ativa && !a.pausa);
  const nova = () => abrir({ tipo: 'assinatura' });
  const abrirHistorico = (id: number) => {
    toast.dismiss('matricula');
    ver(id);
  };
  const pagamento = (a: Api['Assinatura']) => (
    <RecorrenciaAssinatura
      academia={academia}
      conta={conta}
      assinatura={a.id}
      papel={papel}
      permiteIniciar={!a.canceladaEm && !a.pausa && a.fim >= hoje}
    />
  );
  return (
    <Stack spacing={2} sx={{ minWidth: 0 }}>
      {error && (
        <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
          {mensagemFinanceira(error)}
        </Alert>
      )}
      {!!assinaturas.length && !regras && !error && (
        <LinearProgress aria-label="Consultando regras" />
      )}
      {!vigentes.length && (
        <Card sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Iconify icon="solar:layers-linear" width={32} sx={{ color: 'text.secondary' }} />
          <Typography variant="subtitle1" sx={{ flexGrow: 1 }}>
            {outras.length ? 'Sem matrícula vigente' : 'Aluno sem matrícula'}
          </Typography>
          <Button
            variant="contained"
            color="primary"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={nova}
          >
            Nova matrícula
          </Button>
        </Card>
      )}
      {vigentes.map((a) => {
        const opcoes =
          regras && !error ? acoesDisponiveis(a, regras, papel, unidades.length > 0) : [];
        const iniciar = (acao: AcaoMatricula) => {
          toast.dismiss('matricula');
          mover({ acao, atual: a });
        };
        return (
          <PlanoAtual
            key={a.id}
            plano={a}
            hoje={hoje}
            pagamento={pagamento(a)}
            emAtraso={ctx.emAtraso}
            acoes={
              <>
                {opcoes.includes('reativar') ? (
                  <Button
                    variant="contained"
                    sx={{
                      bgcolor: 'common.white',
                      color: '#143567',
                      minHeight: 42,
                      '&:hover': { bgcolor: 'grey.200' },
                    }}
                    startIcon={<Iconify icon="solar:play-circle-linear" />}
                    onClick={() => iniciar('reativar')}
                  >
                    Reativar
                  </Button>
                ) : a.pausa || a.canceladaEm ? null : (
                  <MenuMatricula
                    opcoes={opcoes}
                    abrir={iniciar}
                    nova={nova}
                    encerrar={() => abrir({ tipo: 'cancelar', id: a.id })}
                  />
                )}
                <Button
                  color="inherit"
                  startIcon={<Iconify icon="solar:history-bold" />}
                  onClick={() => abrirHistorico(a.id)}
                  sx={{ minHeight: 42, px: 1, '&:hover': { bgcolor: 'rgba(255,255,255,.12)' } }}
                >
                  Histórico
                </Button>
                {(a.pausa || a.canceladaEm) && (
                  <Tooltip title="Nova matrícula">
                    <IconButton
                      color="inherit"
                      aria-label="Nova matrícula"
                      sx={{ ml: 'auto' }}
                      onClick={nova}
                    >
                      <Iconify icon="mingcute:add-line" />
                    </IconButton>
                  </Tooltip>
                )}
              </>
            }
          />
        );
      })}
      {!!outras.length && (
        <Stack spacing={1.5}>
          <Typography variant="subtitle1" component="h3">
            {vigentes.length ? 'Outras matrículas' : 'Matrículas do aluno'}
          </Typography>
          {outras.map((a) => {
            const agendada = !a.canceladaEm && a.inicio > hoje;
            return (
              <Box
                key={a.id}
                component="article"
                aria-label={'Matrícula ' + a.nome}
                sx={{
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: 2,
                  p: 2,
                  overflowWrap: 'anywhere',
                }}
              >
                <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                  <Box sx={{ flex: '1 1 220px' }}>
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                      <Typography variant="subtitle2">{a.nome}</Typography>
                      <Label color={agendada ? 'info' : 'default'}>{situacao(a, hoje)}</Label>
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      {formatarDataCivil(a.inicio)} — {formatarDataCivil(a.fim)} ·{' '}
                      {moeda(a.valorCentavos)}/mês
                    </Typography>
                    {a.encerradaDesde && (
                      <Typography variant="caption" color="text.secondary">
                        Encerramento em {formatarDataCivil(a.encerradaDesde)}
                      </Typography>
                    )}
                  </Box>
                  <Button
                    startIcon={<Iconify icon="solar:history-bold" />}
                    onClick={() => abrirHistorico(a.id)}
                  >
                    Histórico
                  </Button>
                </Stack>
                {(papel === 'OWNER' || a.condicoes || agendada) && (
                  <Box
                    component="details"
                    sx={{
                      mt: 1,
                      typography: 'body2',
                      '& summary': { cursor: 'pointer', color: 'text.secondary', py: 0.5 },
                    }}
                  >
                    <summary>Detalhes e cobrança</summary>
                    <Stack spacing={1.5} sx={{ pt: 1 }}>
                      {a.condicoes && <Typography variant="body2">{a.condicoes}</Typography>}
                      {pagamento(a)}
                      {agendada && (
                        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
                          <Button
                            variant="outlined"
                            onClick={() => abrir({ tipo: 'gerar', id: a.id })}
                          >
                            Gerar mensalidade
                          </Button>
                          <Button
                            color="error"
                            onClick={() => abrir({ tipo: 'cancelar', id: a.id })}
                          >
                            Encerrar matrícula
                          </Button>
                        </Stack>
                      )}
                    </Stack>
                  </Box>
                )}
              </Box>
            );
          })}
        </Stack>
      )}
      {movimento && regras && (
        <OperacaoMatricula
          {...movimento}
          {...{ academia, aluno, unidades, regras, atualizar }}
          fechar={() => mover(undefined)}
        />
      )}
      {historico && <HistoricoMatricula id={historico} fuso={fuso} fechar={() => ver(undefined)} />}
    </Stack>
  );
}
