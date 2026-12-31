'use client';

import useSWR from 'swr';
import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  TextField,
  Autocomplete,
  createFilterOptions,
} from '@mui/material';

import { request, academyPath } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemAulas } from '../aulas-erros';

const filtrar = createFilterOptions<string>({ trim: true });

export function LocalAula({
  value,
  onChange,
  mensagem,
}: {
  value: string;
  onChange: (nome: string) => void;
  mensagem?: string;
}) {
  const { selection, account } = useAuthContext();
  const id = selection?.academyId;
  const caminho = id ? academyPath(id, '/locais-aula') : null;
  const {
    data: locais = [],
    isLoading,
    error,
    mutate,
  } = useSWR(caminho && account ? ['aulas-locais', account.id, id, selection?.role] : null, () =>
    request<string[]>(caminho!)
  );
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');
  const sugerirLocal = useRef(!value);
  useEffect(() => {
    if (!sugerirLocal.current || isLoading || error || !locais.length) return;
    sugerirLocal.current = false;
    if (!value && locais.length === 1) onChange(locais[0]);
  }, [isLoading, error, locais, value, onChange]);

  const selecionar = async (nome: string) => {
    sugerirLocal.current = false;
    setErro('');
    onChange(nome);
    if (!nome || !caminho || salvando || locais.includes(nome)) return;
    setSalvando(true);
    try {
      const local = await request<{ nome: string }>(caminho, { method: 'POST', body: { nome } });
      onChange(local.nome);
      void mutate();
    } catch (e) {
      setErro(mensagemAulas(e));
    } finally {
      setSalvando(false);
    }
  };

  return (
    <Stack spacing={0.75} sx={{ minWidth: 0 }}>
      <Autocomplete
        freeSolo
        openOnFocus={!mensagem}
        forcePopupIcon={locais.length > 0}
        value={locais.includes(value) ? value : null}
        disabled={salvando}
        loading={isLoading}
        inputValue={value}
        options={locais}
        onInputChange={(_, nome, motivo) => {
          if (motivo === 'input' || motivo === 'clear') {
            sugerirLocal.current = false;
            onChange(nome);
            setErro('');
          }
        }}
        slotProps={{ popper: { modifiers: [{ name: 'offset', options: { offset: [0, 8] } }] } }}
        filterOptions={(opcoes, params) => {
          const encontrados = filtrar(opcoes, params);
          const nome = params.inputValue.trim().replace(/\s+/gu, ' ');
          if (nome && !opcoes.some((o) => o.toLowerCase() === nome.toLowerCase())) {
            encontrados.push(nome);
          }
          return encontrados;
        }}
        onChange={(_, item) => void selecionar(item?.trim() ?? '')}
        renderOption={({ key, ...props }, nome) => (
          <Box component="li" key={key} {...props} sx={{ gap: 1, overflowWrap: 'anywhere' }}>
            {locais.includes(nome) ? (
              nome
            ) : (
              <>
                <Iconify icon="mingcute:add-line" />
                Cadastrar “{nome}”
              </>
            )}
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            required
            name="local"
            error={!!mensagem}
            label="Local"
            placeholder={locais.length ? 'Escolha ou digite um local' : 'Ex.: Sala de yoga'}
            helperText={
              mensagem ??
              (salvando
                ? 'Cadastrando local…'
                : !value && !locais.length
                  ? 'Digite o nome para cadastrar um local.'
                  : undefined)
            }
            slotProps={{
              ...params.slotProps,
              htmlInput: { ...params.slotProps.htmlInput, maxLength: 160 },
            }}
          />
        )}
      />
      {erro && <Alert severity="error">{erro}</Alert>}
      {error && (
        <Alert severity="warning">
          Não foi possível carregar os locais.{' '}
          <Button onClick={() => void mutate()}>Tentar novamente</Button>
        </Alert>
      )}
    </Stack>
  );
}
