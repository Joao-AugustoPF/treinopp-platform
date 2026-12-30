import { useState } from 'react';

import {
  Stack,
  Alert,
  Dialog,
  Button,
  TextField,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { dadosResposta } from '../canais/regras';

export function SalvarResposta({
  academia,
  texto,
  fechar,
}: {
  academia: number;
  texto: string;
  fechar: (salvou: boolean) => void;
}) {
  const [titulo, setTitulo] = useState('');
  const [atalho, setAtalho] = useState('');
  const [conteudo, setConteudo] = useState(texto);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function salvar() {
    if (ocupado) return;
    const body = dadosResposta(titulo, atalho, conteudo);
    if (!body) {
      setErro(
        'Revise o título, o conteúdo e o atalho. Use apenas letras sem acentos, números, hífen ou sublinhado no atalho.'
      );
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      await request<Api['RespostaRapida']>(academyPath(academia, '/whatsapp/respostas-rapidas'), {
        method: 'POST',
        body,
      });
      fechar(true);
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Dialog open fullWidth maxWidth="sm" aria-labelledby="titulo-resposta">
      <DialogTitle id="titulo-resposta">Salvar resposta rápida</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 1 }}>
          <Alert severity="info">Compartilha com a equipe, sem enviar ao aluno.</Alert>
          <TextField
            label="Título da resposta"
            required
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            disabled={ocupado}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Atalho opcional"
            value={atalho}
            onChange={(e) => setAtalho(e.target.value)}
            disabled={ocupado}
            placeholder="/boasvindas"
          />
          <TextField
            multiline
            minRows={4}
            maxRows={10}
            label="Resposta para a equipe"
            required
            value={conteudo}
            onChange={(e) => setConteudo(e.target.value)}
            disabled={ocupado}
            helperText={conteudo.length + ' / 4.096'}
          />
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={() => fechar(false)}>
          Cancelar
        </Button>
        <Button loading={ocupado} onClick={() => void salvar()} variant="contained" color="primary">
          Salvar resposta
        </Button>
      </DialogActions>
    </Dialog>
  );
}
