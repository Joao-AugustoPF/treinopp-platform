'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Checkbox,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { Dificuldade } from './lista';
import { useAcaoTreino } from '../dados';
import { VideoExercicio } from './ficha';
import { IconeTreino } from '../visual/icone';
import { FotoExercicio } from '../visual/midia';
import { PainelTreino } from '../visual/painel';
import { botaoPrincipal } from '../visual/controles';

export function ExercicioForm({
  exercicio,
  onClose,
  onArquivar,
}: {
  exercicio: Api['Exercicio'] | 'novo';
  onClose: () => void;
  onArquivar?: () => void;
}) {
  const atual = exercicio === 'novo' ? undefined : exercicio;
  const [nome, setNome] = useState(atual?.nome ?? '');
  const [descricao, setDescricao] = useState(atual?.descricao ?? '');
  const [videoId, setVideoId] = useState(atual?.videoId);
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [erro, setErro] = useState('');
  const [preview, setPreview] = useState(false);
  const campoNome = useRef<HTMLInputElement>(null);
  const campoVideo = useRef<HTMLInputElement>(null);
  const acao = useAcaoTreino();
  async function salvar() {
    setErro('');
    if (!nome.trim() || nome.trim().length > 160 || descricao.trim().length > 2000) {
      setErro('Informe um nome válido e uma descrição de até 2.000 caracteres.');
      if (!nome.trim() || nome.trim().length > 160) campoNome.current?.focus();
      return;
    }
    if (
      arquivo &&
      (arquivo.size > 50 * 1024 * 1024 ||
        !arquivo.size ||
        (arquivo.type ? arquivo.type !== 'video/mp4' : !/\.mp4$/i.test(arquivo.name)))
    ) {
      setErro('Selecione um vídeo MP4 de até 50 MiB.');
      return;
    }
    try {
      let id = videoId;
      if (arquivo) {
        const enviado = await acao.executar<{ id: number }>('/arquivos', {
          method: 'POST',
          body: new Blob([arquivo], { type: 'video/mp4' }),
        });
        if (!enviado) return;
        id = enviado.id;
        setVideoId(id);
        setArquivo(null);
      }
      await acao.executar(atual ? '/exercicios/' + atual.id : '/exercicios', {
        method: atual ? 'PUT' : 'POST',
        body: { nome: nome.trim(), descricao: descricao.trim(), ...(id ? { videoId: id } : {}) },
      });
      onClose();
    } catch {
      /* A mensagem permanece no painel. */
    }
  }
  return (
    <PainelTreino
      titulo={atual ? 'Editar exercício' : 'Novo exercício'}
      onFechar={onClose}
      ocupado={acao.ocupado}
      acoes={
        <>
          {onArquivar && (
            <Button
              color="inherit"
              sx={{ mr: 'auto', minHeight: 44 }}
              onClick={onArquivar}
              disabled={acao.ocupado}
              startIcon={<IconeTreino nome="arquivar" />}
            >
              Arquivar
            </Button>
          )}
          <Button
            variant="outlined"
            sx={{ minHeight: 44 }}
            onClick={onClose}
            disabled={acao.ocupado}
          >
            Cancelar
          </Button>
          <Button
            variant="contained"
            sx={botaoPrincipal}
            loading={acao.ocupado}
            aria-label={atual ? 'Salvar alterações' : 'Salvar exercício'}
            onClick={() => {
              void salvar();
            }}
          >
            Salvar
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, ml: 0.5 }}>
              {atual ? 'alterações' : 'exercício'}
            </Box>
          </Button>
        </>
      }
    >
      <Stack spacing={{ xs: 2, sm: 2.5 }}>
        {(erro || acao.erro) && <Alert severity="error">{erro || acao.erro}</Alert>}
        {atual?.movekit && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              bgcolor: 'action.hover',
              borderRadius: 2,
              p: 1.5,
            }}
          >
            <Box
              sx={{
                width: { xs: 72, sm: 88 },
                aspectRatio: '1',
                flexShrink: 0,
                borderRadius: 1.5,
                overflow: 'hidden',
              }}
            >
              <FotoExercicio exercicio={atual} />
            </Box>
            <Stack spacing={0.5} sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Dificuldade valor={atual.movekit.dificuldade} />
              <Typography variant="subtitle1">{atual.movekit.principais.join(' e ')}</Typography>
              <Typography variant="body2" color="text.secondary">
                {atual.movekit.equipamentos.join(' · ')}
              </Typography>
            </Stack>
          </Box>
        )}
        <TextField
          label="Nome do exercício"
          inputRef={campoNome}
          required
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 160 } }}
        />
        <TextField
          label="Descrição e instruções"
          multiline
          minRows={5}
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          helperText={descricao.length.toLocaleString('pt-BR') + ' / 2.000'}
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
        <Stack spacing={1}>
          <Typography variant="subtitle2">
            Vídeo de demonstração{' '}
            <Typography component="span" variant="body2" color="text.secondary">
              (opcional)
            </Typography>
          </Typography>
          <Button
            variant="outlined"
            onClick={() => campoVideo.current?.click()}
            disabled={acao.ocupado}
            sx={{ minHeight: 88, borderStyle: 'dashed', gap: 1.5 }}
          >
            <IconeTreino nome="video" width={24} />
            <Box component="span" sx={{ textAlign: 'left' }}>
              Selecionar vídeo
              <Typography
                component="span"
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block' }}
              >
                MP4 de até 50 MiB
              </Typography>
            </Box>
          </Button>
          <input
            ref={campoVideo}
            hidden
            type="file"
            accept="video/mp4,.mp4"
            onChange={(e) => setArquivo(e.target.files?.[0] ?? null)}
          />
          {arquivo && (
            <Typography variant="body2" role="status" sx={{ overflowWrap: 'anywhere' }}>
              {arquivo.name}
            </Typography>
          )}
        </Stack>
        {videoId && !arquivo && (
          <>
            <FormControlLabel
              control={
                <Checkbox checked={preview} onChange={(e) => setPreview(e.target.checked)} />
              }
              label="Visualizar vídeo vinculado"
            />
            {preview && <VideoExercicio id={videoId} />}
            <Button
              color="error"
              onClick={() => {
                setVideoId(undefined);
                setPreview(false);
              }}
            >
              Remover vínculo do vídeo
            </Button>
          </>
        )}
      </Stack>
    </PainelTreino>
  );
}
