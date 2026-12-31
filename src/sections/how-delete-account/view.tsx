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
        O pedido vale para sua conta TreinOPP em todos os espaços. Para sair de uma única academia,
        fale com a equipe da unidade.
      </Typography>
      <Box component="ol" sx={{ pl: 3, '& li': { mb: 1 } }}>
        <li>Abra o app e acesse Perfil → Privacidade.</li>
        <li>
          Toque em <strong>Solicitar exclusão da conta</strong> e confirme a solicitação.
        </li>
        <li>
          Guarde o protocolo. Enquanto o pedido estiver pendente, você pode cancelá-lo na mesma
          tela.
        </li>
      </Box>
      <Typography sx={{ my: 2 }}>
        Ainda sem convite? A opção também fica na tela de seleção de espaços. A equipe TreinOPP
        analisa a solicitação antes de concluir a exclusão.
      </Typography>
      <Typography variant="h6" component="h2" gutterBottom>
        Sem acesso ao app
      </Typography>
      <Typography>
        Envie o pedido pelo e-mail de cadastro para{' '}
        <a href="mailto:joaoaugustopfpf@gmail.com">joaoaugustopfpf@gmail.com</a>. Não envie senhas,
        documentos ou informações de saúde.
      </Typography>
    </Container>
  );
}
