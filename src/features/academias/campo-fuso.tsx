'use client';

import { useState } from 'react';

import { Stack, Button, TextField, Typography, Autocomplete } from '@mui/material';

import { fusos, nomeFuso } from './fusos';
import { validarFuso } from './gestao-regras';

export function CampoFuso({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const [entrada, setEntrada] = useState('');
  const [selecionado, setSelecionado] = useState(value);
  const [visitado, setVisitado] = useState(false);
  const invalido = visitado && !validarFuso(value);

  return (
    <Stack spacing={1}>
      <Typography variant="body2">Fuso horário · {nomeFuso(selecionado)}</Typography>
      {editando ? (
        <Autocomplete
          freeSolo
          disabled={disabled}
          options={fusos.map((fuso) => fuso.id)}
          value={null}
          inputValue={entrada}
          getOptionLabel={nomeFuso}
          filterOptions={(options, state) =>
            options.filter((id) =>
              (nomeFuso(id) + ' ' + id)
                .toLowerCase()
                .normalize('NFD')
                .replace(/\p{Diacritic}/gu, '')
                .includes(
                  state.inputValue
                    .toLowerCase()
                    .normalize('NFD')
                    .replace(/\p{Diacritic}/gu, '')
                )
            )
          }
          onInputChange={(_, texto, motivo) => {
            if (motivo !== 'input' && motivo !== 'clear') return;
            setEntrada(texto);
            onChange(texto);
            setVisitado(false);
          }}
          onChange={(_, escolha, motivo) => {
            if (escolha) {
              setEntrada(motivo === 'selectOption' ? nomeFuso(escolha) : escolha);
              onChange(escolha);
              if (validarFuso(escolha)) setSelecionado(escolha);
              setVisitado(true);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !validarFuso(value)) setVisitado(true);
          }}
          onBlur={() => {
            setVisitado(true);
            if (validarFuso(value)) setSelecionado(value);
          }}
          renderInput={(params) => (
            <TextField
              {...params}
              autoFocus
              label="Buscar cidade ou fuso IANA"
              error={invalido}
              helperText={
                invalido
                  ? 'Informe um fuso IANA válido.'
                  : 'Escolha uma cidade ou informe um fuso IANA.'
              }
            />
          )}
        />
      ) : (
        <Button
          disabled={disabled}
          onClick={() => {
            setEditando(true);
          }}
          sx={{ alignSelf: 'flex-start' }}
        >
          Alterar fuso horário
        </Button>
      )}
      {editando && (
        <Button
          disabled={disabled}
          sx={{ alignSelf: 'flex-start' }}
          onClick={() => {
            const final = validarFuso(value) ? value : selecionado;
            onChange(final);
            setSelecionado(final);
            setEntrada('');
            setVisitado(false);
            setEditando(false);
          }}
        >
          {validarFuso(value) ? 'Concluir' : 'Manter fuso anterior'}
        </Button>
      )}
    </Stack>
  );
}
