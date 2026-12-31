'use client';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import { Alert, Stack, Button, Typography, CircularProgress } from '@mui/material';

import { request, type Api, academyPath } from 'src/lib/treinopp';

import { ConfirmDialog } from 'src/components/custom-dialog/confirm-dialog';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemAulas } from '../aulas-erros';
import { SeletorPessoaAula } from './seletor-pessoa-aula';

export function FilaAula({
  aulaId,
  podeGerir,
  podeEntrar,
  atualizar,
}: {
  aulaId: number;
  podeGerir: boolean;
  podeEntrar: boolean;
  atualizar: () => Promise<unknown>;
}) {
  const { account, selection } = useAuthContext();
  const academia = selection?.academyId;
  const caminho = '/aulas/' + aulaId + '/espera';
  const fila = useSWR(
    academia && account ? ['aulas-espera', account.id, academia, selection?.role, aulaId] : null,
    () => request<Api['PaginaEsperaAula']>(academyPath(academia!, caminho))
  );
  const [aluno, setAluno] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState('');
  const [saida, setSaida] = useState<number | null>(null);
  const selecionado = fila.data?.items.find((item) => item.id === saida);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);

  const executar = async (acao: 'entrar' | 'sair', id?: number) => {
    if (!academia || trava.current) return;
    trava.current = true;
    setOcupado(true);
    setMensagem('');
    setErro('');
    try {
      if (acao === 'entrar') {
        await request(academyPath(academia, caminho), {
          method: 'POST',
          body: podeGerir ? { alunoId: aluno } : {},
        });
        setAluno(null);
      } else {
        await request(academyPath(academia, caminho + '/' + id), { method: 'DELETE' });
      }
      setMensagem(acao === 'entrar' ? 'Entrada na fila confirmada.' : 'Saída da fila confirmada.');
    } catch (e) {
      setErro(mensagemAulas(e));
    } finally {
      try {
        await Promise.all([fila.mutate(), atualizar()]);
      } finally {
        trava.current = false;
        setOcupado(false);
      }
    }
  };

  return (
    <Stack spacing={1.5}>
      <Typography variant="subtitle1">Lista de espera</Typography>
      {mensagem && (
        <Alert severity="success" role="status">
          {mensagem}
        </Alert>
      )}
      {erro && <Alert severity="error">{erro}</Alert>}
      {fila.error && (
        <Alert severity="error">
          {mensagemAulas(fila.error)}{' '}
          <Button onClick={() => fila.mutate()}>Tentar novamente</Button>
        </Alert>
      )}
      {fila.isLoading && <CircularProgress size={24} />}
      {fila.data && !fila.data.items.length && (
        <Typography variant="body2" color="text.secondary">
          Fila vazia.
        </Typography>
      )}
      {fila.data?.items.map((item) => (
        <Stack
          key={item.id}
          direction="row"
          spacing={1}
          sx={{ alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
            {item.ordem}º · {item.nomeAluno}
          </Typography>
          <Button
            color="inherit"
            sx={{ color: 'text.secondary', flexShrink: 0, '&:hover': { color: 'error.main' } }}
            disabled={ocupado}
            onClick={() => setSaida(item.id)}
          >
            {podeGerir ? 'Remover da fila' : 'Sair da fila'}
          </Button>
        </Stack>
      ))}
      {selecionado && (
        <ConfirmDialog
          open
          title={podeGerir ? 'Remover da fila?' : 'Sair da fila?'}
          onClose={() => setSaida(null)}
          content={
            (podeGerir ? selecionado.nomeAluno : 'Você') + ' perderá a posição na lista de espera.'
          }
          action={
            <Button
              variant="contained"
              color="error"
              disabled={ocupado}
              onClick={() => {
                setSaida(null);
                void executar('sair', selecionado.id);
              }}
            >
              {podeGerir ? 'Remover' : 'Sair'}
            </Button>
          }
        />
      )}
      {podeEntrar &&
        (podeGerir ? (
          <Stack spacing={1}>
            <SeletorPessoaAula
              recurso="alunos"
              label="Selecionar aluno para a fila"
              id={aluno}
              onChange={(p) => setAluno(p?.id ?? null)}
            />
            <Button
              variant="soft"
              color="primary"
              sx={{ alignSelf: { sm: 'flex-end' } }}
              disabled={!aluno || ocupado}
              onClick={() => executar('entrar')}
            >
              Adicionar à fila
            </Button>
          </Stack>
        ) : (
          <Button
            variant="contained"
            color="primary"
            disabled={ocupado || !!fila.data?.items.length}
            onClick={() => executar('entrar')}
          >
            Entrar na fila
          </Button>
        ))}
    </Stack>
  );
}
