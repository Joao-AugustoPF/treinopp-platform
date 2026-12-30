'use client';

import type { Dayjs } from 'dayjs';
import type { Theme, SxProps } from '@mui/material/styles';

import dayjs from 'dayjs';
import { useState } from 'react';
import utc from 'dayjs/plugin/utc.js';

import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';

import { diaDaSemana } from './calendario';

dayjs.extend(utc);

const formatos = {
  data: ['DD/MM/YYYY', 'YYYY-MM-DD'],
  mes: ['MM/YYYY', 'YYYY-MM'],
  hora: ['HH:mm', 'HH:mm'],
  dataHora: ['DD/MM/YYYY HH:mm', 'YYYY-MM-DDTHH:mm'],
} as const;

type Props = {
  tipo?: keyof typeof formatos;
  label: string;
  value: string;
  onChange: (valor: string) => void;
  onInvalido?: (invalido: boolean) => void;
  disableFuture?: boolean;
  id?: string;
  disabled?: boolean;
  required?: boolean;
  size?: 'small' | 'medium';
  helperText?: string;
  error?: boolean;
  sx?: SxProps<Theme>;
};

export function CampoData({
  tipo = 'data',
  value,
  onChange,
  onInvalido,
  label,
  disableFuture,
  disabled,
  id,
  required,
  size,
  helperText,
  error,
  sx,
}: Props) {
  const [formato, api] = formatos[tipo];
  const [rascunho, setRascunho] = useState<{ data: Dayjs | null; mensagem: string }>();
  // São campos civis. A conversão para o fuso da academia pertence à operação de domínio.
  const texto = tipo === 'hora' ? '2000-01-01T' + value : tipo === 'mes' ? value + '-01' : value;
  const props = {
    label,
    value: rascunho ? rascunho.data : value ? dayjs.utc(texto) : null,
    timezone: 'UTC',
    format: formato,
    disabled,
    disableFuture,
    sx: [{ minWidth: 0 }, ...(Array.isArray(sx) ? sx : [sx])],
    onChange: (data: Dayjs | null, contexto: { validationError: unknown }) => {
      const invalido = !!contexto.validationError || !!(data && !data.isValid());
      onInvalido?.(invalido);
      if (invalido) {
        const mensagem =
          contexto.validationError === 'disableFuture'
            ? 'Escolha uma data até hoje.'
            : 'Confira o valor no formato ' + formato.replace('YYYY', 'AAAA') + '.';
        setRascunho({ data, mensagem });
        if (!onInvalido) onChange('');
        return;
      }
      setRascunho(undefined);
      onChange(data?.format(api) ?? '');
    },
    slotProps: {
      popper: { modifiers: [{ name: 'offset', options: { offset: [0, 8] } }] },
      textField: {
        id,
        fullWidth: true,
        size,
        required,
        error: error || !!rascunho,
        helperText: rascunho?.mensagem ?? helperText,
      },
    },
  };
  if (tipo === 'hora') return <TimePicker {...props} ampm={false} timeSteps={{ minutes: 1 }} />;
  if (tipo === 'dataHora')
    return (
      <DateTimePicker
        {...props}
        dayOfWeekFormatter={diaDaSemana}
        ampm={false}
        timeSteps={{ minutes: 1 }}
      />
    );
  if (tipo === 'mes') return <DatePicker {...props} views={['year', 'month']} openTo="month" />;
  return <DatePicker {...props} dayOfWeekFormatter={diaDaSemana} />;
}
