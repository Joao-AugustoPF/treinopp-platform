import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Alert,
  Stack,
  Button,
  Dialog,
  DialogTitle,
  ListItemText,
  DialogContent,
  DialogActions,
  LinearProgress,
  ListItemButton,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useAcaoTreino, useRecursoTreino } from 'src/features/treinos/dados';

import { Erro, Paginas } from './consulta';

type Props = { aluno: Api['CentralAluno']; fechar: () => void; concluido: () => void };

export function AtribuirTreino({ aluno, fechar, concluido }: Props) {
  const [page, setPage] = useState(0);
  const [id, selecionar] = useState<number>();
  const acao = useAcaoTreino();
  const modelos = useRecursoTreino<Api['PaginaModeloTreino']>(
    '/modelos-treino?pageSize=10&page=' + page
  );
  const escolhido = modelos.data?.items.find((m) => m.id === id && !m.arquivadoEm);
  async function confirmar() {
    if (acao.ocupado || !escolhido || modelos.error) return;
    try {
      await acao.executar('/treinos', {
        method: 'POST',
        body: { alunoId: aluno.id, modeloId: escolhido.id },
      });
    } catch {
      // useAcaoTreino mantém o erro no formulário para correção.
      return;
    }
    concluido();
  }
  return (
    <Dialog
      fullWidth
      maxWidth="sm"
      open
      aria-labelledby="titulo-modelo-central"
      onClose={acao.ocupado ? undefined : fechar}
    >
      <DialogTitle id="titulo-modelo-central" sx={{ overflowWrap: 'anywhere' }}>
        Treino de {aluno.nome}
      </DialogTitle>
      <DialogContent>
        <Stack spacing={1}>
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
          {modelos.error ? (
            <Erro erro={modelos.error} repetir={modelos.atualizar} />
          ) : !modelos.data ? (
            <LinearProgress />
          ) : !modelos.data.total ? (
            <Alert
              severity="info"
              action={
                <Button component={RouterLink} href={paths.treino.list}>
                  Ver modelos
                </Button>
              }
            >
              Crie um modelo para começar.
            </Alert>
          ) : (
            <>
              {modelos.data.items.map((m) => (
                <ListItemButton
                  key={m.id}
                  disabled={acao.ocupado || !!m.arquivadoEm}
                  aria-pressed={m.id === id}
                  selected={m.id === id}
                  onClick={() => selecionar(m.id)}
                  sx={{ borderRadius: 1, overflowWrap: 'anywhere' }}
                >
                  <ListItemText
                    primary={m.nome}
                    secondary={m.tipo + ' · ' + m.frequenciaSemanal + '× por semana'}
                  />
                </ListItemButton>
              ))}
              <Paginas
                total={modelos.data.total}
                page={page}
                mudar={(v) => {
                  selecionar(undefined);
                  setPage(v);
                }}
              />
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" disabled={acao.ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={acao.ocupado || !escolhido || !!modelos.error}
          onClick={confirmar}
        >
          Atribuir treino
        </Button>
      </DialogActions>
    </Dialog>
  );
}
