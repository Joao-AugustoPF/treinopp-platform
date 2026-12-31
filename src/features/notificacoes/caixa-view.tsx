'use client';

import { useState, useEffect } from 'react';

import {
  Box,
  Tab,
  Card,
  Tabs,
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  Pagination,
  InputAdornment,
  CircularProgress,
} from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { erroComunicacao } from './erros';
import { ListaAvisos } from './lista-avisos';
import { useAcoesCaixa } from './acoes-caixa';
import { tipoAvisoLabel } from './aviso-item';
import { ResumoAvisos } from './resumo-avisos';
import { podeEnviarComunicado } from './regras';
import { EnviarComunicado } from './enviar-comunicado';
import { useCaixaAvisos, usePaginaAvisos } from './dados';
import { HistoricoComunicados } from './historico-comunicados';

export function NotificacaoListView() {
  const { selection } = useAuthContext();
  const [aba, setAba] = useState<'caixa' | 'historico'>('caixa');
  const [busca, setBusca] = useState('');
  const [consulta, setConsulta] = useState('');
  const [tipo, setTipo] = useState('');
  const [pagina, setPagina] = useState(0);
  const [enviar, setEnviar] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setConsulta(busca.trim());
      setPagina(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [busca]);

  const caixa = useCaixaAvisos();
  const lista = usePaginaAvisos(pagina, 10, consulta, tipo);
  const acoes = useAcoesCaixa();
  const podeEnviar = podeEnviarComunicado(selection?.role);
  const admin = selection?.role === 'OWNER';
  const paginas = Math.max(1, Math.ceil((lista.data?.total ?? 0) / 10));
  useEffect(() => {
    if (pagina >= paginas && lista.data) setPagina(paginas - 1);
  }, [pagina, paginas, lista.data]);

  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Notificações"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Notificações' }]}
        action={
          podeEnviar && (
            <Button
              variant="contained"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={() => setEnviar(true)}
            >
              Novo comunicado
            </Button>
          )
        }
      />
      <Stack spacing={3}>
        <ResumoAvisos resumo={caixa.data} />
        {admin && (
          <Tabs
            variant="scrollable"
            scrollButtons="auto"
            value={aba}
            onChange={(_, valor: 'caixa' | 'historico') => setAba(valor)}
          >
            <Tab value="caixa" label="Minha caixa" />
            <Tab value="historico" label="Histórico de comunicados" />
          </Tabs>
        )}
        {aba === 'historico' && admin ? (
          <HistoricoComunicados />
        ) : (
          <Card>
            <Stack spacing={2} sx={{ p: { xs: 2, md: 3 } }}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label="Buscar"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  slotProps={{
                    htmlInput: { maxLength: 160 },
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          <Iconify icon="solar:magnifier-linear" />
                        </InputAdornment>
                      ),
                    },
                  }}
                  fullWidth
                />
                <TextField
                  select
                  label="Tipo"
                  value={tipo}
                  onChange={(e) => {
                    setTipo(e.target.value);
                    setPagina(0);
                  }}
                  sx={{ minWidth: { sm: 150 } }}
                >
                  <MenuItem value="">Todos</MenuItem>
                  {Object.entries(tipoAvisoLabel).map(([valor, label]) => (
                    <MenuItem key={valor} value={valor}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
              {!!caixa.data?.total && (
                <Stack
                  direction="row"
                  useFlexGap
                  spacing={1}
                  sx={{ flexWrap: 'wrap', justifyContent: 'space-between' }}
                >
                  <Button
                    variant="soft"
                    color="primary"
                    startIcon={<Iconify icon="eva:done-all-fill" />}
                    disabled={acoes.ocupado || !caixa.data?.naoLidas}
                    onClick={acoes.lerTodas}
                  >
                    Marcar todas como lidas
                  </Button>
                  <Button
                    color="error"
                    startIcon={<Iconify icon="solar:trash-bin-trash-bold" />}
                    disabled={acoes.ocupado || !caixa.data?.total}
                    onClick={() => acoes.escolher('todos')}
                  >
                    Limpar caixa
                  </Button>
                </Stack>
              )}
              {acoes.alerta}
              {caixa.isError && (
                <Alert
                  severity="error"
                  action={<Button onClick={() => caixa.refetch()}>Tentar</Button>}
                >
                  {erroComunicacao(caixa.error)}
                </Alert>
              )}
            </Stack>
            {lista.isError && (
              <Alert
                severity="error"
                action={<Button onClick={() => lista.refetch()}>Tentar</Button>}
              >
                {erroComunicacao(lista.error)}
              </Alert>
            )}
            {lista.isLoading && (
              <Box sx={{ p: 3, textAlign: 'center' }}>
                <CircularProgress size={24} />
              </Box>
            )}
            {lista.data && (
              <ListaAvisos
                avisos={lista.data.items}
                ocupado={acoes.ocupado}
                ler={acoes.ler}
                apagar={acoes.escolher}
                erro={acoes.erro}
              />
            )}
            {paginas > 1 && (
              <Box sx={{ p: 2, display: 'flex', justifyContent: 'center' }}>
                <Pagination
                  page={pagina + 1}
                  count={paginas}
                  onChange={(_, p) => setPagina(p - 1)}
                />
              </Box>
            )}
          </Card>
        )}
      </Stack>
      {acoes.dialogo}
      {podeEnviar && <EnviarComunicado aberto={enviar} fechar={() => setEnviar(false)} />}
    </DashboardContent>
  );
}
