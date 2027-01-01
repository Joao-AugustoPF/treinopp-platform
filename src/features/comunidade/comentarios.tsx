'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  TextField,
  Pagination,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import { request, academyPath } from 'src/lib/treinopp';
import { erroComunicacao } from 'src/features/notificacoes/erros';
import { dataComunicacao, ConfirmarComunicacao } from 'src/features/notificacoes/aviso-item';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { EmptyContent } from 'src/components/empty-content';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useComunidade } from './dados';

type Acao =
  { tipo: 'enviar'; texto: string; chave: string } | { tipo: 'manter' | 'excluir'; id: number };
type Props = { academiaId: number; post: Api['Publicacao'] };

export function Comentarios({ academiaId, post }: Props) {
  const { selection, chave } = useComunidade();
  const client = useQueryClient();
  const [aberto, abrir] = useState(false);
  const [pagina, mudarPagina] = useState(1);
  const [texto, escrever] = useState('');
  const [remover, confirmar] = useState<number | null>(null);
  const tentativa = useRef<{ texto: string; chave: string } | null>(null);
  const admin = selection?.role === 'OWNER';
  const denunciados = admin && post.comentariosDenunciados;
  const base = academyPath(academiaId, '/comunidade/publicacoes/' + post.id + '/comentarios');
  const lista = useQuery({
    queryKey: [...chave, 'comentarios', post.id, pagina],
    queryFn: ({ signal }) =>
      request<Api['PaginaComentarioSocial']>(base + '?page=' + (pagina - 1) + '&pageSize=20', {
        signal,
      }),
    enabled: aberto,
    retry: false,
    staleTime: 0,
  });
  const acao = useMutation({
    mutationFn: async (a: Acao) => {
      if (a.tipo === 'enviar') {
        const body: Api['NovoComentarioSocial'] = { conteudo: a.texto };
        await request(base, { method: 'POST', body, idempotencyKey: a.chave });
      } else {
        await request(base + '/' + a.id + (a.tipo === 'manter' ? '/denuncia' : ''), {
          method: 'DELETE',
        });
      }
    },
    onSuccess: async (_, a) => {
      if (a.tipo === 'enviar') {
        escrever('');
        tentativa.current = null;
      }
      confirmar(null);
      if (a.tipo === 'enviar' || (a.tipo === 'excluir' && lista.data?.items.length === 1))
        mudarPagina(1);
      await client.invalidateQueries({ queryKey: chave });
    },
  });
  function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || acao.isPending) return;
    if (tentativa.current?.texto !== conteudo)
      tentativa.current = { texto: conteudo, chave: crypto.randomUUID() };
    acao.mutate({ tipo: 'enviar', ...tentativa.current });
  }
  function fechar() {
    if (!acao.isPending) {
      abrir(false);
      acao.reset();
    }
  }
  const paginas = Math.ceil((lista.data?.total ?? 0) / 20);
  const total = post.comentarios ?? 0;
  const erro = acao.isError ? erroComunicacao(acao.error) : null;
  return (
    <>
      <Button
        color={denunciados ? 'warning' : 'inherit'}
        variant={denunciados ? 'soft' : 'text'}
        startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
        onClick={() => {
          mudarPagina(1);
          abrir(true);
        }}
      >
        {denunciados
          ? 'Revisar comentários'
          : total === 1
            ? '1 comentário'
            : total
              ? total + ' comentários'
              : 'Comentar'}
      </Button>
      <Dialog
        open={aberto}
        onClose={fechar}
        fullWidth
        maxWidth="sm"
        aria-labelledby={'comentarios-' + post.id}
      >
        <DialogTitle id={'comentarios-' + post.id}>Comentários</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2.5}>
            <Box sx={{ p: 1.5, bgcolor: 'background.neutral', borderRadius: 1.5 }}>
              <Typography variant="subtitle2">{post.autor.nome}</Typography>
              <Typography
                variant="body2"
                sx={{
                  overflowWrap: 'anywhere',
                  display: '-webkit-box',
                  WebkitLineClamp: 3,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {post.conteudo}
              </Typography>
            </Box>
            {lista.isLoading && <CircularProgress size={24} sx={{ alignSelf: 'center' }} />}
            {lista.isError ? (
              <Alert
                severity="error"
                action={<Button onClick={() => lista.refetch()}>Tentar</Button>}
              >
                {erroComunicacao(lista.error)}
              </Alert>
            ) : (
              lista.data?.items.map((item) => {
                const podeExcluir =
                  admin ||
                  [post.autor.usuarioId, item.autor.usuarioId].includes(selection?.accountId ?? 0);
                return (
                  <Stack key={item.id} direction="row" spacing={1.5}>
                    <AvatarCadastro
                      nome={item.autor.nome}
                      fotoId={item.autor.fotoId ?? undefined}
                    />
                    <Box sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography variant="subtitle2">{item.autor.nome}</Typography>
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                        {item.conteudo}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {dataComunicacao(item.criadoEm)}
                      </Typography>
                      {admin && item.denunciado && (
                        <Alert severity="warning" sx={{ mt: 1 }}>
                          Comentário denunciado
                          <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                            <Button
                              disabled={acao.isPending}
                              onClick={() => acao.mutate({ tipo: 'manter', id: item.id })}
                            >
                              Manter
                            </Button>
                            <Button
                              color="error"
                              disabled={acao.isPending}
                              onClick={() => {
                                acao.reset();
                                confirmar(item.id);
                              }}
                            >
                              Excluir
                            </Button>
                          </Stack>
                        </Alert>
                      )}
                    </Box>
                    {podeExcluir && !item.denunciado && (
                      <MenuAcoes
                        nome={'Opções do comentário de ' + item.autor.nome}
                        desabilitado={acao.isPending}
                        opcoes={[
                          {
                            rotulo: 'Excluir',
                            icone: 'solar:trash-bin-trash-bold',
                            perigo: true,
                            executar: () => {
                              acao.reset();
                              confirmar(item.id);
                            },
                          },
                        ]}
                      />
                    )}
                  </Stack>
                );
              })
            )}
            {!lista.isError && lista.data && !lista.data.items.length && (
              <EmptyContent title="Ainda sem comentários" sx={{ py: 2 }} />
            )}
            {paginas > 1 && (
              <Pagination
                size="small"
                siblingCount={0}
                sx={{ alignSelf: 'center' }}
                count={paginas}
                page={pagina}
                onChange={(_, n) => mudarPagina(n)}
              />
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ display: 'block' }}>
          {erro && remover === null && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {erro}
            </Alert>
          )}
          <TextField
            label="Seu comentário"
            multiline
            maxRows={4}
            fullWidth
            value={texto}
            disabled={acao.isPending}
            onChange={(e) => escrever(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1.5 }}>
            <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>
              {texto.length} / 500
            </Typography>
            <Button onClick={fechar} disabled={acao.isPending}>
              Fechar
            </Button>
            <Button
              variant="contained"
              color="primary"
              disabled={!texto.trim() || acao.isPending || lista.isError}
              onClick={enviar}
            >
              Enviar
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>
      <ConfirmarComunicacao
        titulo="Excluir comentário?"
        descricao="Esta ação não pode ser desfeita."
        aberto={remover !== null}
        ocupado={acao.isPending}
        erro={erro}
        fechar={() => {
          confirmar(null);
          acao.reset();
        }}
        confirmar={() => {
          if (remover !== null) acao.mutate({ tipo: 'excluir', id: remover });
        }}
      />
    </>
  );
}
