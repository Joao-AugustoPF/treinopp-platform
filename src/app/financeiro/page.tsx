import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';

type Parametros = { mercadopago?: string | string[] };

export default async function RetornoFinanceiro({
  searchParams,
}: {
  searchParams: Promise<Parametros>;
}) {
  const query = await searchParams;
  const estado = typeof query.mercadopago === 'string' ? query.mercadopago : '';
  const conexao = estado === 'conectado' || estado === 'erro';
  const mensagem =
    estado === 'conectado'
      ? 'Consulte a situação da conexão na página de planos da academia.'
      : estado === 'erro'
        ? 'Não foi possível concluir a conexão. Volte aos planos para tentar novamente.'
        : estado === 'retorno'
          ? 'O retorno do checkout não confirma o pagamento. A situação será atualizada após a confirmação pela API.'
          : 'Consulte a situação das mensalidades e da conexão com o Mercado Pago no painel.';

  return (
    <Container component="main" maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
      <Card sx={{ p: { xs: 3, sm: 5 } }}>
        <Stack sx={{ gap: 3, alignItems: 'flex-start' }}>
          <Box>
            <Typography component="h1" variant="h4" gutterBottom>
              Financeiro
            </Typography>
            <Typography color="text.secondary">{mensagem}</Typography>
          </Box>
          <Button href={conexao ? '/plans/list/' : '/'} variant="contained">
            {conexao ? 'Consultar conexão da academia' : 'Voltar ao painel'}
          </Button>
        </Stack>
      </Card>
    </Container>
  );
}
