'use client';

import type { TextFieldProps } from '@mui/material';

import { useRef, useLayoutEffect } from 'react';

import { TextField } from '@mui/material';

import { formatarCep, formatarCpf, formatarTelefone, normalizarEntradaBR } from './formatacao';

type Props = Omit<TextFieldProps, 'value' | 'onChange' | 'type'> & {
  tipo: 'cpf' | 'cep' | 'telefone';
  value: string;
  onChange: (valor: string) => void;
};

const formatadores = { cpf: formatarCpf, cep: formatarCep, telefone: formatarTelefone };
const contar = (s: string) => (s.match(/[\d+]/g) || []).length;

export function CampoBR({ tipo, value, onChange, slotProps, inputRef, ...props }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const cursor = useRef<number | null>(null);
  const exibido = formatadores[tipo](value);

  useLayoutEffect(() => {
    if (cursor.current === null || !input.current) return;
    let pos = 0;
    let quantidade = 0;
    while (pos < exibido.length && quantidade < cursor.current) {
      if (/[\d+]/.test(exibido[pos])) quantidade++;
      pos++;
    }
    input.current.setSelectionRange(pos, pos);
    cursor.current = null;
  });

  function atualizar(texto: string, pos: number) {
    const limpo = normalizarEntradaBR(texto, tipo);
    if (limpo === null) {
      cursor.current = null;
      return;
    }
    cursor.current = contar(texto.slice(0, pos));
    if (limpo === value) cursor.current = null;
    else onChange(limpo);
  }

  return (
    <TextField
      {...props}
      value={exibido}
      type={tipo === 'telefone' ? 'tel' : 'text'}
      inputRef={(el: HTMLInputElement | null) => {
        input.current = el;
        if (typeof inputRef === 'function') inputRef(el);
        else if (inputRef) inputRef.current = el;
      }}
      slotProps={{
        ...slotProps,
        htmlInput: (ownerState) => ({
          inputMode: tipo === 'telefone' ? 'tel' : 'numeric',
          ...(typeof slotProps?.htmlInput === 'function'
            ? slotProps.htmlInput(ownerState)
            : slotProps?.htmlInput),
        }),
      }}
      onChange={(e) => atualizar(e.target.value, e.target.selectionStart ?? e.target.value.length)}
      onKeyDown={(e) => {
        props.onKeyDown?.(e);
        const el = e.target;
        if (
          !(el instanceof HTMLInputElement) ||
          e.defaultPrevented ||
          el.selectionStart !== el.selectionEnd
        )
          return;
        const pos = el.selectionStart ?? 0;
        const anterior = e.key === 'Backspace';
        if (!anterior && e.key !== 'Delete') return;
        const indice = anterior ? pos - 1 : pos;
        if (!el.value[indice] || /[\d+]/.test(el.value[indice])) return;
        let alvo = indice;
        while (alvo >= 0 && alvo < el.value.length && !/[\d+]/.test(el.value[alvo]))
          alvo += anterior ? -1 : 1;
        if (alvo < 0 || alvo >= el.value.length) return;
        e.preventDefault();
        atualizar(el.value.slice(0, alvo) + el.value.slice(alvo + 1), anterior ? alvo : pos);
      }}
    />
  );
}
