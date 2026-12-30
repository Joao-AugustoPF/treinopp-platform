'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { horarioLocal } from 'src/lib/horarios';

import { CampoData } from 'src/components/campos-br/campo-data';

import { EstadoDados } from '../../treinador-ui';
import { validarPeriodo, erroTreinadores } from '../../treinadores-regras';
import {
  caminhoTreinador,
  useAcaoTreinadores,
  usePaginasTreinadores,
} from '../../treinadores-dados';

export function AgendamentoAvaliacao({
  treinadorId,
  alunoId,
  fuso,
  avaliacao,
  fechar,
}: {
  treinadorId: number;
  alunoId: number;
  fuso: string;
  avaliacao?: Api['Avaliacao'];
  fechar: () => void;
}) {
  const [data, setData] = useState(() =>
    horarioLocal(avaliacao?.inicio ?? new Date(), fuso).slice(0, 10)
  );
  const [escolha, setEscolha] = useState('');
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const acao = useAcaoTreinadores();
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(data);
  const {
    data: slots,
    error,
    isLoading,
    mutate,
  } = usePaginasTreinadores<Api['HorarioDisponivel']>(
    valido ? caminhoTreinador(treinadorId) + '/horarios-disponiveis?data=' + data : null
  );
  const slot = slots?.find((s) => s.inicio === escolha);
  const salvar = async () => {
    if (!slot || !validarPeriodo(slot.inicio, slot.fim)) {
      setErro('Selecione um horário disponível.');
      return;
    }
    setErro('');
    setSalvando(true);
    try {
      if (avaliacao) {
        await acao('/avaliacoes/' + avaliacao.id, 'PUT', { inicio: slot.inicio, fim: slot.fim });
      } else {
        await acao('/avaliacoes', 'POST', {
          treinadorId,
          alunoId,
          inicio: slot.inicio,
          fim: slot.fim,
          local: slot.local,
        });
      }
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
      setEscolha('');
      void mutate();
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={salvando ? undefined : fechar}>
      <DialogTitle>{avaliacao ? 'Reagendar avaliação' : 'Nova avaliação'}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography color="text.secondary">Fuso da academia · {fuso}</Typography>
          {erro && <Alert severity="error">{erro}</Alert>}
          <CampoData
            label="Data"
            value={data}
            onChange={(valor) => {
              setData(valor);
              setEscolha('');
            }}
          />
          <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
          {!isLoading && !error && slots?.length === 0 && (
            <Typography>Nenhum horário disponível nesta data.</Typography>
          )}
          {!!slots?.length && (
            <TextField
              select
              fullWidth
              label="Horário disponível"
              helperText={slot?.local || undefined}
              sx={{
                minWidth: 0,
                '& .MuiSelect-select': {
                  whiteSpace: 'normal',
                  overflowWrap: 'anywhere',
                  height: 'auto',
                },
              }}
              value={escolha}
              slotProps={{
                select: {
                  renderValue: () =>
                    slot
                      ? `${horarioLocal(slot.inicio, fuso).slice(11)} a ${horarioLocal(slot.fim, fuso).slice(11)}`
                      : '',
                },
                formHelperText: { sx: { whiteSpace: 'normal', overflowWrap: 'anywhere' } },
              }}
              onChange={(e) => setEscolha(e.target.value)}
            >
              <MenuItem value="">Selecione</MenuItem>
              {slots.map((s) => (
                <MenuItem
                  key={s.inicio}
                  value={s.inicio}
                  sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
                >
                  {horarioLocal(s.inicio, fuso).slice(11)} a {horarioLocal(s.fim, fuso).slice(11)} ·{' '}
                  {s.local}
                </MenuItem>
              ))}
            </TextField>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
        <Button onClick={fechar} disabled={salvando}>
          Cancelar
        </Button>
        <Button variant="contained" onClick={salvar} disabled={!slot || salvando}>
          Salvar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
