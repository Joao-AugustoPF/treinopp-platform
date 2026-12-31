'use client';

import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { pages, academyPath } from 'src/lib/treinopp';
import { moeda } from 'src/features/caixa/caixa-regras';

import { CampoData } from 'src/components/campos-br/campo-data';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from './erros';
import {
  criarAssinatura,
  gerarMensalidade,
  baixarMensalidade,
  estornarPagamento,
  encerrarAssinatura,
} from './dados-financeiros';
import {
  duracaoEmMeses,
  dataCivilNoFuso,
  competenciaValida,
  formatarDataCivil,
  formatarCompetencia,
} from '../gym-plans/financeiro-regras';

import type { AcaoFinanceira } from './acoes';

const titulos = {
  assinatura: 'Nova matrícula',
  cancelar: 'Encerrar matrícula?',
  gerar: 'Gerar mensalidade',
  baixar: 'Registrar baixa manual',
  estornar: 'Estornar baixa manual',
};

const confirmarAcao = {
  assinatura: 'Criar matrícula',
  cancelar: 'Encerrar matrícula',
  gerar: 'Gerar cobrança',
  baixar: 'Registrar baixa',
  estornar: 'Estornar baixa',
};

export function AcaoFinanceiraDialog({
  acao,
  assinaturas,
  mensalidades,
  academia,
  aluno,
  fuso,
  fechar,
  atualizar,
}: {
  acao: AcaoFinanceira;
  assinaturas: Api['Assinatura'][];
  mensalidades: Api['Mensalidade'][];
  academia: string;
  aluno: number;
  fuso: string;
  fechar: () => void;
  atualizar: () => Promise<void>;
}) {
  const hoje = dataCivilNoFuso(new Date(), fuso);
  const contrato =
    acao.tipo === 'cancelar' || acao.tipo === 'gerar'
      ? assinaturas.find((a) => a.id === acao.id)
      : undefined;
  const parcela = acao.tipo === 'baixar' ? mensalidades.find((m) => m.id === acao.id) : undefined;
  const { account, selection } = useAuthContext();
  const [inicio, setInicio] = useState(hoje);
  const [competencia, setCompetencia] = useState(hoje.slice(0, 7));
  const [planoId, setPlanoId] = useState<number>();
  const [forma, setForma] = useState<Api['Baixa']['forma']>('pix');
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const {
    data: planos,
    isLoading,
    error: erroPlanos,
    mutate,
  } = useSWR(
    acao.tipo === 'assinatura'
      ? ['planos-assinatura', academia, account?.id, selection?.role]
      : null,
    () => pages<Api['Plano']>(academyPath(academia, '/planos?ativo=true'))
  );
  const plano = planos?.find((p) => p.id === planoId);
  const resumo = contrato ?? plano;
  const incompleto =
    (acao.tipo === 'assinatura' && (!plano || erroPlanos || !inicio)) ||
    (acao.tipo === 'gerar' && !competenciaValida(competencia)) ||
    (acao.tipo === 'estornar' && !motivo.trim());
  const confirmar = async () => {
    if (trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      switch (acao.tipo) {
        case 'assinatura':
          if (!plano || !/^\d{4}-\d{2}-\d{2}$/.test(inicio))
            throw new Error('Selecione o plano e a data de início.');
          await criarAssinatura(academia, { alunoId: aluno, planoId: plano.id, inicio });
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
    <Dialog
      open
      onClose={(_, motivoFechar) => {
        if (!ocupado && motivoFechar !== 'backdropClick') fechar();
      }}
      maxWidth="xs"
      fullWidth
      sx={{
        '& .MuiDialog-paper': { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: 1 } },
      }}
    >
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
              <Autocomplete
                options={planos ?? []}
                loading={isLoading}
                loadingText="Buscando planos…"
                noOptionsText="Nenhum plano ativo encontrado"
                value={plano ?? null}
                getOptionLabel={(p) => p.nome}
                getOptionKey={(p) => p.id}
                isOptionEqualToValue={(a, b) => a.id === b.id}
                onChange={(_, p) => setPlanoId(p?.id)}
                renderOption={({ key, ...props }, p) => (
                  <li key={key} {...props}>
                    <Box sx={{ overflowWrap: 'anywhere' }}>
                      <Typography variant="subtitle2">{p.nome}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {moeda(p.valorCentavos)}/mês · {duracaoEmMeses(p.duracaoMeses)}
                      </Typography>
                    </Box>
                  </li>
                )}
                renderInput={(params) => (
                  <TextField {...params} required label="Plano" placeholder="Buscar plano" />
                )}
              />
              <CampoData
                required
                label="Início"
                value={inicio}
                onChange={(valor) => setInicio(valor)}
              />
            </>
          )}
          {(resumo || parcela) && (
            <Box
              sx={{
                p: 2,
                bgcolor: 'background.neutral',
                borderRadius: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              {resumo && (
                <>
                  <Typography variant="subtitle2">{resumo.nome}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {moeda(resumo.valorCentavos)}/mês · {duracaoEmMeses(resumo.duracaoMeses)}
                  </Typography>
                </>
              )}
              {parcela && (
                <>
                  <Typography variant="subtitle1">{moeda(parcela.valorCentavos)}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Competência {formatarCompetencia(parcela.competencia)} · Venc.{' '}
                    {formatarDataCivil(parcela.vencimento)}
                  </Typography>
                </>
              )}
            </Box>
          )}
          {acao.tipo === 'gerar' && (
            <CampoData
              tipo="mes"
              label="Competência"
              value={competencia}
              onChange={(valor) => setCompetencia(valor)}
              required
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
            <Alert severity="warning">
              As cobranças já emitidas continuam válidas. O encerramento impede novas competências a
              partir do mês seguinte.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color={acao.tipo === 'cancelar' || acao.tipo === 'estornar' ? 'error' : 'primary'}
          disabled={ocupado || !!incompleto}
          onClick={confirmar}
        >
          {confirmarAcao[acao.tipo]}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
