import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Dialog,
  Switch,
  Divider,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogContent,
  DialogActions,
  useMediaQuery,
  LinearProgress,
  InputAdornment,
  FormControlLabel,
} from '@mui/material';

import { request, ApiError, academyPath, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useRecursoIA } from './dados';
import { extrairTexto } from './importar-material';

type Material = Api['MaterialIA'];
type Tipo = Material['tipo'];
const tipos: Record<Tipo, string> = {
  duvida: 'Pergunta frequente',
  metodo: 'Método',
  protocolo: 'Protocolo',
  exemplo: 'Exemplo de conversa',
  documento: 'Documento',
  pdf: 'PDF',
  video: 'Vídeo',
};
const icones: Record<Tipo, string> = {
  duvida: 'solar:chat-round-dots-bold-duotone',
  metodo: 'solar:layers-linear',
  protocolo: 'solar:clipboard-check-bold-duotone',
  exemplo: 'solar:user-speak-bold-duotone',
  documento: 'solar:document-text-bold-duotone',
  pdf: 'solar:document-text-bold-duotone',
  video: 'solar:play-circle-bold-duotone',
};
const novo = (tipo: Tipo): Material => ({
  id: crypto.randomUUID(),
  versao: 0,
  tipo,
  titulo: '',
  texto: '',
  atendimento: false,
});

export function Biblioteca() {
  const { base, data, isLoading, error, mutate } =
    useRecursoIA<Api['BibliotecaIA']>('/ia/materiais');
  const [registro, abrir] = useState<Material>();
  const [busca, filtrar] = useState('');
  const [aviso, informar] = useState('');
  const lista = data?.materiais ?? [];
  const resultados = lista.filter((m) =>
    [m.titulo, tipos[m.tipo], m.texto].join(' ').toLowerCase().includes(busca.trim().toLowerCase())
  );
  const cheia = lista.length >= 64;
  return (
    <Card>
      <Stack spacing={2} sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6" component="h2">
            Minha biblioteca
          </Typography>
          <Label>{lista.length}/64</Label>
          <Box sx={{ flex: 1 }} />
          <Button
            variant="contained"
            color="primary"
            disabled={cheia || !data || !!error}
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={() => abrir(novo('duvida'))}
          >
            Novo material
          </Button>
        </Stack>
        {aviso && (
          <Alert severity="success" onClose={() => informar('')}>
            {aviso}
          </Alert>
        )}
        {isLoading && <LinearProgress />}
        {error ? (
          <Alert severity="error" action={<Button onClick={() => void mutate()}>Atualizar</Button>}>
            Não foi possível abrir a biblioteca.
          </Alert>
        ) : (
          data && (
            <>
              {lista.length > 0 ? (
                <TextField
                  label="Buscar material"
                  size="small"
                  value={busca}
                  onChange={(e) => filtrar(e.target.value)}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon="eva:search-fill" />
                        </InputAdornment>
                      ),
                    },
                  }}
                />
              ) : (
                <Stack
                  spacing={2}
                  sx={{ bgcolor: 'background.neutral', p: { xs: 2, sm: 3 }, borderRadius: 2 }}
                >
                  <Typography variant="subtitle1">O que seus agentes precisam saber?</Typography>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,minmax(0,1fr))' },
                      gap: 1.5,
                    }}
                  >
                    {(['duvida', 'documento', 'video'] as const).map((tipo, i) => (
                      <Button
                        key={tipo}
                        variant="outlined"
                        color="inherit"
                        sx={{
                          justifyContent: 'flex-start',
                          minHeight: 60,
                          px: 2,
                          bgcolor: 'background.paper',
                        }}
                        startIcon={<Iconify color="primary.main" width={24} icon={icones[tipo]} />}
                        onClick={() => abrir(novo(tipo))}
                      >
                        {['Perguntas e respostas', 'PDF ou documento', 'Vídeo e transcrição'][i]}
                      </Button>
                    ))}
                  </Box>
                </Stack>
              )}
              {lista.length > 0 && !resultados.length && (
                <Typography color="text.secondary">Nenhum material encontrado.</Typography>
              )}
              <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
                {resultados.map((m) => (
                  <Stack
                    key={m.id}
                    direction="row"
                    sx={{ gap: 1.5, alignItems: 'center', py: 1.5 }}
                  >
                    <Box
                      sx={{
                        display: 'grid',
                        placeItems: 'center',
                        width: 42,
                        height: 42,
                        borderRadius: 1.5,
                        bgcolor: 'background.neutral',
                        flexShrink: 0,
                      }}
                    >
                      <Iconify icon={icones[m.tipo]} width={25} />
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                        {m.titulo}
                      </Typography>
                      <Stack
                        direction="row"
                        sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {tipos[m.tipo]}
                        </Typography>
                        <Label color={m.atendimento ? 'success' : 'default'}>
                          {m.atendimento ? 'WhatsApp' : 'Uso interno'}
                        </Label>
                      </Stack>
                    </Box>
                    <IconButton aria-label={'Editar ' + m.titulo} onClick={() => abrir(m)}>
                      <Iconify icon="solar:pen-bold" />
                    </IconButton>
                  </Stack>
                ))}
              </Stack>
              <Typography color="text.secondary" variant="caption">
                Selecione “Minha biblioteca” nas fontes do agente. Só o que você liberar entra no
                WhatsApp.
              </Typography>
            </>
          )
        )}
      </Stack>
      {registro && (
        <EditorMaterial
          registro={registro}
          base={base}
          fechar={() => abrir(undefined)}
          concluido={(msg) => {
            abrir(undefined);
            informar(msg);
            void mutate();
          }}
        />
      )}
    </Card>
  );
}

function EditorMaterial({
  registro,
  base,
  fechar,
  concluido,
}: {
  registro: Material;
  base: string;
  fechar: () => void;
  concluido: (msg: string) => void;
}) {
  const { selection } = useAuthContext();
  const [valor, set] = useState(registro);
  const pequeno = useMediaQuery((t) => t.breakpoints.down('sm'));
  const [video, selecionar] = useState<File>();
  const [confirmacao, confirmar] = useState<'sair' | 'excluir'>();
  const [erro, falha] = useState('');
  const [ocupado, aguardar] = useState(false);
  const enviando = useRef(false);
  const alterar = (campos: Partial<Material>) => set((v) => ({ ...v, ...campos }));
  const limite = valor.tipo === 'duvida' ? 600 : 32000;
  const caminho = base + '/' + registro.id;
  const sair = () => {
    if (ocupado) return;
    if (video || valor !== registro) confirmar('sair');
    else fechar();
  };
  async function importar(file: File) {
    falha('');
    aguardar(true);
    try {
      const texto = await extrairTexto(file);
      alterar({
        texto,
        titulo: valor.titulo || file.name.replace(/\.[^.]+$/, '').slice(0, 120),
        tipo:
          valor.tipo === 'video'
            ? 'video'
            : file.name.toLowerCase().endsWith('.pdf')
              ? 'pdf'
              : valor.tipo === 'pdf'
                ? 'documento'
                : valor.tipo,
      });
    } catch (e) {
      falha(errorMessage(e));
    } finally {
      aguardar(false);
    }
  }
  async function gravar(remover = false) {
    if (enviando.current || !selection) return;
    enviando.current = true;
    aguardar(true);
    falha('');
    confirmar(undefined);
    try {
      if (remover) {
        await request(caminho + '/remover', { method: 'POST', body: { versao: registro.versao } });
      } else {
        const { tipo, titulo, texto, versao, atendimento } = valor;
        let videoId = tipo === 'video' ? valor.videoId : undefined;
        if (tipo === 'video' && video) {
          const arquivo = await request<{ id: number }>(
            academyPath(selection.academyId, '/arquivos'),
            { method: 'POST', body: video }
          );
          videoId = arquivo.id;
          selecionar(undefined);
          alterar({ videoId });
        }
        const body: Api['EntradaMaterialIA'] = {
          tipo,
          titulo,
          texto,
          versao,
          atendimento,
          videoId,
        };
        await request(caminho, { method: 'PUT', body });
      }
      concluido(remover ? 'Material excluído.' : 'Material salvo.');
    } catch (e) {
      falha(
        e instanceof ApiError && e.status === 400
          ? 'Revise o arquivo e retire dados pessoais, contatos e credenciais.'
          : errorMessage(e)
      );
    } finally {
      aguardar(false);
      enviando.current = false;
    }
  }
  const precisaVideo = valor.tipo === 'video' && !video && !valor.videoId;
  return (
    <>
      <Dialog
        open
        onClose={sair}
        fullScreen={pequeno}
        fullWidth
        maxWidth="sm"
        aria-labelledby="titulo-material"
      >
        <DialogTitle id="titulo-material">
          {valor.versao ? 'Editar material' : 'Novo material'}
        </DialogTitle>
        <DialogContent>
          <Stack sx={{ pt: 1 }} spacing={2.5}>
            {ocupado && <LinearProgress />}
            {erro && <Alert severity="error">{erro}</Alert>}
            <TextField
              select
              disabled={ocupado}
              label="Formato"
              value={valor.tipo}
              onChange={(e) => alterar({ tipo: e.target.value as Tipo, atendimento: false })}
            >
              {(Object.keys(tipos) as Tipo[]).map((t) => (
                <MenuItem key={t} value={t}>
                  {tipos[t]}
                </MenuItem>
              ))}
            </TextField>
            {valor.tipo === 'video' && (
              <Button
                component="label"
                variant="outlined"
                disabled={ocupado}
                startIcon={<Iconify icon={icones.video} />}
              >
                {video?.name || (valor.videoId ? 'Substituir vídeo' : 'Selecionar MP4 · até 50 MB')}
                <input
                  type="file"
                  hidden
                  accept="video/mp4"
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (!f) return;
                    if (f.type !== 'video/mp4' || f.size > 50 * 1024 * 1024) {
                      falha('Use um MP4 de até 50 MB.');
                      return;
                    }
                    falha('');
                    selecionar(f);
                    alterar({
                      titulo: valor.titulo || f.name.replace(/\.mp4$/i, '').slice(0, 120),
                    });
                  }}
                />
              </Button>
            )}
            {valor.tipo !== 'duvida' && (
              <Button
                component="label"
                variant="soft"
                color="primary"
                disabled={ocupado || !!valor.texto}
                startIcon={<Iconify icon="solar:document-text-bold-duotone" />}
              >
                {valor.tipo === 'video'
                  ? 'Importar legenda ou transcrição'
                  : 'Importar PDF, DOCX, TXT ou MD'}
                <input
                  hidden
                  type="file"
                  accept={valor.tipo === 'video' ? '.vtt,.srt,.txt' : '.docx,.pdf,.txt,.md'}
                  onChange={(e) => {
                    const f = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (f) void importar(f);
                  }}
                />
              </Button>
            )}
            <TextField
              required
              disabled={ocupado}
              label={valor.tipo === 'duvida' ? 'Pergunta' : 'Título'}
              value={valor.titulo}
              slotProps={{ htmlInput: { maxLength: 120 } }}
              onChange={(e) => alterar({ titulo: e.target.value })}
            />
            <TextField
              required
              disabled={ocupado}
              label={
                valor.tipo === 'duvida'
                  ? 'Resposta aprovada'
                  : valor.tipo === 'video'
                    ? 'Descrição ou transcrição'
                    : 'Conteúdo revisado'
              }
              multiline
              minRows={4}
              maxRows={10}
              value={valor.texto}
              helperText={
                'Sem dados pessoais ou senhas · ' +
                valor.texto.length.toLocaleString('pt-BR') +
                ' / ' +
                limite.toLocaleString('pt-BR')
              }
              onChange={(e) => alterar({ texto: e.target.value })}
              error={valor.texto.length > limite}
            />
            <FormControlLabel
              disabled={ocupado}
              control={
                <Switch
                  checked={valor.atendimento}
                  onChange={(_, atendimento) => alterar({ atendimento })}
                />
              }
              label="Liberar para atendimento pelo WhatsApp"
            />
            {valor.atendimento && (
              <Typography variant="caption" color="text.secondary">
                {valor.tipo === 'duvida'
                  ? 'Em modo automático, a pergunta exata envia esta resposta.'
                  : valor.tipo === 'video'
                    ? 'O pedido “vídeo” seguido do título permite compartilhar o MP4.'
                    : 'Trechos relevantes podem entrar nos rascunhos para revisão.'}
              </Typography>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          {!!valor.versao && (
            <IconButton
              aria-label="Excluir material"
              color="error"
              sx={{ mr: 'auto' }}
              disabled={ocupado}
              onClick={() => confirmar('excluir')}
            >
              <Iconify icon="solar:trash-bin-trash-bold" />
            </IconButton>
          )}
          <Button disabled={ocupado} onClick={sair}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            disabled={
              ocupado ||
              precisaVideo ||
              !valor.titulo.trim() ||
              !valor.texto.trim() ||
              valor.texto.length > limite
            }
            onClick={() => void gravar()}
          >
            Salvar material
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!confirmacao}
        aria-labelledby="confirmar-material"
        onClose={() => confirmar(undefined)}
      >
        <DialogTitle id="confirmar-material">
          {confirmacao === 'excluir' ? 'Excluir material?' : 'Descartar alterações?'}
        </DialogTitle>
        <DialogActions>
          <Button autoFocus onClick={() => confirmar(undefined)}>
            Voltar
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => (confirmacao === 'excluir' ? void gravar(true) : fechar())}
          >
            {confirmacao === 'excluir' ? 'Excluir' : 'Descartar'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
