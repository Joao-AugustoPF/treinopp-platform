'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  FormControlLabel,
} from '@mui/material';

import { enviarImagem } from 'src/lib/arquivos';
import { request, ApiError, academyPath } from 'src/lib/treinopp';
import { erroComunicacao } from 'src/features/notificacoes/erros';
import { usePerfilAcademia } from 'src/features/account/perfil-contexto';
import { validarNomePerfil } from 'src/features/academias/gestao-regras';

import { useAcaoPublicacao } from './dados';
import { MidiaPrivada } from './midia-privada';
import { textoPublicacao, publicacaoValida } from './regras';

export function FormPublicacao({
  academiaId,
  usuarioId,
  publicacao,
  fechar,
  salvo,
}: {
  academiaId: number;
  usuarioId: number;
  publicacao?: Api['Publicacao'];
  fechar: VoidFunction;
  salvo: VoidFunction;
}) {
  const perfil = usePerfilAcademia();
  const [nome, setNome] = useState('');
  const [nomeSolicitado, setNomeSolicitado] = useState(false);
  const [erroNome, setErroNome] = useState<string | null>(null);
  const campoNome = useRef<HTMLInputElement>(null);
  const faltaNome = !publicacao && (nomeSolicitado || perfil.data?.nome.trim() === '');
  const [conteudo, setConteudo] = useState(publicacao?.conteudo ?? '');
  const [midiaId, setMidiaId] = useState<number | null>(publicacao?.midiaId ?? null);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [notificar, setNotificar] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const upload = useRef<{ arquivo: File; id: number } | null>(null);
  const acao = useAcaoPublicacao();
  const podeTrocar = !publicacao || publicacao.autor.usuarioId === usuarioId;

  useEffect(() => {
    if (!arquivo) {
      setPreview(null);
      return undefined;
    }
    const url = URL.createObjectURL(arquivo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [arquivo]);

  const escolher = (file: File | undefined) => {
    if (!file) return;
    if (
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
      !file.size ||
      file.size > 10 * 1024 * 1024
    ) {
      setErro('Escolha uma imagem JPEG, PNG ou WebP de até 10 MB.');
      return;
    }
    setErro(null);
    setArquivo(file);
    setMidiaId(null);
    upload.current = null;
  };
  const remover = () => {
    setArquivo(null);
    setMidiaId(null);
    upload.current = null;
  };
  const salvar = async () => {
    if (enviando || acao.isPending) return;
    if (faltaNome) {
      const mensagem = validarNomePerfil(nome);
      if (mensagem) {
        setErroNome(mensagem);
        campoNome.current?.focus();
        return;
      }
    }
    try {
      textoPublicacao(conteudo);
      if (!arquivo) publicacaoValida(conteudo, midiaId);
      setErro(null);
      setEnviando(true);
      if (faltaNome) {
        const atualizado = await request<Api['Perfil']>(academyPath(academiaId, '/perfil'), {
          method: 'PATCH',
          body: { nome: nome.trim() },
        });
        perfil.atualizar(atualizado);
        setNomeSolicitado(false);
        setErroNome(null);
      }
      let id = midiaId;
      if (arquivo) {
        if (!upload.current || upload.current.arquivo !== arquivo)
          upload.current = { arquivo, id: await enviarImagem(academiaId, arquivo) };
        id = upload.current.id;
      }
      const body = publicacaoValida(conteudo, id);
      await acao.mutateAsync({
        id: publicacao?.id,
        method: publicacao ? 'PATCH' : 'POST',
        body: publicacao ? body : { ...body, notificar },
      });
      salvo();
      fechar();
    } catch (error) {
      if (!publicacao && error instanceof ApiError && error.code === 'perfil_sem_nome') {
        setNomeSolicitado(true);
        setErroNome('Informe seu nome para publicar.');
        return;
      }
      setErro(
        erroComunicacao(error) +
          (error instanceof ApiError && error.status === 0
            ? ' Confira o feed antes de reenviar.'
            : '')
      );
    } finally {
      setEnviando(false);
    }
  };
  return (
    <Dialog open onClose={enviando ? undefined : fechar} fullWidth maxWidth="sm">
      <DialogTitle>{publicacao ? 'Editar publicação' : 'Nova publicação'}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {faltaNome && (
            <TextField
              required
              autoFocus={nomeSolicitado}
              inputRef={campoNome}
              label="Seu nome no mural"
              value={nome}
              disabled={enviando}
              error={!!erroNome}
              helperText={erroNome || 'O nome também será salvo no seu perfil neste espaço.'}
              slotProps={{ htmlInput: { maxLength: 120 } }}
              onChange={(e) => {
                setNome(e.target.value);
                setErroNome(null);
              }}
            />
          )}
          <TextField
            label="Texto"
            disabled={enviando}
            fullWidth
            multiline
            minRows={4}
            value={conteudo}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
            onChange={(e) => setConteudo(e.target.value)}
          />
          {podeTrocar && (
            <Button
              component="label"
              variant="outlined"
              disabled={enviando}
              sx={{
                alignSelf: 'flex-start',
                '&:focus-within': { outline: '2px solid', outlineColor: 'primary.main' },
              }}
            >
              Escolher imagem
              <input
                style={{ position: 'absolute', width: 1, height: 1, opacity: 0 }}
                type="file"
                disabled={enviando}
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  escolher(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </Button>
          )}
          {!arquivo && midiaId !== null && (
            <MidiaPrivada
              academiaId={academiaId}
              arquivoId={midiaId}
              descricao="Imagem atual da publicação"
            />
          )}
          {preview && (
            <Box
              component="img"
              src={preview}
              alt="Prévia da imagem selecionada"
              sx={{
                width: 1,
                maxHeight: 240,
                objectFit: 'contain',
                borderRadius: 1.5,
                bgcolor: 'background.neutral',
              }}
            />
          )}
          {(arquivo || midiaId !== null) && (
            <Button onClick={remover} color="error" disabled={enviando}>
              Remover imagem
            </Button>
          )}
          {!podeTrocar && (
            <Typography variant="caption">
              A substituição da imagem é permitida ao autor.
            </Typography>
          )}
          {!publicacao && (
            <FormControlLabel
              disabled={enviando}
              control={
                <Checkbox checked={notificar} onChange={(e) => setNotificar(e.target.checked)} />
              }
              label="Solicitar notificação aos seguidores"
            />
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={enviando} onClick={fechar}>
          Cancelar
        </Button>
        <Button disabled={enviando} variant="contained" onClick={salvar}>
          {enviando ? 'Salvando...' : faltaNome ? 'Salvar nome e publicar' : 'Salvar'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
