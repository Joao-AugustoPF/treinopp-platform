'use client';

import { useMemo } from 'react';

import { Box, Stack, Button, TextField, Autocomplete, createFilterOptions } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { useDadosTreinadores } from './treinadores-dados';
import { especialidadesUnicas } from './treinadores-regras';

const sugestoes = [
  'Musculação',
  'Treinamento funcional',
  'Pilates',
  'Yoga',
  'Cross training',
  'Alongamento',
  'Avaliação física',
  'Corrida',
  'Dança',
  'Ginástica localizada',
  'Hidroginástica',
  'Lutas',
  'Mobilidade',
  'Natação',
  'Preparação física',
  'Spinning',
];
const filtrar = createFilterOptions<string>({ trim: true });

export function CampoEspecialidades({
  value,
  onChange,
  erro,
}: {
  value: string[];
  onChange: (nomes: string[]) => void;
  erro?: string;
}) {
  const { data, error, mutate, isLoading } = useDadosTreinadores<string[]>('/especialidades');
  const opcoes = useMemo(
    () => especialidadesUnicas([...value, ...sugestoes, ...(data ?? [])]),
    [value, data]
  );
  return (
    <Stack spacing={0.5}>
      <Autocomplete
        multiple
        freeSolo
        autoSelect
        filterSelectedOptions
        disableCloseOnSelect
        id="treinador-especialidades"
        options={opcoes}
        value={value}
        loading={isLoading}
        slotProps={{
          chip: { variant: 'soft', color: 'primary' },
          popper: { modifiers: [{ name: 'offset', options: { offset: [0, 8] } }] },
          listbox: { sx: { maxHeight: 260 } },
        }}
        filterOptions={(lista, params) => {
          const resultado = filtrar(lista, params);
          const nome = params.inputValue.trim().replace(/\s+/gu, ' ');
          if (
            nome &&
            !opcoes.some((n) => n.localeCompare(nome, 'pt-BR', { sensitivity: 'accent' }) === 0)
          ) {
            resultado.push(nome);
          }
          return resultado;
        }}
        onChange={(_, nomes) => onChange(especialidadesUnicas(nomes))}
        renderOption={({ key, ...props }, nome) => (
          <Box component="li" key={key} {...props} sx={{ gap: 1, overflowWrap: 'anywhere' }}>
            {opcoes.includes(nome) ? (
              nome
            ) : (
              <>
                <Iconify icon="mingcute:add-line" />
                Adicionar “{nome}”
              </>
            )}
          </Box>
        )}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Especialidades"
            placeholder={value.length ? undefined : 'Selecione ou digite uma nova'}
            error={!!erro}
            helperText={
              erro ?? 'Selecione até 30. Para criar uma especialidade, digite o nome e confirme.'
            }
          />
        )}
      />
      {error && (
        <Button size="small" onClick={() => void mutate()}>
          Recarregar especialidades da academia
        </Button>
      )}
    </Stack>
  );
}
