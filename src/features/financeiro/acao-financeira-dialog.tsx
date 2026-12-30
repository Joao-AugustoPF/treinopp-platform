'use client';

import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { pages, academyPath } from 'src/lib/treinopp';

import { CampoData } from 'src/components/campos-br/campo-data';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from './erros';
import {
  dataCivilNoFuso,
  competenciaValida,
  formatarDataCivil,
  formatarCompetencia,
} from '../gym-plans/financeiro-regras';
import {
  criarAssinatura,
  gerarMensalidade,
  baixarMensalidade,
  estornarPagamento,
  encerrarAssinatura,
} from './dados-financeiros';

import type { AcaoFinanceira } from './acoes';

const titulos = {
  assinatura: 'Nova assinatura',
  cancelar: 'Encerrar assinatura',
  gerar: 'Gerar mensalidade',
  baixar: 'Registrar baixa manual',
  estornar: 'Estornar baixa manual',
};

export function AcaoFinanceiraDialog({
  acao,
  academia,
  aluno,
  fuso,
  fechar,
  atualizar,
}: {
  acao: AcaoFinanceira;
  academia: string;
  aluno: number;
  fuso: string;
  fechar: () => void;
  atualizar: () => Promise<void>;
}) {
  const hoje = dataCivilNoFuso(new Date(), fuso);
  const { account, selection } = useAuthContext();
  const [inicio, setInicio] = useState(hoje);
  const [competencia, setCompetencia] = useState(hoje.slice(0, 7));
  const [plano, setPlano] = useState('');
  const [forma, setForma] = useState<Api['Baixa']['forma']>('pix');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const {
    data: planos,
    error: erroPlanos,
    mutate,
  } = useSWR(
    acao.tipo === 'assinatura'
      ? ['planos-assinatura', academia, account?.id, selection?.role]
      : null,
    () => pages<Api['Plano']>(academyPath(academia, '/planos?ativo=true'))
  );
  const confirmar = async () => {
    if (trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      switch (acao.tipo) {
        case 'assinatura':
          if (!/^[1-9][0-9]*$/.test(plano) || !/^\d{4}-\d{2}-\d{2}$/.test(inicio))
            throw new Error('Selecione o plano e a data de início.');
          await criarAssinatura(academia, { alunoId: aluno, planoId: Number(plano), inicio });
          break;
        case 'cancelar':
          await encerrarAssinatura(academia, acao.id);
          break;
        case 'gerar':
          if (!competenciaValida(competencia)) throw new Error('Informe uma competência válida.');
          await gerarMensalidade(academia, acao.id, { competencia });
          break;
        case 'baixar':
          await baixarMensalidade(academia, acao.id, {
            forma,
            ...(motivo.trim() ? { motivo: motivo.trim() } : {}),
          });
          break;
        case 'estornar':
          if (!motivo.trim()) throw new Error('Informe o motivo do estorno.');
          await estornarPagamento(academia, acao.id, { motivo: motivo.trim() });
          break;
        default:
          throw new Error('Ação financeira inválida.');
      }
      await atualizar();
      fechar();
    } catch (e) {
      setErro(mensagemFinanceira(e));
      await atualizar();
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  };
  return (
    <Dialog open onClose={() => !ocupado && fechar()} maxWidth="xs" fullWidth>
      <DialogTitle>{titulos[acao.tipo]}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {erro && <Alert severity="error">{erro}</Alert>}
          {acao.tipo === 'assinatura' && (
            <>
              {erroPlanos && (
                <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
                  {mensagemFinanceira(erroPlanos)}
                </Alert>
              )}
              <TextField
                select
                fullWidth
                label="Plano"
                value={plano}
                onChange={(e) => setPlano(e.target.value)}
              >
                {(planos ?? []).map((p) => (
                  <MenuItem key={p.id} value={String(p.id)}>
                    {p.nome} ·{' '}
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
                      p.valorCentavos / 100
                    )}
                  </MenuItem>
                ))}
              </TextField>
              <CampoData
                label="Início"
                value={inicio}
                onChange={(valor) => setInicio(valor)}
                helperText={formatarDataCivil(inicio)}
              />
            </>
          )}
          {acao.tipo === 'gerar' && (
            <CampoData
              tipo="mes"
              label="Competência"
              value={competencia}
              onChange={(valor) => setCompetencia(valor)}
              helperText={formatarCompetencia(competencia)}
            />
          )}
          {acao.tipo === 'baixar' && (
            <TextField
              select
              label="Forma"
              value={forma}
              onChange={(e) => {
                const v = e.target.value;
                if (v === 'pix' || v === 'dinheiro') setForma(v);
              }}
            >
              <MenuItem value="pix">Pix</MenuItem>
              <MenuItem value="dinheiro">Dinheiro</MenuItem>
            </TextField>
          )}
          {(acao.tipo === 'baixar' || acao.tipo === 'estornar') && (
            <TextField
              label={acao.tipo === 'estornar' ? 'Motivo obrigatório' : 'Motivo (opcional)'}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              multiline
              slotProps={{ htmlInput: { maxLength: 500 } }}
            />
          )}
          {acao.tipo === 'cancelar' && (
            <Typography>Encerrar a assinatura preserva as cobranças existentes.</Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button variant="contained" disabled={ocupado} onClick={confirmar}>
          Confirmar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
