'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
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
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { RoleBasedGuard } from 'src/auth/guard';

import { FichaExercicio } from './catalogo';
import { PrescricaoForm } from './prescricao-form';
import { EstadoConsulta, CreditosMoveKit } from './componentes';
import { cargaEmKg, podeConcluir, cargaEmGramas } from './regras';
import { useAcaoTreino, useFusoTreino, useDadosTreino, useRecursoTreino } from './dados';

export function TreinoDetalheView({ id }: { id: string }) {
  const { papel, academia, conta } = useDadosTreino();
  return (
    <RoleBasedGuard currentRole={papel ?? ''} acceptRoles={['OWNER', 'TRAINER', 'USER']} hasContent>
      <Detalhe key={JSON.stringify([conta, academia, papel, id])} id={id} />
    </RoleBasedGuard>
  );
}

function dataTreino(valor: string, fuso: string | undefined) {
  if (!fuso || Number.isNaN(Date.parse(valor))) return valor;
  try {
    return new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short',
      timeStyle: 'short',
      timeZone: fuso,
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

function Detalhe({ id }: { id: string }) {
  const { papel, treinadorId } = useDadosTreino();
  const fuso = useFusoTreino();
  const valido = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const consulta = useRecursoTreino<Api['Treino']>(valido ? '/treinos/' + id : null);
  const treino = consulta.data;
  const aluno = useRecursoTreino<Api['Aluno']>(
    papel === 'TRAINER' && treino ? '/alunos/' + treino.alunoId : null
  );
  const podeEditar =
    papel === 'OWNER' ||
    (papel === 'TRAINER' && !!treinadorId && aluno.data?.treinadorId === treinadorId);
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
        backHref={paths.treino.list}
        links={[{ name: 'Treinos', href: paths.treino.list }, { name: 'Detalhe' }]}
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
            <Card sx={{ p: { xs: 2, md: 3 } }}>
              <Stack spacing={1.5}>
                <Stack
                  direction="row"

                  sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <Typography variant="h5">Prescrição</Typography>
                  <Label color={treino.status === 'concluido' ? 'success' : 'primary'}>
                    {treino.status.replace('_', ' ')}
                  </Label>
                </Stack>
                <Typography>
                  {treino.tipo || 'Sem tipo'} · {treino.frequenciaSemanal} por semana
                </Typography>
                <Typography variant="body2">
                  Criado em {dataTreino(treino.criadoEm, fuso)}
                </Typography>
                {treino.orientacoes && <Typography>{treino.orientacoes}</Typography>}
                {podeEditar && treino.status !== 'concluido' && (
                  <Button
                    variant="outlined"
                    sx={{ alignSelf: 'flex-start' }}
                    onClick={() => setEditar(true)}
                  >
                    Editar prescrição
                  </Button>
                )}
              </Stack>
            </Card>
            {treino.exercicios.map((e, index) => {
              const feitas = treino.seriesRealizadas.filter((s) => s.exercicioId === e.exercicioId);
              const proxima = Array.from({ length: e.series }, (_, i) => i + 1).find(
                (n) => !feitas.some((s) => s.serie === n)
              );
              return (
                <Card key={e.exercicioId} sx={{ p: { xs: 2, md: 3 } }}>
                  <Stack spacing={1.5}>
                    <Typography variant="h6">
                      {index + 1}. {e.nome}
                    </Typography>
                    <Typography>
                      {e.series} × {e.repeticoes} · {cargaEmKg(e.pesoGramas)} kg · descanso{' '}
                      {e.descansoSegundos} s
                    </Typography>
                    {e.orientacoes && (
                      <Typography variant="body2" color="text.secondary">
                        {e.orientacoes}
                      </Typography>
                    )}
                    {feitas.map((s) => (
                      <Typography variant="body2" key={s.serie} color="text.secondary">
                        Série {s.serie} · {s.repeticoes} repetições · {cargaEmKg(s.pesoGramas)} kg ·{' '}
                        {dataTreino(s.realizadaEm, fuso)}
                      </Typography>
                    ))}
                    {proxima && treino.status !== 'concluido' && (
                      <Button
                        sx={{ alignSelf: 'flex-start' }}
                        variant="outlined"
                        onClick={() => setSerie({ exercicio: e, numero: proxima })}
                      >
                        Registrar série {proxima}
                      </Button>
                    )}
                    <Box
                      component="details"
                      sx={{
                        borderTop: 1,
                        borderColor: 'divider',
                        pt: 1,
                        '& > summary': {
                          cursor: 'pointer',
                          typography: 'subtitle2',
                          py: 1,
                          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main' },
                        },
                      }}
                    >
                      <summary>Ficha completa de {e.nome}</summary>
                      <FichaExercicio exercicio={e} />
                    </Box>
                  </Stack>
                </Card>
              );
            })}
            {treino.exercicios.some((e) => e.movekit) && <CreditosMoveKit />}
            {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
            {treino.status !== 'concluido' && (
              <Button
                variant="contained"
                sx={{ alignSelf: 'flex-start' }}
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
    <Dialog open fullWidth maxWidth="sm" onClose={acao.ocupado ? undefined : onClose}>
      <DialogTitle>
        {exercicio.nome} · série {numero}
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
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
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
