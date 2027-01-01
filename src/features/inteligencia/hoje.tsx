import type { Api } from 'src/lib/treinopp';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Divider,
  Typography,
  LinearProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { useRecursoIA } from './dados';
import { dataHora } from '../atendimento/regras';

const rotulos = {
  triagem: 'Avaliar em particular',
  ausencia: 'Retomar contato',
  avaliacao: 'Avaliação',
  conclusao: 'Pedir retorno',
};
const icones = {
  triagem: 'solar:document-text-bold-duotone',
  ausencia: 'solar:history-bold-duotone',
  avaliacao: 'solar:calendar-bold-duotone',
  conclusao: 'solar:dumbbell-large-linear',
};

export function Hoje({
  analisar,
  atendimento,
}: {
  analisar: (pedido: string) => void;
  atendimento: () => void;
}) {
  const { data, error, mutate } = useRecursoIA<Api['ResumoDiaIA']>('/ia/prioridades', 60000);
  const canal = useRecursoIA<Api['PainelCanalIA']>('/whatsapp/assistentes', 30000);
  const fuso = useEspacoAtual().data?.fuso;
  const gestao = useAuthContext().selection?.role !== 'SUPPORT';
  if (error)
    return (
      <Alert severity="error" action={<Button onClick={() => void mutate()}>Atualizar</Button>}>
        Não foi possível consultar o resumo.
      </Alert>
    );
  if (!data) return <LinearProgress />;
  const indicadores = [
    { titulo: 'Aulas hoje', qtd: data.aulas, icone: 'solar:calendar-bold-duotone' },
    {
      titulo: 'Avaliações hoje',
      qtd: data.avaliacoes,
      icone: 'solar:clipboard-check-bold-duotone',
    },
    ...(gestao
      ? [
          {
            titulo: 'Treinos concluídos',
            qtd: data.concluidos,
            icone: 'solar:dumbbell-large-linear',
          },
          {
            titulo: 'Sem atividade há ' + data.dias + ' dias ou mais',
            qtd: data.ausentes,
            icone: 'solar:history-bold-duotone',
          },
        ]
      : []),
  ];
  const briefing =
    'Organize as três prioridades de hoje e sugira uma ação para cada uma. Use só estes totais do meu espaço. ' +
    indicadores.map((i) => i.titulo + ' = ' + i.qtd).join('. ') +
    '.';
  return (
    <Stack spacing={2.5}>
      <Card variant="outlined" sx={{ p: { xs: 2, sm: 3 }, boxShadow: 'none' }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 2.5 }}>
          <Typography variant="h6" component="h2">
            Resumo do dia
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button
            color="primary"
            variant="soft"
            onClick={() => analisar(briefing)}
            startIcon={<Iconify icon="solar:stars-bold-duotone" />}
          >
            Analisar no chat
          </Button>
        </Stack>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: {
              xs: 'repeat(2,minmax(0,1fr))',
              md: gestao ? 'repeat(4,minmax(0,1fr))' : '1fr 1fr',
            },
            gap: 2,
          }}
        >
          {indicadores.map((i) => (
            <Stack
              key={i.titulo}
              direction={{ xs: 'column', sm: 'row' }}
              sx={{ gap: 1.5, alignItems: { xs: 'flex-start', sm: 'center' } }}
            >
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: '50%',
                  lineHeight: 0,
                  bgcolor: 'primary.lighter',
                  color: 'primary.dark',
                }}
              >
                <Iconify icon={i.icone} width={24} />
              </Box>
              <Box>
                <Typography variant="h4">{i.qtd}</Typography>
                <Typography color="text.secondary" variant="body2">
                  {i.titulo}
                </Typography>
              </Box>
            </Stack>
          ))}
        </Box>
      </Card>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'minmax(0,2fr) minmax(280px,1fr)' },
          gap: 2.5,
          alignItems: 'start',
        }}
      >
        <Card sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
            Próximas ações
          </Typography>
          <Stack divider={<Divider sx={{ borderStyle: 'dashed' }} />}>
            {data.prioridades.map((p) => (
              <Stack
                key={p.alunoId}
                direction="row"
                sx={{ gap: 1.5, alignItems: 'center', py: 1.5 }}
              >
                <Iconify
                  icon={icones[p.motivo]}
                  width={24}
                  sx={{
                    color:
                      p.motivo === 'triagem'
                        ? 'error.main'
                        : p.motivo === 'ausencia'
                          ? 'warning.main'
                          : 'text.secondary',
                  }}
                />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere' }}>
                    {p.nome}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {rotulos[p.motivo]}
                    {p.motivo === 'ausencia'
                      ? ' · ' + p.dias + ' dias'
                      : p.motivo === 'avaliacao' && p.horario && fuso
                        ? ' · ' + dataHora(p.horario, fuso)
                        : ''}
                  </Typography>
                </Box>
                <Button
                  component={RouterLink}
                  href={
                    p.motivo === 'triagem'
                      ? paths.aluno.details(String(p.alunoId)) + '?tab=triagem'
                      : p.motivo === 'avaliacao'
                        ? paths.aluno.details(String(p.alunoId))
                        : '/atendimento/?alunoId=' + p.alunoId
                  }
                  variant="outlined"
                  size="small"
                >
                  {p.motivo === 'triagem'
                    ? 'Triagem e mapa'
                    : p.motivo === 'avaliacao'
                      ? 'Ficha'
                      : 'Atender'}
                </Button>
              </Stack>
            ))}
            {!data.prioridades.length && (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
                Sem acompanhamentos pendentes para hoje.
              </Typography>
            )}
          </Stack>
        </Card>
        <Card sx={{ p: 2.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <Iconify icon="mingcute:whatsapp-fill" color="success.main" width={23} />
            <Typography variant="subtitle1">Atendimento</Typography>
            {canal.data && (
              <Label color={canal.data.pendentes ? 'warning' : 'default'}>
                {canal.data.pendentes === 1 ? '1 pendente' : canal.data.pendentes + ' pendentes'}
              </Label>
            )}
          </Stack>
          {canal.data && (
            <Typography sx={{ my: 2 }} variant="body2" color="text.secondary">
              {canal.data.contatos === 1 ? '1 conversa' : canal.data.contatos + ' conversas'} hoje ·{' '}
              {canal.data.enviadas === 1
                ? '1 resposta enviada'
                : canal.data.enviadas + ' respostas enviadas'}
            </Typography>
          )}
          <Button
            fullWidth
            onClick={atendimento}
            variant="contained"
            color="primary"
            sx={{ mt: 1 }}
          >
            Abrir WhatsApp
          </Button>
        </Card>
      </Box>
    </Stack>
  );
}
