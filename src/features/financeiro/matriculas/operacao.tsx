import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  Divider,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { request, academyPath } from 'src/lib/treinopp';
import { moeda } from 'src/features/caixa/caixa-regras';
import { formatarDataCivil } from 'src/features/gym-plans/financeiro-regras';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { acoes } from './regras';
import { Destino } from './destino';
import { mensagemFinanceira } from '../erros';

import type { Regras, AcaoMatricula } from './regras';

type Pedido = Api['PedidoMatricula'];
type Previsao = Api['PrevisaoMatricula'];

const texto = {
  trancar: 'Suspende o acesso e novas cobranças até a reativação. A data final não muda.',
  congelar: 'Pausa o acesso e as novas cobranças. Os dias parados serão somados ao contrato.',
  reativar: 'Libera o acesso hoje e retoma o calendário de cobranças.',
  transferir: 'Transfere hoje o período restante. As cobranças emitidas ficam na origem.',
  trocar: 'O novo valor vale para as próximas mensalidades ainda não emitidas.',
};

const sucesso = {
  trancar: 'Matrícula trancada.',
  congelar: 'Matrícula congelada.',
  reativar: 'Matrícula reativada.',
  transferir: 'Transferência concluída.',
  trocar: 'Plano atualizado.',
};

export function OperacaoMatricula({
  acao,
  atual,
  unidades,
  aluno,
  academia,
  regras,
  fechar,
  atualizar,
}: {
  acao: AcaoMatricula;
  atual: Api['Assinatura'];
  unidades: Api['Vinculo'][];
  aluno: number;
  academia: string;
  regras: Regras;
  fechar: () => void;
  atualizar: () => Promise<void>;
}) {
  const [pedido, editar] = useState<Pedido>({
    acao,
    ...(acao === 'transferir' && !regras.transferirAluno ? { academiaId: 0 } : {}),
  });
  const [prev, revisar] = useState<Previsao>();
  const [erro, avisar] = useState('');
  const [busy, carregar] = useState(false);
  const trava = useRef(false);
  const caminho = academyPath(academia, '/assinaturas/' + atual.id + '/movimentos');
  const necessario =
    (acao === 'congelar' && !pedido.retorno) ||
    (acao === 'trocar' && !pedido.planoId) ||
    (acao === 'transferir' && !(pedido.alunoId || (pedido.academiaId && pedido.planoId))) ||
    (regras.exigirMotivo && !pedido.motivo?.trim());
  const enviar = async () => {
    if (trava.current || necessario) return;
    trava.current = true;
    carregar(true);
    avisar('');
    try {
      if (!prev) {
        revisar(await request<Previsao>(caminho + '/previsao', { method: 'POST', body: pedido }));
      } else {
        await request<Api['Identificador']>(caminho, {
          method: 'POST',
          body: { ...pedido, revisao: prev.revisao },
        });
        toast.success(sucesso[acao], { id: 'matricula' });
        await atualizar();
        fechar();
      }
    } catch (e) {
      avisar(mensagemFinanceira(e));
    } finally {
      trava.current = false;
      carregar(false);
    }
  };
  const opcao = acoes[acao];
  return (
    <Dialog
      open
      fullWidth
      maxWidth="xs"
      aria-labelledby="titulo-movimento"
      onClose={(_, reason) => {
        if (reason !== 'backdropClick' && !busy) fechar();
      }}
      sx={{
        '& .MuiDialog-paper': { m: { xs: 1.5, sm: 4 }, width: { xs: 'calc(100% - 24px)', sm: 1 } },
      }}
    >
      <DialogTitle id="titulo-movimento" sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            display: 'grid',
            placeItems: 'center',
            width: 42,
            height: 42,
            borderRadius: 1.5,
            color: 'primary.main',
            bgcolor: 'action.selected',
          }}
        >
          <Iconify width={24} icon={opcao.icone} />
        </Box>
        {prev ? 'Revisar alteração' : opcao.nome + (acao === 'trocar' ? '' : ' matrícula')}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 0.5 }}>
          {!prev && (
            <Box
              sx={{
                p: 2,
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
                overflowWrap: 'anywhere',
              }}
            >
              <Typography variant="subtitle2">{atual.nome}</Typography>
              <Typography variant="body2" color="text.secondary">
                {moeda(atual.valorCentavos)}/mês · Até {formatarDataCivil(atual.fim)}
              </Typography>
            </Box>
          )}
          {!prev && <Typography variant="body2">{texto[acao]}</Typography>}
          {prev && <Resumo prev={prev} pedido={pedido} atual={atual} />}
          <Stack spacing={2} sx={{ display: prev ? 'none' : 'flex' }} inert={busy}>
            {acao === 'congelar' && (
              <CampoData
                required
                label="Retorno do aluno"
                value={pedido.retorno ?? ''}
                onChange={(retorno) => editar({ ...pedido, retorno })}
                helperText={
                  regras.maximoDias
                    ? 'De ' + regras.minimoDias + ' a ' + regras.maximoDias + ' dias.'
                    : 'Mínimo de ' +
                      regras.minimoDias +
                      (regras.minimoDias === 1 ? ' dia.' : ' dias.')
                }
              />
            )}
            {(acao === 'trocar' || acao === 'transferir') && (
              <Destino {...{ pedido, editar, atual, aluno, unidades, regras }} />
            )}
            <TextField
              multiline
              minRows={2}
              label={regras.exigirMotivo ? 'Motivo' : 'Motivo (opcional)'}
              required={regras.exigirMotivo}
              slotProps={{ htmlInput: { maxLength: 300 } }}
              value={pedido.motivo ?? ''}
              onChange={(e) => editar({ ...pedido, motivo: e.target.value })}
            />
          </Stack>
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', rowGap: 1 }}>
        <Button
          color="inherit"
          variant="outlined"
          disabled={busy}
          onClick={() => {
            if (!prev) fechar();
            else {
              avisar('');
              revisar(undefined);
            }
          }}
        >
          {prev ? 'Voltar' : 'Cancelar'}
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={busy || !!necessario}
          onClick={enviar}
        >
          {prev ? 'Confirmar alteração' : 'Revisar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function Resumo({
  prev,
  pedido,
  atual,
}: {
  prev: Previsao;
  pedido: Pedido;
  atual: Api['Assinatura'];
}) {
  const info = [
    ['Válido a partir de', formatarDataCivil(prev.dia)],
    ['Fim da matrícula', formatarDataCivil(prev.fim), formatarDataCivil(atual.fim)],
    ['Valor mensal', moeda(prev.valorCentavos), moeda(atual.valorCentavos)],
    [
      'Próximo vencimento',
      prev.proximoVencimento
        ? formatarDataCivil(prev.proximoVencimento)
        : pedido.acao === 'trancar'
          ? 'Suspenso'
          : 'Sem nova parcela',
    ],
  ];
  return (
    <Stack spacing={1.5} aria-live="polite">
      <Box
        sx={{ p: 2, bgcolor: 'background.neutral', borderRadius: 1.5, overflowWrap: 'anywhere' }}
      >
        <Typography variant="caption" color="text.secondary">
          {atual.nome}
        </Typography>
        <Typography variant="subtitle1">
          {prev.detalhe}
          {pedido.retorno && ' em ' + formatarDataCivil(pedido.retorno)}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {texto[pedido.acao]}
        </Typography>
      </Box>
      {info.map(([nome, v, anterior]) => (
        <Stack
          direction="row"
          key={nome}
          sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
        >
          <Typography variant="body2" color="text.secondary">
            {nome}
          </Typography>
          <Typography variant="subtitle2" sx={{ ml: 'auto' }}>
            {anterior && anterior !== v && (
              <Box component="span" sx={{ fontWeight: 400, color: 'text.secondary' }}>
                {anterior} →{' '}
              </Box>
            )}
            {v}
          </Typography>
        </Stack>
      ))}
      <Divider />
      {prev.emitidas > 0 && (
        <Typography variant="caption">
          {prev.emitidas === 1
            ? '1 mensalidade emitida será mantida.'
            : prev.emitidas + ' mensalidades emitidas serão mantidas.'}
        </Typography>
      )}
      {!!pedido.motivo?.trim() && (
        <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
          <Box component="span" sx={{ color: 'text.secondary' }}>
            Motivo ·{' '}
          </Box>
          {pedido.motivo}
        </Typography>
      )}
    </Stack>
  );
}
