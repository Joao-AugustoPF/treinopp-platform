'use client';

import type { Theme } from '@mui/material/styles';

import dayjs from 'dayjs';
import { useState } from 'react';
import utc from 'dayjs/plugin/utc.js';
import { varAlpha } from 'minimal-shared/utils';

import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { diaDaSemana } from 'src/components/campos-br/calendario';

dayjs.extend(utc);

export function estiloDataAula(theme: Theme) {
  return {
    minWidth: 0,
    '& .MuiPickersOutlinedInput-root': { height: 56, boxSizing: 'border-box' as const },
    '& .MuiPickersOutlinedInput-root:not(:hover):not(.Mui-focused):not(.Mui-error):not(.Mui-disabled) .MuiPickersOutlinedInput-notchedOutline':
      {
        borderColor: varAlpha(theme.vars.palette.grey['500Channel'], 0.2),
      },
    '& .MuiPickersOutlinedInput-root.Mui-focused:not(.Mui-error) .MuiPickersOutlinedInput-notchedOutline':
      {
        borderColor: theme.vars.palette.text.primary,
      },
    '& .MuiPickersOutlinedInput-root.Mui-error .MuiPickersOutlinedInput-notchedOutline': {
      borderColor: theme.vars.palette.error.main,
    },
  };
}

export function AulaHorario({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const [dataSelecionada, setDataSelecionada] = useState(() => (value ? dayjs.utc(value) : null));
  return (
    <DateTimePicker
      label={label}
      value={dataSelecionada}
      timezone="UTC"
      ampm={false}
      format="DD/MM/YYYY HH:mm"
      dayOfWeekFormatter={diaDaSemana}
      sx={estiloDataAula}
      onChange={(data, contexto) => {
        setDataSelecionada(data);
        onChange(
          data?.isValid() && !contexto.validationError ? data.format('YYYY-MM-DDTHH:mm') : ''
        );
      }}
      slotProps={{
        toolbar: { toolbarFormat: 'DD MMM' },
        textField: { fullWidth: true, required: true, error: !!error, helperText: error },
      }}
    />
  );
}
