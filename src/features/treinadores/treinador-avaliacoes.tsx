'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDebounce } from 'minimal-shared/hooks';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  TextField,
  CardHeader,
  Typography,
  CardContent,
  DialogTitle,
  Autocomplete,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { horarioLocal } from 'src/lib/horarios';
import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { EstadoDados } from './treinador-ui';
import { ProgressoClinico } from './progresso-clinico';
import { AgendamentoAvaliacao } from './avaliacao/sections/avaliacao-form';
import {
  useAcaoTreinadores,
  useFusoTreinadores,
  useDadosTreinadores,
  useEscopoTreinadores,
  caminhoAlunoTreinador,
  usePaginasTreinadores,
} from './treinadores-dados';
import {
  erroTreinadores,
  horarioEmPortugues,
  podeConsultarClinica,
  consultaAlunosTreinador,
  consultaAvaliacoesTreinador,
  identificadorTreinadorValido,
} from './treinadores-regras';

type Aluno = Api['Aluno'];
type Avaliacao = Api['Avaliacao'];

function SeletorAluno({
  treinadorId,
  aluno,
  selecionar,
}: {
  treinadorId: number;
  aluno: Aluno | null;
  selecionar: (a: Aluno | null) => void;
}) {
  const { papel, treinadorId: vinculo } = useEscopoTreinadores();
  const [busca, setBusca] = useState('');
  const buscaRemota = useDebounce(busca, 400);
  const [pagina, setPagina] = useState(0);
  const permitido =
    papel === 'OWNER' || papel === 'SUPPORT' || (papel === 'TRAINER' && vinculo === treinadorId);
  const params = consultaAlunosTreinador(
    pagina,
    buscaRemota,
    papel === 'TRAINER' ? treinadorId : undefined
  );
  const { data, error, isLoading, mutate } = useDadosTreinadores<Api['PaginaAluno']>(
    permitido ? '/alunos?' + params : null
  );
  const itens = [...(data?.items ?? [])];
  if (aluno && !itens.some((a) => a.id === aluno.id)) itens.unshift(aluno);
  if (!permitido)
    return <Alert severity="warning">Acesso negado aos alunos deste treinador.</Alert>;
  return (
    <Stack spacing={1}>
      <Autocomplete<Aluno>
        options={itens}
        value={aluno}
        loading={isLoading}
        filterOptions={(opcoes) => opcoes}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        getOptionLabel={(a) => a.nome + ' · Cadastro ' + a.id}
        onInputChange={(_, valor, motivo) => {
          if (motivo === 'input' || motivo === 'clear') {
            setBusca(valor);
            setPagina(0);
          }
        }}
        onChange={(_, valor) => selecionar(valor)}
        renderInput={(paramsInput) => <TextField {...paramsInput} label="Buscar aluno pelo nome" />}
      />
      <EstadoDados error={error} retry={() => void mutate()} />
      {data && (pagina > 0 || data.total > 20) && (
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Button disabled={!pagina} onClick={() => setPagina((p) => p - 1)}>
            Anterior
          </Button>
          <Typography variant="caption">Página {pagina + 1}</Typography>
          <Button
            disabled={(pagina + 1) * 20 >= data.total}
            onClick={() => setPagina((p) => p + 1)}
          >
            Próxima
          </Button>
        </Stack>
      )}
    </Stack>
  );
}

function CancelarAvaliacao({ avaliacao, fechar }: { avaliacao: Avaliacao; fechar: () => void }) {
  const acao = useAcaoTreinadores();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const cancelar = async () => {
    setSalvando(true);
    try {
      await acao('/avaliacoes/' + avaliacao.id, 'DELETE');
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog open onClose={salvando ? undefined : fechar}>
      <DialogTitle>Cancelar avaliação</DialogTitle>
      <DialogContent>
        <Typography>Confirma o cancelamento desta avaliação?</Typography>
        {erro && <Alert severity="error">{erro}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={fechar} disabled={salvando}>
          Voltar
        </Button>
        <Button variant="contained" color="error" onClick={cancelar} disabled={salvando}>
          Cancelar avaliação
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function HistoricoAluno({
  treinadorId,
  aluno,
  fuso,
}: {
  treinadorId: number;
  aluno: Aluno;
  fuso: string;
}) {
  const { papel, treinadorId: vinculo } = useEscopoTreinadores();
  const [pagina, setPagina] = useState(0);
  const [agendar, setAgendar] = useState(false);
  const [cancelar, setCancelar] = useState<Avaliacao | null>(null);
  const { data, error, isLoading, mutate } = useDadosTreinadores<Api['PaginaAvaliacao']>(
    caminhoAlunoTreinador(aluno.id) +
      '/avaliacoes?' +
      consultaAvaliacoesTreinador(treinadorId, pagina)
  );
  const avaliacoes = data?.items ?? [];
  return (
    <Stack spacing={3}>
      <Card>
        <CardHeader
          title={'Histórico de ' + aluno.nome}
          sx={{
            flexWrap: 'wrap',
            gap: 1.5,
            '& .MuiCardHeader-content': { minWidth: 0, overflowWrap: 'anywhere' },
            '& .MuiCardHeader-action': { m: 0 },
          }}
          action={
            <Button
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="solar:add-linear" />}
              disabled={aluno.status !== 'ativo'}
              onClick={() => setAgendar(true)}
            >
              Nova avaliação
            </Button>
          }
        />
        <CardContent>
          <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
          {!error && data && (
            <>
              {!avaliacoes.length && (
                <Typography variant="body2" color="text.secondary">
                  Nenhuma avaliação encontrada.
                </Typography>
              )}
              {avaliacoes.map((a) => {
                const inicio = horarioLocal(a.inicio, fuso);
                const fim = horarioLocal(a.fim, fuso);
                const encerrada = Date.parse(a.fim) <= Date.now();
                return (
                  <Stack
                    key={a.id}
                    direction={{ xs: 'column', md: 'row' }}
                    sx={{
                      py: 2,
                      gap: 1.5,
                      borderBottom: 1,
                      borderColor: 'divider',
                      alignItems: { md: 'center' },
                      justifyContent: 'space-between',
                    }}
                  >
                    <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Stack
                        direction="row"
                        sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
                      >
                        <Typography variant="subtitle1">
                          {horarioEmPortugues(inicio)} –{' '}
                          {inicio.slice(0, 10) === fim.slice(0, 10)
                            ? fim.slice(11)
                            : horarioEmPortugues(fim)}
                        </Typography>
                        <Label color={a.canceladaEm ? 'error' : encerrada ? 'default' : 'info'}>
                          {a.canceladaEm ? 'Cancelada' : encerrada ? 'Encerrada' : 'Agendada'}
                        </Label>
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {a.local}
                      </Typography>
                    </Stack>
                    {!a.canceladaEm && !encerrada && (
                      <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
                        <Button
                          color="primary"
                          variant="soft"
                          startIcon={<Iconify icon="solar:calendar-bold-duotone" />}
                          component={Link}
                          href={
                            '/treinador/' +
                            treinadorId +
                            '/avaliacoes/' +
                            a.id +
                            '/edit?alunoId=' +
                            aluno.id
                          }
                        >
                          Reagendar
                        </Button>
                        <Button color="error" onClick={() => setCancelar(a)}>
                          Cancelar
                        </Button>
                      </Stack>
                    )}
                  </Stack>
                );
              })}
              {(pagina > 0 || data.total > 10) && (
                <Stack direction="row" sx={{ alignItems: 'center' }}>
                  <Button disabled={!pagina} onClick={() => setPagina((p) => p - 1)}>
                    Anterior
                  </Button>
                  <Typography variant="caption">Página {pagina + 1}</Typography>
                  <Button
                    disabled={(pagina + 1) * 10 >= data.total}
                    onClick={() => setPagina((p) => p + 1)}
                  >
                    Próxima
                  </Button>
                </Stack>
              )}
            </>
          )}
        </CardContent>
      </Card>
      {podeConsultarClinica(papel, vinculo, aluno) && vinculo === treinadorId && (
        <ProgressoClinico alunoId={aluno.id} fuso={fuso} />
      )}
      {agendar && (
        <AgendamentoAvaliacao
          treinadorId={treinadorId}
          alunoId={aluno.id}
          fuso={fuso}
          fechar={() => setAgendar(false)}
        />
      )}
      {cancelar && <CancelarAvaliacao avaliacao={cancelar} fechar={() => setCancelar(null)} />}
    </Stack>
  );
}

function ConteudoAvaliacoes({ id, fuso }: { id: number; fuso: string }) {
  const { papel } = useEscopoTreinadores();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Avaliações"
        backHref={'/treinador/' + id}
        links={
          papel === 'TRAINER'
            ? [{ name: 'Meu perfil', href: '/treinador/' + id }, { name: 'Avaliações' }]
            : [
                { name: 'Treinadores', href: '/treinador/list' },
                { name: 'Treinador', href: '/treinador/' + id },
                { name: 'Avaliações' },
              ]
        }
      />
      <Card sx={{ mb: 3, mt: 3 }}>
        <CardHeader title="Selecionar aluno" subheader={'Fuso da academia · ' + fuso} />
        <CardContent>
          <SeletorAluno treinadorId={id} aluno={aluno} selecionar={setAluno} />
        </CardContent>
      </Card>
      {aluno && <HistoricoAluno key={aluno.id} treinadorId={id} aluno={aluno} fuso={fuso} />}
    </DashboardContent>
  );
}

export function TreinadorAvaliacoes({ id }: { id: string }) {
  const { papel, treinadorId, conta, academia } = useEscopoTreinadores();
  const { data, error, isLoading, mutate } = useFusoTreinadores();
  if (!identificadorTreinadorValido(id)) return <Alert severity="error">Treinador inválido.</Alert>;
  if (
    !['OWNER', 'SUPPORT'].includes(papel ?? '') &&
    !(papel === 'TRAINER' && String(treinadorId) === id)
  )
    return <Alert severity="warning">Acesso negado às avaliações.</Alert>;
  if (!data) return <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />;
  return (
    <ConteudoAvaliacoes
      key={JSON.stringify([conta, academia, papel, id])}
      id={Number(id)}
      fuso={data.fuso}
    />
  );
}

function EdicaoSelecionada({
  id,
  avaliacaoId,
  aluno,
  fuso,
}: {
  id: number;
  avaliacaoId: number;
  aluno: Aluno;
  fuso: string;
}) {
  const router = useRouter();
  const { papel, treinadorId } = useEscopoTreinadores();
  const pode =
    papel === 'OWNER' ||
    papel === 'SUPPORT' ||
    (papel === 'TRAINER' && treinadorId === id && aluno.treinadorId === id);
  const { data, error, isLoading, mutate } = usePaginasTreinadores<Avaliacao>(
    pode ? caminhoAlunoTreinador(aluno.id) + '/avaliacoes?' + consultaAvaliacoesTreinador(id) : null
  );
  const avaliacao = data?.find((a) => a.id === avaliacaoId && a.treinadorId === id);
  const [aberto, setAberto] = useState(false);
  const voltar = () => router.push('/treinador/' + id + '/avaliacoes');
  if (!pode) return <Alert severity="warning">Acesso negado ao aluno.</Alert>;
  return (
    <>
      <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
      {!error &&
        data &&
        (avaliacao ? (
          <Stack sx={{ gap: 2, alignItems: 'flex-start', overflowWrap: 'anywhere' }}>
            <Typography variant="h6">{aluno.nome}</Typography>
            <Stack sx={{ gap: 0.5 }}>
              <Typography>Local · {avaliacao.local}</Typography>
              <Typography>
                Início · {horarioEmPortugues(horarioLocal(avaliacao.inicio, fuso))}
              </Typography>
              <Typography>Fim · {horarioEmPortugues(horarioLocal(avaliacao.fim, fuso))}</Typography>
            </Stack>
            <Button
              variant="contained"
              onClick={() => setAberto(true)}
              disabled={!!avaliacao.canceladaEm || Date.parse(avaliacao.fim) <= Date.now()}
            >
              Reagendar
            </Button>
            {aberto && (
              <AgendamentoAvaliacao
                treinadorId={id}
                alunoId={aluno.id}
                fuso={fuso}
                avaliacao={avaliacao}
                fechar={() => {
                  setAberto(false);
                  voltar();
                }}
              />
            )}
          </Stack>
        ) : (
          <Alert severity="warning">Avaliação não encontrada para este aluno e treinador.</Alert>
        ))}
      <Button sx={{ mt: 2 }} onClick={voltar}>
        Voltar às avaliações
      </Button>
    </>
  );
}

function EdicaoComAluno({
  id,
  avaliacaoId,
  alunoId,
  fuso,
}: {
  id: number;
  avaliacaoId: number;
  alunoId: number;
  fuso: string;
}) {
  const { data, error, isLoading, mutate } = useDadosTreinadores<Aluno>(
    caminhoAlunoTreinador(alunoId)
  );
  return (
    <>
      <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
      {!error && data && (
        <EdicaoSelecionada id={id} avaliacaoId={avaliacaoId} aluno={data} fuso={fuso} />
      )}
    </>
  );
}

export function AvaliacaoEdicao(props: { id: string; avaliacaoId: string; alunoId?: string }) {
  const { conta, academia, papel } = useEscopoTreinadores();
  return (
    <EdicaoAvaliacao
      key={JSON.stringify([conta, academia, papel, props.id, props.avaliacaoId, props.alunoId])}
      {...props}
    />
  );
}

function EdicaoAvaliacao({
  id,
  avaliacaoId,
  alunoId,
}: {
  id: string;
  avaliacaoId: string;
  alunoId?: string;
}) {
  const { papel, treinadorId } = useEscopoTreinadores();
  const { data, error, isLoading, mutate } = useFusoTreinadores();
  const [aluno, setAluno] = useState<Aluno | null>(null);
  const idsValidos = [id, avaliacaoId].every((v) => identificadorTreinadorValido(v));
  if (!idsValidos) return <Alert severity="error">Avaliação inválida.</Alert>;
  if (
    !['OWNER', 'SUPPORT'].includes(papel ?? '') &&
    !(papel === 'TRAINER' && String(treinadorId) === id)
  )
    return <Alert severity="warning">Acesso negado às avaliações.</Alert>;
  const alunoValido = alunoId && identificadorTreinadorValido(alunoId);
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Reagendar avaliação"
        backHref={'/treinador/' + id + '/avaliacoes'}
        links={[
          { name: 'Avaliações', href: '/treinador/' + id + '/avaliacoes' },
          { name: avaliacaoId },
        ]}
      />
      {!data ? (
        <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
      ) : (
        <Card sx={{ overflowWrap: 'anywhere' }}>
          <CardContent>
            {alunoValido ? (
              <EdicaoComAluno
                id={Number(id)}
                avaliacaoId={Number(avaliacaoId)}
                alunoId={Number(alunoId)}
                fuso={data.fuso}
              />
            ) : aluno ? (
              <EdicaoSelecionada
                id={Number(id)}
                avaliacaoId={Number(avaliacaoId)}
                aluno={aluno}
                fuso={data.fuso}
              />
            ) : (
              <SeletorAluno treinadorId={Number(id)} aluno={aluno} selecionar={setAluno} />
            )}
          </CardContent>
        </Card>
      )}
    </DashboardContent>
  );
}
