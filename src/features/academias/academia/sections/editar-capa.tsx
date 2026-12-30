'use client';

import type { Api } from 'src/lib/treinopp';

import { useSWRConfig } from 'swr';
import { useRef, useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Typography,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { enviarImagem } from 'src/lib/arquivos';
import { request, ApiError, academyPath } from 'src/lib/treinopp';
import { useImagemConta } from 'src/features/account/use-imagem-conta';

import { Iconify } from 'src/components/iconify';
import { salvarComFoto } from 'src/components/foto-cadastro/envio';
import { useFotoCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useAuthContext } from 'src/auth/hooks';

import { ErroGestao } from '../../gestao-campos';
import { podeAdministrar } from '../../gestao-regras';
import { AcademiaProfileCover } from './profile-cover';

type Props = { academia: Api['Academia']; atualizar: () => void };

export function CapaDaAcademia({ academia, atualizar }: Props) {
  const { selection } = useAuthContext();
  const { mutate } = useSWRConfig();
  const [editando, setEditando] = useState(false);
  const [sucesso, setSucesso] = useState(false);
  const [falha, setFalha] = useState<string>();
  const foto = useFotoCadastro(academia.capaId);
  const falhou = !!foto.error || !!(foto.url && falha === foto.url);
  const dados = {
    nome: academia.nome,
    sigla: academia.nome.charAt(0).toUpperCase(),
    avatarUrl: '',
  };
  const imagem = falhou ? undefined : foto.url;

  return (
    <Stack spacing={1.5} sx={{ mb: 3 }}>
      <Card>
        <AcademiaProfileCover
          {...dados}
          imagem={imagem}
          falhou={() => setFalha(imagem)}
          acao={
            podeAdministrar(selection, academia.id) && (
              <Button
                variant="contained"
                color="inherit"
                onClick={() => {
                  setEditando(true);
                  setSucesso(false);
                }}
                startIcon={<Iconify icon="solar:camera-bold" />}
                sx={{
                  bgcolor: 'common.white',
                  color: '#182c46',
                  '&:hover': { bgcolor: '#eef5ff' },
                  '&:focus-visible': { outline: '3px solid #8bcbff', outlineOffset: 3 },
                }}
              >
                Editar capa
              </Button>
            )
          }
        />
      </Card>
      {falhou && (
        <Alert
          severity="warning"
          action={
            <Button
              color="inherit"
              onClick={() => {
                setFalha(undefined);
                void foto.renovar();
              }}
            >
              Tentar novamente
            </Button>
          }
        >
          Não foi possível carregar a capa. Exibindo a imagem padrão.
        </Alert>
      )}
      {sucesso && (
        <Alert severity="success" onClose={() => setSucesso(false)}>
          Capa atualizada.
        </Alert>
      )}
      {editando && podeAdministrar(selection, academia.id) && (
        <Editor
          academia={academia}
          imagem={imagem}
          fechar={() => setEditando(false)}
          atualizar={atualizar}
          salvo={() => {
            setEditando(false);
            setSucesso(true);
            atualizar();
            void mutate(['espaco', selection?.accountId, academia.id, selection?.role]);
          }}
        />
      )}
    </Stack>
  );
}

function Editor({
  academia,
  imagem,
  fechar,
  salvo,
  atualizar,
}: Props & { imagem?: string; fechar: () => void; salvo: () => void }) {
  const foto = useImagemConta();
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<unknown>();
  const trava = useRef(false);
  const alterada = foto.arquivo !== undefined;
  const bloqueado = ocupado || foto.lendo;

  async function salvar() {
    if (trava.current || !alterada || bloqueado) return;
    trava.current = true;
    setOcupado(true);
    setErro(undefined);
    try {
      await salvarComFoto(
        foto.arquivo,
        foto.envio,
        (arquivo) => enviarImagem(academia.id, arquivo),
        (capaId) =>
          request<void>(academyPath(academia.id, '/capa'), {
            method: 'PUT',
            body: {
              capaId: capaId ?? null,
              anteriorId: academia.capaId ?? null,
            } satisfies Api['AlteracaoCapaAcademia'],
          })
      );
      salvo();
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) {
        atualizar();
        foto.limpar();
        setErro(
          new Error('A capa mudou durante a edição. Confira a imagem atual e escolha novamente.')
        );
      } else {
        setErro(e);
      }
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }

  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      slotProps={{
        paper: {
          sx: {
            mx: { xs: 1.5, sm: 4 },
            width: { xs: 'calc(100% - 24px)', sm: 'calc(100% - 64px)' },
          },
        },
      }}
      aria-labelledby="titulo-capa"
      onClose={(_, motivo) => {
        if (!ocupado && !(alterada && motivo === 'backdropClick')) fechar();
      }}
    >
      <DialogTitle id="titulo-capa">Editar capa</DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Card>
            <AcademiaProfileCover
              nome={academia.nome}
              sigla={academia.nome.charAt(0).toUpperCase()}
              avatarUrl=""
              imagem={alterada ? foto.previa : imagem}
            />
          </Card>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            sx={{ gap: 1.5, alignItems: { sm: 'center' } }}
          >
            <Button
              variant="outlined"
              startIcon={<Iconify icon="solar:upload-bold" />}
              disabled={bloqueado}
              onClick={foto.escolher}
            >
              Escolher imagem
            </Button>
            <input {...foto.entrada} aria-label="Imagem de capa" />
            {academia.capaId && foto.arquivo !== null && (
              <Button disabled={bloqueado} onClick={() => foto.limpar(true)}>
                Usar capa padrão
              </Button>
            )}
            {alterada && (
              <Button disabled={bloqueado} onClick={() => foto.limpar()}>
                Desfazer
              </Button>
            )}
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Use uma foto horizontal em JPG, PNG ou WebP de até 10 MB. A parte central fica visível
            em telas menores.
          </Typography>
          {foto.arquivo === null && (
            <Typography role="status" variant="body2">
              A capa padrão será restaurada ao salvar.
            </Typography>
          )}
          {foto.erro && <Alert severity="error">{foto.erro}</Alert>}
          <ErroGestao error={erro} />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          color="primary"
          disabled={!alterada || bloqueado || !!foto.erro}
          loading={ocupado}
          onClick={salvar}
        >
          Salvar capa
        </Button>
      </DialogActions>
    </Dialog>
  );
}
