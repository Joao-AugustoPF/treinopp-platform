'use client';

import { useRef, useState, useEffect } from 'react';

import { Box, Alert, Button, TextField } from '@mui/material';

import { mensagemGestao } from './gestao-regras';
import { CampoBR } from '../../components/campos-br/campo-br';
import { normalizarEntradaBR } from '../../components/campos-br/formatacao';
import {
  camposViaCep,
  mesclarViaCep,
  interpretarViaCep,
} from '../../components/campos-br/endereco';

import type { CamposEndereco } from './gestao-regras';
import type { EnderecoViaCep } from '../../components/campos-br/endereco';

const campos: { key: keyof CamposEndereco; label: string; max: number }[] = [
  { key: 'cep', label: 'CEP', max: 10 },
  { key: 'logradouro', label: 'Logradouro', max: 160 },
  { key: 'numero', label: 'Número', max: 20 },
  { key: 'complemento', label: 'Complemento', max: 120 },
  { key: 'bairro', label: 'Bairro', max: 100 },
  { key: 'cidade', label: 'Cidade', max: 100 },
  { key: 'estado', label: 'UF', max: 2 },
];

const autofill: Record<keyof CamposEndereco, string> = {
  cep: 'postal-code',
  logradouro: 'address-line1',
  numero: 'off',
  complemento: 'address-line2',
  bairro: 'address-level3',
  cidade: 'address-level2',
  estado: 'address-level1',
};

export function CamposDeEndereco({
  value,
  onChange,
  disabled,
  erros,
  inputRef,
}: {
  value: CamposEndereco;
  onChange: (value: CamposEndereco) => void;
  disabled?: boolean;
  erros?: Partial<Record<keyof CamposEndereco, string>>;
  inputRef?: (campo: keyof CamposEndereco, elemento: HTMLInputElement | null) => void;
}) {
  const atual = useRef(value);
  atual.current = value;
  const desabilitado = useRef(disabled);
  desabilitado.current = disabled;
  const mudar = useRef(onChange);
  mudar.current = onChange;
  const automaticos = useRef<Partial<EnderecoViaCep>>({});
  const manuais = useRef(new Set<keyof EnderecoViaCep>());
  const [consulta, setConsulta] = useState('');
  const [ultimoCep, setUltimoCep] = useState('');
  const [situacao, setSituacao] = useState('');
  const [oferta, setOferta] = useState<EnderecoViaCep | null>(null);
  const enviar = (novo: CamposEndereco) => {
    atual.current = novo;
    onChange(novo);
  };

  useEffect(() => {
    if (disabled || (ultimoCep && value.cep.replace(/\D/g, '') !== ultimoCep)) {
      setConsulta('');
      setUltimoCep('');
      setSituacao('');
      setOferta(null);
      if (disabled) {
        automaticos.current = {};
        manuais.current.clear();
      }
    }
  }, [disabled, ultimoCep, value.cep]);

  useEffect(() => {
    if (disabled || !consulta || value.cep.replace(/\D/g, '') !== consulta) return undefined;
    const controller = new AbortController();
    let ativo = true;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const espera = setTimeout(async () => {
      setSituacao('Consultando CEP…');
      timeout = setTimeout(() => controller.abort(), 8000);
      try {
        const resposta = await fetch('https://viacep.com.br/ws/' + consulta + '/json/', {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (!resposta.ok) throw new Error('Consulta indisponível');
        const dados: unknown = await resposta.json();
        if (!ativo || desabilitado.current || atual.current.cep.replace(/\D/g, '') !== consulta)
          return;
        const resultado = interpretarViaCep(dados);
        if ('endereco' in resultado) {
          const cepRetornado = String((dados as Record<string, unknown>).cep).replace(/\D/g, '');
          if (cepRetornado !== consulta) throw new Error('CEP divergente');
          const mescla = mesclarViaCep(atual.current, resultado.endereco, [...manuais.current]);
          for (const campo of mescla.preenchidos)
            automaticos.current[campo] = resultado.endereco[campo];
          if (mescla.preenchidos.length) {
            atual.current = mescla.endereco;
            mudar.current(mescla.endereco);
          }
          setOferta(mescla.conflitos.length ? resultado.endereco : null);
          setSituacao(
            resultado.estado === 'incompleto'
              ? 'Endereço incompleto. Preencha os campos restantes.'
              : mescla.conflitos.length
                ? 'O endereço encontrado difere dos campos preenchidos.'
                : 'Endereço encontrado.'
          );
        } else {
          setSituacao(
            resultado.estado === 'naoEncontrado'
              ? 'CEP não encontrado. Preencha o endereço manualmente.'
              : 'Resposta inválida. Preencha o endereço manualmente.'
          );
        }
      } catch {
        if (ativo) setSituacao('Consulta indisponível. Tente novamente ou preencha manualmente.');
      } finally {
        if (timeout) clearTimeout(timeout);
        if (ativo) setConsulta('');
      }
    }, 350);
    return () => {
      ativo = false;
      clearTimeout(espera);
      if (timeout) clearTimeout(timeout);
      controller.abort();
    };
  }, [consulta, disabled, value.cep]);

  function alterar(campo: keyof CamposEndereco, texto: string) {
    if (campo === 'cep') {
      const normalizado = normalizarEntradaBR(texto, 'cep');
      if (normalizado === null) return;
      texto = normalizado;
    }
    const novo = { ...atual.current, [campo]: campo === 'estado' ? texto.toUpperCase() : texto };
    if (campo === 'cep') {
      const digits = texto.replace(/\D/g, '');
      if (digits !== atual.current.cep.replace(/\D/g, '')) {
        for (const chave of camposViaCep) {
          if (
            automaticos.current[chave] !== undefined &&
            novo[chave] === automaticos.current[chave]
          )
            novo[chave] = '';
        }
        automaticos.current = {};
        setOferta(null);
        setSituacao('');
        setConsulta(/^\d{8}$/.test(texto) ? texto : '');
        setUltimoCep(/^\d{8}$/.test(texto) ? texto : '');
      }
    } else if (camposViaCep.some((chave) => chave === campo)) {
      const chave = campo as keyof EnderecoViaCep;
      delete automaticos.current[chave];
      manuais.current.add(chave);
    }
    enviar(novo);
  }
  return (
    <Box
      sx={{
        display: 'grid',
        gap: 2,
        gridTemplateColumns: { xs: '1fr', sm: 'repeat(6, minmax(0, 1fr))' },
      }}
    >
      {campos.map(({ key, label, max }) =>
        key === 'cep' ? (
          <Box
            key={key}
            sx={{
              gridColumn: '1 / -1',
              minWidth: 0,
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'minmax(0, 1fr) minmax(0, 2fr)' },
              gap: 1,
              alignItems: 'center',
            }}
          >
            <CampoBR
              tipo="cep"
              label={label}
              value={value.cep}
              disabled={disabled}
              error={!!erros?.cep}
              helperText={erros?.cep}
              autoComplete={autofill.cep}
              inputRef={(el: HTMLInputElement | null) => inputRef?.('cep', el)}
              onChange={(texto) => alterar('cep', texto)}
            />
            <Box
              sx={{ minWidth: 0, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1 }}
            >
              <Box
                role="status"
                aria-live="polite"
                sx={{ typography: 'caption', color: 'text.secondary' }}
              >
                {situacao}
              </Box>
              {!disabled && oferta && (
                <Button
                  onClick={() => {
                    const novo = { ...atual.current };
                    for (const campo of camposViaCep) {
                      if (oferta[campo]) {
                        novo[campo] = oferta[campo];
                        automaticos.current[campo] = oferta[campo];
                        manuais.current.delete(campo);
                      }
                    }
                    enviar(novo);
                    setOferta(null);
                    setSituacao('Endereço encontrado aplicado.');
                  }}
                >
                  Usar endereço encontrado
                </Button>
              )}
              {!disabled &&
                ultimoCep &&
                situacao &&
                situacao !== 'Consultando CEP…' &&
                situacao !== 'Endereço encontrado.' &&
                situacao !== 'Endereço encontrado aplicado.' && (
                  <Button
                    onClick={() => {
                      setSituacao('');
                      setOferta(null);
                      setConsulta(ultimoCep);
                    }}
                  >
                    Consultar novamente
                  </Button>
                )}
            </Box>
          </Box>
        ) : (
          <TextField
            key={key}
            label={label}
            sx={{
              gridColumn: {
                xs: 'span 1',
                sm:
                  key === 'logradouro'
                    ? 'span 4'
                    : key === 'cidade'
                      ? 'span 4'
                      : key === 'numero' || key === 'estado'
                        ? 'span 2'
                        : 'span 3',
              },
              minWidth: 0,
            }}
            value={value[key]}
            disabled={disabled}
            error={!!erros?.[key]}
            helperText={erros?.[key]}
            autoComplete={autofill[key]}
            inputRef={(el: HTMLInputElement | null) => inputRef?.(key, el)}
            onChange={(event) => alterar(key, event.target.value)}
            slotProps={{ htmlInput: { maxLength: max } }}
          />
        )
      )}
    </Box>
  );
}

export function ErroGestao({ error, retry }: { error: unknown; retry?: () => void }) {
  if (!error) return null;
  return (
    <Alert
      severity="error"
      sx={{ alignItems: 'center', flexWrap: 'wrap', overflowWrap: 'anywhere' }}
      action={
        retry ? (
          <Button color="inherit" onClick={retry}>
            Tentar novamente
          </Button>
        ) : undefined
      }
    >
      {mensagemGestao(error)}
    </Alert>
  );
}
