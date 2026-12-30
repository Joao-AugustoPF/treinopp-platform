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

import { useAuthContext } from 'src/auth/hooks';

import { mensagemAulas } from '../aulas-erros';
import { SeletorPessoaAula } from './seletor-pessoa-aula';
import { useAcoesAulas, useDetalheAula, useReservasAula } from '../hooks';
import { vagasDaAula, chaveDaReserva, formatarHorarioAula } from '../aulas-dados';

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

  const situacao = (r: Api['Reserva']) =>
    r.cancelada ? 'Cancelada' : r.presenca ? 'Presença registrada' : 'Reservada';
  const acoesReserva = (r: Api['Reserva']) =>
    !r.cancelada &&
    !r.presenca && (
      <>
        {podePresenca && aula && aula.status !== 'cancelled' && (
          <Button
            size="small"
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
            size="small"
            color="error"
            onClick={() => {
              setErro('');
              setConfirmacao({ tipo: 'cancelar', id: r.id, nome: r.nomeAluno });
            }}
          >
            Cancelar
          </Button>
        )}
      </>
    );

  return (
    <>
      <Dialog open onClose={ocupado ? undefined : onClose} fullWidth maxWidth="md">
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
              <>
                <Typography variant="h6">{aula.nome}</Typography>
                <Typography>
                  {formatarHorarioAula(horarioLocal(aula.inicio, fuso))} até{' '}
                  {formatarHorarioAula(horarioLocal(aula.fim, fuso))} · {aula.local}
                </Typography>
                <Typography>
                  Vagas disponíveis {vagasDaAula(aula)} de {aula.capacidade}
                </Typography>
              </>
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
                <Stack spacing={1} sx={{ display: { xs: 'flex', sm: 'none' } }}>
                  {reservas.data.items.map((r) => (
                    <Stack
                      key={r.id}
                      sx={{ p: 1.5, border: 1, borderColor: 'divider', borderRadius: 1 }}
                    >
                      <Typography sx={{ fontWeight: 'medium' }}>{r.nomeAluno}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {situacao(r)}
                      </Typography>
                      <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                        {acoesReserva(r)}
                      </Stack>
                    </Stack>
                  ))}
                </Stack>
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
                {!reservas.data.total && (
                  <Typography color="text.secondary">Nenhuma reserva.</Typography>
                )}
                <TablePagination
                  component="div"
                  count={reservas.data.total}
                  page={page}
                  rowsPerPage={10}
                  rowsPerPageOptions={[10]}
                  onPageChange={(_, p) => setPage(p)}
                />
              </>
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
          <Button variant="contained" onClick={executar} disabled={ocupado}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
