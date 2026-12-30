'use client';

import { useContext, createContext } from 'react';

import type { Api } from '../../lib/treinopp';

type PerfilCompartilhado = {
  id: number | undefined;
  data: Api['Perfil'] | undefined;
  error: Error | undefined;
  loading: boolean;
  reload: () => void;
  atualizar: (perfil: Api['Perfil']) => void;
};

export const PerfilContext = createContext<PerfilCompartilhado | undefined>(undefined);

export function usePerfilAcademia() {
  const perfil = useContext(PerfilContext);
  if (!perfil) throw new Error('O perfil deve ser consultado dentro de AuthProvider.');
  return perfil;
}
