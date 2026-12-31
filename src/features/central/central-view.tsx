'use client';

import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';

import {
  Box,
  Tab,
  Tabs,
  Alert,
  Stack,
  MenuItem,
  TextField,
  Typography,
  LinearProgress,
} from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { Carteira } from './gestao/carteira';
import { abasDaCentral } from './gestao/regras';

const loading = () => <LinearProgress aria-label="Carregando seção" />;
const AgendaCentral = dynamic(
  () => import('./agenda/agenda-central').then((m) => m.AgendaCentral),
  { loading }
);
const LojaCentral = dynamic(() => import('./loja/loja-central').then((m) => m.LojaCentral), {
  loading,
});
const HistoricoCentral = dynamic(
  () => import('./historico/historico-central').then((m) => m.HistoricoCentral),
  { loading }
);
const Relatorios = dynamic(() => import('./gestao/relatorios').then((m) => m.Relatorios), {
  loading,
});
const Auditoria = dynamic(() => import('./gestao/auditoria').then((m) => m.Auditoria), { loading });

export function CentralView() {
  const { account, selection, membership } = useAuthContext();
  const params = useSearchParams();
  const espaco = academiaDoVinculo(selection, account, membership);
  const abas = abasDaCentral(selection?.role, membership?.tipo);
  const aba = params.get('aba') || 'alunos';
  const alunoId = Number(params.get('alunoId'));
  const navegar = (v: string) => window.history.pushState(null, '', '?aba=' + v);
  const titulo =
    membership?.tipo === 'personal' || selection?.role === 'TRAINER'
      ? 'Central do personal'
      : 'Central de gestão';
  if (!espaco || !abas.some(([k]) => k === aba))
    return (
      <DashboardContent>
        <Alert severity="warning">Esta seção não está disponível para o seu perfil.</Alert>
      </DashboardContent>
    );
  return (
    <DashboardContent maxWidth="xl">
      <Stack spacing={{ xs: 2, md: 3 }} sx={{ minWidth: 0 }}>
        <Box>
          <Typography variant="h4" component="h1" sx={{ mb: 2 }}>
            {titulo}
          </Typography>
          <TextField
            select
            size="small"
            label="Seção"
            value={aba}
            fullWidth
            onChange={(e) => navegar(e.target.value)}
            sx={{ display: { sm: 'none' } }}
          >
            {abas.map(([k, label, icon]) => (
              <MenuItem key={k} value={k}>
                <Box component="span" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Iconify icon={icon} width={20} />
                  {label}
                </Box>
              </MenuItem>
            ))}
          </TextField>
          <Tabs
            value={aba}
            variant="scrollable"
            allowScrollButtonsMobile
            aria-label="Seções da central"
            onChange={(_, v: string) => navegar(v)}
            textColor="primary"
            indicatorColor="primary"
            sx={{
              display: { xs: 'none', sm: 'flex' },
              borderBottom: 1,
              borderColor: 'divider',
              '& .MuiTabs-list': { gap: { sm: 2.75, lg: 3.5 } },
              '& .MuiTab-root': { minHeight: 48, mr: '0 !important', gap: 0.75 },
              '& .MuiTab-root.Mui-selected': { color: 'primary.main' },
            }}
          >
            {abas.map(([k, label, icon]) => (
              <Tab
                key={k}
                id={'aba-' + k}
                aria-controls={k === aba ? 'conteudo-' + k : undefined}
                value={k}
                label={label}
                iconPosition="start"
                icon={<Iconify icon={icon} width={20} />}
              />
            ))}
          </Tabs>
        </Box>
        <Box
          key={[account?.id, espaco, selection?.role, membership?.treinadorId, aba, alunoId].join(
            ':'
          )}
          role="tabpanel"
          id={'conteudo-' + aba}
          aria-label={abas.find(([k]) => k === aba)?.[1]}
          sx={{ minWidth: 0 }}
        >
          {aba === 'alunos' && <Carteira />}
          {aba === 'agenda' && <AgendaCentral />}
          {aba === 'historico' && (
            <HistoricoCentral
              alunoId={Number.isSafeInteger(alunoId) && alunoId > 0 ? alunoId : undefined}
            />
          )}
          {(aba === 'estoque' || aba === 'comissoes') && <LojaCentral secao={aba} />}
          {(aba === 'relatorios' || aba === 'rede') && <Relatorios rede={aba === 'rede'} />}
          {aba === 'auditoria' && <Auditoria />}
        </Box>
      </Stack>
    </DashboardContent>
  );
}
