'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  LinearProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { RoleBasedGuard } from 'src/auth/guard';

import { IconeTreino } from './visual/icone';
import { EstadoConsulta } from './componentes';
import { PrescricaoForm } from './prescricao-form';
import { botaoPrincipal } from './visual/controles';
import { DuracaoAssistente } from './duracao-assistente';
import { Sequencia, ResumoTreino } from './prescricao/sequencia';
import { cargaEmKg, dataTreino, podeConcluir, cargaEmGramas } from './regras';
import { useAcaoTreino, useFusoTreino, useDadosTreino, useRecursoTreino } from './dados';

export function TreinoDetalheView({ id }: { id: string }) {
  const { papel, academia, conta } = useDadosTreino();
  return (
    <RoleBasedGuard currentRole={papel ?? ''} acceptRoles={['OWNER', 'TRAINER', 'USER']} hasContent>
      <Detalhe key={JSON.stringify([conta, academia, papel, id])} id={id} />
    </RoleBasedGuard>
  );
}

function Detalhe({ id }: { id: string }) {
  const { papel, treinadorId } = useDadosTreino();
  const fuso = useFusoTreino();
  const valido = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const consulta = useRecursoTreino<Api['Treino']>(valido ? '/treinos/' + id : null);
  const treino = consulta.data;
  const total = treino?.exercicios.reduce((n, e) => n + e.series, 0) ?? 0;
  const feitas = treino?.seriesRealizadas.length ?? 0;
  const aluno = useRecursoTreino<Api['Aluno']>(
    (papel === 'OWNER' || papel === 'TRAINER') && treino ? '/alunos/' + treino.alunoId : null
  );
  const podeEditar =
    papel === 'OWNER' ||
    (papel === 'TRAINER' && !!treinadorId && aluno.data?.treinadorId === treinadorId);
  const cadastro = podeEditar && !aluno.error ? aluno.data : undefined;
  const retorno = cadastro
    ? paths.treino.list + '?aba=alunos&alunoId=' + cadastro.id
    : paths.treino.list;
  const [editar, setEditar] = useState(false);
  const [serie, setSerie] = useState<{ exercicio: Api['ExercicioTreino']; numero: number } | null>(
    null
  );
  const acao = useAcaoTreino();
  async function concluir() {
    try {
      await acao.executar('/treinos/' + id + '/conclusao', { method: 'POST' });
    } catch {
      /* O erro permanece na página. */
    }
  }
  if (!valido)
    return (
      <DashboardContent>
        <Alert severity="error">Identificador de treino inválido.</Alert>
      </DashboardContent>
    );
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading={treino?.nome ?? 'Detalhe do treino'}
        backHref={retorno}
        activeLast={!!cadastro}
        links={[
          { name: 'Treinos', href: paths.treino.list },
          cadastro ? { name: cadastro.nome, href: retorno } : { name: 'Detalhe' },
        ]}
        sx={{ mb: 2, overflowWrap: 'anywhere' }}
      />
      <EstadoConsulta
        carregando={consulta.isLoading}
        erro={consulta.error}
        atualizar={() => {
          void consulta.atualizar();
        }}
        vazio={!treino}
      >
        {treino && (
          <Stack spacing={2} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            <Card variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, boxShadow: 'none' }}>
              <Stack spacing={2}>
                <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Label color={treino.status === 'concluido' ? 'success' : 'primary'}>
                    {
                      {
                        pendente: 'Pendente',
                        em_andamento: 'Em andamento',
                        concluido: 'Concluído',
                      }[treino.status]
                    }
                  </Label>
                  <Typography variant="caption" color="text.secondary">
                    Criado em {dataTreino(treino.criadoEm, fuso)}
                  </Typography>
                  {podeEditar && treino.status !== 'concluido' && <DuracaoAssistente id={id} />}
                  {podeEditar && treino.status !== 'concluido' && (
                    <Button
                      variant="outlined"
                      sx={{ ml: 'auto' }}
                      startIcon={<IconeTreino nome="editar" />}
                      onClick={() => setEditar(true)}
                    >
                      Editar treino
                    </Button>
                  )}
                </Stack>
                <ResumoTreino treino={treino} />
                <Stack direction="row" sx={{ gap: 2, alignItems: 'center' }}>
                  <LinearProgress
                    variant="determinate"
                    aria-label="Séries registradas"
                    value={total ? Math.min(100, (feitas * 100) / total) : 0}
                    sx={{ flex: 1, height: 8, borderRadius: 4 }}
                  />
                  <Typography variant="subtitle2">
                    {feitas} de {total} séries
                  </Typography>
                </Stack>
              </Stack>
            </Card>
            <Sequencia
              itens={treino.exercicios}
              acao={(e) => {
                const registros = treino.seriesRealizadas.filter(
                  (s) => s.exercicioId === e.exercicioId
                );
                const proxima = Array.from({ length: e.series }, (_, i) => i + 1).find(
                  (n) => !registros.some((s) => s.serie === n)
                );
                return (
                  <Stack
                    direction="row"
                    sx={{
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      pl: { xs: 1.5, sm: 5.25 },
                      pr: 1.5,
                      pb: 1.5,
                      gap: 1,
                      flexWrap: 'wrap',
                    }}
                  >
                    <Typography
                      variant="caption"
                      color={proxima ? 'text.secondary' : 'success.main'}
                    >
                      {registros.length} de {e.series} séries
                    </Typography>
                    {proxima && treino.status !== 'concluido' && (
                      <Button
                        variant="soft"
                        color="primary"
                        aria-label={'Registrar série ' + proxima + ' de ' + e.nome}
                        onClick={() => setSerie({ exercicio: e, numero: proxima })}
                      >
                        Registrar série {proxima}
                      </Button>
                    )}
                  </Stack>
                );
              }}
              historico={(e) => {
                const registros = treino.seriesRealizadas.filter(
                  (s) => s.exercicioId === e.exercicioId
                );
                return registros.length ? (
                  <Stack spacing={0.5} sx={{ py: 1 }}>
                    <Typography variant="subtitle2">Séries registradas</Typography>
                    {registros.map((s) => (
                      <Typography variant="body2" key={s.serie}>
                        Série {s.serie} · {s.repeticoes} repetições ·{' '}
                        {cargaEmKg(s.pesoGramas).replace('.', ',')} kg ·{' '}
                        {dataTreino(s.realizadaEm, fuso)}
                      </Typography>
                    ))}
                  </Stack>
                ) : null;
              }}
            />
            {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
            {treino.status !== 'concluido' && (
              <Button
                variant="contained"
                sx={{ ...botaoPrincipal, alignSelf: { sm: 'flex-end' } }}
                disabled={acao.ocupado || !podeConcluir(treino.exercicios, treino.seriesRealizadas)}
                onClick={() => {
                  void concluir();
                }}
              >
                Concluir treino
              </Button>
            )}
            {editar && (
              <PrescricaoForm
                origem={treino}
                treinoId={treino.id}
                onClose={() => setEditar(false)}
              />
            )}
            {serie && (
              <RegistrarSerie
                treinoId={treino.id}
                exercicio={serie.exercicio}
                numero={serie.numero}
                onClose={() => setSerie(null)}
              />
            )}
          </Stack>
        )}
      </EstadoConsulta>
    </DashboardContent>
  );
}

function RegistrarSerie({
  treinoId,
  exercicio,
  numero,
  onClose,
}: {
  treinoId: number;
  exercicio: Api['ExercicioTreino'];
  numero: number;
  onClose: () => void;
}) {
  const [repeticoes, setRepeticoes] = useState(String(exercicio.repeticoes));
  const [carga, setCarga] = useState(cargaEmKg(exercicio.pesoGramas));
  const [erro, setErro] = useState('');
  const acao = useAcaoTreino();
  async function registrar() {
    let pesoGramas: number;
    try {
      pesoGramas = cargaEmGramas(carga);
      if (!/^\d+$/.test(repeticoes) || Number(repeticoes) < 1 || Number(repeticoes) > 1000)
        throw new Error('Informe de 1 a 1.000 repetições.');
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Valores inválidos.');
      return;
    }
    setErro('');
    try {
      await acao.executar('/treinos/' + treinoId + '/series', {
        method: 'POST',
        body: {
          exercicioId: exercicio.exercicioId,
          serie: numero,
          repeticoes: Number(repeticoes),
          pesoGramas,
        },
      });
      onClose();
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog open fullWidth maxWidth="xs" onClose={acao.ocupado ? undefined : onClose}>
      <DialogTitle sx={{ overflowWrap: 'anywhere' }}>
        {exercicio.nome}
        <Typography
          component="span"
          variant="body2"
          color="text.secondary"
          sx={{ display: 'block' }}
        >
          Série {numero} de {exercicio.series}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {(erro || acao.erro) && <Alert severity="error">{erro || acao.erro}</Alert>}
          <TextField
            label="Repetições realizadas"
            type="number"
            value={repeticoes}

            onChange={(e) => setRepeticoes(e.target.value)}
            slotProps={{ htmlInput: { min: 1, max: 1000, step: 1 } }}
          />
          <TextField
            label="Carga realizada (kg)"
            value={carga}

            onChange={(e) => setCarga(e.target.value)}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={acao.ocupado} onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          sx={botaoPrincipal}
          disabled={acao.ocupado}
          onClick={() => {
            void registrar();
          }}
        >
          Registrar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
