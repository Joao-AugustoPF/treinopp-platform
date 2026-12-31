'use client';

import { useRef, useState } from 'react';

import {
  Alert,
  Stack,
  Table,
  Dialog,
  Button,
  TableRow,
  TableCell,
  TableBody,
  TableHead,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
  TablePagination,
  CircularProgress,
} from '@mui/material';

import { horarioLocal } from 'src/lib/horarios';
import { ApiError, type Api } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { FilaAula } from './fila-aula';
import { mensagemAulas } from '../aulas-erros';
import { CancelarSerieAula } from './cancelar-serie-aula';
import { SeletorPessoaAula } from './seletor-pessoa-aula';
import { useAcoesAulas, useDetalheAula, useReservasAula } from '../hooks';
import { vagasDaAula, chaveDaReserva, podeEntrarNaFila, formatarHorarioAula } from '../aulas-dados';

type Confirmacao =
  | { tipo: 'reservar'; alunoId: number; nome: string }
  | { tipo: 'cancelar' | 'presenca'; id: number; nome: string };

export function AulaDetalhe({
  aulaId,
  fuso,
  onClose,
}: {
  aulaId: number | null;
  fuso: string;
  onClose: VoidFunction;
}) {
  if (!aulaId) return null;
  return <DetalheAberto key={aulaId} aulaId={aulaId} fuso={fuso} onClose={onClose} />;
}

function DetalheAberto({
  aulaId,
  fuso,
  onClose,
}: {
  aulaId: number;
  fuso: string;
  onClose: VoidFunction;
}) {
  const { selection, membership } = useAuthContext();
  const papel = selection?.role ?? '';
  const equipe = papel === 'OWNER' || papel === 'SUPPORT';
  const detalhe = useDetalheAula(aulaId);
  const [page, setPage] = useState(0);
  const aula = detalhe.data;
  const acessoReservas =
    equipe || (papel === 'TRAINER' && !!aula && membership?.treinadorId === aula.treinadorId);
  const reservas = useReservasAula(acessoReservas ? aulaId : null, page, 10);
  const [aluno, setAluno] = useState<{ id: number; nome: string } | null>(null);
  const [confirmacao, setConfirmacao] = useState<Confirmacao | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const tentativa = useRef<{ alvo: string; chave: string } | null>(null);
  const acoes = useAcoesAulas();
  const reservavel =
    !!aula && ['scheduled', 'confirmed'].includes(aula.status) && vagasDaAula(aula) > 0;
  const podePresenca =
    equipe || (papel === 'TRAINER' && membership?.treinadorId === aula?.treinadorId);

  const executar = async () => {
    if (!confirmacao || trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      if (confirmacao.tipo === 'reservar') {
        tentativa.current = chaveDaReserva(
          tentativa.current,
          aulaId + ':' + confirmacao.alunoId,
          () => crypto.randomUUID()
        );
        await acoes.reservar(aulaId, confirmacao.alunoId, tentativa.current.chave);
        tentativa.current = null;
        setAluno(null);
      } else if (confirmacao.tipo === 'cancelar') {
        await acoes.cancelarReserva(confirmacao.id);
      } else {
        await acoes.presenca(confirmacao.id);
      }
      setConfirmacao(null);
    } catch (e) {
      setErro(mensagemAulas(e));
      if (e instanceof ApiError && e.status > 0 && e.status !== 503 && e.status < 500) {
        tentativa.current = null;
        setConfirmacao(null);
      }
    } finally {
      try {
        await acoes.atualizar();
      } finally {
        trava.current = false;
        setOcupado(false);
      }
    }
  };

  const inicio = aula ? horarioLocal(aula.inicio, fuso) : '';
  const fim = aula ? horarioLocal(aula.fim, fuso) : '';
  const situacao = (r: Api['Reserva']) => (
    <Label color={r.cancelada ? 'default' : r.presenca ? 'success' : 'info'}>
      {r.cancelada ? 'Cancelada' : r.presenca ? 'Presença registrada' : 'Reservada'}
    </Label>
  );
  const acoesReserva = (r: Api['Reserva']) =>
    !r.cancelada &&
    !r.presenca && (
      <>
        {podePresenca && aula && aula.status !== 'cancelled' && (
          <Button
            variant="soft"
            color="success"
            startIcon={<Iconify icon="solar:check-circle-bold" width={18} />}
            onClick={() => {
              setErro('');
              setConfirmacao({ tipo: 'presenca', id: r.id, nome: r.nomeAluno });
            }}
          >
            Presença
          </Button>
        )}
        {equipe && aula && ['scheduled', 'confirmed'].includes(aula.status) && (
          <Button
            color="error"
            sx={{ ml: 0.75 }}
            onClick={() => {
              setErro('');
              setConfirmacao({ tipo: 'cancelar', id: r.id, nome: r.nomeAluno });
            }}
          >
            Cancelar reserva
          </Button>
        )}
      </>
    );

  return (
    <>
      <Dialog
        open
        onClose={ocupado ? undefined : onClose}
        fullWidth
        maxWidth="md"
        slotProps={{
          paper: {
            sx: {
              m: { xs: 1.5, sm: 4 },
              width: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' },
            },
          },
        }}
      >
        <DialogTitle>Detalhes da aula</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {erro && <Alert severity="error">{erro}</Alert>}
            {detalhe.error && (
              <Alert severity="error">
                {mensagemAulas(detalhe.error)}{' '}
                <Button onClick={() => detalhe.mutate()}>Tentar novamente</Button>
              </Alert>
            )}
            {detalhe.isLoading && <CircularProgress size={24} />}
            {aula && (
              <Stack
                spacing={1}
                sx={{
                  bgcolor: 'background.neutral',
                  p: 2,
                  borderRadius: 1.5,
                  overflowWrap: 'anywhere',
                }}
              >
                <Stack
                  direction="row"
                  sx={{
                    justifyContent: 'space-between',
                    gap: 1,
                    alignItems: 'center',
                    flexWrap: 'wrap',
                  }}
                >
                  <Typography variant="h6">{aula.nome}</Typography>
                  <Label color={vagasDaAula(aula) > 0 ? 'success' : 'warning'}>
                    Vagas livres · {vagasDaAula(aula)}/{aula.capacidade}
                  </Label>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Iconify icon="solar:calendar-bold-duotone" sx={{ color: 'primary.main' }} />
                  <Typography variant="body2">
                    {formatarHorarioAula(inicio)} –{' '}
                    {inicio.slice(0, 10) === fim.slice(0, 10)
                      ? fim.slice(11)
                      : formatarHorarioAula(fim)}
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                  <Iconify icon="solar:map-point-bold-duotone" sx={{ color: 'primary.main' }} />
                  <Typography variant="body2">{aula.local}</Typography>
                </Stack>
              </Stack>
            )}
            {aula && (acessoReservas || papel === 'USER') && (
              <FilaAula
                aulaId={aulaId}
                podeGerir={acessoReservas}
                podeEntrar={podeEntrarNaFila(aula)}
                atualizar={acoes.atualizar}
              />
            )}
            {equipe && reservavel && (
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <SeletorPessoaAula
                  recurso="alunos"
                  label="Pesquisar aluno"
                  id={aluno?.id ?? null}
                  onChange={setAluno}
                />
                <Button
                  variant="contained"
                  disabled={!aluno || ocupado}
                  onClick={() => {
                    if (aluno) {
                      setErro('');
                      setConfirmacao({ tipo: 'reservar', alunoId: aluno.id, nome: aluno.nome });
                    }
                  }}
                >
                  Reservar
                </Button>
              </Stack>
            )}
            {reservas.error && (
              <Alert severity="error">
                {mensagemAulas(reservas.error)}{' '}
                <Button onClick={() => reservas.mutate()}>Tentar novamente</Button>
              </Alert>
            )}
            {reservas.isLoading && <CircularProgress size={24} />}
            {reservas.data && (
              <>
                <Typography variant="subtitle1">
                  Reservas <Label>{reservas.data.total}</Label>
                </Typography>
                <Stack spacing={1} sx={{ display: { xs: 'flex', sm: 'none' } }}>
                  {reservas.data.items.map((r) => (
                    <Stack
                      key={r.id}
                      sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                    >
                      <Stack
                        direction="row"
                        sx={{
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 0.75,
                        }}
                      >
                        <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                          {r.nomeAluno}
                        </Typography>
                        {situacao(r)}
                      </Stack>
                      <Stack
                        direction="row"
                        sx={{ flexWrap: 'wrap', '&:not(:empty)': { mt: 1.5 } }}
                      >
                        {acoesReserva(r)}
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
                {!!reservas.data.items.length && (
                  <Table size="small" sx={{ display: { xs: 'none', sm: 'table' } }}>
                    <TableHead>
                      <TableRow>
                        <TableCell>Aluno</TableCell>
                        <TableCell>Situação</TableCell>
                        <TableCell>Ações</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {reservas.data.items.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell>{r.nomeAluno}</TableCell>
                          <TableCell>{situacao(r)}</TableCell>
                          <TableCell>{acoesReserva(r)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
                {!reservas.data.total && (
                  <Typography color="text.secondary">Nenhuma reserva.</Typography>
                )}
                {(reservas.data.total > 10 || page > 0) && (
                  <TablePagination
                    component="div"
                    count={reservas.data.total}
                    page={page}
                    rowsPerPage={10}
                    rowsPerPageOptions={[10]}
                    onPageChange={(_, p) => setPage(p)}
                  />
                )}
              </>
            )}
            {aula &&
              acessoReservas &&
              equipe &&
              ['scheduled', 'confirmed'].includes(aula.status) && (
                <Stack
                  sx={{ borderTop: 1, borderColor: 'divider', pt: 1, alignItems: 'flex-start' }}
                >
                  <CancelarSerieAula aulaId={aulaId} />
                </Stack>
              )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={ocupado}>
            Fechar
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!confirmacao}
        onClose={ocupado ? undefined : () => setConfirmacao(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Confirmar{' '}
          {confirmacao?.tipo === 'reservar'
            ? 'reserva'
            : confirmacao?.tipo === 'presenca'
              ? 'presença'
              : 'cancelamento'}
        </DialogTitle>
        <DialogContent>
          {erro && <Alert severity="error">{erro}</Alert>}
          <Typography>{confirmacao?.nome}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmacao(null)} disabled={ocupado}>
            Voltar
          </Button>
          <Button
            variant="contained"
            color={confirmacao?.tipo === 'cancelar' ? 'error' : 'primary'}
            onClick={executar}
            disabled={ocupado}
          >
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
