import type { Api } from 'src/lib/treinopp';

import { Box, Alert, Stack, Typography } from '@mui/material';

import { MapaLeitura } from './anatomia/mapa-corporal';

type Ficha = Api['FichaTriagem'];
export function ResumoTriagem({ ficha }: { ficha: Ficha }) {
  return (
    <Stack spacing={2}>
      {!!ficha.pontos?.length && <MapaLeitura pontos={ficha.pontos} figura={ficha.figura} />}
      {ficha.revisao && (
        <Alert severity="warning">Converse com o aluno e escolha os exercícios permitidos.</Alert>
      )}
      <Box
        component="dl"
        sx={{
          m: 0,
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 140px), 1fr))',
        }}
      >
        {ficha.resumo?.map(({ campo, resposta }) => (
          <Box key={campo}>
            <Typography component="dt" variant="caption" color="text.secondary">
              {campo}
            </Typography>
            <Typography component="dd" variant="subtitle2" sx={{ m: 0 }}>
              {resposta}
            </Typography>
          </Box>
        ))}
      </Box>
    </Stack>
  );
}
