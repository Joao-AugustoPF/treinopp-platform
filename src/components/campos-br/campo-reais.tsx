'use client';

import { useRef, useState, useLayoutEffect } from 'react';

import { TextField, InputAdornment } from '@mui/material';

import { editarReaisExibidos, formatarReaisDigitados } from './reais';

export function CampoReais({
  label,
  value,
  onChange,
  inputRef,
  error = false,
}: {
  label: string;
  value: string;
  onChange: (valor: string) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  error?: boolean;
}) {
  const [edicao, setEdicao] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement | null>(null);
  const selecao = useRef<number | null>(null);
  const exibido = edicao ?? formatarReaisDigitados(value);
  useLayoutEffect(() => {
    if (selecao.current !== null && campo.current === document.activeElement) {
      campo.current?.setSelectionRange(selecao.current, selecao.current);
      selecao.current = null;
    }
  });
  return (
    <TextField
      label={label}
      value={exibido}
      inputRef={(el: HTMLInputElement | null) => {
        campo.current = el;
        if (typeof inputRef === 'function') inputRef(el);
        else if (inputRef) inputRef.current = el;
      }}
      required
      fullWidth
      error={error}
      helperText={
        error ? 'Informe um valor positivo com até duas casas decimais.' : 'Exemplo: 1.234,56'
      }
      onChange={(e) => {
        const novo = e.target.value;
        const evento = e.nativeEvent;
        const substituicao =
          evento instanceof InputEvent &&
          (evento.inputType === 'insertFromPaste' ||
            (evento.data !== null && evento.data === novo));
        const resultado = editarReaisExibidos(
          substituicao ? '' : exibido,
          novo,
          e.target.selectionStart ?? novo.length
        );
        if (resultado.texto !== novo) selecao.current = resultado.cursor;
        setEdicao(resultado.texto);
        onChange(resultado.texto);
      }}
      onBlur={() => {
        selecao.current = null;
        setEdicao(null);
      }}
      slotProps={{
        htmlInput: { inputMode: 'decimal' },
        input: {
          startAdornment: value.includes('R$') ? undefined : (
            <InputAdornment position="start">R$</InputAdornment>
          ),
        },
      }}
    />
  );
}
