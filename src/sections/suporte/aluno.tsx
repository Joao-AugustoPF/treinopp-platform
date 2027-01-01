'use client';

import Box from '@mui/material/Box';
import Link from '@mui/material/Link';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

import { Logo } from 'src/components/logo';
import { Iconify } from 'src/components/iconify';

const email = 'joaoaugustopfpf@gmail.com';

const assuntos = [
  {
    titulo: 'Conta e convite',
    icone: 'solar:lock-keyhole-bold-duotone',
    texto:
      'Use a conta vinculada à sua academia ou ao personal. Se o seu espaço não aparecer, confira o e-mail com a equipe e toque em Usar convite.',
  },
  {
    titulo: 'Treinos e aulas',
    icone: 'solar:calendar-bold-duotone',
    texto:
      'Confira o espaço selecionado no Perfil. Para alterar uma ficha, uma reserva ou sua matrícula, fale com a equipe desse espaço.',
  },
  {
    titulo: 'Comunidade',
    icone: 'solar:shield-user-bold-duotone',
    texto:
      'Para denunciar uma publicação, informe o espaço e a data da postagem ao suporte. Não encaminhe fotos nem dados de outras pessoas.',
  },
];

export function SuporteAlunoView() {
  return (
    <Container component="main" maxWidth="md" sx={{ py: { xs: 3, md: 7 } }}>
      <Logo isSingle={false} href="/suporte/" aria-label="TreinOPP, suporte ao aluno" />
      <Paper
        variant="outlined"
        sx={{ mt: 3, p: { xs: 3, sm: 4 }, borderRadius: 3, bgcolor: 'background.neutral' }}
      >
        <Typography component="h1" variant="h3" gutterBottom>
          Suporte ao aluno
        </Typography>
        <Typography sx={{ maxWidth: 580 }}>
          Precisa de ajuda com o app? Conte o que aconteceu e informe o modelo do aparelho. Evite
          enviar senhas, códigos de acesso e dados de saúde.
        </Typography>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          spacing={2}
          sx={{ mt: 3, alignItems: { xs: 'flex-start', sm: 'center' } }}
        >
          <Button
            size="large"
            variant="contained"
            color="primary"
            startIcon={<Iconify icon="solar:letter-bold-duotone" />}
            href={`mailto:${email}?subject=TreinOPP%20-%20Suporte%20ao%20aluno`}
          >
            Enviar e-mail
          </Button>
          <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
            {email}
          </Typography>
        </Stack>
      </Paper>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 3,
          py: 4,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        {assuntos.map(({ titulo, icone, texto }) => (
          <Box component="section" key={titulo}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
              <Iconify icon={icone} sx={{ color: 'primary.main' }} width={24} aria-hidden />
              <Typography component="h2" variant="h6">
                {titulo}
              </Typography>
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {texto}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box
        component="nav"
        aria-label="Dados da conta"
        sx={{ display: 'flex', flexWrap: 'wrap', gap: 3, mt: 3 }}
      >
        <Link href="/privacy-policy/" underline="always">
          Política de privacidade
        </Link>
        <Link href="/how-delete-account/" underline="always">
          Como excluir minha conta
        </Link>
      </Box>
    </Container>
  );
}
