import { useState } from 'react';

import { Alert, Stack, Button, Typography } from '@mui/material';

import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

export function DocumentoNota({
  academia,
  notaId,
  chave,
}: {
  academia: string;
  notaId: number;
  chave: string;
}) {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [copiada, setCopiada] = useState(false);
  async function baixar() {
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      const doc = await request<Api['DocumentoFiscal']>(
        academyPath(academia, '/fiscal/notas/' + notaId + '/xml')
      );
      if (doc.chave !== chave || !doc.xml) throw new Error('Confira a identificação da nota.');
      const url = URL.createObjectURL(
        new Blob([Uint8Array.from(atob(doc.xml), (c) => c.charCodeAt(0))], {
          type: 'application/xml',
        })
      );
      const link = document.createElement('a');
      link.href = url;
      link.download = 'NFSe-' + doc.chave + '.xml';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  async function copiar() {
    setErro('');
    try {
      await navigator.clipboard.writeText(chave);
      setCopiada(true);
    } catch {
      setErro('Selecione a chave acima e copie manualmente.');
    }
  }
  return (
    <Stack spacing={1} sx={{ minWidth: 0 }}>
      <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
        Chave {chave}
      </Typography>
      <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
        <Button
          size="small"
          loading={ocupado}
          variant="soft"
          color="primary"
          startIcon={<Iconify icon="solar:download-bold" />}
          onClick={() => void baixar()}
        >
          Baixar XML
        </Button>
        <Button
          size="small"
          onClick={() => void copiar()}
          startIcon={<Iconify icon="solar:copy-bold" />}
        >
          {copiada ? 'Chave copiada' : 'Copiar chave'}
        </Button>
      </Stack>
      {erro && <Alert severity="error">{erro}</Alert>}
    </Stack>
  );
}
