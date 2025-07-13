'use client';

import { m } from 'framer-motion';
import { useEffect } from 'react';

import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Box from '@mui/material/Box';

import { ForbiddenIllustration } from 'src/assets/illustrations';

import { varBounce, MotionContainer } from 'src/components/animate';

import { JWT_STORAGE_KEY } from 'src/auth/context/jwt/constant';

// ----------------------------------------------------------------------

export default function InsufficientPermissionsPage() {
  useEffect(() => {
    // Limpar qualquer sessão residual
    sessionStorage.removeItem(JWT_STORAGE_KEY);
    localStorage.removeItem(JWT_STORAGE_KEY);
  }, []);

  const handleSignOut = () => {
    // Redirecionar para a página de login
    window.location.href = '/auth/jwt/sign-in';
  };

  return (
    <Container
      component={MotionContainer}
      sx={{
        textAlign: 'center',
        py: { xs: 10, md: 20 },
      }}
    >
      <m.div variants={varBounce('in')}>
        <Typography variant="h3" sx={{ mb: 2 }}>
          Acesso Restrito
        </Typography>
      </m.div>

      <m.div variants={varBounce('in')}>
        <Typography sx={{ color: 'text.secondary', mb: 4 }}>
          Você não tem permissões adequadas para acessar este sistema.
          <br />
          Entre em contato com o administrador da sua academia para solicitar acesso.
        </Typography>
      </m.div>

      <m.div variants={varBounce('in')}>
        <ForbiddenIllustration sx={{ my: { xs: 5, sm: 10 } }} />
      </m.div>

      <m.div variants={varBounce('in')}>
        <Box sx={{ mt: 5 }}>
          <Button size="large" variant="contained" onClick={handleSignOut} sx={{ mr: 2 }}>
            Voltar ao Login
          </Button>
        </Box>
      </m.div>
    </Container>
  );
}
