'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useEffect } from 'react';

import {
  Box,
  Tab,
  Card,
  Tabs,
  Alert,
  Stack,
  Button,
  Pagination,
  Typography,
  CardContent,
  CircularProgress,
} from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';
import { erroComunicacao } from 'src/features/notificacoes/erros';
import { dataComunicacao, ConfirmarComunicacao } from 'src/features/notificacoes/aviso-item';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { EmptyContent } from 'src/components/empty-content';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { Comentarios } from './comentarios';
import { MidiaPrivada } from './midia-privada';
import { FormPublicacao } from './form-publicacao';
import { podePublicar, permissoesPublicacao } from './regras';
import { useFeed, useComunidade, useAcaoPublicacao } from './dados';

export function ComunidadeView() {
  const { selection, academiaId } = useComunidade();
  const [pagina, setPagina] = useState(0);
  const [form, setForm] = useState<Api['Publicacao'] | 'nova' | null>(null);
  const [apagar, setApagar] = useState<number | null>(null);
  const admin = selection?.role === 'OWNER';
  const [denuncias, setDenuncias] = useState(false);
  const feed = useFeed(pagina, admin && denuncias);
  const acao = useAcaoPublicacao();
  const usuarioId = selection?.accountId ?? 0;
  const paginas = Math.max(1, Math.ceil((feed.data?.total ?? 0) / 10));
  useEffect(() => {
    if (feed.data && pagina >= paginas) setPagina(paginas - 1);
  }, [feed.data, pagina, paginas]);

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        sx={{ mb: 3 }}
        heading="Comunidade"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Comunidade' }]}
        action={
          podePublicar(selection?.role) && (
            <Button
              variant="contained"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={() => setForm('nova')}
            >
              Nova publicação
            </Button>
          )
        }
      />
      <Stack spacing={2.5}>
        {admin ? (
          <Tabs
            aria-label="Publicações da academia"
            value={denuncias ? 'denuncias' : 'feed'}
            onChange={(_, value) => {
              setPagina(0);
              setDenuncias(value === 'denuncias');
            }}
          >
            <Tab value="feed" label="Publicações" />
            <Tab value="denuncias" label="Denúncias" />
          </Tabs>
        ) : (
          <Typography variant="h5">Publicações</Typography>
        )}
        {acao.isError && apagar === null && (
          <Alert severity="error" onClose={acao.reset}>
            {erroComunicacao(acao.error)}
          </Alert>
        )}
        {feed.isError && (
          <Alert severity="error" action={<Button onClick={() => feed.refetch()}>Tentar</Button>}>
            {erroComunicacao(feed.error)}
          </Alert>
        )}
        {feed.isLoading && (
          <Box sx={{ textAlign: 'center', p: 3 }}>
            <CircularProgress />
          </Box>
        )}
        {feed.data && !feed.data.items.length && (
          <Card>
            <EmptyContent
              sx={{ py: 3 }}
              title={
                admin && denuncias ? 'Nenhuma denúncia pendente' : 'Nenhuma publicação encontrada'
              }
              description={
                admin && denuncias ? undefined : 'As publicações da academia aparecerão aqui.'
              }
            />
          </Card>
        )}
        {feed.data?.items.map((item) => {
          const permissoes = permissoesPublicacao(selection?.role, usuarioId, item);
          return (
            <Card key={item.id}>
              <CardContent>
                <Stack spacing={2}>
                  {admin && item.denunciada && (
                    <Alert
                      severity="warning"
                      sx={{ flexWrap: 'wrap' }}
                      action={
                        <Stack direction="row" spacing={1}>
                          <Button
                            disabled={acao.isPending}
                            onClick={() =>
                              acao.mutate({ id: item.id, method: 'DELETE', revisar: true })
                            }
                          >
                            Manter
                          </Button>
                          <Button
                            disabled={acao.isPending}
                            color="error"
                            onClick={() => setApagar(item.id)}
                          >
                            Excluir
                          </Button>
                        </Stack>
                      }
                    >
                      Publicação denunciada
                    </Alert>
                  )}
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                    <AvatarCadastro
                      nome={item.autor.nome}
                      fotoId={item.autor.fotoId ?? undefined}
                    />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                        {item.autor.nome}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {dataComunicacao(item.criadoEm)}
                      </Typography>
                    </Box>
                    <MenuAcoes
                      nome={'Opções da publicação de ' + item.autor.nome}
                      desabilitado={acao.isPending}
                      opcoes={[
                        permissoes.editar && {
                          rotulo: 'Editar',
                          icone: 'solar:pen-2-linear',
                          executar: () => setForm(item),
                        },
                        permissoes.excluir && {
                          rotulo: 'Excluir',
                          icone: 'solar:trash-bin-trash-bold',
                          perigo: true,
                          executar: () => {
                            acao.reset();
                            setApagar(item.id);
                          },
                        },
                      ]}
                    />
                  </Stack>
                  {item.conteudo && (
                    <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
                      {item.conteudo}
                    </Typography>
                  )}
                  {item.midiaId && academiaId && (
                    <MidiaPrivada
                      key={academiaId + ':' + item.midiaId}
                      academiaId={academiaId}
                      arquivoId={item.midiaId}
                      descricao="Imagem da publicação"
                    />
                  )}
                  <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                      pt: 1.5,
                      borderTop: 1,
                      borderColor: 'divider',
                      flexWrap: 'wrap',
                      alignItems: 'center',
                    }}
                  >
                    <Button
                      aria-pressed={item.curtida}
                      disabled={acao.isPending}
                      variant={item.curtida ? 'soft' : 'text'}
                      color={item.curtida ? 'primary' : 'inherit'}
                      onClick={() =>
                        acao.mutate({
                          id: item.id,
                          method: item.curtida ? 'DELETE' : 'PUT',
                          curtida: true,
                        })
                      }
                    >
                      {item.curtida ? 'Descurtir' : 'Curtir'} · {item.curtidas}
                    </Button>
                    {academiaId && (
                      <Comentarios
                        key={[academiaId, usuarioId, selection?.role, item.id].join(':')}
                        academiaId={academiaId}
                        post={item}
                      />
                    )}
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          );
        })}
        {paginas > 1 && (
          <Pagination
            sx={{ alignSelf: 'center' }}
            page={pagina + 1}
            count={paginas}
            onChange={(_, p) => setPagina(p - 1)}
          />
        )}
      </Stack>
      {form && academiaId && usuarioId > 0 && (
        <FormPublicacao
          key={JSON.stringify([academiaId, usuarioId, selection?.role])}
          academiaId={academiaId}
          usuarioId={usuarioId}
          publicacao={form === 'nova' ? undefined : form}
          fechar={() => setForm(null)}
          salvo={() => setPagina(0)}
        />
      )}
      <ConfirmarComunicacao
        titulo="Excluir publicação?"
        descricao="A publicação, os comentários e as curtidas serão removidos."
        aberto={apagar !== null}
        ocupado={acao.isPending}
        erro={acao.isError ? erroComunicacao(acao.error) : null}
        fechar={() => {
          setApagar(null);
          acao.reset();
        }}
        confirmar={() => {
          if (apagar !== null)
            acao.mutate({ id: apagar, method: 'DELETE' }, { onSuccess: () => setApagar(null) });
        }}
      />
    </DashboardContent>
  );
}
