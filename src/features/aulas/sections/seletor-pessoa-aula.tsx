'use client';

import { useState } from 'react';
import { useDebounce } from 'minimal-shared/hooks';

import { Alert, Stack, Button, TextField, Autocomplete, InputAdornment } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { useOpcoesAulas } from '../hooks';
import { mensagemAulas } from '../aulas-erros';
import { nomeOpcaoAula } from '../aulas-dados';

type Pessoa = { id: number; nome: string };

export function SeletorPessoaAula({
  recurso,
  label,
  id,
  onChange,
  somenteAtivos = true,
  estadoVazio,
}: {
  recurso: 'alunos' | 'treinadores';
  label: string;
  id: number | null;
  onChange: (pessoa: Pessoa | null) => void;
  somenteAtivos?: boolean;
  estadoVazio?: React.ReactNode;
}) {
  const [busca, setBusca] = useState('');
  const buscaDebounce = useDebounce(busca, 350);
  const { options, total, error, isLoading, mutate } = useOpcoesAulas(
    recurso,
    busca ? buscaDebounce : '',
    id ?? undefined,
    true,
    somenteAtivos
  );

  if (estadoVazio && !id && !busca && !buscaDebounce && !isLoading && !error && total === 0) {
    return estadoVazio;
  }

  return (
    <Stack spacing={1} sx={{ width: '100%', minWidth: 0 }}>
      <Autocomplete
        options={options}
        value={options.find((p) => p.id === id) ?? null}
        filterOptions={(lista) => lista}
        getOptionLabel={nomeOpcaoAula}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        loading={isLoading}
        noOptionsText={
          recurso === 'treinadores' ? 'Nenhum treinador encontrado' : 'Nenhum aluno encontrado'
        }
        clearText={recurso === 'treinadores' ? 'Limpar treinador' : 'Limpar aluno'}
        onInputChange={(_, valor, motivo) => setBusca(motivo === 'input' ? valor : '')}
        onChange={(_, pessoa) => {
          setBusca('');
          onChange(pessoa);
        }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={label}
            slotProps={{
              ...params.slotProps,
              input: {
                ...params.slotProps.input,
                startAdornment: (
                  <>
                    <InputAdornment position="start">
                      <Iconify icon="solar:user-rounded-bold" sx={{ color: 'text.disabled' }} />
                    </InputAdornment>
                    {params.slotProps.input.startAdornment}
                  </>
                ),
              },
            }}
          />
        )}
      />
      {error && (
        <Alert severity="error">
          {mensagemAulas(error)} <Button onClick={() => mutate()}>Tentar novamente</Button>
        </Alert>
      )}
    </Stack>
  );
}
