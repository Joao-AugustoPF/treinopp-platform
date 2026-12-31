'use client';

import useSWR from 'swr';
import { useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import {
  Box,
  Card,
  Alert,
  Stack,
  Avatar,
  Button,
  Divider,
  TextField,
  CardHeader,
  Typography,
  CardContent,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';
import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { CampoData } from 'src/components/campos-br/campo-data';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import {
  diasValidos,
  mostrarData,
  alunoIdValido,
  descricaoDias,
  descricaoAlunos,
  mostrarAtividade,
  paginaAcompanhamento,
  caminhoAcompanhamento,
  estadoPaginaAcompanhamento,
} from './regras';

export function AcompanhamentoView() {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const params = useSearchParams();
  const router = useRouter();
  const aluno = alunoIdValido(params.get('alunoId'));
  const dias = diasValidos(params.get('dias') || '') ? Number(params.get('dias')) : 14;
  const page = paginaAcompanhamento(params.get('page'));
  const historicoPage = paginaAcompanhamento(params.get('historicoPage'));
  const origem = params.get('origem');
  const permitido =
    !!academia && !!selection && ['OWNER', 'SUPPORT', 'TRAINER'].includes(selection.role);
  const contexto = JSON.stringify([account?.id, academia, selection?.role]);
  const ir = (filtro: Parameters<typeof caminhoAcompanhamento>[0]) =>
    router.push(caminhoAcompanhamento(filtro));

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Acompanhamento de alunos"
        links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Acompanhamento' }]}
        sx={{ mb: { xs: 3, md: 5 } }}
      />
      {!permitido ? (
        <Alert severity="warning">Seu papel não permite acessar este acompanhamento.</Alert>
      ) : params.has('alunoId') && !aluno ? (
        <Alert
          severity="warning"
          action={<Button onClick={() => ir({ dias, page })}>Voltar</Button>}
        >
          Identificador de aluno inválido.
        </Alert>
      ) : aluno ? (
        <Historico
          key={contexto + ':' + aluno}
          academia={Number(academia)}
          aluno={aluno}
          origem={origem}
          proprietario={selection?.role === 'OWNER'}
          contexto={contexto}
          page={historicoPage}
          mudarPagina={(p) => ir({ dias, page, aluno, origem, historicoPage: p })}
          voltar={() =>
            router.push(
              origem === 'alunos' ? paths.aluno.list : caminhoAcompanhamento({ dias, page })
            )
          }
        />
      ) : (
        <Inativos
          key={contexto + ':' + dias}
          academia={Number(academia)}
          contexto={contexto}
          dias={dias}
          page={page}
          filtrar={(d) => ir({ dias: d, page: 0 })}
          mudarPagina={(p) => ir({ dias, page: p })}
          abrir={(id) => ir({ dias, page, aluno: String(id) })}
        />
      )}
    </DashboardContent>
  );
}

function Paginacao({
  page,
  total,
  mudar,
}: {
  page: number;
  total: number;
  mudar: (p: number) => void;
}) {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{ alignItems: 'center', justifyContent: 'flex-end', p: 2 }}
    >
      <Button disabled={!page} onClick={() => mudar(page - 1)}>
        Anterior
      </Button>
      <Typography variant="body2" color="text.secondary">
        Página {page + 1}
      </Typography>
      <Button disabled={(page + 1) * 20 >= total} onClick={() => mudar(page + 1)}>
        Próxima
      </Button>
    </Stack>
  );
}

function PaginaSemResultados({ voltar }: { voltar: () => void }) {
  return (
    <CardContent>
      <Alert severity="info" action={<Button onClick={voltar}>Voltar à primeira página</Button>}>
        Esta página está vazia. Volte à primeira página para consultar os resultados atuais.
      </Alert>
    </CardContent>
  );
}

function Dado({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2">{children}</Typography>
    </Stack>
  );
}

function useAcademia(contexto: string, academia: number) {
  return useSWR([contexto, academyPath(academia)], ([, path]: [string, string]) =>
    request<Api['Academia']>(path)
  );
}

function Inativos({
  academia,
  contexto,
  dias,
  page,
  filtrar,
  mudarPagina,
  abrir,
}: {
  academia: number;
  contexto: string;
  dias: number;
  page: number;
  filtrar: (dias: number) => void;
  mudarPagina: (page: number) => void;
  abrir: (id: number) => void;
}) {
  const [entrada, setEntrada] = useState(String(dias));
  const acad = useAcademia(contexto, academia);
  const { data, error, mutate, isLoading } = useSWR(
    [
      contexto,
      academyPath(
        academia,
        '/acompanhamento/inativos?dias=' + dias + '&page=' + page + '&pageSize=20'
      ),
    ],
    ([, path]: [string, string]) => request<Api['PaginaAcompanhamento']>(path)
  );
  const fuso = acad.data?.fuso;
  return (
    <Stack spacing={{ xs: 2, sm: 3 }}>
      <Card>
        <Stack spacing={1.5} sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="subtitle1">Filtrar por inatividade</Typography>
          <Typography variant="body2" color="text.secondary">
            Veja quem pode precisar de contato e consulte o histórico.
          </Typography>
          <Stack
            component="form"
            direction="row"
            spacing={1}
            sx={{ alignItems: 'flex-start', maxWidth: 420 }}
            onSubmit={(event) => {
              event.preventDefault();
              if (diasValidos(entrada)) filtrar(Number(entrada));
            }}
          >
            <TextField
              label="Dias sem atividade"
              type="number"
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              error={!diasValidos(entrada)}
              helperText={!diasValidos(entrada) ? 'Informe de 1 a 365 dias.' : undefined}
              sx={{ flex: 1, minWidth: 0 }}
              slotProps={{ htmlInput: { min: 1, max: 365, step: 1 } }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!diasValidos(entrada)}
              sx={{ minHeight: 56 }}
            >
              Filtrar
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary">
            Alunos inativos aparecem sempre. Para os ativos, contamos os dias desde a última
            atividade ou, se não houver, desde o cadastro.
          </Typography>
        </Stack>
      </Card>
      {(error || acad.error) && (
        <Alert
          severity="error"
          action={
            <Button
              onClick={() => {
                void mutate();
                void acad.mutate();
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          {errorMessage(error || acad.error)}
        </Alert>
      )}
      <Card>
        <Stack spacing={0.5} sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="subtitle1">Resultados</Typography>
          <Typography variant="body2" color="text.secondary">
            Filtro aplicado: {descricaoDias(dias)}
            {data ? ' · ' + descricaoAlunos(data.total) : ''}
          </Typography>
        </Stack>
        <Divider />
        {isLoading && (
          <CardContent>
            <Typography>Carregando alunos...</Typography>
          </CardContent>
        )}
        {data && estadoPaginaAcompanhamento(page, data.items.length) === 'voltarAoInicio' && (
          <PaginaSemResultados voltar={() => mudarPagina(0)} />
        )}
        {data && estadoPaginaAcompanhamento(page, data.items.length) === 'vazia' && (
          <EmptyContent
            title="Nenhum aluno neste período."
            description="Ajuste os dias e filtre novamente."
            slotProps={{
              img: { alt: '', sx: { maxWidth: 72 } },
              title: { sx: { color: 'text.primary' } },
            }}
            sx={{ py: { xs: 2, sm: 3 } }}
          />
        )}
        {data && (
          <>
            <Box
              component="ul"
              sx={{ m: 0, p: 0, listStyle: 'none', containerType: 'inline-size' }}
            >
              {data.items.map((aluno, index) => (
                <Box component="li" key={aluno.id}>
                  {index > 0 && <Divider />}
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1fr)',
                      gap: 2,
                      p: 2.5,
                      '@container (min-width: 600px)': {
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      },
                      '@container (min-width: 950px)': {
                        gridTemplateColumns: '1.2fr 1fr 1fr auto',
                      },
                    }}
                  >
                    <Stack spacing={1} sx={{ minWidth: 0 }}>
                      <Stack
                        direction="row"
                        spacing={1.5}
                        sx={{ alignItems: 'center', minWidth: 0 }}
                      >
                        <Avatar sx={{ width: 40, height: 40 }}>
                          {aluno.nome.trim().charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                            {aluno.nome}
                          </Typography>
                          <Label color={aluno.status === 'inativo' ? 'default' : 'warning'}>
                            {aluno.status === 'inativo' ? 'Inativo' : 'Ativo'}
                          </Label>
                        </Box>
                      </Stack>
                      <Dado label="Treinador">{aluno.treinadorNome || 'Sem treinador'}</Dado>
                    </Stack>
                    <Stack spacing={1}>
                      <Dado label="Última atividade">
                        {fuso ? mostrarAtividade(aluno.ultimaAtividade, fuso) : 'Fuso indisponível'}
                      </Dado>
                      <Dado label="Dias sem atividade">{aluno.diasSemAtividade}</Dado>
                    </Stack>
                    <Stack spacing={1}>
                      <Dado label="Última anotação">{aluno.ultimaAnotacao || 'Sem anotações'}</Dado>
                      <Dado label="Próximo contato">{mostrarData(aluno.proximoRetorno)}</Dado>
                    </Stack>
                    <Button
                      variant="outlined"
                      onClick={() => abrir(aluno.id)}
                      sx={{ alignSelf: 'start' }}
                    >
                      Ver acompanhamento
                    </Button>
                  </Box>
                </Box>
              ))}
            </Box>
            {!!data.items.length && (
              <>
                <Divider />
                <Paginacao page={page} total={data.total} mudar={mudarPagina} />
              </>
            )}
          </>
        )}
      </Card>
    </Stack>
  );
}

function Historico({
  academia,
  aluno,
  contexto,
  origem,
  proprietario,
  page,
  mudarPagina,
  voltar,
}: {
  academia: number;
  aluno: string;
  contexto: string;
  origem: string | null;
  proprietario: boolean;
  page: number;
  mudarPagina: (page: number) => void;
  voltar: () => void;
}) {
  const [texto, setTexto] = useState('');
  const [retornoInvalido, setRetornoInvalido] = useState(false);
  const [retorno, setRetorno] = useState('');
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  const enviando = useRef(false);
  const path = academyPath(academia, '/alunos/' + aluno + '/acompanhamento');
  const { data, error, mutate, isLoading } = useSWR(
    [contexto, path + '?page=' + page + '&pageSize=20'],
    ([, url]: [string, string]) => request<Api['HistoricoAcompanhamento']>(url)
  );
  const acad = useAcademia(contexto, academia);
  const fuso = acad.data?.fuso;

  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (enviando.current || retornoInvalido || !texto.trim()) return;
    const key = chave || crypto.randomUUID();
    setChave(key);
    enviando.current = true;
    setBusy(true);
    setErro('');
    try {
      await request(path, {
        method: 'POST',
        body: { texto: texto.trim(), retornoEm: retorno || null, chave: key },
      });
      setTexto('');
      setRetorno('');
      setChave('');
      if (page) mudarPagina(0);
      else await mutate();
    } catch (cause) {
      setErro(errorMessage(cause));
    } finally {
      enviando.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Button onClick={voltar} sx={{ alignSelf: 'flex-start' }}>
        {origem === 'alunos' ? 'Voltar à lista de alunos' : 'Voltar ao acompanhamento'}
      </Button>
      {(error || acad.error) && (
        <Alert
          severity="error"
          action={
            <Button
              onClick={() => {
                void mutate();
                void acad.mutate();
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          {errorMessage(error || acad.error)}
        </Alert>
      )}
      {isLoading && <Typography>Carregando histórico...</Typography>}
      {data && (
        <>
          <Card>
            <CardHeader
              title={data.aluno.nome}
              action={
                <Button
                  component={RouterLink}
                  href={'/aluno/' + aluno + '/'}
                  endIcon={<Iconify icon="solar:arrow-right-linear" />}
                >
                  Ver ficha do aluno
                </Button>
              }
              sx={{ flexWrap: 'wrap', gap: 1, overflowWrap: 'anywhere' }}
            />
            <CardContent>
              <Stack spacing={2}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={3}>
                  <Dado label="Última atividade">
                    {fuso
                      ? mostrarAtividade(data.aluno.ultimaAtividade, fuso)
                      : 'Fuso indisponível'}
                  </Dado>
                  <Dado label="Próximo contato">{mostrarData(data.aluno.proximoRetorno)}</Dado>
                  <Dado label="Treinador">{data.aluno.treinadorNome || 'Sem treinador'}</Dado>
                </Stack>
                <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    component={RouterLink}
                    href={'/atendimento/?alunoId=' + aluno}
                    variant="soft"
                    color="primary"
                    startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
                  >
                    Ver conversas
                  </Button>
                  {proprietario && (
                    <Button
                      component={RouterLink}
                      href={'/atendimento/automacao/?alunoId=' + aluno}
                      color="inherit"
                      startIcon={<Iconify icon="solar:clipboard-check-bold-duotone" />}
                    >
                      Consentimento
                    </Button>
                  )}
                </Stack>
              </Stack>
            </CardContent>
          </Card>
          <Card>
            <CardHeader
              title="Registrar acompanhamento"
              subheader="Anote o contato e, se necessário, agende uma data para o próximo."
            />
            <CardContent>
              <Stack component="form" onSubmit={salvar} spacing={2}>
                {erro && <Alert severity="error">{erro}</Alert>}
                <TextField
                  required
                  multiline
                  minRows={3}
                  label="Nota"
                  value={texto}
                  disabled={busy}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                  onChange={(e) => {
                    setTexto(e.target.value);
                    setChave('');
                  }}
                />
                <CampoData
                  label="Próximo contato"
                  onInvalido={setRetornoInvalido}
                  value={retorno}
                  disabled={busy}
                  onChange={(valor) => {
                    setRetorno(valor);
                    setChave('');
                  }}
                  helperText={
                    fuso ? 'Data no fuso do espaço: ' + fuso : 'Fuso do espaço indisponível'
                  }
                  sx={{ maxWidth: 360 }}
                />
                <Button
                  type="submit"
                  variant="contained"
                  disabled={busy || retornoInvalido || !texto.trim()}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  Salvar nota
                </Button>
              </Stack>
            </CardContent>
          </Card>
          <Card>
            <CardHeader
              title="Histórico"
              subheader="Anotações em ordem da mais recente para a mais antiga."
            />
            <Divider />
            {estadoPaginaAcompanhamento(page, data.items.length) === 'voltarAoInicio' && (
              <PaginaSemResultados voltar={() => mudarPagina(0)} />
            )}
            {estadoPaginaAcompanhamento(page, data.items.length) === 'vazia' && (
              <CardContent>
                <Alert severity="info">Nenhuma anotação registrada.</Alert>
              </CardContent>
            )}
            {data.items.map((item, index) => (
              <Box key={item.id}>
                {index > 0 && <Divider />}
                <Stack spacing={1} sx={{ p: 2.5 }}>
                  <Typography variant="caption" color="text.secondary">
                    Autor #{item.autorId} ·{' '}
                    {fuso ? mostrarAtividade(item.criadoEm, fuso) : 'Fuso indisponível'}
                  </Typography>
                  <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                    {item.texto}
                  </Typography>
                  <Dado label="Próximo contato">{mostrarData(item.retornoEm)}</Dado>
                </Stack>
              </Box>
            ))}
            {!!data.items.length && (
              <>
                <Divider />
                <Paginacao page={page} total={data.total} mudar={mudarPagina} />
              </>
            )}
          </Card>
        </>
      )}
    </Stack>
  );
}
