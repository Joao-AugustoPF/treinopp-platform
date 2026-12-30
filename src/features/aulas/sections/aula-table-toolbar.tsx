'use client';

import type { Dayjs } from 'dayjs';

import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

import { Iconify } from 'src/components/iconify';
import { diaDaSemana } from 'src/components/campos-br/calendario';

import { estiloDataAula } from './aula-horarios';

type Props = {
  primeiro: Dayjs | null;
  ultimo: Dayjs | null;
  busca: string;
  onPrimeiro: (valor: Dayjs | null) => void;
  onUltimo: (valor: Dayjs | null) => void;
  onBusca: (valor: string) => void;
  children: React.ReactNode;
};

// Adaptado do OrderTableToolbar do Minimal.cc.
export function AulaTableToolbar({
  primeiro,
  ultimo,
  busca,
  onPrimeiro,
  onUltimo,
  onBusca,
  children,
}: Props) {
  return (
    <Box sx={{ p: 2.5, containerType: 'inline-size' }}>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          alignItems: 'center',
          gap: 2,
          '& .MuiOutlinedInput-root': { height: 56, boxSizing: 'border-box' },
          '@container (min-width: 540px)': {
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          },
          '@container (min-width: 950px)': {
            gridTemplateColumns: '190px 190px minmax(160px, 1fr) minmax(300px, 1.2fr)',
          },
        }}
      >
        {(
          [
            ['De', primeiro, onPrimeiro],
            ['Até', ultimo, onUltimo],
          ] as const
        ).map(([label, valor, alterar]) => (
          <DatePicker
            key={label}
            label={label}
            format="DD/MM/YYYY"
            dayOfWeekFormatter={diaDaSemana}
            value={valor}
            onChange={alterar}
            slotProps={{ textField: { fullWidth: true }, toolbar: { toolbarFormat: 'DD/MM/YYYY' } }}
            sx={[estiloDataAula, { width: 1, minWidth: 0 }]}
          />
        ))}
        <TextField
          label="Pesquisar aulas"
          value={busca}
          onChange={(event) => onBusca(event.target.value)}
          sx={{ width: 1, minWidth: 0 }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Iconify icon="solar:magnifier-bold" sx={{ color: 'text.disabled' }} />
                </InputAdornment>
              ),
            },
          }}
        />
        <Box sx={{ minWidth: 0, containerType: 'inline-size' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              '@container (max-width: 319px)': {
                '& [data-filtro-texto]': { display: 'none' },
              },
            }}
          >
            {children}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
