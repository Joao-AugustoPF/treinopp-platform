'use client';

import type { Api, Page } from 'src/lib/treinopp';

import useSWR from 'swr';
import Link from 'next/link';
import { useState } from 'react';
import { useDebounce } from 'minimal-shared/hooks';

import {
  Card,
  Stack,
  Alert,
  Button,
  MenuItem,
  TextField,
  Typography,
  CardContent,
  ListItemButton,
  TablePagination,
  CircularProgress,
} from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';
import { useAcademiaAtual } from 'src/features/academias/gestao-dados';
import { metricasFisicas } from 'src/features/treinadores/treinadores-regras';

import { useAuthContext } from 'src/auth/hooks';

import {
  chaveRegistro,
  compararHistorico,
  consultaHistorico,
  consultaAlunosHistorico,
  acessoHistoricoConfirmado,
} from './comparacao';

type Registro = Api['HistoricoRegistro'];
type Aluno = Api['HistoricoAluno'];

function dataVisivel(data: string, fuso: string) {
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'long',
    timeStyle: 'short',
    timeZone: fuso,
  }).format(new Date(data));
}

function nomeMetrica(tipo: string) {
  const nomes: Record<string, readonly [string, string]> = metricasFisicas;
  return nomes[tipo]?.[0] ?? tipo;
}

function numero(valor: number | null, unidade: string) {
  if (valor === null) return 'Não registrado';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(valor) + ' ' + unidade;
}

function Pontos({ registro }: { registro: Registro }) {
  if (!registro.pontos.length)
    return <Typography color="text.secondary">Nenhuma região registrada.</Typography>;
  return (
    <Stack spacing={0.5}>
      {registro.pontos.map((p, i) => (
        <Typography key={i} variant="body2">
          {[p.local, p.lado, p.sensacao, p.intensidade, p.momento].filter(Boolean).join(' · ')}
        </Typography>
      ))}
    </Stack>
  );
}

function DetalhesRegistro({ registro: r }: { registro: Registro }) {
  return (
    <details>
      <summary>Detalhes do registro</summary>
      <Stack spacing={0.5} sx={{ pt: 1 }}>
        {r.tipo === 'avaliacao' ? (
          r.metricas.length ? (
            r.metricas.map((m) => (
              <Typography key={m.tipo + ':' + m.unidade} variant="body2">
                {nomeMetrica(m.tipo)} · {numero(m.valor, m.unidade)}
              </Typography>
            ))
          ) : (
            <Typography color="text.secondary">Nenhuma medida registrada.</Typography>
          )
        ) : (
          <>
            {r.respostas.map((v) => (
              <Typography key={v.campo} variant="body2">
                {v.campo} · {v.resposta}
              </Typography>
            ))}
            <Pontos registro={r} />
          </>
        )}
      </Stack>
    </details>
  );
}

function Comparacao({
  registros,
  fuso,
  limpar,
}: {
  registros: Registro[];
  fuso: string;
  limpar: () => void;
}) {
  const comparacao = compararHistorico(registros[0], registros[1]);
  const { antes, depois, metricas, respostas } = comparacao;
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
          >
            <Typography variant="h6">Comparação</Typography>
            <Button onClick={limpar}>Limpar seleção</Button>
          </Stack>
          <Typography variant="body2">
            Antes · {dataVisivel(antes.data, fuso)} | Depois · {dataVisivel(depois.data, fuso)}
          </Typography>
          {antes.tipo === 'avaliacao' ? (
            metricas.length ? (
              metricas.map((m) => (
                <Stack key={m.tipo + ':' + m.unidade} spacing={0.25}>
                  <Typography variant="subtitle2">{nomeMetrica(m.tipo)}</Typography>
                  <Typography variant="body2">
                    {numero(m.antes, m.unidade)} → {numero(m.depois, m.unidade)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Variação ·{' '}
                    {m.variacao === null ? 'Sem duas medidas' : numero(m.variacao, m.unidade)}
                  </Typography>
                </Stack>
              ))
            ) : (
              <Typography color="text.secondary">Nenhuma medida registrada.</Typography>
            )
          ) : (
            <>
              <details>
                <summary>Comparar respostas</summary>
                <Stack spacing={0.5} sx={{ pt: 1 }}>
                  {respostas.length ? (
                    respostas.map((r) => (
                      <Typography key={r.campo} variant="body2">
                        {r.campo} · {r.antes ?? 'Não registrado'} → {r.depois ?? 'Não registrado'}
                      </Typography>
                    ))
                  ) : (
                    <Typography color="text.secondary">Nenhuma resposta registrada.</Typography>
                  )}
                </Stack>
              </details>
              <Typography variant="subtitle2">Regiões e sensações antes</Typography>
              <Pontos registro={antes} />
              <Typography variant="subtitle2">Regiões e sensações depois</Typography>
              <Pontos registro={depois} />
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

export function HistoricoCentral({ alunoId }: { alunoId?: number }) {
  const { account, selection } = useAuthContext();
  if (!account || !selection) return <Alert severity="info">Selecione uma academia.</Alert>;
  return (
    <HistoricoConteudo
      key={[account.id, selection.academyId, selection.role, alunoId ?? ''].join(':')}
      alunoId={alunoId}
    />
  );
}

function HistoricoConteudo({ alunoId }: { alunoId?: number }) {
  const { account, selection } = useAuthContext();
  const academia = selection?.academyId;
  const { data: dadosAcademia, error: erroAcademia } = useAcademiaAtual();
  const [aluno, setAluno] = useState<Aluno | null>(
    alunoId && Number.isSafeInteger(alunoId) && alunoId > 0 ? { id: alunoId, nome: '' } : null
  );
  const [trocando, setTrocando] = useState(!aluno);
  const [busca, setBusca] = useState('');
  const buscaRemota = useDebounce(busca, 350);
  const [paginaAlunos, setPaginaAlunos] = useState(0);
  const [pagina, setPagina] = useState(0);
  const [tipo, setTipo] = useState('');
  const [selecionados, setSelecionados] = useState<Registro[]>([]);
  const escopo = [account?.id, academia, selection?.role];
  const consultaAlunos = consultaAlunosHistorico(paginaAlunos, buscaRemota);
  const alunos = useSWR(
    academia && trocando ? ['historico-alunos', ...escopo, consultaAlunos] : null,
    () =>
      request<Api['HistoricoAlunosPagina']>(
        academyPath(academia!, '/historico/alunos') + '?' + consultaAlunos
      )
  );
  const consulta = consultaHistorico(pagina, 10, tipo);
  const historico = useSWR(
    academia && aluno && !trocando ? ['historico-registros', ...escopo, aluno.id, consulta] : null,
    () =>
      request<Page<Registro>>(
        academyPath(academia!, '/alunos/' + aluno!.id + '/historico') + '?' + consulta
      )
  );
  const acessoConfirmado = acessoHistoricoConfirmado(historico, trocando);
  const nomeAluno = useSWR(
    academia && aluno && !aluno.nome && acessoConfirmado
      ? ['historico-nome', ...escopo, aluno.id]
      : null,
    () => request<Api['Aluno']>(academyPath(academia!, '/alunos/' + aluno!.id))
  );
  const fuso = dadosAcademia?.fuso ?? 'UTC';
  const escolher = (a: Aluno) => {
    setAluno(a);
    setTrocando(false);
    setPagina(0);
    setSelecionados([]);
  };
  const marcar = (r: Registro) => {
    const chave = chaveRegistro(r);
    setSelecionados((atuais) => {
      if (atuais.some((v) => chaveRegistro(v) === chave))
        return atuais.filter((v) => chaveRegistro(v) !== chave);
      if (atuais.length === 2 || (atuais.length && atuais[0].tipo !== r.tipo)) return atuais;
      return [...atuais, r];
    });
  };
  return (
    <Stack spacing={3}>
      {trocando && (
        <Card>
          <CardContent>
            <Stack spacing={2}>
              <Typography variant="h6">Selecionar aluno</Typography>
              {aluno && <Button onClick={() => setTrocando(false)}>Cancelar troca</Button>}
              <TextField
                label="Pesquisar aluno"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value.slice(0, 160));
                  setPaginaAlunos(0);
                }}
              />
              {alunos.isLoading && <CircularProgress size={24} />}
              {alunos.error && (
                <Alert
                  severity="error"
                  action={<Button onClick={() => void alunos.mutate()}>Tentar novamente</Button>}
                >
                  {errorMessage(alunos.error)}
                </Alert>
              )}
              {!alunos.error && alunos.data?.total === 0 && (
                <Typography>Nenhum aluno encontrado.</Typography>
              )}
              {!alunos.error &&
                alunos.data?.items.map((a) => (
                  <ListItemButton
                    key={a.id}
                    selected={a.id === aluno?.id}
                    onClick={() => escolher(a)}
                  >
                    {a.nome}
                  </ListItemButton>
                ))}
              {!!alunos.data?.total && !alunos.error && (
                <TablePagination
                  component="div"
                  count={alunos.data.total}
                  page={paginaAlunos}
                  rowsPerPage={10}
                  rowsPerPageOptions={[10]}
                  onPageChange={(_, p) => setPaginaAlunos(p)}
                />
              )}
              {aluno && <Typography variant="subtitle2">Selecionado · {aluno.nome}</Typography>}
            </Stack>
          </CardContent>
        </Card>
      )}
      {aluno && !trocando && (
        <>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
          >
            <Typography variant="h6">
              Histórico ·{' '}
              {aluno.nome || (acessoConfirmado ? nomeAluno.data?.nome : '') || 'Aluno selecionado'}
            </Typography>
            <Button
              onClick={() => {
                setTrocando(true);
                setBusca('');
                setPaginaAlunos(0);
              }}
            >
              Trocar aluno
            </Button>
          </Stack>
          {selecionados.length === 2 && acessoConfirmado && (
            <Comparacao registros={selecionados} fuso={fuso} limpar={() => setSelecionados([])} />
          )}
          <Card>
            <CardContent>
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  sx={{ gap: 1, justifyContent: 'space-between', flexWrap: 'wrap' }}
                >
                  <Typography variant="subtitle1">Registros</Typography>
                  {['OWNER', 'TRAINER'].includes(selection?.role ?? '') && (
                    <Button component={Link} href={'/aluno/' + aluno.id + '?tab=triagem'}>
                      Abrir triagem
                    </Button>
                  )}
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Fuso · {fuso}
                  {erroAcademia ? ' (fuso da academia indisponível)' : ''}
                </Typography>
                <TextField
                  select
                  label="Tipo de registro"
                  value={tipo}
                  onChange={(e) => {
                    setTipo(e.target.value);
                    setPagina(0);
                    setSelecionados([]);
                  }}
                >
                  <MenuItem value="">Todos</MenuItem>
                  <MenuItem value="avaliacao">Avaliações físicas</MenuItem>
                  <MenuItem value="triagem">Triagens</MenuItem>
                </TextField>
                <Typography variant="body2">
                  Selecione dois registros do mesmo tipo para comparar.
                </Typography>
                {historico.isValidating && <CircularProgress size={24} />}
                {historico.error && (
                  <Alert
                    severity="error"
                    action={
                      <Button onClick={() => void historico.mutate()}>Tentar novamente</Button>
                    }
                  >
                    {errorMessage(historico.error)}
                  </Alert>
                )}
                {acessoConfirmado && historico.data?.total === 0 && (
                  <Typography>Nenhum registro disponível.</Typography>
                )}
                {acessoConfirmado &&
                  historico.data?.items.map((r) => {
                    const marcado = selecionados.some((v) => chaveRegistro(v) === chaveRegistro(r));
                    const bloqueado =
                      !marcado &&
                      (selecionados.length === 2 ||
                        (!!selecionados.length && selecionados[0].tipo !== r.tipo));
                    return (
                      <Stack
                        key={chaveRegistro(r)}
                        spacing={1}
                        sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}
                      >
                        <Typography variant="subtitle2">
                          {r.tipo === 'avaliacao' ? 'Avaliação física' : 'Triagem'} ·{' '}
                          {dataVisivel(r.data, fuso)}
                        </Typography>
                        <DetalhesRegistro registro={r} />
                        <Button
                          sx={{ alignSelf: 'flex-start' }}
                          variant={marcado ? 'contained' : 'outlined'}
                          disabled={bloqueado}
                          aria-pressed={marcado}
                          onClick={() => marcar(r)}
                        >
                          {marcado ? 'Selecionado' : 'Comparar'}
                        </Button>
                      </Stack>
                    );
                  })}
                {!!historico.data?.total && acessoConfirmado && (
                  <TablePagination
                    component="div"
                    count={historico.data.total}
                    page={pagina}
                    rowsPerPage={10}
                    rowsPerPageOptions={[10]}
                    onPageChange={(_, p) => setPagina(p)}
                  />
                )}
                {selecionados.length === 1 && (
                  <Button onClick={() => setSelecionados([])}>Limpar seleção</Button>
                )}
              </Stack>
            </CardContent>
          </Card>
        </>
      )}
    </Stack>
  );
}
