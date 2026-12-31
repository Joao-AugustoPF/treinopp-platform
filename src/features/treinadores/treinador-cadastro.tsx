'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useDebounce } from 'minimal-shared/hooks';

import { DataGrid } from '@mui/x-data-grid';
import {
  Box,
  Card,
  Chip,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Pagination,
  CardHeader,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
  InputAdornment,
} from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AvatarCadastro, useFotoCadastro } from 'src/components/foto-cadastro/avatar-cadastro';
import { formatarCep, formatarCpf, formatarTelefone } from 'src/components/campos-br/formatacao';

import { EstadoDados } from './treinador-ui';
import { FormularioTreinador } from './formulario-treinador';
import { ProfileCover } from './treinador/sections/profile-cover';
import {
  caminhoTreinador,
  useAcaoTreinadores,
  useDadosTreinadores,
  useEscopoTreinadores,
} from './treinadores-dados';
import {
  dataEmPortugues,
  erroTreinadores,
  estadosTreinador,
  treinadorParaApi,
  formularioTreinador,
  consultaTreinadores,
  podeGerirTreinadores,
  identificadorTreinadorValido,
} from './treinadores-regras';

type Treinador = Api['Treinador'];

function AlterarEstado({ treinador, fechar }: { treinador: Treinador; fechar: () => void }) {
  const acao = useAcaoTreinadores();
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);
  const reativar = treinador.status === 'inativo';
  const executar = async () => {
    setSalvando(true);
    setErro('');
    try {
      await acao(
        caminhoTreinador(treinador.id),
        reativar ? 'PUT' : 'DELETE',
        reativar
          ? treinadorParaApi({ ...formularioTreinador(treinador), status: 'ativo' })
          : undefined
      );
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog open onClose={salvando ? undefined : fechar}>
      <DialogTitle>{reativar ? 'Ativar' : 'Inativar'} treinador</DialogTitle>
      <DialogContent>
        <Typography>Confirmar a alteração de {treinador.nome}?</Typography>
        {erro && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {erro}
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={fechar} disabled={salvando}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color={reativar ? 'primary' : 'error'}
          onClick={executar}
          disabled={salvando}
        >
          {reativar ? 'Ativar' : 'Inativar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function TreinadoresLista() {
  const { conta, academia, papel } = useEscopoTreinadores();
  return <ListaTreinadores key={JSON.stringify([conta, academia, papel])} />;
}

function ListaTreinadores() {
  const { papel } = useEscopoTreinadores();
  const [busca, setBusca] = useState('');
  const buscaRemota = useDebounce(busca, 400);
  const [status, setStatus] = useState('');
  const [pagina, setPagina] = useState({ page: 0, pageSize: 10 });
  const [form, setForm] = useState<Treinador | 'novo' | null>(null);
  const [estado, setEstado] = useState<Treinador | null>(null);
  const { data, error, isLoading, mutate } = useDadosTreinadores<Api['PaginaTreinador']>(
    '/treinadores?' + consultaTreinadores(pagina.page, pagina.pageSize, buscaRemota, status)
  );
  const contagem = useRef<{ escopo: string; total: number } | null>(null);
  const escopo = JSON.stringify([buscaRemota, status, pagina.pageSize]);
  if (data) contagem.current = { escopo, total: data.total };
  else if (contagem.current?.escopo !== escopo) contagem.current = null;
  const gerencia = podeGerirTreinadores(papel);
  const acoes = (row: Treinador) => (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, height: '100%' }}>
      <Button
        variant="soft"
        color="primary"
        startIcon={<Iconify icon="solar:pen-2-linear" />}
        onClick={() => setForm(row)}
      >
        Editar
      </Button>
      <MenuAcoes
        nome={'Opções de ' + row.nome}
        opcoes={[
          {
            rotulo: 'Ver perfil',
            icone: 'solar:user-id-bold-duotone',
            href: '/treinador/' + row.id,
          },
          {
            rotulo: 'Ver agenda',
            icone: 'solar:calendar-bold-duotone',
            href: '/treinador/' + row.id + '/agenda',
          },
          {
            rotulo: row.status === 'inativo' ? 'Ativar' : 'Inativar',
            icone:
              row.status === 'inativo' ? 'solar:check-circle-bold' : 'solar:forbidden-bold-duotone',
            perigo: row.status !== 'inativo',
            executar: () => setEstado(row),
          },
        ]}
      />
    </Stack>
  );
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Treinadores"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Treinadores' }]}
        action={
          gerencia && (
            <Button
              variant="contained"
              startIcon={<Iconify icon="solar:add-linear" />}
              onClick={() => setForm('novo')}
            >
              Novo treinador
            </Button>
          )
        }
      />
      <Card>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ p: 2.5 }}>
          <TextField
            sx={{ flex: 1, minWidth: 0 }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Iconify icon="solar:magnifier-bold" sx={{ color: 'text.disabled' }} />
                  </InputAdornment>
                ),
              },
            }}
            label="Buscar treinador"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina((p) => ({ ...p, page: 0 }));
            }}
          />
          <TextField
            select
            sx={{ minWidth: 160 }}
            label="Status"
            slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPagina((p) => ({ ...p, page: 0 }));
            }}
          >
            <MenuItem value="">Todos</MenuItem>
            {Object.entries(estadosTreinador).map(([v, n]) => (
              <MenuItem key={v} value={v}>
                {n}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <EstadoDados error={error} retry={() => void mutate()} />
        <Box sx={{ display: { xs: 'block', lg: 'none' } }}>
          {isLoading && <Typography sx={{ p: 2 }}>Carregando treinadores...</Typography>}
          {!isLoading && !error && !data?.items.length && (
            <Stack spacing={1} sx={{ p: 3, alignItems: 'center', textAlign: 'center' }}>
              <Typography variant="subtitle1">Nenhum treinador encontrado</Typography>
              <Typography variant="body2" color="text.secondary">
                Altere os filtros ou cadastre um treinador.
              </Typography>
            </Stack>
          )}
          {data?.items.map((row) => (
            <Stack key={row.id} spacing={1} sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
                <AvatarCadastro nome={row.nome} fotoId={row.fotoId} src={row.foto || undefined} />
                <Stack spacing={0.5} sx={{ minWidth: 0, flex: 1, alignItems: 'flex-start' }}>
                  <Button
                    component={Link}
                    href={'/treinador/' + row.id}
                    sx={{
                      p: 0,
                      typography: 'subtitle1',
                      textTransform: 'none',
                      textAlign: 'left',
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {row.nome}
                  </Button>
                  {row.especialidades?.length ? (
                    <Typography component="p" variant="caption" color="text.secondary">
                      {row.especialidades.join(', ')}
                    </Typography>
                  ) : null}
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ overflowWrap: 'anywhere' }}
                  >
                    {row.email}
                  </Typography>
                  {row.telefone && (
                    <Typography variant="body2" color="text.secondary">
                      {formatarTelefone(row.telefone)}
                    </Typography>
                  )}
                </Stack>
              </Stack>
              <Stack
                direction="row"
                sx={{
                  alignItems: 'center',
                  gap: 1,
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                }}
              >
                <Label color={row.status === 'ativo' ? 'success' : 'default'}>
                  {estadosTreinador[row.status]}
                </Label>
                {gerencia && acoes(row)}
              </Stack>
            </Stack>
          ))}
          {(contagem.current?.total ?? 0) > pagina.pageSize && (
            <Stack sx={{ p: 2, alignItems: 'center' }} spacing={1}>
              <Pagination
                size="small"
                count={Math.ceil((contagem.current?.total ?? 0) / pagina.pageSize)}
                page={pagina.page + 1}
                onChange={(_, p) => setPagina((v) => ({ ...v, page: p - 1 }))}
              />
              <TextField
                select
                size="small"
                label="Itens por página"
                value={pagina.pageSize}
                onChange={(e) => setPagina({ page: 0, pageSize: Number(e.target.value) })}
              >
                {[5, 10, 20].map((n) => (
                  <MenuItem key={n} value={n}>
                    {n}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          )}
        </Box>
        <Box sx={{ display: { xs: 'none', lg: 'block' } }}>
          <DataGrid
            autoHeight
            rowHeight={72}
            rows={data?.items ?? []}
            rowCount={contagem.current?.total ?? 0}
            loading={isLoading}
            paginationMode="server"
            paginationModel={pagina}
            onPaginationModelChange={setPagina}
            pageSizeOptions={[5, 10, 20]}
            initialState={{ columns: { columnVisibilityModel: { acoes: gerencia } } }}
            disableRowSelectionOnClick
            columns={[
              {
                field: 'nome',
                headerName: 'Nome',
                flex: 1,
                minWidth: 240,
                renderCell: ({ row }) => (
                  <Stack
                    direction="row"
                    sx={{ gap: 1.5, alignItems: 'center', minWidth: 0, height: '100%' }}
                  >
                    <AvatarCadastro
                      nome={row.nome}
                      fotoId={row.fotoId}
                      src={row.foto || undefined}
                    />
                    <Stack spacing={0.25} sx={{ minWidth: 0, alignItems: 'flex-start' }}>
                      <Button
                        component={Link}
                        href={'/treinador/' + row.id}
                        sx={{
                          p: 0,
                          typography: 'subtitle2',
                          textTransform: 'none',
                          textAlign: 'left',
                          maxWidth: 1,
                        }}
                      >
                        {row.nome}
                      </Button>
                      <Typography
                        component="p"
                        variant="caption"
                        color="text.secondary"
                        noWrap
                        sx={{ maxWidth: '100%' }}
                      >
                        {row.especialidades?.join(', ') || 'Sem especialidades'}
                      </Typography>
                    </Stack>
                  </Stack>
                ),
              },
              { field: 'email', headerName: 'E-mail', flex: 1, minWidth: 180 },
              {
                field: 'telefone',
                headerName: 'Telefone',
                minWidth: 130,
                renderCell: ({ row }: { row: Treinador }) =>
                  row.telefone ? formatarTelefone(row.telefone) : '',
              },
              {
                field: 'status',
                headerName: 'Status',
                minWidth: 110,
                renderCell: ({ row }) => (
                  <Label color={row.status === 'ativo' ? 'success' : 'default'}>
                    {estadosTreinador[row.status]}
                  </Label>
                ),
              },
              ...(gerencia
                ? [
                    {
                      field: 'acoes',
                      headerName: 'Ações',
                      minWidth: 154,
                      sortable: false,
                      renderCell: ({ row }: { row: Treinador }) => acoes(row),
                    },
                  ]
                : []),
            ]}
          />
        </Box>
      </Card>
      {form && (
        <FormularioTreinador
          key={form === 'novo' ? 'novo' : form.id}
          atual={form === 'novo' ? undefined : form}
          fechar={() => setForm(null)}
        />
      )}
      {estado && <AlterarEstado treinador={estado} fechar={() => setEstado(null)} />}
    </DashboardContent>
  );
}

export function TreinadorPerfil({ id }: { id: string }) {
  const { conta, academia, papel } = useEscopoTreinadores();
  return <PerfilTreinador key={JSON.stringify([conta, academia, papel, id])} id={id} />;
}

function PerfilTreinador({ id }: { id: string }) {
  const { papel, treinadorId } = useEscopoTreinadores();
  const permitido =
    papel === 'OWNER' || papel === 'SUPPORT' || (papel === 'TRAINER' && String(treinadorId) === id);
  const caminho = identificadorTreinadorValido(id) ? caminhoTreinador(id) : null;
  const {
    data: t,
    error,
    isLoading,
    mutate,
  } = useDadosTreinadores<Treinador>(permitido ? caminho : null);
  const foto = useFotoCadastro(t?.fotoId);
  const [editando, setEditando] = useState(false);
  if (!permitido) return <Alert severity="warning">Acesso negado.</Alert>;
  if (!caminho) return <Alert severity="error">Treinador inválido.</Alert>;
  return (
    <DashboardContent>
      <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
      {t && (
        <>
          <CustomBreadcrumbs
            heading={papel === 'TRAINER' ? 'Meu perfil' : 'Perfil do treinador'}
            action={
              podeGerirTreinadores(papel) && (
                <Button
                  variant="outlined"
                  startIcon={<Iconify icon="solar:pen-2-linear" />}
                  onClick={() => setEditando(true)}
                >
                  Editar
                </Button>
              )
            }
            sx={{ mb: 3 }}
            links={
              papel === 'TRAINER'
                ? [{ name: 'Meu perfil' }]
                : [{ name: 'Treinadores', href: '/treinador/list' }, { name: t.nome }]
            }
          />
          <Card sx={{ mb: 3 }}>
            <Box sx={{ minHeight: 180, display: 'grid' }}>
              <ProfileCover
                name={t.nome}
                role={estadosTreinador[t.status]}
                avatarUrl={foto.url ?? t.foto ?? ''}
                coverUrl="/assets/images/banners/aluno-banner.jpg"
                sx={{
                  backgroundSize: 'cover',
                  backgroundPosition: 'center',
                  textShadow: '0 1px 4px rgba(0,0,0,0.9)',
                }}
              />
            </Box>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              sx={{ p: 1.5, gap: 1, flexWrap: 'wrap', alignItems: { sm: 'center' } }}
            >
              <Button
                component={Link}
                href={'/treinador/' + id + '/agenda'}
                variant="contained"
                color="primary"
                startIcon={<Iconify icon="solar:calendar-bold-duotone" />}
              >
                Ver agenda
              </Button>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3,auto)' },
                  gap: 0.5,
                  mr: { md: 1 },
                  ml: { md: 'auto' },
                }}
              >
                <Button
                  component={Link}
                  href={'/aluno/list?treinadorId=' + id}
                  color="inherit"
                  sx={{ justifyContent: 'flex-start', px: 1.5 }}
                  startIcon={<Iconify icon="solar:users-group-rounded-bold-duotone" />}
                >
                  Alunos vinculados
                </Button>
                <Button
                  component={Link}
                  href={'/treinador/' + id + '/avaliacoes'}
                  color="inherit"
                  sx={{ justifyContent: 'flex-start', px: 1.5 }}
                  startIcon={<Iconify icon="solar:clipboard-check-bold-duotone" />}
                >
                  Avaliações
                </Button>
                {papel !== 'SUPPORT' && (
                  <Button
                    component={Link}
                    href="/treino/list"
                    color="inherit"
                    sx={{ justifyContent: 'flex-start', px: 1.5 }}
                    startIcon={<Iconify icon="solar:dumbbell-large-linear" />}
                  >
                    Treinos
                  </Button>
                )}
              </Box>
            </Stack>
          </Card>
          <Stack direction={{ xs: 'column', md: 'row' }} sx={{ gap: 3, overflowWrap: 'anywhere' }}>
            <Card sx={{ flex: 1, minWidth: 0 }}>
              <CardHeader title="Dados pessoais" />
              <CardContent component="dl" sx={{ display: 'grid', gap: 1.75, m: 0 }}>
                {[
                  ['E-mail', t.email || 'Não informado'],
                  ['Telefone', t.telefone ? formatarTelefone(t.telefone) : 'Não informado'],
                  ['CPF', t.cpf && formatarCpf(t.cpf)],
                  ['Nascimento', t.dataNascimento && dataEmPortugues(t.dataNascimento)],
                  [
                    'Endereço',
                    t.endereco &&
                      Object.entries(t.endereco)
                        .filter(([, valor]) => !!valor)
                        .map(([chave, valor]) =>
                          chave === 'cep' ? formatarCep(String(valor)) : valor
                        )
                        .join(', '),
                  ],
                ].map(
                  ([label, valor]) =>
                    valor && (
                      <Box key={label}>
                        <Typography component="dt" variant="caption" color="text.secondary">
                          {label}
                        </Typography>
                        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                          {valor}
                        </Typography>
                      </Box>
                    )
                )}
              </CardContent>
            </Card>
            <Card sx={{ flex: 2, minWidth: 0 }}>
              <CardHeader title="Informações profissionais" />
              <CardContent>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Especialidades
                </Typography>
                {!t.especialidades?.length && (
                  <Typography color="text.secondary">Não informadas</Typography>
                )}
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  {t.especialidades?.map((v) => (
                    <Chip key={v} label={v} />
                  ))}
                </Stack>
                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                  Certificações
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t.certificacoes?.join(', ') || 'Não informadas'}
                </Typography>
                <Typography variant="subtitle2" sx={{ mt: 2 }}>
                  Biografia
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {t.biografia || 'Não informada'}
                </Typography>
              </CardContent>
            </Card>
          </Stack>
          {editando && <FormularioTreinador atual={t} fechar={() => setEditando(false)} />}
        </>
      )}
    </DashboardContent>
  );
}
