'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import { Box, Stack, Alert, TextField, CircularProgress } from '@mui/material';

import { enviarImagem } from 'src/lib/arquivos';
import { request, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { CampoData } from 'src/components/campos-br/campo-data';
import { salvarComFoto } from 'src/components/foto-cadastro/envio';
import { telefoneCadastroValido } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';

import { CartaoConta } from './secoes-conta';
import { AcoesConta } from './alteracoes-conta';
import { useImagemConta } from './use-imagem-conta';
import { IdentidadeConta } from './identidade-conta';
import { usePerfilAcademia } from './perfil-contexto';
import { PrivacidadeConta } from './privacidade-conta';
import { PreferenciasForm } from './preferencias-conta';
import { ErroGestao, CamposDeEndereco } from '../academias/gestao-campos';
import {
  validarPerfil,
  enderecoCampos,
  nomeInicialPerfil,
  alteracaoDadosPerfil,
  alteracaoPreferencias,
} from '../academias/gestao-regras';

import type { CamposEndereco } from '../academias/gestao-regras';

export function PerfilGestao({ notifications = false }: { notifications?: boolean }) {
  const result = usePerfilAcademia();
  const { membership, selection, account } = useAuthContext();
  return (
    <Stack spacing={2}>
      {result.loading && <CircularProgress />}
      <ErroGestao error={result.error} retry={result.reload} />
      {!result.id && <Alert severity="info">Selecione uma academia.</Alert>}
      {result.data &&
        result.id &&
        (notifications ? (
          <PreferenciasForm
            key={account?.id + ':' + result.id + ':' + selection?.role + ':notificacoes'}
            perfil={result.data}
            id={result.id}
            onSaved={result.atualizar}
          />
        ) : (
          <PerfilForm
            key={account?.id + ':' + result.id + ':' + selection?.role}
            perfil={result.data}
            id={result.id}
            editarCadastro={!!membership?.alunoId}
            onSaved={result.atualizar}
          />
        ))}
    </Stack>
  );
}

function PerfilForm({
  perfil,
  id,
  editarCadastro,
  onSaved,
}: {
  perfil: Api['Perfil'];
  id: number;
  editarCadastro: boolean;
  onSaved: (perfil: Api['Perfil']) => void;
}) {
  const { account } = useAuthContext();
  const [base, setBase] = useState(perfil);
  const [nome, setNome] = useState(() => nomeInicialPerfil(perfil.nome, account?.nome));
  const [telefone, setTelefone] = useState(perfil.telefone || '');
  const [nascimento, setNascimento] = useState(perfil.dataNascimento || '');
  const [endereco, setEndereco] = useState<CamposEndereco>(() => enderecoCampos(perfil.endereco));
  const [privacidade, setPrivacidade] = useState(perfil.privacidade);
  const foto = useImagemConta();
  const [versao, setVersao] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [saved, setSaved] = useState(false);
  const [campoInvalido, setCampoInvalido] = useState<'telefone' | 'cep' | null>(null);
  const telefoneRef = useRef<HTMLInputElement>(null);
  const cepRef = useRef<HTMLInputElement>(null);

  const patch = {
    ...alteracaoDadosPerfil(base, nome, telefone, nascimento, endereco, editarCadastro),
    ...alteracaoPreferencias(base, {}, privacidade),
  };
  if (nome.trim() === nomeInicialPerfil(base.nome, account?.nome)) delete patch.nome;
  const pendente =
    Object.keys(patch).length > 0 ||
    foto.arquivo !== undefined ||
    (editarCadastro &&
      (telefone !== (base.telefone || '') || nascimento !== (base.dataNascimento || '')));

  function restaurar(atual: Api['Perfil']) {
    setNome(nomeInicialPerfil(atual.nome, account?.nome));
    setTelefone(atual.telefone || '');
    setNascimento(atual.dataNascimento || '');
    setEndereco(enderecoCampos(atual.endereco));
    setPrivacidade(atual.privacidade);
    foto.limpar();
    setCampoInvalido(null);
    setError(null);
    setVersao((v) => v + 1);
  }

  function desfazer() {
    setBase(perfil);
    restaurar(perfil);
    setSaved(false);
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || foto.lendo || !pendente) return;
    setError(null);
    setSaved(false);
    setCampoInvalido(null);
    if (
      editarCadastro &&
      (!telefone.trim() ||
        (telefone !== (base.telefone || '') && !telefoneCadastroValido(telefone)))
    ) {
      setCampoInvalido('telefone');
      telefoneRef.current?.focus();
      return;
    }
    if (
      editarCadastro &&
      endereco.cep !== (base.endereco?.cep || '') &&
      endereco.cep &&
      !/^\d{5}-?\d{3}$/.test(endereco.cep)
    ) {
      setCampoInvalido('cep');
      cepRef.current?.focus();
      return;
    }
    const validation = validarPerfil(
      nome,
      editarCadastro ? telefone : '',
      editarCadastro ? nascimento : '',
      { ...endereco, cep: endereco.cep === (base.endereco?.cep || '') ? '' : endereco.cep }
    );
    if (validation) {
      setError(new Error(validation));
      return;
    }
    if (editarCadastro && (!telefone.trim() || !nascimento)) {
      setError(new Error('Informe telefone e data de nascimento do cadastro.'));
      return;
    }
    setBusy(true);
    try {
      await salvarComFoto(
        foto.arquivo,
        foto.envio,
        (arquivo) => enviarImagem(id, arquivo),
        async (fotoId) => {
          const atualizado = await request<Api['Perfil']>(academyPath(id, '/perfil'), {
            method: 'PATCH',
            body: fotoId === undefined ? patch : { ...patch, fotoId },
          });
          setBase(atualizado);
          restaurar(atualizado);
          onSaved(atualizado);
          setSaved(true);
        }
      );
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Box component="form" onSubmit={save}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', md: 'minmax(265px,1fr) minmax(0,2fr)' },
          gap: 3,
          alignItems: 'start',
        }}
      >
        <IdentidadeConta
          nome={nome}
          foto={foto}
          temFoto={!!base.fotoId}
          ocupado={busy || foto.lendo}
        />
        <Stack spacing={3} sx={{ minWidth: 0 }}>
          <CartaoConta
            titulo="Dados pessoais"
            descricao="Estas informações pertencem ao perfil deste espaço."
            icone="solar:user-id-bold-duotone"
          >
            <TextField
              label="Nome"
              required
              value={nome}
              disabled={busy}
              onChange={(e) => setNome(e.target.value)}
              autoComplete="name"
              slotProps={{ htmlInput: { maxLength: 120 } }}
              helperText="É assim que seu nome aparece no TreinOPP."
            />
            {account?.email && (
              <TextField
                label="E-mail da conta"
                value={account.email}
                slotProps={{
                  input: {
                    readOnly: true,
                    endAdornment: (
                      <Iconify
                        icon="solar:lock-keyhole-bold-duotone"
                        sx={{ color: 'text.secondary', flexShrink: 0 }}
                      />
                    ),
                  },
                }}
                helperText="O e-mail de acesso é gerenciado pelo serviço de login."
              />
            )}
            {editarCadastro && (
              <Box
                sx={{
                  display: 'grid',
                  gap: 2,
                  gridTemplateColumns: { xs: '1fr', sm: 'repeat(2,minmax(0,1fr))' },
                }}
              >
                <CampoBR
                  tipo="telefone"
                  label="Telefone"
                  required
                  value={telefone}
                  disabled={busy}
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
                <CampoData
                  key={versao}
                  required
                  label="Data de nascimento"
                  disableFuture
                  value={nascimento}
                  disabled={busy}
                  onChange={setNascimento}
                />
              </Box>
            )}
          </CartaoConta>
          {editarCadastro && (
            <CartaoConta
              titulo="Endereço"
              descricao="Preencha o CEP para buscar o endereço."
              icone="solar:map-point-bold-duotone"
            >
              <CamposDeEndereco
                key={versao}
                value={endereco}
                onChange={(valor) => {
                  setEndereco(valor);
                  setCampoInvalido(null);
                }}
                disabled={busy}
                inputRef={(campo, elemento) => {
                  if (campo === 'cep') cepRef.current = elemento;
                }}
                erros={campoInvalido === 'cep' ? { cep: 'Informe um CEP completo.' } : undefined}
              />
            </CartaoConta>
          )}
          <PrivacidadeConta valor={privacidade} mudar={setPrivacidade} ocupado={busy} />
        </Stack>
      </Box>
      <AcoesConta
        pendente={pendente}
        ocupado={busy || foto.lendo}
        sucesso={saved && 'Perfil atualizado.'}
        erro={error}
        desfazer={desfazer}
      />
    </Box>
  );
}
