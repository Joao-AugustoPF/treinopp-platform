'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  useTheme,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
  useMediaQuery,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { CatalogoExercicios } from './catalogo';
import { SugestaoTreino } from './sugestao-treino';
import { corresponde } from './equipamentos/regras';
import { useAcaoTreino, useEquipamentosTreino, useCatalogoEquipamentos } from './dados';
import {
  prescricaoApi,
  podeEditarExercicio,
  type ItemFormulario,
  formularioPrescricao,
} from './regras';

export function PrescricaoForm({
  origem,
  individual,
  treinoId,
  onClose,
}: {
  origem?: Api['DetalheModeloTreino'] | Api['Treino'];
  treinoId?: number;
  individual?: {
    alunoId: number;
    versao: number;
    nome: string;
    inicial: ReturnType<typeof formularioPrescricao>;
  };
  onClose: () => void;
}) {
  const theme = useTheme();
  const celular = useMediaQuery(theme.breakpoints.down('sm'));
  const [form, setForm] = useState(() => individual?.inicial ?? formularioPrescricao(origem));
  const [selecionar, setSelecionar] = useState(false);
  const [erro, setErro] = useState('');
  const acao = useAcaoTreino();
  const equipamentos = useEquipamentosTreino();
  const catalogo = useCatalogoEquipamentos();
  const porModelo = new Map(catalogo.data?.items.map((m) => [m.modelo, m]));
  const porId = new Map(equipamentos.data?.map((eq) => [String(eq.id), eq]));
  const realizadas = origem && 'seriesRealizadas' in origem ? origem.seriesRealizadas : [];
  const modeloId = origem && !treinoId ? origem.id : undefined;
  function alterarItem(id: number, campo: keyof ItemFormulario, valor: string) {
    setForm((f) => ({
      ...f,
      exercicios: f.exercicios.map((e) => (e.exercicioId === id ? { ...e, [campo]: valor } : e)),
    }));
  }
  function adicionar(e: Api['Exercicio']) {
    setForm((f) =>
      f.exercicios.some((item) => item.exercicioId === e.id)
        ? f
        : {
            ...f,
            exercicios: [
              ...f.exercicios,
              {
                exercicioId: e.id,
                nome: e.nome,
                series: '3',
                repeticoes: '10',
                carga: '0',
                descanso: '60',
                orientacoes: '',
                equipamento: '',
              },
            ],
          }
    );
    setSelecionar(false);
  }
  async function salvar() {
    setErro('');
    let body: ReturnType<typeof prescricaoApi>;
    try {
      body = prescricaoApi(form);
      if (
        realizadas.some(
          (s) =>
            !body.exercicios.some((e) => e.exercicioId === s.exercicioId && e.series >= s.serie)
        )
      ) {
        setErro('Preserve os exercícios e as séries já registradas.');
        return;
      }
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Prescrição inválida.');
      return;
    }
    const caminho = individual
      ? '/alunos/' + individual.alunoId + '/treino-individual'
      : treinoId
        ? '/treinos/' + treinoId
        : modeloId
          ? '/modelos-treino/' + modeloId
          : '/modelos-treino';
    try {
      await acao.executar(caminho, {
        method: treinoId || modeloId ? 'PUT' : 'POST',
        body: individual ? { modelo: body, versao: individual.versao, revisado: true } : body,
      });
      onClose();
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog
      open
      fullWidth
      fullScreen={celular}
      maxWidth="md"
      onClose={acao.ocupado ? undefined : onClose}
    >
      <DialogTitle>
        {individual
          ? 'Revisar treino · ' + individual.nome
          : treinoId
            ? 'Editar prescrição do aluno'
            : modeloId
              ? 'Editar modelo'
              : 'Novo modelo de treino'}
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {!individual && (
            <SugestaoTreino
              alunoId={origem && 'alunoId' in origem ? origem.alunoId : undefined}
              aplicar={setForm}
            />
          )}
          {(erro || acao.erro) && <Alert severity="error">{erro || acao.erro}</Alert>}
          {treinoId && (
            <Alert severity="info">
              Esta edição afeta somente o treino do aluno. Séries registradas são preservadas.
            </Alert>
          )}
          <Typography variant="subtitle1">Dados gerais</Typography>
          <TextField
            label="Nome"
            value={form.nome}

            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            slotProps={{ htmlInput: { maxLength: 160 } }}
          />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              fullWidth
              label="Tipo"
              value={form.tipo}

              onChange={(e) => setForm({ ...form, tipo: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 80 } }}
            />
            <TextField
              label="Frequência semanal"
              type="number"
              value={form.frequencia}

              onChange={(e) => setForm({ ...form, frequencia: e.target.value })}
              slotProps={{ htmlInput: { min: 0, max: 7, step: 1 } }}
            />
          </Stack>
          <TextField
            label="Orientações gerais"
            multiline
            value={form.orientacoes}

            onChange={(e) => setForm({ ...form, orientacoes: e.target.value })}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
          />
          <Typography variant="h6">Exercícios</Typography>
          {equipamentos.error && (
            <Alert
              severity="warning"
              action={
                <Button
                  onClick={() => {
                    void equipamentos.atualizar();
                  }}
                >
                  Tentar novamente
                </Button>
              }
            >
              Não foi possível carregar os equipamentos.
            </Alert>
          )}
          {form.exercicios.map((e, i) => (
            <Card key={e.exercicioId} variant="outlined" sx={{ p: 2 }}>
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                  }}
                >
                  <Typography variant="subtitle1">
                    {i + 1}. {e.nome}
                  </Typography>
                  <Button
                    color="error"
                    disabled={!podeEditarExercicio(e.exercicioId, 0, realizadas)}
                    onClick={() =>
                      setForm({
                        ...form,
                        exercicios: form.exercicios.filter((x) => x.exercicioId !== e.exercicioId),
                      })
                    }
                  >
                    Remover
                  </Button>
                </Stack>
                <Stack
                  direction={{ xs: 'column', sm: 'row' }}
                  sx={{ gap: 1, '& > *': { minWidth: 0 } }}
                >
                  {(
                    [
                      ['series', 'Séries', 1, 100],
                      ['repeticoes', 'Repetições', 1, 1000],
                      ['descanso', 'Descanso (s)', 0, 3600],
                    ] as const
                  ).map(([campo, label, min, max]) => (
                    <TextField
                      key={campo}
                      fullWidth
                      label={label}
                      type="number"
                      value={e[campo]}

                      onChange={(ev) => alterarItem(e.exercicioId, campo, ev.target.value)}
                      slotProps={{ htmlInput: { min, max, step: 1 } }}
                    />
                  ))}
                  <TextField
                    fullWidth
                    label="Carga (kg)"
                    value={e.carga}

                    onChange={(ev) => alterarItem(e.exercicioId, 'carga', ev.target.value)}
                    slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                  />
                </Stack>
                <Autocomplete
                  options={[...porId.keys()]}
                  value={e.equipamento || null}
                  getOptionLabel={(v) =>
                    porId.get(v)?.nome ?? 'Equipamento #' + v + ' (indisponível)'
                  }
                  filterOptions={(ids, { inputValue }) =>
                    ids.filter((id) => {
                      const eq = porId.get(id);
                      return eq && corresponde(inputValue, eq.nome, porModelo.get(eq.modelo ?? ''));
                    })
                  }
                  onChange={(_, v) => alterarItem(e.exercicioId, 'equipamento', v ?? '')}
                  loading={equipamentos.isLoading}
                  loadingText="Carregando equipamentos…"
                  clearText="Desvincular equipamento"
                  openText="Ver equipamentos"
                  closeText="Fechar"
                  noOptionsText="Nenhum equipamento encontrado"
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label="Equipamento da academia"
                      placeholder="Sem equipamento vinculado"
                    />
                  )}
                />
                <TextField
                  label="Orientações do exercício"
                  multiline
                  value={e.orientacoes}

                  onChange={(ev) => alterarItem(e.exercicioId, 'orientacoes', ev.target.value)}
                  slotProps={{ htmlInput: { maxLength: 4000 } }}
                />
              </Stack>
            </Card>
          ))}
          <Button
            variant="outlined"
            disabled={form.exercicios.length >= 100}
            onClick={() => setSelecionar(true)}
          >
            Adicionar exercício
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, flexWrap: 'wrap' }}>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
          disabled={acao.ocupado}
          onClick={() => {
            void salvar();
          }}
        >
          {individual ? 'Aprovar e salvar treino' : 'Salvar prescrição'}
        </Button>
      </DialogActions>
      {selecionar && (
        <Dialog open fullWidth maxWidth="lg" onClose={() => setSelecionar(false)}>
          <DialogTitle>Selecionar exercício</DialogTitle>
          <DialogContent>
            <CatalogoExercicios
              selecionar={adicionar}
              usados={form.exercicios.map((e) => e.exercicioId)}
            />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setSelecionar(false)}>Fechar</Button>
          </DialogActions>
        </Dialog>
      )}
    </Dialog>
  );
}
