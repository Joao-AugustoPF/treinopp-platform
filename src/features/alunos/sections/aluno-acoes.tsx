'use client';

import { useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Button,
  Dialog,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
} from '@mui/material';

import { AlunoFinanceiro } from 'src/features/financeiro/aluno-financeiro';
import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { AlunoForm } from './aluno-form';
import { AlunoConvite } from './aluno-convite';
import { Status, type IAluno } from '../types/aluno';
import { useAlunoAcoes } from '../hooks/use-aluno-acoes';
import { DeleteAlunoDialog } from './delete-aluno-dialog';
import { paraPainel, formularioAluno } from '../alunos-dados';

export type AcaoAluno = 'editar' | 'inativar' | 'reativar' | 'convite' | 'financeiro';
export function AlunoAcoesDialog({
  acao,
  aluno,
  onClose,
}: {
  acao: AcaoAluno;
  aluno: IAluno;
  onClose: VoidFunction;
}) {
  const { selection, account } = useAuthContext();
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const { salvar } = useAlunoAcoes();
  const [erro, setErro] = useState('');
  const [busy, setBusy] = useState(false);
  async function reativar() {
    setBusy(true);
    try {
      await salvar({ ...formularioAluno(aluno), status: Status.ACTIVE }, aluno.Id);
      toast.success('Aluno reativado.');
      onClose();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  if (acao === 'editar')
    return (
      <AlunoEdicao
        key={
          String(account?.id) + ':' + String(selection?.academyId) + ':' + String(selection?.role)
        }
        id={aluno.Id}
        onClose={onClose}
      />
    );
  if (acao === 'inativar') return <DeleteAlunoDialog id={aluno.Id} onClose={onClose} />;
  if (acao === 'convite') return <AlunoConvite id={aluno.Id} onClose={onClose} />;
  if (acao === 'financeiro')
    return (
      <Dialog open onClose={onClose} fullWidth maxWidth="lg" fullScreen={celular}>
        <DialogTitle
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
            p: { xs: 2, md: 3 },
          }}
        >
          <Box component="span" sx={{ overflowWrap: 'anywhere' }}>
            {aluno.Nome}
          </Box>
          <IconButton aria-label="Fechar" onClick={onClose}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ px: { xs: 2, md: 3 }, pt: 1, pb: 3 }}>
          <AlunoFinanceiro alunoId={Number(aluno.Id)} />
        </DialogContent>
      </Dialog>
    );
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>Reativar aluno</DialogTitle>
      <DialogContent>{erro && <Alert severity="error">{erro}</Alert>}</DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="contained" onClick={reativar} disabled={busy}>
          Confirmar reativação
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function AlunoEdicao({ id, onClose }: { id: string; onClose: VoidFunction }) {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const [aluno, setAluno] = useState<IAluno | null>(null);
  const [erro, setErro] = useState('');
  const [tentativa, setTentativa] = useState(0);
  useEffect(() => {
    if (!academia) return undefined;
    const controller = new AbortController();
    request<Api['Aluno']>(academyPath(academia, '/alunos/' + id), { signal: controller.signal })
      .then((dados) => {
        if (!controller.signal.aborted) setAluno(paraPainel(dados));
      })
      .catch((e: unknown) => {
        if (!controller.signal.aborted) setErro(errorMessage(e));
      });
    return () => controller.abort();
  }, [academia, id, tentativa]);
  if (aluno) return <AlunoForm open currentAluno={aluno} onClose={onClose} />;
  return (
    <Dialog open onClose={onClose}>
      <DialogTitle>Editar aluno</DialogTitle>
      <DialogContent>
        {erro ? (
          <Alert
            severity="error"
            action={
              <Button
                onClick={() => {
                  setErro('');
                  setTentativa((n) => n + 1);
                }}
              >
                Tentar novamente
              </Button>
            }
          >
            {erro}
          </Alert>
        ) : (
          'Carregando aluno...'
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}
