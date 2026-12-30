import type { Api } from 'src/lib/treinopp';

import { Box, Stack, Divider, Checkbox, Typography, FormControlLabel } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { CartaoConta, EscolhaConta } from './secoes-conta';

type Privacidade = Api['PrivacidadePerfil'];
const atividades = [
  ['showWorkouts', 'Treinos', 'solar:dumbbell-small-linear'],
  ['showClasses', 'Aulas', 'solar:calendar-bold-duotone'],
  ['showProgress', 'Progresso', 'solar:chart-2-bold-duotone'],
  ['showEvaluation', 'Avaliações', 'solar:clipboard-check-bold-duotone'],
] as const;

export function PrivacidadeConta({
  valor,
  mudar,
  ocupado,
}: {
  valor: Privacidade;
  mudar: (p: Privacidade) => void;
  ocupado: boolean;
}) {
  return (
    <CartaoConta
      titulo="Privacidade"
      icone="solar:shield-user-bold-duotone"
      descricao="Escolha quem pode ver seu perfil e suas publicações neste espaço."
    >
      <EscolhaConta
        titulo="Visibilidade do perfil"
        valor={valor.publicProfile}
        mudar={(publicProfile) => mudar({ ...valor, publicProfile })}
        disabled={ocupado}
        opcoes={[
          {
            titulo: 'Comunidade',
            icone: 'solar:users-group-rounded-bold-duotone',
            texto: 'Visível para os membros deste espaço.',
            valor: true,
          },
          {
            titulo: 'Só eu',
            icone: 'solar:lock-keyhole-bold-duotone',
            texto: 'Seu perfil fica privado na comunidade.',
            valor: false,
          },
        ]}
      />
      <Divider />
      <Box>
        <Typography variant="subtitle2" component="h3">
          Atividades no aplicativo
        </Typography>
        <Typography variant="body2" sx={{ mt: 0.5, color: 'text.secondary' }}>
          Escolha as atividades que prefere mostrar. Progresso e avaliações continuam restritos a
          você e ao treinador responsável.
        </Typography>
        <Box
          role="group"
          aria-label="Atividades no aplicativo"
          sx={{
            mt: 1.5,
            display: 'grid',
            gap: 1,
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' },
          }}
        >
          {atividades.map(([key, label, icone]) => (
            <FormControlLabel
              key={key}
              labelPlacement="start"
              disabled={ocupado}
              sx={{
                m: 0,
                py: 0.25,
                pl: 1.5,
                pr: 0.25,
                borderRadius: 1.25,
                bgcolor: 'action.hover',
                justifyContent: 'space-between',
              }}
              label={
                <Stack component="span" spacing={1} direction="row" sx={{ alignItems: 'center' }}>
                  <Iconify icon={icone} width={20} sx={{ color: 'text.secondary' }} />
                  <Typography component="span" variant="body2">
                    {label}
                  </Typography>
                </Stack>
              }
              control={
                <Checkbox
                  checked={valor[key]}
                  onChange={(_, marcado) => mudar({ ...valor, [key]: marcado })}
                  sx={{ '[data-color-scheme="dark"] &.Mui-checked': { color: '#a9d5ff' } }}
                />
              }
            />
          ))}
        </Box>
      </Box>
    </CartaoConta>
  );
}
