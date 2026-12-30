'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useContext } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Switch,
  Divider,
  Checkbox,
  MenuItem,
  Skeleton,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { request, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useCaixaAvisos } from '../notificacoes/dados';
import { CartaoConta, EscolhaConta } from './secoes-conta';
import { AcoesConta, EdicaoConta } from './alteracoes-conta';
import { alteracaoPreferencias } from '../academias/gestao-regras';

const canais = [
  {
    key: 'notifications',
    titulo: 'Notificações no aplicativo',
    icone: 'solar:smartphone-bold-duotone',
    texto: 'Receba alertas no celular com as permissões do aparelho ativadas.',
  },
  {
    key: 'emailUpdates',
    titulo: 'Atualizações por e-mail',
    icone: 'solar:letter-bold-duotone',
    texto: 'Indique se deseja receber novidades no e-mail da conta.',
  },
  {
    key: 'showNotificationIcon',
    titulo: 'Mostrar sino no painel',
    icone: 'solar:bell-bing-bold-duotone',
    texto: 'Acesse os avisos pelo cabeçalho. O menu Avisos continua disponível.',
  },
] as const;

const opcoes = [
  ['offlineMode', 'Modo offline'],
  ['hapticFeedback', 'Resposta tátil'],
  ['autoUpdate', 'Atualizações automáticas'],
] as const;

function ResumoAvisos() {
  const edicao = useContext(EdicaoConta);
  const href = '/notificacao/list/';
  const caixa = useCaixaAvisos();
  const naoLidas = caixa.data?.naoLidas;
  const recente = caixa.data?.items.find((aviso) => !aviso.lida);
  return (
    <Card
      sx={{
        position: 'relative',
        isolation: 'isolate',
        bgcolor: '#123974',
        color: 'common.white',
        p: { xs: 2, sm: 3 },
        backgroundImage: 'linear-gradient(112deg,#102d58 5%,#1b509d 82%,#176cca)',
      }}
    >
      <Iconify
        icon="solar:bell-bing-bold-duotone"
        aria-hidden
        width={170}
        sx={{
          position: 'absolute',
          right: -28,
          bottom: -40,
          opacity: 0.17,
          transform: 'rotate(15deg)',
          zIndex: -1,
        }}
      />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1.5 }}>
        <Iconify icon="solar:bell-bing-bold-duotone" width={24} />
        <Typography variant="subtitle2" component="h2">
          Central de avisos
        </Typography>
      </Stack>
      {caixa.error ? (
        <Alert
          severity="error"
          action={
            <Button color="inherit" onClick={() => void caixa.refetch()}>
              Repetir
            </Button>
          }
        >
          Falha ao consultar os avisos.
        </Alert>
      ) : caixa.isLoading || naoLidas === undefined ? (
        <Skeleton variant="rounded" height={60} sx={{ bgcolor: 'rgba(255,255,255,.16)' }} />
      ) : (
        <>
          <Typography variant="h5" component="p">
            {!naoLidas
              ? 'Tudo em dia'
              : naoLidas === 1
                ? '1 aviso não lido'
                : naoLidas + ' avisos não lidos'}
          </Typography>
          <Typography
            variant="body2"
            sx={{
              mt: 0.5,
              color: '#e2eeff',
              overflowWrap: 'anywhere',
              display: '-webkit-box',
              WebkitLineClamp: 2,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {recente?.titulo ||
              (naoLidas
                ? 'Consulte os avisos que ainda não abriu.'
                : 'Você não tem avisos pendentes neste espaço.')}
          </Typography>
        </>
      )}
      <Button
        component={RouterLink}
        href={href}
        onNavigate={edicao?.aoNavegar(href)}
        color="inherit"
        variant="contained"
        endIcon={<Iconify icon="solar:arrow-right-linear" />}
        sx={{
          mt: 2.5,
          bgcolor: 'common.white',
          color: '#123974',
          '&:hover': { bgcolor: '#e0f1ff' },
        }}
      >
        Abrir avisos
      </Button>
    </Card>
  );
}

export function PreferenciasForm({
  perfil,
  id,
  onSaved,
}: {
  perfil: Api['Perfil'];
  id: number;
  onSaved: (perfil: Api['Perfil']) => void;
}) {
  const [base, setBase] = useState(perfil);
  const [preferencias, setPreferencias] = useState(perfil.preferencias);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<unknown>();
  const [salvo, setSalvo] = useState(false);
  const alteracoes = alteracaoPreferencias(base, preferencias, {});
  const pendente = !!alteracoes.preferencias;
  const mudar = (valores: Partial<Api['PreferenciasPerfil']>) => {
    setPreferencias((atuais) => ({ ...atuais, ...valores }));
    setSalvo(false);
    setErro(undefined);
  };
  function desfazer() {
    setBase(perfil);
    setPreferencias(perfil.preferencias);
    setErro(undefined);
    setSalvo(false);
  }
  async function salvar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pendente || ocupado) return;
    setErro(undefined);
    setOcupado(true);
    try {
      const atualizado = await request<Api['Perfil']>(academyPath(id, '/perfil'), {
        method: 'PATCH',
        body: alteracoes,
      });
      setBase(atualizado);
      setPreferencias(atualizado.preferencias);
      onSaved(atualizado);
      setSalvo(true);
    } catch (e) {
      setErro(e);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Box component="form" onSubmit={salvar}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(0,1.28fr) minmax(0,1fr)' },
          gap: 3,
          alignItems: 'start',
        }}
      >
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <CartaoConta
            titulo="Como receber avisos"
            icone="solar:notification-unread-bold-duotone"
            descricao="Escolha suas preferências para este espaço."
          >
            <Stack divider={<Divider />}>
              {canais.map(({ key, titulo, icone, texto }) => (
                <FormControlLabel
                  key={key}
                  labelPlacement="start"
                  disableTypography
                  sx={{
                    m: 0,
                    py: 2.25,
                    '&:first-of-type': { pt: 0 },
                    '&:last-of-type': { pb: 0 },
                    gap: 1,
                    justifyContent: 'space-between',
                  }}
                  control={
                    <Switch
                      checked={preferencias[key]}
                      slotProps={{
                        input: { 'aria-label': titulo, 'aria-describedby': 'canal-' + key },
                      }}
                      disabled={ocupado}
                      onChange={(_, checked) => mudar({ [key]: checked })}
                    />
                  }
                  label={
                    <Stack component="span" direction="row" spacing={1.5} sx={{ minWidth: 0 }}>
                      <Iconify
                        icon={icone}
                        width={23}
                        sx={{ color: 'text.secondary', flexShrink: 0 }}
                      />
                      <Box component="span">
                        <Typography component="span" variant="subtitle2" sx={{ display: 'block' }}>
                          {titulo}
                        </Typography>
                        <Typography
                          component="span"
                          variant="body2"
                          id={'canal-' + key}
                          sx={{ display: 'block', mt: 0.5, color: 'text.secondary' }}
                        >
                          {texto}
                        </Typography>
                      </Box>
                    </Stack>
                  }
                />
              ))}
            </Stack>
          </CartaoConta>
          <ResumoAvisos />
        </Stack>
        <CartaoConta
          titulo="Preferências do app"
          icone="solar:smartphone-bold-duotone"
          descricao="O tema e o idioma do painel são independentes destas preferências."
        >
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1.25 }}>
              Aparência
            </Typography>
            <EscolhaConta
              titulo="Tema do aplicativo"
              disabled={ocupado}
              valor={preferencias.darkMode}
              mudar={(darkMode) => mudar({ darkMode })}
              opcoes={[
                { valor: false, titulo: 'Claro', icone: 'solar:sun-bold-duotone' },
                { valor: true, titulo: 'Escuro', icone: 'solar:moon-bold-duotone' },
              ]}
            />
          </Box>
          <TextField
            select
            label="Idioma do aplicativo"
            value={preferencias.language}
            disabled={ocupado}
            onChange={(e) => mudar({ language: e.target.value })}
          >
            {[...new Set([preferencias.language, 'Português', 'English', 'Español'])].map(
              (idioma) => (
                <MenuItem key={idioma} value={idioma}>
                  {idioma}
                </MenuItem>
              )
            )}
          </TextField>
          <Divider />
          <Box>
            <Typography variant="subtitle2">Uso no celular</Typography>
            <Typography variant="body2" sx={{ mt: 0.5, mb: 1, color: 'text.secondary' }}>
              A disponibilidade depende do aplicativo e das permissões do aparelho.
            </Typography>
            <Stack spacing={0.5}>
              {opcoes.map(([key, label]) => (
                <FormControlLabel
                  key={key}
                  disabled={ocupado}
                  sx={{ m: 0 }}
                  label={label}
                  control={
                    <Checkbox
                      checked={preferencias[key]}
                      onChange={(_, checked) => mudar({ [key]: checked })}
                      sx={{ '[data-color-scheme="dark"] &.Mui-checked': { color: '#a9d5ff' } }}
                    />
                  }
                />
              ))}
            </Stack>
          </Box>
        </CartaoConta>
      </Box>
      <AcoesConta
        pendente={pendente}
        ocupado={ocupado}
        erro={erro}
        sucesso={salvo && 'Preferências atualizadas.'}
        desfazer={desfazer}
        rotulo="Salvar preferências"
      />
    </Box>
  );
}
