'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Typography,
  LinearProgress,
  CircularProgress,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { mensagemAulas } from 'src/features/aulas/aulas-erros';
import { AulaForm } from 'src/features/aulas/sections/aula-form';
import { AulaDetalhe } from 'src/features/aulas/sections/aula-detalhe';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { request, type Api, type Page, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { Paginas } from '../gestao/consulta';
import { VazioCentral, CabecalhoCentral } from '../layout';
import { ocupacaoAula, podeCriarAulaCentral, consultaAgendaCentral } from './agenda-dados';

export function AgendaCentral() {
  const { account, selection, membership } = useAuthContext();
  const espaco = useEspacoAtual();
  if (!selection || !account || !['OWNER', 'TRAINER'].includes(selection.role)) return null;
  if (espaco.error)
    return (
      <Alert severity="error">
        {mensagemAulas(espaco.error)}{' '}
        <Button onClick={() => espaco.mutate()}>Tentar novamente</Button>
      </Alert>
    );
  if (!espaco.data) return <CircularProgress size={24} />;
  return (
    <AgendaDoEspaco
      key={[account.id, selection.academyId, selection.role].join(':')}
      conta={account.id}
      academia={selection.academyId}
      papel={selection.role}
      treinadorId={membership?.treinadorId}
      fuso={espaco.data.fuso}
    />
  );
}

function AgendaDoEspaco({
  conta,
  academia,
  papel,
  treinadorId,
  fuso,
}: {
  conta: number;
  academia: number;
  papel: string;
  treinadorId?: number | null;
  fuso: string;
}) {
  const [agora] = useState(() => Date.now());
  const [pagina, setPagina] = useState(0);
  const [detalhe, setDetalhe] = useState<number | null>(null);
  const [formAberto, setFormAberto] = useState(false);
  const consulta = consultaAgendaCentral(papel, treinadorId, agora, pagina);
  const aulas = useSWR(consulta ? ['aulas-central', conta, academia, papel, consulta] : null, () =>
    request<Page<Api['Aula']>>(academyPath(academia, '/aulas?') + consulta)
  );
  const dia = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: fuso,
  });
  const zona = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeZoneName: 'long' })
    .formatToParts(new Date(agora))
    .find((p) => p.type === 'timeZoneName')?.value;
  if (!consulta) return <Alert severity="warning">Vínculo de treinador indisponível.</Alert>;
  return (
    <Stack spacing={2}>
      <CabecalhoCentral titulo="Próximas aulas" detalhe={'Próximos 30 dias · ' + (zona ?? fuso)}>
        <Button
          component={RouterLink}
          href="/aula/list/"
          color="inherit"
          endIcon={<Iconify icon="solar:alt-arrow-right-linear" />}
        >
          Ver todas as aulas
        </Button>
        {podeCriarAulaCentral(papel) && (
          <Button
            variant="contained"
            color="primary"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={() => setFormAberto(true)}
          >
            Nova aula
          </Button>
        )}
      </CabecalhoCentral>
      <Card>
        {aulas.error && (
          <Alert severity="error">
            {mensagemAulas(aulas.error)}{' '}
            <Button onClick={() => aulas.mutate()}>Tentar novamente</Button>
          </Alert>
        )}
        {aulas.isLoading && <LinearProgress aria-label="Carregando agenda" />}
        {!aulas.error && aulas.data && (
          <>
            {aulas.data.items.map((aula, i, lista) => {
              const data = dia.format(new Date(aula.inicio));
              const primeiro = !i || data !== dia.format(new Date(lista[i - 1].inicio));
              return (
                <Box key={aula.id}>
                  {primeiro && (
                    <Typography
                      variant="subtitle2"
                      component="h3"
                      sx={{
                        bgcolor: 'background.neutral',
                        py: 1.25,
                        px: 2.5,
                        '&:first-letter': { textTransform: 'uppercase' },
                      }}
                    >
                      {data}
                    </Typography>
                  )}
                  <AulaCentral
                    aula={aula}
                    conta={conta}
                    academia={academia}
                    papel={papel}
                    fuso={fuso}
                    abrir={() => setDetalhe(aula.id)}
                  />
                </Box>
              );
            })}
            {!aulas.data.items.length && (
              <VazioCentral
                titulo="Nenhuma aula neste período"
                icone="solar:calendar-bold-duotone"
              />
            )}
            <Paginas total={aulas.data.total} page={pagina} mudar={setPagina} />
          </>
        )}
      </Card>
      {podeCriarAulaCentral(papel) && (
        <AulaForm
          open={formAberto}
          aula={null}
          fuso={fuso}
          onClose={() => {
            setFormAberto(false);
            void aulas.mutate();
          }}
        />
      )}
      <AulaDetalhe
        aulaId={detalhe}
        fuso={fuso}
        onClose={() => {
          setDetalhe(null);
          void aulas.mutate();
        }}
      />
    </Stack>
  );
}

function AulaCentral({
  aula,
  conta,
  academia,
  papel,
  fuso,
  abrir,
}: {
  aula: Api['Aula'];
  conta: number;
  academia: number;
  papel: string;
  fuso: string;
  abrir: VoidFunction;
}) {
  const fila = useSWR(['aulas-espera', conta, academia, papel, aula.id], () =>
    request<Api['PaginaEsperaAula']>(academyPath(academia, '/aulas/' + aula.id + '/espera'))
  );
  const hora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, timeStyle: 'short' });
  const ocupadas = ocupacaoAula(aula.capacidade, aula.vagas);
  return (
    <Box
      component="article"
      sx={{
        p: { xs: 2, sm: 2.5 },
        display: 'grid',
        alignItems: 'center',
        gap: 2,
        gridTemplateColumns: {
          xs: 'auto minmax(0,1fr)',
          md: '84px minmax(0,1fr) minmax(156px,.8fr) auto',
        },
        borderBottom: '1px dashed',
        borderColor: 'divider',
      }}
    >
      <Box>
        <Typography variant="h6" sx={{ display: 'block' }} component="time" dateTime={aula.inicio}>
          {hora.format(new Date(aula.inicio))}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          até {hora.format(new Date(aula.fim))}
        </Typography>
      </Box>
      <Box sx={{ overflowWrap: 'anywhere' }}>
        <Typography variant="subtitle1">{aula.nome}</Typography>
        <Typography variant="body2" color="text.secondary">
          {aula.local}
        </Typography>
      </Box>
      <Stack sx={{ gap: 1, gridColumn: { xs: '1/-1', md: 'auto' } }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="caption">
            {ocupadas}/{aula.capacidade} vagas ocupadas
          </Typography>
          {fila.error ? (
            <Button size="small" color="warning" onClick={() => fila.mutate()}>
              Recarregar fila
            </Button>
          ) : (
            <Typography color="text.secondary" variant="caption">
              {fila.data ? fila.data.total + ' na fila' : 'Consultando fila…'}
            </Typography>
          )}
        </Stack>
        <LinearProgress
          aria-label={'Ocupação de ' + aula.nome}
          color={aula.vagas ? 'primary' : 'warning'}
          variant="determinate"
          value={Math.min(100, (100 * ocupadas) / aula.capacidade)}
        />
      </Stack>
      <Button
        variant="soft"
        color="primary"
        aria-label={'Gerenciar aula ' + aula.nome}
        sx={{ gridColumn: { xs: '1/-1', md: 'auto' } }}
        endIcon={<Iconify icon="solar:alt-arrow-right-linear" />}
        onClick={abrir}
      >
        Gerenciar aula
      </Button>
    </Box>
  );
}
