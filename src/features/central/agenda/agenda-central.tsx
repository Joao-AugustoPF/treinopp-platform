'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Typography,
  Pagination,
  LinearProgress,
  CircularProgress,
} from '@mui/material';

import { mensagemAulas } from 'src/features/aulas/aulas-erros';
import { AulaForm } from 'src/features/aulas/sections/aula-form';
import { AulaDetalhe } from 'src/features/aulas/sections/aula-detalhe';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { request, type Api, type Page, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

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
  if (!consulta) return <Alert severity="warning">Vínculo de treinador indisponível.</Alert>;
  return (
    <Stack spacing={2}>
      <Typography variant="h5">Próximas aulas</Typography>
      <Typography variant="body2" color="text.secondary">
        Agenda dos próximos 30 dias · {fuso}
      </Typography>
      {aulas.error && (
        <Alert severity="error">
          {mensagemAulas(aulas.error)}{' '}
          <Button onClick={() => aulas.mutate()}>Tentar novamente</Button>
        </Alert>
      )}
      {aulas.isLoading && <CircularProgress size={24} />}
      {aulas.data?.items.map((aula) => (
        <AulaCentral
          key={aula.id}
          aula={aula}
          conta={conta}
          academia={academia}
          papel={papel}
          fuso={fuso}
          abrir={() => setDetalhe(aula.id)}
        />
      ))}
      {aulas.data && !aulas.data.total && (
        <Alert severity="info">
          Nenhuma aula futura neste período.
          {podeCriarAulaCentral(papel) && (
            <Button
              sx={{ m: 1 }}
              variant="contained"
              color="primary"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={() => setFormAberto(true)}
            >
              Nova aula
            </Button>
          )}
        </Alert>
      )}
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
      {!!aulas.data?.total && aulas.data.total > 10 && (
        <Pagination
          count={Math.ceil(aulas.data.total / 10)}
          page={pagina + 1}
          onChange={(_, p) => setPagina(p - 1)}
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
  const data = new Intl.DateTimeFormat('pt-BR', {
    timeZone: fuso,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(aula.inicio));
  const ocupadas = ocupacaoAula(aula.capacidade, aula.vagas);
  return (
    <Card variant="outlined" sx={{ p: { xs: 1.5, sm: 2 } }}>
      <Stack spacing={1}>
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          sx={{ justifyContent: 'space-between', gap: 1 }}
        >
          <div>
            <Typography variant="subtitle1">{aula.nome}</Typography>
            <Typography variant="body2" color="text.secondary">
              {data} · {aula.local}
            </Typography>
          </div>
          <Button
            variant="soft"
            color="primary"
            endIcon={<Iconify icon="solar:alt-arrow-right-linear" />}
            onClick={abrir}
          >
            Gerenciar aula
          </Button>
        </Stack>
        <LinearProgress
          aria-label="Ocupação da aula"
          variant="determinate"
          value={Math.min(100, (100 * ocupadas) / aula.capacidade)}
        />
        <Typography variant="body2">
          Ocupação {ocupadas}/{aula.capacidade} ·{' '}
          {fila.error
            ? 'Fila indisponível'
            : fila.data
              ? `Fila: ${fila.data.total}`
              : 'Consultando fila…'}
        </Typography>
        {fila.error && (
          <Alert severity="error">
            {mensagemAulas(fila.error)}{' '}
            <Button onClick={() => fila.mutate()}>Tentar novamente</Button>
          </Alert>
        )}
      </Stack>
    </Card>
  );
}
