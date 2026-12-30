import type { Api } from 'src/lib/treinopp';

import { useRef, useEffect } from 'react';

import { Box, Stack, Button, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { MapaLeitura, EscolherRegiao } from './anatomia/mapa-corporal';

const grupos: Record<string, string> = {
  consentimento: 'Autorização',
  objetivo: 'Objetivo',
  nivel: 'Experiência',
  equipamentos: 'Preferências',
  formato: 'Preferências',
  barreira: 'Rotina',
  apoio: 'Acompanhamento',
  agenda: 'Rotina',
  experiencia: 'Experiência',
  pausa: 'Experiência',
  autonomia: 'Prioridades',
  foco: 'Prioridades',
  frequencia: 'Rotina',
  duracao: 'Rotina',
  saude: 'Saúde',
  condicao: 'Saúde',
  dor: 'Movimento',
  regiao: 'Movimento',
  restricao: 'Cuidados',
  evitar: 'Cuidados',
};

export function PerguntaTriagem({
  pergunta,
  ocupado,
  responder,
}: {
  pergunta: Api['PerguntaTriagem'];
  ocupado: boolean;
  responder: (
    valor: string,
    lado?: Api['AcaoTriagem']['lado'],
    figura?: Api['AcaoTriagem']['figura']
  ) => void;
}) {
  const titulo = useRef<HTMLHeadingElement>(null);
  const mapa = pergunta.id.startsWith('regiao');
  const dias = pergunta.id === 'frequencia';
  useEffect(() => {
    titulo.current?.focus();
  }, [pergunta.id]);
  return (
    <Stack spacing={mapa ? 1.5 : 2.5} aria-busy={ocupado}>
      <Box>
        <Typography variant="overline" color="primary.main">
          {grupos[pergunta.id] ?? 'Mapa corporal'}
        </Typography>
        <Typography
          id="questao-triagem"
          component="h2"
          variant={pergunta.id === 'consentimento' ? 'h6' : 'h5'}
          ref={titulo}
          tabIndex={-1}
          sx={{ outline: 'none', mt: 0.5 }}
        >
          {pergunta.texto}
        </Typography>
      </Box>
      {pergunta.ponto && (
        <MapaLeitura pontos={[pergunta.ponto]} figura={pergunta.figura} compacto />
      )}
      {mapa ? (
        <EscolherRegiao
          key={pergunta.id}
          pergunta={pergunta}
          ocupado={ocupado}
          responder={responder}
        />
      ) : (
        <Box
          role="group"
          aria-labelledby="questao-triagem"
          sx={{
            display: 'grid',
            gridTemplateColumns: dias ? 'repeat(auto-fit, minmax(88px, 1fr))' : '1fr',
            gap: 1,
          }}
        >
          {pergunta.opcoes.map(({ valor, rotulo }) => (
            <Button
              key={valor}
              disabled={ocupado}
              size="large"
              variant={
                pergunta.id === 'consentimento' && valor === 'sim' ? 'contained' : 'outlined'
              }
              color={pergunta.id === 'consentimento' && valor === 'sim' ? 'primary' : 'inherit'}
              onClick={() => responder(valor)}
              sx={{
                minHeight: 50,
                height: 'auto',
                px: 2,
                py: 1.25,
                textAlign: 'left',
                justifyContent: dias ? 'center' : 'space-between',
                '&:hover': { borderColor: 'primary.main' },
              }}
              endIcon={dias ? undefined : <Iconify icon="solar:arrow-right-linear" width={18} />}
            >
              {rotulo}
            </Button>
          ))}
        </Box>
      )}
    </Stack>
  );
}
