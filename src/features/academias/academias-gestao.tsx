'use client';

import type { Api } from 'src/lib/treinopp';

import { useSWRConfig } from 'swr';
import { useRef, useState } from 'react';

import Grid from '@mui/material/Grid';
import {
  Box,
  Card,
  Stack,
  Alert,
  Avatar,
  Button,
  TextField,
  Typography,
  CardContent,
  CircularProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { request, academyPath } from 'src/lib/treinopp';
import { DashboardContent } from 'src/layouts/dashboard';
import { MembershipDialog } from 'src/layouts/components/membership-dialog';

import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { telefoneCadastroValido } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';
import { roleLabels, membershipRoles } from 'src/auth/session';

import { CampoFuso } from './campo-fuso';
import { CartaoConta } from '../account/secoes-conta';
import { AcoesConta } from '../account/alteracoes-conta';
import { ErroGestao, CamposDeEndereco } from './gestao-campos';
import { CapaDaAcademia } from './academia/sections/editar-capa';
import { useDadosGestao, useAcademiaAtual } from './gestao-dados';
import {
  coordenada,
  enderecoApi,
  validarFuso,
  enderecoCampos,
  validarEndereco,
  podeAdministrar,
} from './gestao-regras';

import type { CamposEndereco } from './gestao-regras';

export function AcademiasGestao() {
  const { account, selection, selectMembership } = useAuthContext();
  const [dialog, setDialog] = useState<'create' | 'invite' | null>(null);
  const [busca, setBusca] = useState('');
  const vinculos = (account?.vinculos || []).filter((v) =>
    v.nome.toLocaleLowerCase('pt-BR').includes(busca.trim().toLocaleLowerCase('pt-BR'))
  );
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Academias"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Academias' }]}
        action={
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button variant="outlined" onClick={() => setDialog('invite')}>
              Aceitar convite
            </Button>
            <Button
              variant={account?.liberacoes?.length ? 'contained' : 'outlined'}
              onClick={() => setDialog('create')}
            >
              {account?.liberacoes?.length ? 'Criar espaço' : 'Liberar novo espaço'}
            </Button>
          </Stack>
        }
        sx={{ mb: 3 }}
      />
      <Stack spacing={3}>
        <Card>
          <CardContent>
            <TextField
              fullWidth
              label="Pesquisar academia"
              slotProps={{
                input: { startAdornment: <Iconify icon="eva:search-fill" sx={{ mr: 1 }} /> },
              }}
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </CardContent>
        </Card>
        {!vinculos.length && (
          <Alert severity="info">
            {busca.trim()
              ? 'Nenhuma academia corresponde à busca.'
              : 'Nenhum espaço vinculado. Crie um espaço ou aceite um convite.'}
          </Alert>
        )}
        <Grid container spacing={3}>
          {vinculos.map((v) => (
            <Grid key={v.academiaId} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card>
                <CardContent sx={{ height: '100%' }}>
                  <Stack
                    spacing={2}
                    sx={{ height: '100%', alignItems: 'flex-start', overflowWrap: 'anywhere' }}
                  >
                    <Avatar sx={{ bgcolor: 'primary.main' }}>
                      {v.nome.charAt(0).toUpperCase()}
                    </Avatar>
                    <Typography variant="h6">{v.nome}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {v.tipo === 'personal' ? 'Personal trainer' : 'Academia'}
                    </Typography>
                    <Typography variant="body2">
                      {membershipRoles(v)
                        .map((r) => roleLabels[r])
                        .join(', ')}
                    </Typography>
                    {selection?.academyId === v.academiaId ? (
                      <Button
                        variant="outlined"
                        component={RouterLink}
                        href={'/academia/' + v.academiaId + '/'}
                      >
                        Ver academia selecionada
                      </Button>
                    ) : (
                      <Stack direction="row" sx={{ flexWrap: 'wrap' }}>
                        {membershipRoles(v).map((role) => (
                          <Button key={role} onClick={() => selectMembership(v.academiaId, role)}>
                            {roleLabels[role]}
                          </Button>
                        ))}
                      </Stack>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Stack>
      <MembershipDialog action={dialog} onClose={() => setDialog(null)} />
    </DashboardContent>
  );
}

export function AcademiaDetalhe({ id }: { id: string }) {
  const { selection } = useAuthContext();
  const permitida = !!selection && String(selection.academyId) === id;
  const result = useDadosGestao<Api['Academia']>(permitida ? academyPath(id) : null);
  if (!permitida)
    return (
      <DashboardContent>
        <Alert severity="warning">Selecione este vínculo na lista de academias.</Alert>
        <Button component={RouterLink} href={paths.academia.list}>
          Ver academias
        </Button>
      </DashboardContent>
    );
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading={result.data?.nome || 'Academia'}
        links={[{ name: 'Academias', href: paths.academia.list }, { name: 'Informações' }]}
        sx={{ mb: 3 }}
      />
      {result.loading && <CircularProgress />}
      <ErroGestao error={result.error} retry={result.reload} />
      {result.data && (
        <>
          <CapaDaAcademia
            key={'capa-' + result.data.id}
            academia={result.data}
            atualizar={result.reload}
          />
          <AcademiaFormulario key={result.data.id} academia={result.data} onSaved={result.reload} />
        </>
      )}
    </DashboardContent>
  );
}

export function AcademiaAtual() {
  const result = useAcademiaAtual();
  return (
    <>
      {result.loading && <CircularProgress />}
      <ErroGestao error={result.error} retry={result.reload} />
      {!result.id && <Alert severity="info">Selecione uma academia.</Alert>}
      {result.data && (
        <>
          <CapaDaAcademia
            key={'capa-' + result.data.id}
            academia={result.data}
            atualizar={result.reload}
          />
          <AcademiaFormulario key={result.data.id} academia={result.data} onSaved={result.reload} />
        </>
      )}
    </>
  );
}

function AcademiaFormulario({
  academia,
  onSaved,
}: {
  academia: Api['Academia'];
  onSaved: () => void;
}) {
  const { selection, account, checkUserSession } = useAuthContext();
  const { mutate } = useSWRConfig();
  const admin = podeAdministrar(selection, academia.id);
  const [nome, setNome] = useState(academia.nome);
  const [fuso, setFuso] = useState(academia.fuso);
  const [telefone, setTelefone] = useState(academia.telefone || '');
  const [endereco, setEndereco] = useState<CamposEndereco>(() => enderecoCampos(academia.endereco));
  const [latitude, setLatitude] = useState(academia.latitude?.toString() || '');
  const [longitude, setLongitude] = useState(academia.longitude?.toString() || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [campoInvalido, setCampoInvalido] = useState<'telefone' | 'cep' | null>(null);
  const telefoneRef = useRef<HTMLInputElement>(null);
  const cepRef = useRef<HTMLInputElement>(null);
  const latitudeRef = useRef<HTMLInputElement>(null);
  const longitudeRef = useRef<HTMLInputElement>(null);
  const [erroCoordenada, setErroCoordenada] = useState<{
    campo: 'latitude' | 'longitude';
    mensagem: string;
  } | null>(null);

  const [versao, setVersao] = useState(0);
  const pendente =
    nome !== academia.nome ||
    fuso !== academia.fuso ||
    telefone !== (academia.telefone || '') ||
    latitude !== (academia.latitude?.toString() || '') ||
    longitude !== (academia.longitude?.toString() || '') ||
    JSON.stringify(endereco) !== JSON.stringify(enderecoCampos(academia.endereco));
  function desfazer() {
    setVersao((v) => v + 1);
    setNome(academia.nome);
    setFuso(academia.fuso);
    setTelefone(academia.telefone || '');
    setEndereco(enderecoCampos(academia.endereco));
    setLatitude(academia.latitude?.toString() || '');
    setLongitude(academia.longitude?.toString() || '');
    setError(null);
    setCampoInvalido(null);
    setErroCoordenada(null);
    setSaved(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!admin || busy || !pendente) return;
    setError(null);
    setSaved(false);
    setCampoInvalido(null);
    setErroCoordenada(null);
    if (telefone !== (academia.telefone || '') && telefone && !telefoneCadastroValido(telefone)) {
      setCampoInvalido('telefone');
      telefoneRef.current?.focus();
      return;
    }
    if (
      endereco.cep !== (academia.endereco?.cep || '') &&
      endereco.cep &&
      !/^\d{5}-?\d{3}$/.test(endereco.cep)
    ) {
      setCampoInvalido('cep');
      cepRef.current?.focus();
      return;
    }
    try {
      if (!nome.trim() || nome.trim().length > 120)
        throw new Error('Informe um nome de até 120 caracteres.');
      if (!validarFuso(fuso)) throw new Error('Informe um fuso horário IANA válido.');
      const enderecoErro = validarEndereco({
        ...endereco,
        cep: endereco.cep === (academia.endereco?.cep || '') ? '' : endereco.cep,
      });
      if (enderecoErro) throw new Error(enderecoErro);
      let lat: number | undefined;
      let lng: number | undefined;
      try {
        lat = coordenada(latitude, 90);
      } catch {
        setErroCoordenada({ campo: 'latitude', mensagem: 'Informe uma latitude entre -90 e 90.' });
        latitudeRef.current?.focus();
        return;
      }
      try {
        lng = coordenada(longitude, 180);
      } catch {
        setErroCoordenada({
          campo: 'longitude',
          mensagem: 'Informe uma longitude entre -180 e 180.',
        });
        longitudeRef.current?.focus();
        return;
      }

      const body: Api['NovaAcademia'] = {
        nome: nome.trim(),
        fuso: fuso.trim(),
        telefone:
          telefone === (academia.telefone || '') ? telefone : telefone.replace(/[^\d+]/g, ''),
        ...(enderecoApi(endereco) ? { endereco: enderecoApi(endereco)! } : {}),
        ...(lat !== undefined ? { latitude: lat } : {}),
        ...(lng !== undefined ? { longitude: lng } : {}),
      };
      setBusy(true);
      await request<void>(academyPath(academia.id), { method: 'PUT', body });
      await Promise.allSettled([
        checkUserSession(),
        mutate(
          (key: unknown) =>
            Array.isArray(key) &&
            key[1] === account?.id &&
            String(key[2]) === String(academia.id) &&
            key[3] === selection?.role
        ),
      ]);
      setNome(body.nome);
      setTelefone(body.telefone || '');
      setFuso(fuso.trim());
      setEndereco(enderecoCampos(body.endereco));
      setLatitude(lat?.toString() || '');
      setLongitude(lng?.toString() || '');
      onSaved();
      setSaved(true);
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Box component="form" onSubmit={save}>
      <Stack spacing={3} key={versao}>
        {!admin && <Alert severity="info">Somente administradores podem editar estes dados.</Alert>}
        <CartaoConta
          icone="solar:home-2-bold-duotone"
          titulo="Dados do espaço"
          descricao="Identificação, contato e horário usado na agenda."
        >
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' },
              gap: 2,
            }}
          >
            <TextField
              fullWidth
              label={academia.tipo === 'personal' ? 'Nome do espaço' : 'Nome da academia'}
              required
              value={nome}
              disabled={!admin || busy}
              onChange={(e) => setNome(e.target.value)}
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <CampoBR
              tipo="telefone"
              label="Telefone"
              value={telefone}
              disabled={!admin || busy}
              autoComplete="tel"
              inputRef={telefoneRef}
              error={campoInvalido === 'telefone'}
              helperText={
                campoInvalido === 'telefone' ? 'Informe um telefone válido com DDD.' : undefined
              }
              onChange={(valor) => {
                setTelefone(valor);
                setCampoInvalido(null);
              }}
            />
          </Box>
          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
            <CampoFuso value={fuso} onChange={setFuso} disabled={!admin || busy} />
          </Box>
        </CartaoConta>
        <CartaoConta
          icone="solar:map-point-bold-duotone"
          titulo="Endereço"
          descricao="Digite o CEP para buscar o endereço ou preencha os campos manualmente."
        >
          <CamposDeEndereco
            value={endereco}
            onChange={(valor) => {
              setEndereco(valor);
              setCampoInvalido(null);
            }}
            disabled={!admin || busy}
            inputRef={(campoEndereco, elemento) => {
              if (campoEndereco === 'cep') cepRef.current = elemento;
            }}
            erros={campoInvalido === 'cep' ? { cep: 'Informe um CEP completo.' } : undefined}
          />
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 2 }}>
              Coordenadas geográficas
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Latitude"
                  inputRef={latitudeRef}
                  error={erroCoordenada?.campo === 'latitude'}
                  slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                  helperText={
                    erroCoordenada?.campo === 'latitude'
                      ? erroCoordenada.mensagem
                      : 'Opcional · de -90 a 90'
                  }
                  value={latitude}
                  disabled={!admin || busy}
                  onChange={(e) => {
                    setLatitude(e.target.value);
                    setErroCoordenada(null);
                  }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  label="Longitude"
                  inputRef={longitudeRef}
                  error={erroCoordenada?.campo === 'longitude'}
                  slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                  helperText={
                    erroCoordenada?.campo === 'longitude'
                      ? erroCoordenada.mensagem
                      : 'Opcional · de -180 a 180'
                  }
                  value={longitude}
                  disabled={!admin || busy}
                  onChange={(e) => {
                    setLongitude(e.target.value);
                    setErroCoordenada(null);
                  }}
                />
              </Grid>
            </Grid>
          </Box>
        </CartaoConta>
      </Stack>
      {admin && (
        <AcoesConta
          pendente={pendente}
          ocupado={busy}
          erro={error}
          desfazer={desfazer}
          sucesso={saved && 'Academia atualizada.'}
        />
      )}
    </Box>
  );
}
