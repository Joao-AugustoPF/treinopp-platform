'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Tooltip,
  TextField,
  IconButton,
  ButtonBase,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
  CircularProgress,
} from '@mui/material';

import { request, type Api, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';

import { dadosResposta } from './regras';
import { canalPath, chaveCanais } from './dados';

type Resposta = Api['RespostaRapida'];
type Edicao = { id?: number; titulo: string; atalho: string; conteudo: string };
const vazio: Edicao = { titulo: '', atalho: '', conteudo: '' };

export function RespostasRapidas({
  conta,
  academia,
  papel,
}: {
  conta: string;
  academia: string;
  papel: string;
}) {
  const base = canalPath(academia, '/respostas-rapidas');
  const lista = useSWR(chaveCanais('respostas', conta, academia, papel), () =>
    request<Resposta[]>(base)
  );
  const [edicao, setEdicao] = useState<Edicao>();
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<number>();
  const termo = busca.trim().toLocaleLowerCase('pt-BR');
  const respostas = lista.data?.filter((r) =>
    [r.titulo, r.atalho, r.conteudo].some((v) => v?.toLocaleLowerCase('pt-BR').includes(termo))
  );
  const [remover, setRemover] = useState<Resposta>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  function abrir(item?: Resposta) {
    setErro('');
    setEdicao(item ? { ...item, atalho: item.atalho ?? '' } : { ...vazio });
  }
  async function salvar() {
    if (!edicao || ocupado) return;
    const dados = dadosResposta(edicao.titulo, edicao.atalho, edicao.conteudo);
    if (!dados) {
      setErro('Informe título, conteúdo e um atalho válido, se desejar.');
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      const item = await request<Resposta>(base + (edicao.id ? '/' + edicao.id : ''), {
        method: edicao.id ? 'PUT' : 'POST',
        body: dados,
      });
      if (lista.data) {
        await lista.mutate(
          (atual) =>
            !atual
              ? atual
              : edicao.id
                ? atual.map((r) => (r.id === item.id ? item : r))
                : [...atual, item],
          false
        );
      }
      setEdicao(undefined);
      setBusca('');
      void lista.mutate();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  async function excluir() {
    if (!remover || ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await request(base + '/' + remover.id, { method: 'DELETE' });
      if (lista.data) {
        await lista.mutate((atual) => atual?.filter((r) => r.id !== remover.id), false);
      }
      setRemover(undefined);
      void lista.mutate();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 }, '&:last-child': { pb: { xs: 2, sm: 3 } } }}>
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', flexGrow: 1 }}>
              <Iconify
                icon="solar:chat-round-line-bold-duotone"
                width={26}
                sx={{ color: 'info.main' }}
              />
              <Typography variant="h6" component="h2">
                Respostas rápidas
              </Typography>
              {!!lista.data?.length && <Label>{lista.data.length}</Label>}
            </Stack>
            <Button
              variant="contained"
              size="small"
              color="primary"
              startIcon={<Iconify icon="mingcute:add-line" />}
              aria-label="Nova resposta"
              sx={{
                minHeight: 36,
                minWidth: 36,
                '& .MuiButton-startIcon': { mx: { xs: 0, sm: 0.75 } },
              }}
              onClick={() => abrir()}
            >
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Nova resposta
              </Box>
            </Button>
          </Stack>
          {lista.isLoading && <CircularProgress size={24} />}
          {lista.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => lista.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(lista.error)}
            </Alert>
          )}
          {(busca || (lista.data?.length ?? 0) > 5) && (
            <TextField
              size="small"
              label="Buscar resposta"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          )}
          {!lista.error && !respostas?.length && lista.data && (
            <EmptyContent
              title={termo ? 'Nenhuma resposta encontrada' : 'Nenhuma resposta salva'}
              imgUrl="/assets/icons/empty/ic-chat-empty.svg"
              sx={{ py: { xs: 0, sm: 2 } }}
              slotProps={{
                img: { alt: '', sx: { maxWidth: { xs: 64, sm: 100 } } },
                title: { variant: 'body2', sx: { color: 'text.secondary' } },
              }}
            />
          )}
          {respostas?.map((r) => (
            <Stack
              key={r.id}
              direction="row"
              sx={{
                alignItems: 'flex-start',
                gap: 1,
                pt: 2,
                borderTop: 1,
                borderColor: 'divider',
                borderTopStyle: 'dashed',
              }}
            >
              <ButtonBase
                aria-expanded={aberta === r.id}
                onClick={() => setAberta(aberta === r.id ? undefined : r.id)}
                sx={{
                  minWidth: 0,
                  flex: 1,
                  textAlign: 'left',
                  gap: 1,
                  borderRadius: 1,
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                }}
              >
                <Iconify
                  icon={
                    aberta === r.id ? 'solar:alt-arrow-down-linear' : 'solar:alt-arrow-right-linear'
                  }
                  width={16}
                  sx={{ color: 'text.secondary' }}
                />
                <Box component="span" sx={{ minWidth: 0, flex: 1 }}>
                  <Typography
                    component="span"
                    variant="subtitle2"
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 1,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    {r.titulo}{' '}
                    {r.atalho && (
                      <Label
                        color="primary"
                        sx={{
                          maxWidth: 1,
                          height: 'auto',
                          minHeight: 22,
                          whiteSpace: 'normal',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {r.atalho}
                      </Label>
                    )}
                  </Typography>
                  <Typography
                    component="span"
                    variant="body2"
                    color="text.secondary"
                    noWrap={aberta !== r.id}
                    sx={{
                      display: 'block',
                      mt: 0.5,
                      ...(aberta === r.id && { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }),
                    }}
                  >
                    {r.conteudo}
                  </Typography>
                </Box>
              </ButtonBase>
              <Stack direction="row" spacing={0.5}>
                <Tooltip title="Editar">
                  <IconButton aria-label={'Editar ' + r.titulo} onClick={() => abrir(r)}>
                    <Iconify icon="solar:pen-2-linear" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="Remover">
                  <IconButton
                    aria-label={'Remover ' + r.titulo}
                    onClick={() => {
                      setErro('');
                      setRemover(r);
                    }}
                    sx={{ '&:hover': { color: 'error.main' } }}
                  >
                    <Iconify icon="solar:trash-bin-trash-bold" />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          ))}
          <Dialog
            open={!!edicao}
            onClose={() => !ocupado && setEdicao(undefined)}
            fullWidth
            maxWidth="sm"
          >
            <DialogTitle>{edicao?.id ? 'Editar resposta' : 'Nova resposta'}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erro && <Alert severity="error">{erro}</Alert>}
                {edicao && (
                  <>
                    <TextField
                      label="Nome"
                      autoFocus
                      fullWidth
                      disabled={ocupado}
                      value={edicao.titulo}
                      onChange={(e) => setEdicao({ ...edicao, titulo: e.target.value })}
                    />
                    <TextField
                      label="Atalho (opcional)"
                      helperText="Ex. /oi · Até 40 letras sem acento, números, hífen ou _."
                      disabled={ocupado}
                      value={edicao.atalho}
                      onChange={(e) => setEdicao({ ...edicao, atalho: e.target.value })}
                    />
                    <TextField
                      label="Conteúdo"
                      disabled={ocupado}
                      multiline
                      minRows={4}
                      value={edicao.conteudo}
                      onChange={(e) => setEdicao({ ...edicao, conteudo: e.target.value })}
                    />
                  </>
                )}
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setEdicao(undefined)}>
                Cancelar
              </Button>
              <Button variant="contained" disabled={ocupado} onClick={salvar}>
                Salvar
              </Button>
            </DialogActions>
          </Dialog>
          <Dialog open={!!remover} onClose={() => !ocupado && setRemover(undefined)}>
            <DialogTitle>Remover resposta?</DialogTitle>
            <DialogContent>
              {remover?.titulo}
              {erro && <Alert severity="error">{erro}</Alert>}
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setRemover(undefined)}>
                Cancelar
              </Button>
              <Button variant="contained" color="error" disabled={ocupado} onClick={excluir}>
                Remover
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </CardContent>
    </Card>
  );
}
