'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  useTheme,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  useMediaQuery,
  DialogActions,
  DialogContent,
  DialogContentText,
} from '@mui/material';

import { useAcaoTreino } from './dados';
import { IconeTreino } from './visual/icone';
import { SugestaoTreino } from './sugestao-treino';
import { SeletorExercicios } from './prescricao/seletor';
import { ExercicioEditavel } from './prescricao/exercicio';
import { linkCatalogo, botaoPrincipal } from './visual/controles';
import {
  ErroExercicio,
  prescricaoApi,
  moverExercicio,
  frequenciaSemanal,
  incluirExercicios,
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

  const [inicial] = useState(() => individual?.inicial ?? formularioPrescricao(origem));
  const [form, setForm] = useState(inicial);
  const [selecionar, setSelecionar] = useState(false);
  const [notas, setNotas] = useState(!!form.orientacoes);
  const [aberto, setAberto] = useState<number>();
  const [remover, setRemover] = useState<ItemFormulario>();
  const [descartar, setDescartar] = useState(false);
  const [erro, setErro] = useState('');
  const [invalido, setInvalido] = useState<number>();
  const lista = useRef<HTMLOListElement>(null);
  const campoNome = useRef<HTMLInputElement>(null);
  const acao = useAcaoTreino();
  const realizadas = origem && 'seriesRealizadas' in origem ? origem.seriesRealizadas : [];
  const modeloId = origem && !treinoId ? origem.id : undefined;
  const total = form.exercicios.length;
  const acaoSalvar = individual
    ? 'Aprovar treino'
    : treinoId || modeloId
      ? 'Salvar alterações'
      : 'Criar modelo';

  function fechar() {
    if (acao.ocupado) return;
    if (JSON.stringify(form) !== JSON.stringify(inicial)) setDescartar(true);
    else onClose();
  }

  function alterar(mudanca: Partial<typeof form>) {
    setErro('');
    setInvalido(undefined);
    acao.setErro('');
    setForm((f) => ({ ...f, ...mudanca }));
  }

  function mostrarItem(indice: number) {
    requestAnimationFrame(() => {
      lista.current?.children[indice]?.scrollIntoView({ block: 'nearest' });
    });
  }

  function adicionar(selecao: Api['Exercicio'][]) {
    const exercicios = incluirExercicios(form.exercicios, selecao);
    if (exercicios.length > 100) return;
    alterar({ exercicios });
    setAberto(exercicios[total]?.exercicioId);
    setSelecionar(false);
    mostrarItem(total);
  }

  async function salvar() {
    setErro('');
    setInvalido(undefined);
    if (!form.nome.trim()) {
      campoNome.current?.focus();
      setErro('Informe o nome do treino.');
      return;
    }
    let body: ReturnType<typeof prescricaoApi>;
    try {
      body = prescricaoApi(form);
      const protegido = form.exercicios.find(
        (e) => !podeEditarExercicio(e.exercicioId, Number(e.series), realizadas)
      );
      if (protegido) throw new ErroExercicio(protegido, 'Preserve as séries já registradas.');
      if (realizadas.some((s) => !body.exercicios.some((e) => e.exercicioId === s.exercicioId))) {
        setErro('Preserve os exercícios com séries registradas.');
        return;
      }
    } catch (e) {
      if (e instanceof ErroExercicio) {
        setAberto(e.exercicioId);
        setInvalido(e.exercicioId);
        mostrarItem(form.exercicios.findIndex((x) => x.exercicioId === e.exercicioId));
      }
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

  const adicionarBotao = (
    <Button
      onClick={() => setSelecionar(true)}
      disabled={total >= 100}
      sx={{ ...linkCatalogo, minHeight: 40, px: 1 }}
      startIcon={<IconeTreino nome="adicionar" />}
    >
      Adicionar exercícios
    </Button>
  );
  return (
    <Dialog open fullWidth fullScreen={celular} maxWidth="md" onClose={fechar}>
      <DialogTitle
        sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 3 }, py: 2 }}
      >
        <Box component="span" sx={{ flex: 1, overflowWrap: 'anywhere' }}>
          {individual
            ? 'Revisar treino · ' + individual.nome
            : treinoId
              ? 'Editar treino do aluno'
              : modeloId
                ? 'Editar modelo'
                : 'Novo modelo'}
        </Box>
        <IconButton aria-label="Fechar" onClick={fechar} disabled={acao.ocupado}>
          <IconeTreino nome="fechar" width={22} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: { xs: 2.5, sm: 3 } }}>
        <Box
          component="fieldset"
          disabled={acao.ocupado}
          sx={{ p: 0, m: 0, border: 0, minWidth: 0 }}
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: {
                xs: 'minmax(0,1fr)',
                sm: 'minmax(0,1fr) 200px',
                md: 'minmax(0,1.45fr) minmax(0,1fr) 195px',
              },
              gap: 2,
            }}
          >
            <TextField
              inputRef={campoNome}
              required
              label={treinoId || individual ? 'Nome do treino' : 'Nome do modelo'}
              value={form.nome}
              error={!!erro && !form.nome.trim()}
              onChange={(e) => alterar({ nome: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 160 } }}
              sx={{ gridColumn: { sm: '1 / -1', md: 'auto' } }}
            />
            <TextField
              label="Tipo"
              placeholder="Ex. Musculação"
              value={form.tipo}
              onChange={(e) => alterar({ tipo: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 80 } }}
            />
            <TextField
              select
              label="Frequência semanal"
              value={form.frequencia}
              onChange={(e) => alterar({ frequencia: e.target.value })}
            >
              {Array.from({ length: 8 }, (_, n) => (
                <MenuItem value={String(n)} key={n}>
                  {n ? frequenciaSemanal(n) : 'Livre'}
                </MenuItem>
              ))}
            </TextField>
          </Box>
          {notas || form.orientacoes ? (
            <TextField
              fullWidth
              sx={{ mt: 2 }}
              multiline
              maxRows={5}
              label="Orientações gerais"
              value={form.orientacoes}
              onChange={(e) => alterar({ orientacoes: e.target.value })}
              slotProps={{ htmlInput: { maxLength: 4000 } }}
            />
          ) : (
            <Button
              startIcon={<IconeTreino nome="adicionar" />}
              onClick={() => setNotas(true)}
              sx={{ mt: 1, color: 'text.secondary' }}
            >
              Orientações gerais
            </Button>
          )}
          {treinoId && (
            <Typography variant="caption" component="p" sx={{ mt: 1 }} color="text.secondary">
              Alterações só para este aluno.
            </Typography>
          )}
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
              mt: 2.5,
              mb: 1.5,
              pt: 2,
              borderTop: 1,
              borderColor: 'divider',
            }}
          >
            <Typography variant="subtitle1" sx={{ mr: 'auto' }}>
              Exercícios{total ? ' (' + total + ')' : ''}
            </Typography>
            {!individual && (
              <SugestaoTreino
                alunoId={origem && 'alunoId' in origem ? origem.alunoId : undefined}
                aplicar={(novo) => {
                  alterar(novo);
                  setNotas(!!novo.orientacoes);
                  setAberto(undefined);
                }}
              />
            )}
            {!!total && adicionarBotao}
          </Stack>
          {!total && (
            <Box
              sx={{
                display: 'grid',
                placeItems: 'center',
                minHeight: 112,
                border: '1px dashed',
                borderColor: 'divider',
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
              }}
            >
              {adicionarBotao}
            </Box>
          )}
          <Stack component="ol" ref={lista} spacing={1} sx={{ p: 0, m: 0, listStyle: 'none' }}>
            {form.exercicios.map((item, i) => (
              <ExercicioEditavel
                key={item.exercicioId}
                item={item}
                numero={i + 1}
                total={total}
                aberto={aberto === item.exercicioId}
                erro={invalido === item.exercicioId}
                alternar={() =>
                  setAberto(aberto === item.exercicioId ? undefined : item.exercicioId)
                }
                protegido={!podeEditarExercicio(item.exercicioId, 0, realizadas)}
                remover={() => setRemover(item)}
                mover={(direcao) => {
                  alterar({ exercicios: moverExercicio(form.exercicios, i, direcao) });
                  mostrarItem(i + direcao);
                }}
                alterar={(campo, valor) =>
                  alterar({
                    exercicios: form.exercicios.map((e) =>
                      e === item ? { ...e, [campo]: valor } : e
                    ),
                  })
                }
              />
            ))}
          </Stack>
          {total > 3 && <Box sx={{ textAlign: 'center', mt: 1.5 }}>{adicionarBotao}</Box>}
        </Box>
      </DialogContent>
      {(erro || acao.erro) && (
        <Alert severity="error" sx={{ mx: 2, mt: 1.5, overflowWrap: 'anywhere' }}>
          {erro || acao.erro}
        </Alert>
      )}
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, flexWrap: 'wrap' }}>
        <Button onClick={fechar} disabled={acao.ocupado}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          sx={botaoPrincipal}
          loading={acao.ocupado}
          onClick={() => void salvar()}
        >
          {acaoSalvar}
        </Button>
      </DialogActions>
      {selecionar && (
        <SeletorExercicios
          usados={form.exercicios.map((e) => e.exercicioId)}
          adicionar={adicionar}
          cancelar={() => setSelecionar(false)}
        />
      )}
      <Dialog
        open={!!remover || descartar}
        maxWidth="xs"
        onClose={() => {
          setRemover(undefined);
          setDescartar(false);
        }}
      >
        <DialogTitle>{remover ? 'Remover exercício?' : 'Descartar alterações?'}</DialogTitle>
        <DialogContent>
          <DialogContentText sx={{ overflowWrap: 'anywhere' }}>
            {remover ? remover.nome : 'As alterações ainda não foram salvas.'}
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          <Button
            onClick={() => {
              setRemover(undefined);
              setDescartar(false);
            }}
          >
            {remover ? 'Manter' : 'Continuar editando'}
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => {
              if (descartar) {
                onClose();
                return;
              }
              alterar({ exercicios: form.exercicios.filter((x) => x !== remover) });
              setRemover(undefined);
              setAberto(undefined);
            }}
          >
            {remover ? 'Remover' : 'Descartar'}
          </Button>
        </DialogActions>
      </Dialog>
    </Dialog>
  );
}
