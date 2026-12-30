import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Switch,
  Dialog,
  Divider,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
  FormControlLabel,
} from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { provedores } from './dados';

type Entrada = Api['EntradaAssistenteIA'];
type Config = Api['AssistenteIA'];
const origens = {
  ausente: 'Não configurado',
  servidor: 'Conta do servidor',
  academia: 'Chave da academia',
  bloqueada: 'Chave indisponível',
};
const opcoes = [
  ['chat', 'Chat e agentes', 'Cota compartilhada pela equipe.'],
  ['respostasHabilitadas', 'Sugestões no WhatsApp', 'Até 6 mensagens filtradas. Envio manual.'],
  ['treinosHabilitados', 'Sugestões de treino', 'Revisão pelo treinador.'],
] as const;

export function ConfigurarAssistente({
  atual,
  academia,
  fechar,
  salvo,
}: {
  atual: Config;
  academia: number;
  fechar: () => void;
  salvo: (res: Config) => void;
}) {
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  const [dados, setDados] = useState<Entrada>({
    provedor: atual.provedor,
    chat: atual.chat,
    aoAbrir: atual.aoAbrir,
    tom: atual.tom,
    instrucoes: atual.instrucoes,
    respostasHabilitadas: atual.respostasHabilitadas,
    treinosHabilitados: atual.treinosHabilitados,
  });
  const [acao, setAcao] = useState<'manter' | 'gravar' | 'remover'>('manter');
  const [modelo, setModelo] = useState('');
  const [chave, setChave] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const conexao = atual.conexoes.find((c) => c.provedor === dados.provedor);
  const disponivel = atual.provedoresDisponiveis.includes(dados.provedor);
  const gravar = acao === 'gravar' || (!disponivel && atual.cofre && acao !== 'remover');
  const mudar = (v: Partial<Entrada>) => {
    setDados((d) => ({ ...d, ...v }));
    setErro('');
  };
  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    if (
      gravar &&
      (!/^[!-~]{12,1000}$/.test(chave.trim()) ||
        !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,119}$/.test(modelo.trim()))
    ) {
      setErro('Confira a chave e o identificador do modelo.');
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      const body: Entrada = {
        ...dados,
        ...(gravar ? { credencial: { chave: chave.trim(), modelo: modelo.trim() } } : {}),
        ...(acao === 'remover' ? { removerCredencial: true } : {}),
      };
      const result = await request<Config>(academyPath(academia, '/ia/assistente'), {
        method: 'PUT',
        body,
      });
      salvo(result);
    } catch (causa) {
      setErro(errorMessage(causa) + ' Confira modelo, chave e instruções. Remova dados pessoais.');
    } finally {
      setChave('');
      setOcupado(false);
    }
  }
  return (
    <Dialog
      open
      fullWidth
      fullScreen={celular}
      maxWidth="md"
      aria-labelledby="titulo-config-ia"
      onClose={(_, reason) => {
        if (!ocupado && reason === 'escapeKeyDown' && !chave) fechar();
      }}
    >
      <DialogTitle id="titulo-config-ia">
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Iconify icon="solar:settings-bold-duotone" width={28} />
          Configurar assistente
        </Stack>
      </DialogTitle>
      <DialogContent dividers>
        <Box
          id="form-assistente"
          component="form"
          onSubmit={salvar}
          sx={{
            display: 'grid',
            gap: 3,
            gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'repeat(2,minmax(0,1fr))' },
          }}
        >
          <Stack spacing={2.25}>
            <Typography variant="h6">Conexão</Typography>
            <TextField
              select
              label="Provedor"
              value={dados.provedor}
              disabled={ocupado}
              onChange={(e) => {
                mudar({ provedor: e.target.value as Entrada['provedor'] });
                setAcao('manter');
                setChave('');
                setModelo('');
              }}
            >
              <MenuItem value="openai">ChatGPT (OpenAI)</MenuItem>
              <MenuItem value="anthropic">Claude (Anthropic)</MenuItem>
            </TextField>
            {conexao && (
              <Box sx={{ overflowWrap: 'anywhere' }}>
                <Label color={disponivel ? 'success' : 'warning'}>{origens[conexao.origem]}</Label>
                {conexao.modelo && (
                  <Typography sx={{ mt: 1 }} variant="body2">
                    Modelo · {conexao.modelo}
                  </Typography>
                )}
              </Box>
            )}
            {atual.cofre ? (
              <Stack spacing={1}>
                {disponivel && acao !== 'remover' && (
                  <Button
                    variant="soft"
                    color="primary"
                    disabled={ocupado}
                    onClick={() => {
                      setChave('');
                      setModelo(conexao?.modelo ?? '');
                      setAcao(gravar ? 'manter' : 'gravar');
                    }}
                  >
                    {gravar ? 'Manter chave atual' : 'Trocar chave e modelo'}
                  </Button>
                )}
                {conexao?.origem === 'academia' && acao !== 'gravar' && (
                  <Button
                    color="error"
                    disabled={ocupado}
                    onClick={() => {
                      setAcao(acao === 'remover' ? 'manter' : 'remover');
                      mudar({
                        chat: false,
                        respostasHabilitadas: false,
                        aoAbrir: false,
                        treinosHabilitados: false,
                      });
                    }}
                  >
                    {acao === 'remover' ? 'Manter credencial' : 'Remover chave da academia'}
                  </Button>
                )}
              </Stack>
            ) : (
              <Box
                component="details"
                sx={{
                  typography: 'caption',
                  color: 'text.secondary',
                  '& summary': { cursor: 'pointer' },
                }}
              >
                <summary>Como usar uma chave própria?</summary>
                Configure IA_CHAVE na API e no serviço de mensagens.
              </Box>
            )}
            {gravar && (
              <>
                <TextField
                  label="Modelo"
                  required
                  disabled={ocupado}
                  helperText={
                    'ID do modelo na ' + (dados.provedor === 'openai' ? 'OpenAI.' : 'Anthropic.')
                  }
                  value={modelo}
                  onChange={(e) => setModelo(e.target.value)}
                />
                <TextField
                  label="Chave de API"
                  type="password"
                  autoComplete="new-password"
                  required
                  disabled={ocupado}
                  value={chave}
                  onChange={(e) => setChave(e.target.value)}
                  helperText="Chave cifrada. O provedor pode cobrar por pedido."
                />
              </>
            )}
            {acao === 'remover' && (
              <Alert severity="warning">
                Ao salvar, a chave de {provedores[dados.provedor]} será excluída e todas as funções
                de IA ficarão desligadas.
              </Alert>
            )}
            <Divider />
            <Typography variant="h6">Estilo</Typography>
            <TextField
              select
              disabled={ocupado}
              label="Tom de voz"
              value={dados.tom}
              onChange={(e) => mudar({ tom: e.target.value as Entrada['tom'] })}
            >
              <MenuItem value="acolhedor">Acolhedor</MenuItem>
              <MenuItem value="direto">Direto</MenuItem>
              <MenuItem value="formal">Formal</MenuItem>
            </TextField>
            <TextField
              multiline
              minRows={4}
              disabled={ocupado}
              label="Instruções da academia"
              placeholder="Ex. Pergunte o turno de preferência."
              slotProps={{ htmlInput: { maxLength: 1200 } }}
              value={dados.instrucoes}
              onChange={(e) => mudar({ instrucoes: e.target.value })}
              helperText={
                dados.instrucoes.length +
                ' / 1.200 · Visível à equipe e ao provedor. Evite dados pessoais.'
              }
            />
          </Stack>
          <Stack spacing={2.25}>
            <Typography variant="h6">Recursos</Typography>
            {opcoes.map(([campo, titulo, descricao]) => (
              <Stack
                key={campo}
                spacing={1}
                sx={{ pb: 2, borderBottom: 1, borderColor: 'divider', borderBottomStyle: 'dashed' }}
              >
                <FormControlLabel
                  sx={{ m: 0, justifyContent: 'space-between', gap: 1 }}
                  labelPlacement="start"
                  label={<Typography variant="subtitle2">{titulo}</Typography>}
                  control={
                    <Switch
                      checked={dados[campo]}
                      disabled={ocupado || acao === 'remover'}
                      onChange={(_, v) =>
                        mudar({
                          [campo]: v,
                          ...(campo === 'respostasHabilitadas' && !v ? { aoAbrir: false } : {}),
                        })
                      }
                    />
                  }
                />
                <Typography variant="caption" color="text.secondary">
                  {descricao}
                </Typography>
                {campo === 'respostasHabilitadas' && dados.respostasHabilitadas && (
                  <>
                    <TextField
                      select
                      size="small"
                      sx={{ mt: 1 }}
                      label="Quando sugerir"
                      value={dados.aoAbrir ? 'abrir' : 'manual'}
                      disabled={ocupado}
                      onChange={(e) => mudar({ aoAbrir: e.target.value === 'abrir' })}
                    >
                      <MenuItem value="manual">Quando eu pedir</MenuItem>
                      <MenuItem value="abrir">Ao abrir uma conversa</MenuItem>
                    </TextField>
                    {dados.aoAbrir && (
                      <Typography variant="caption">
                        Cada nova mensagem de texto atribuída pode consumir cota ao abrir.
                      </Typography>
                    )}
                    {!atual.respostasElegiveis && (
                      <Alert severity="warning">
                        O operador ainda precisa liberar as sugestões.
                      </Alert>
                    )}
                  </>
                )}
              </Stack>
            ))}
            <Typography variant="body2" color="text.secondary">
              {atual.limiteDiario} pedidos por dia. Falhas também contam.
            </Typography>
          </Stack>
        </Box>
      </DialogContent>
      {erro && <Alert severity="error">{erro}</Alert>}
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button
          type="submit"
          form="form-assistente"
          loading={ocupado}
          color={acao === 'remover' ? 'error' : 'primary'}
          variant="contained"
        >
          {acao === 'remover' ? 'Confirmar remoção' : 'Salvar configuração'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
