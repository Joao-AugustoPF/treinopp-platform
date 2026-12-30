'use client';

import { useRef, useState, useEffect } from 'react';

import { type FotoEnviada, validarFotoCadastro } from 'src/components/foto-cadastro/envio';

export function useImagemConta() {
  const input = useRef<HTMLInputElement>(null);
  const envio = useRef<FotoEnviada | null>(null);
  const tentativa = useRef(0);
  const [arquivo, setArquivo] = useState<File | null>();
  const [erro, setErro] = useState('');
  const [previa, setPrevia] = useState<string>();
  const [lendo, setLendo] = useState(false);

  useEffect(
    () => () => {
      tentativa.current += 1;
    },
    []
  );
  useEffect(
    () => () => {
      if (previa) URL.revokeObjectURL(previa);
    },
    [previa]
  );

  function limpar(remover = false) {
    tentativa.current += 1;
    envio.current = null;
    setLendo(false);
    setArquivo(remover ? null : undefined);
    setPrevia(undefined);
    setErro('');
  }

  async function selecionar(file?: File) {
    if (!file) return;
    const erroArquivo = validarFotoCadastro(file);
    if (erroArquivo) {
      setErro(erroArquivo);
      return;
    }
    const versao = ++tentativa.current;
    const url = URL.createObjectURL(file);
    setLendo(true);
    try {
      const imagem = new Image();
      imagem.src = url;
      await imagem.decode();
      if (versao !== tentativa.current) {
        URL.revokeObjectURL(url);
        return;
      }
      setArquivo(file);
      setPrevia(url);
      envio.current = null;
      setErro('');
    } catch {
      URL.revokeObjectURL(url);
      if (versao === tentativa.current)
        setErro('Não foi possível abrir a imagem. Escolha outro arquivo.');
    } finally {
      if (versao === tentativa.current) setLendo(false);
    }
  }

  const entrada = {
    ref: input,
    hidden: true,
    type: 'file',
    accept: 'image/jpeg,image/png,image/webp',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      void selecionar(file);
    },
  };
  return {
    arquivo,
    previa,
    erro,
    lendo,
    entrada,
    envio,
    escolher: () => input.current?.click(),
    limpar,
  };
}
