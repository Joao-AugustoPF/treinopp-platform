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
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { EstadoDados } from '../../treinador-ui';
import { caminhoTreinador, useAcaoTreinadores, useDadosTreinadores } from '../../treinadores-dados';
import {
  horaDeMinuto,
  minutoDeHora,
  erroTreinadores,
  validarDisponibilidade,
} from '../../treinadores-regras';

const dias = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
];
type Horario = Api['HorarioSemanal'];
type Linha = {
  dia: string;
  inicio: string;
  fim: string;
  duracao: string;
  intervalo: string;
  local: string;
};

function linhaHorario(h: Horario): Linha {
  return {
    dia: String(h.diaSemana),
    inicio: horaDeMinuto(h.inicioMinuto),
    fim: horaDeMinuto(h.fimMinuto),
    duracao: String(h.duracaoMinutos),
    intervalo: String(h.intervaloMinutos),
    local: h.local,
  };
}

function horarioLinha(l: Linha): Horario {
  if (!l.duracao.trim() || !l.intervalo.trim()) throw new Error('Informe duração e intervalo.');
  return {
    diaSemana: Number(l.dia),
    inicioMinuto: minutoDeHora(l.inicio),
    fimMinuto: minutoDeHora(l.fim),
    duracaoMinutos: Number(l.duracao),
    intervaloMinutos: Number(l.intervalo),
    local: l.local.trim(),
  };
}

export function EditorDisponibilidade({
  id,
  fechar,
  podeEditar,
}: {
  id: string;
  fechar: () => void;
  podeEditar: boolean;
}) {
  const caminho = caminhoTreinador(id);
  const { data, error, isLoading, mutate } = useDadosTreinadores<Api['DisponibilidadeTreinador']>(
    caminho + '/disponibilidade'
  );
  return (
    <Dialog open onClose={fechar} fullWidth maxWidth="md">
      <DialogTitle>Disponibilidade semanal</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
        {data && (
          <LinhasDisponibilidade
            key={JSON.stringify(data)}
            id={id}
            dados={data}
            fechar={fechar}
            podeEditar={podeEditar}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LinhasDisponibilidade({
  id,
  dados,
  fechar,
  podeEditar,
}: {
  id: string;
  dados: Api['DisponibilidadeTreinador'];
  fechar: () => void;
  podeEditar: boolean;
}) {
  const [linhas, setLinhas] = useState(() => dados.horarios.map(linhaHorario));
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const acao = useAcaoTreinadores();
  const alterar = (i: number, campo: keyof Linha, valor: string) =>
    setLinhas((prev) => prev.map((l, index) => (index === i ? { ...l, [campo]: valor } : l)));
  const salvar = async () => {
    setErro('');
    try {
      const horarios = linhas.map(horarioLinha);
      const falha = validarDisponibilidade(horarios);
      if (falha) {
        setErro(falha);
        return;
      }
      setSalvando(true);
      await acao(caminhoTreinador(id) + '/disponibilidade', 'PUT', { horarios });
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <>
      <Stack spacing={2} sx={{ pt: 1 }}>
        <Typography color="text.secondary">Fuso da academia · {dados.fuso}</Typography>
        {erro && <Alert severity="error">{erro}</Alert>}
        {!linhas.length && <Typography>Nenhum período cadastrado.</Typography>}
        {linhas.map((linha, i) => (
          <Stack
            key={i}
            spacing={1.5}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}
          >
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="subtitle2">Período {i + 1}</Typography>
              {podeEditar && (
                <IconButton
                  aria-label={'Remover período ' + (i + 1)}
                  color="error"
                  onClick={() => setLinhas((p) => p.filter((_, n) => n !== i))}
                >
                  <Iconify icon="solar:trash-bin-trash-bold" />
                </IconButton>
              )}
            </Stack>
            <Stack
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2,minmax(0,1fr))',
                  sm: 'repeat(3,minmax(0,1fr))',
                },
                gap: 1.5,
              }}
            >
              <TextField
                select
                label="Dia"
                value={linha.dia}
                disabled={!podeEditar}
                onChange={(e) => alterar(i, 'dia', e.target.value)}
                sx={{ gridColumn: { xs: '1/-1', sm: 'auto' } }}
              >
                {dias.map((d, n) => (
                  <MenuItem key={d} value={String(n)}>
                    {d}
                  </MenuItem>
                ))}
              </TextField>
              <CampoData
                tipo="hora"
                label="Início"
                value={linha.inicio}
                disabled={!podeEditar}
                onChange={(valor) => alterar(i, 'inicio', valor)}
              />
              <CampoData
                tipo="hora"
                label="Fim"
                value={linha.fim === '24:00' ? '00:00' : linha.fim}
                helperText={linha.fim === '24:00' ? 'Meia-noite do dia seguinte' : undefined}
                disabled={!podeEditar}
                onChange={(valor) => alterar(i, 'fim', valor === '00:00' ? '24:00' : valor)}
              />
            </Stack>
            <Stack
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(2,minmax(0,1fr))',
                  sm: 'repeat(3,minmax(0,1fr))',
                },
                gap: 1.5,
              }}
            >
              <TextField
                type="number"
                label="Duração (min)"
                value={linha.duracao}
                disabled={!podeEditar}
                onChange={(e) => alterar(i, 'duracao', e.target.value)}
              />
              <TextField
                type="number"
                label="Intervalo (min)"
                value={linha.intervalo}
                disabled={!podeEditar}
                onChange={(e) => alterar(i, 'intervalo', e.target.value)}
              />
              <TextField
                label="Local"
                sx={{ gridColumn: { xs: '1/-1', sm: 'auto' } }}
                value={linha.local}
                disabled={!podeEditar}
                onChange={(e) => alterar(i, 'local', e.target.value)}
              />
            </Stack>
          </Stack>
        ))}
        {podeEditar && (
          <Button
            variant="soft"
            color="primary"
            startIcon={<Iconify icon="solar:add-linear" />}
            onClick={() =>
              setLinhas((p) => [
                ...p,
                {
                  dia: '1',
                  inicio: '08:00',
                  fim: '18:00',
                  duracao: '30',
                  intervalo: '0',
                  local: '',
                },
              ])
            }
          >
            Adicionar período
          </Button>
        )}
      </Stack>
      <DialogActions sx={{ px: 0, pb: 0 }}>
        <Button onClick={fechar}>Fechar</Button>
        {podeEditar && (
          <Button variant="contained" disabled={salvando} onClick={salvar}>
            Salvar
          </Button>
        )}
      </DialogActions>
    </>
  );
}
