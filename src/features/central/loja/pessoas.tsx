'use client';

import type { Api } from 'src/lib/treinopp';

import { MenuItem, TextField } from '@mui/material';

import { opcoesPessoasLoja } from './regras';

export function PessoaLoja({
  equipe,
  treinadores,
  tipo,
  valor,
  mudar,
  opcional = false,
  filtro = false,
}: {
  equipe: Api['MembroEquipe'][];
  treinadores: Api['Treinador'][];
  tipo: 'vendedor' | 'treinador';
  valor: string;
  mudar: (valor: string) => void;
  opcional?: boolean;
  filtro?: boolean;
}) {
  const pessoas = opcoesPessoasLoja(equipe, treinadores, tipo);
  return (
    <TextField
      select
      fullWidth
      size={filtro ? 'small' : 'medium'}
      label={tipo === 'vendedor' ? 'Vendedor' : 'Treinador'}
      value={valor}
      onChange={(e) => mudar(e.target.value)}
      required={!opcional}
    >
      <MenuItem value="">{filtro ? 'Todos' : opcional ? 'Nenhum' : 'Selecione'}</MenuItem>
      {pessoas.map((p) => (
        <MenuItem key={p.id} value={String(p.id)}>
          {p.nome}
        </MenuItem>
      ))}
    </TextField>
  );
}

export function nomePessoaLoja(
  equipe: Api['MembroEquipe'][],
  tipo: string,
  id: number,
  treinadores: Api['Treinador'][]
) {
  if (tipo === 'treinador') return treinadores.find((p) => p.id === id)?.nome || 'Treinador #' + id;
  return (
    equipe.find((p) => (tipo === 'vendedor' ? p.usuarioId : p.treinadorId) === id)?.nome ||
    (tipo === 'vendedor' ? 'Vendedor #' : 'Treinador #') + id
  );
}
