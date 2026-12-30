import Box from '@mui/material/Box';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

export function HowDeleteAccountView() {
  return (
    <Container
      component="main"
      maxWidth="md"
      sx={{
        py: { xs: 4, sm: 8 },
        overflowWrap: 'anywhere',
        '& h1': { fontSize: { xs: '2rem', sm: '3rem' } },
      }}
    >
      <Typography component="h1" variant="h3" gutterBottom>
        Como excluir minha conta
      </Typography>
      <Typography variant="body1" sx={{ mb: 2 }}>
        Para garantir a segurança e o suporte especializado, a exclusão de contas no TreinOPP é
        realizada diretamente pelo responsável da academia.
      </Typography>
      <Box sx={{ mt: 2 }}>
        <Typography variant="h5" gutterBottom>
          Passo a passo para solicitar a exclusão da conta:
        </Typography>
        <Typography component="ol" sx={{ pl: 3 }}>
          <li>Procure o dono ou responsável da academia onde você está cadastrado.</li>
          <li>
            Solicite a ele que entre em contato com o suporte do TreinOPP para realizar a exclusão
            da sua conta.
          </li>
          <li>O responsável fará o contato conosco e sua conta será excluída com segurança.</li>
        </Typography>
      </Box>
      <Box sx={{ mt: 4 }}>
        <Typography variant="body1" sx={{ mb: 2 }}>
          Se preferir, você também pode enviar um e-mail diretamente para{' '}
          <b>joaoaugustopfpf@gmail.com</b> solicitando a exclusão da sua conta. Nossa equipe irá
          processar sua solicitação o mais breve possível.
        </Typography>
      </Box>
      <Box sx={{ mt: 4 }}>
        <Typography variant="body2" color="text.secondary">
          Dúvidas? Entre em contato com nosso suporte para mais informações.
        </Typography>
      </Box>
    </Container>
  );
}
