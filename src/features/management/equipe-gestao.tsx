'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Chip,
  Stack,
  Alert,
  Table,
  Avatar,
  Button,
  Dialog,
  MenuItem,
  TableRow,
  TextField,
  TableCell,
  TableBody,
  TableHead,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
  TableContainer,
  TablePagination,
  CircularProgress,
} from '@mui/material';

import { request, academyPath } from 'src/lib/treinopp';
import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { ErroGestao } from '../academias/gestao-campos';
import { useDadosGestao } from '../academias/gestao-dados';
import { conviteEquipe, identificarMembro } from '../academias/gestao-regras';

const papeis: Record<Api['MembroEquipe']['papeis'][number], string> = {
  admin: 'Administrador',
  recepcao: 'Recepção',
  treinador: 'Treinador',
  aluno: 'Aluno',
};

export function EquipeGestao({
  titulo = 'Equipe e acessos',
  abrirConvite = false,
}: {
  titulo?: string;
  abrirConvite?: boolean;
}) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  const admin = selection?.role === 'OWNER';
  const [page, setPage] = useState(0);
  const [convite, setConvite] = useState(abrirConvite);
  const [alvo, setAlvo] = useState<Api['MembroEquipe'] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [sucesso, setSucesso] = useState(false);
  const result = useDadosGestao<Api['PaginaMembroEquipe']>(
    id && admin ? academyPath(id, '/equipe?page=' + page + '&pageSize=10') : null
  );

  function solicitarRevogacao(membro: Api['MembroEquipe']) {
    setError(null);
    setSucesso(false);
    setAlvo(membro);
  }

  async function revogar() {
    if (!id || !admin || !alvo || busy || alvo.usuarioId === account?.id) return;
    setBusy(true);
    setError(null);
    setSucesso(false);
    try {
      await request<void>(academyPath(id, '/vinculos/' + alvo.usuarioId), { method: 'DELETE' });
      setAlvo(null);
      setSucesso(true);
      result.reload();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading={titulo}
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Equipe' }]}
        action={
          admin && id ? (
            <Button
              variant="contained"
              startIcon={<Iconify icon="solar:letter-bold" />}
              onClick={() => setConvite(true)}
            >
              Gerar convite
            </Button>
          ) : undefined
        }
        sx={{ mb: 3 }}
      />
      {!admin || !id ? (
        <Alert severity="warning">
          A administração da equipe exige o papel de administrador na academia selecionada.
        </Alert>
      ) : (
        <Card>
          {sucesso && <Alert severity="success">Vínculo revogado.</Alert>}
          <ErroGestao error={!alvo ? error : null} />
          <ErroGestao error={result.error} retry={result.reload} />
          {result.loading && (
            <CardContent>
              <CircularProgress />
            </CardContent>
          )}
          {result.data && (
            <>
              {!result.data.items.length && (
                <CardContent>Nenhum integrante encontrado.</CardContent>
              )}
              <TableContainer sx={{ display: { xs: 'none', sm: 'block' } }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Conta</TableCell>
                      <TableCell>Papéis</TableCell>
                      <TableCell>Treinador</TableCell>
                      <TableCell>Ações</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {result.data.items.map((m) => (
                      <TableRow key={m.usuarioId}>
                        <TableCell>
                          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                            <Avatar sx={{ height: 36, width: 36, fontSize: 15 }}>
                              {identificarMembro(m).charAt(0).toUpperCase()}
                            </Avatar>
                            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                              {identificarMembro(m)}
                              {m.usuarioId === account?.id ? ' (você)' : ''}
                            </Typography>
                          </Stack>
                        </TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                            {m.papeis.map((p) => (
                              <Chip key={p} size="small" label={papeis[p]} />
                            ))}
                          </Stack>
                        </TableCell>
                        <TableCell>{m.treinadorId ? '#' + m.treinadorId : '—'}</TableCell>
                        <TableCell>
                          {m.usuarioId !== account?.id && (
                            <Button
                              startIcon={<Iconify icon="solar:forbidden-bold-duotone" />}
                              color="error"
                              aria-label={'Revogar acesso de ' + identificarMembro(m)}
                              onClick={() => solicitarRevogacao(m)}
                            >
                              Revogar acesso
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Stack spacing={2} sx={{ display: { xs: 'flex', sm: 'none' }, p: 2 }}>
                {result.data.items.map((m) => (
                  <Box
                    key={m.usuarioId}
                    sx={{ border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}
                  >
                    <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                      <Typography
                        component="div"
                        variant="subtitle1"
                        sx={{ overflowWrap: 'anywhere' }}
                      >
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                          <Avatar>{identificarMembro(m).charAt(0).toUpperCase()}</Avatar>
                          <Box>
                            {identificarMembro(m)}
                            {m.usuarioId === account?.id ? ' (você)' : ''}
                          </Box>
                        </Stack>
                      </Typography>
                      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        {m.papeis.map((p) => (
                          <Chip key={p} size="small" label={papeis[p]} />
                        ))}
                      </Stack>
                      {m.treinadorId && (
                        <Typography variant="body2">Treinador #{m.treinadorId}</Typography>
                      )}
                      {m.usuarioId !== account?.id && (
                        <Button
                          startIcon={<Iconify icon="solar:forbidden-bold-duotone" />}
                          color="error"
                          aria-label={'Revogar acesso de ' + identificarMembro(m)}
                          onClick={() => solicitarRevogacao(m)}
                        >
                          Revogar acesso
                        </Button>
                      )}
                    </Stack>
                  </Box>
                ))}
              </Stack>
              <TablePagination
                component="div"
                count={result.data.total}
                page={page}
                rowsPerPage={10}
                rowsPerPageOptions={[10]}
                onPageChange={(_, p) => setPage(p)}
                labelDisplayedRows={({ from, to, count }) => from + '–' + to + ' de ' + count}
              />
            </>
          )}
        </Card>
      )}
      {admin && id && convite && <ConviteEquipeDialog id={id} onClose={() => setConvite(false)} />}
      <Dialog
        aria-labelledby="revogar-vinculo-titulo"
        open={!!alvo && admin}
        onClose={() => !busy && setAlvo(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Revogar vínculo</DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography>
              {alvo ? identificarMembro(alvo) : ''} perderá o acesso nesta academia em todos os seus
              papéis, inclusive como aluno, se houver.
            </Typography>
            <ErroGestao error={error} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={() => setAlvo(null)}>
            Cancelar
          </Button>
          <Button color="error" variant="contained" disabled={busy} onClick={revogar}>
            Confirmar revogação
          </Button>
        </DialogActions>
      </Dialog>
    </DashboardContent>
  );
}

function ConviteEquipeDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const [papel, setPapel] = useState<'recepcao' | 'treinador'>('recepcao');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(0);
  const [treinador, setTreinador] = useState<number>();
  const [token, setToken] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const query = new URLSearchParams({ page: String(page), pageSize: '20', q: busca.trim() });
  const result = useDadosGestao<Api['PaginaTreinador']>(
    papel === 'treinador' && !token ? academyPath(id, '/treinadores?' + query) : null
  );
  const livres = result.data?.items.filter((t) => !t.usuarioId && t.status !== 'inativo') || [];

  async function gerar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || token) return;
    setError(null);
    setBusy(true);
    try {
      const body = conviteEquipe(papel, treinador);
      const resposta = await request<Api['Convite']>(academyPath(id, '/equipe/convites'), {
        method: 'POST',
        body,
      });
      setToken(resposta.token);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      aria-labelledby="convite-equipe-titulo"
      open
      fullWidth
      maxWidth="sm"
      onClose={() => !busy && onClose()}
    >
      <form onSubmit={gerar}>
        <DialogTitle>{token ? 'Código do convite' : 'Convidar para a equipe'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <ErroGestao error={error} />
            {token ? (
              <>
                <Alert severity="info">
                  Este código aparece uma única vez e vale por 24 horas após a emissão.
                </Alert>
                <TextField
                  label="Código"
                  value={token}
                  fullWidth

                  onFocus={(e) => e.target.select()}
                  slotProps={{ htmlInput: { readOnly: true } }}
                />
                <Button
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(token);
                      setError(null);
                      setCopiado(true);
                    } catch {
                      setError(new Error('Selecione o código e copie manualmente.'));
                    }
                  }}
                >
                  {' '}
                  {copiado ? 'Copiado' : 'Copiar código'}{' '}
                </Button>
              </>
            ) : (
              <>
                <TextField
                  select
                  label="Papel"
                  value={papel}
                  disabled={busy}
                  onChange={(e) => {
                    setPapel(e.target.value === 'treinador' ? 'treinador' : 'recepcao');
                    setTreinador(undefined);
                    setPage(0);
                  }}
                >
                  <MenuItem value="recepcao">Recepção</MenuItem>
                  <MenuItem value="treinador">Treinador</MenuItem>
                </TextField>
                {papel === 'treinador' && (
                  <>
                    <TextField
                      label="Buscar treinador"
                      value={busca}
                      disabled={busy}
                      onChange={(e) => {
                        setBusca(e.target.value);
                        setPage(0);
                        setTreinador(undefined);
                      }}
                    />
                    {result.loading && <CircularProgress size={24} />}
                    <ErroGestao error={result.error} retry={result.reload} />
                    {result.data && (
                      <>
                        <TextField
                          select
                          label="Treinador"
                          value={treinador || ''}
                          disabled={busy}
                          onChange={(e) => setTreinador(Number(e.target.value))}
                        >
                          <MenuItem value="" disabled>
                            Selecione
                          </MenuItem>
                          {livres.map((t) => (
                            <MenuItem key={t.id} value={t.id}>
                              {t.nome} (#{t.id})
                            </MenuItem>
                          ))}
                        </TextField>
                        {!livres.length && (
                          <Alert severity="info">Nenhum treinador livre nesta página.</Alert>
                        )}
                        {result.data.total > 0 && (
                          <TablePagination
                            component="div"
                            count={result.data.total}
                            page={page}
                            rowsPerPage={20}
                            rowsPerPageOptions={[20]}
                            sx={{ '& .MuiTablePagination-toolbar': { flexWrap: 'wrap', px: 0 } }}
                            onPageChange={(_, p) => {
                              setPage(p);
                              setTreinador(undefined);
                            }}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={busy} onClick={onClose}>
            {token ? 'Fechar' : 'Cancelar'}
          </Button>
          {!token && (
            <Button
              type="submit"
              variant="contained"
              disabled={busy || (papel === 'treinador' && !treinador)}
            >
              Gerar convite
            </Button>
          )}
        </DialogActions>
      </form>
    </Dialog>
  );
}
