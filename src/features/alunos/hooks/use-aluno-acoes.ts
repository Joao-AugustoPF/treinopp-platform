'use client';

import { useSWRConfig } from 'swr';

import { request, type Api, academyPath } from 'src/lib/treinopp';

import { toast } from 'src/components/snackbar';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { paraApi, type FormAluno } from '../alunos-dados';

export function useAlunoAcoes() {
  const { selection, account, membership } = useAuthContext();
  const { mutate } = useSWRConfig();
  const academia = academiaDoVinculo(selection, account, membership);
  const caminho = (id?: string) => {
    if (
      !academia ||
      (selection?.role !== 'OWNER' && selection?.role !== 'SUPPORT') ||
      (id !== undefined && !/^[1-9]\d*$/.test(id))
    )
      throw new Error('Selecione uma academia e aluno válidos.');
    return academyPath(academia, '/alunos' + (id ? '/' + id : ''));
  };
  const atualizarCache = () =>
    mutate(
      (key: unknown) =>
        Array.isArray(key) &&
        (key[0] === 'alunos' || key[0] === 'aluno') &&
        key[1] === account?.id &&
        String(key[2]) === academia &&
        key[3] === selection?.role
    );
  const atualizarDepoisDeSalvar = async () => {
    try {
      await atualizarCache();
    } catch {
      toast.warning('Cadastro salvo. Atualize a lista para ver os dados recentes.');
    }
  };
  return {
    salvar: async (form: FormAluno, id?: string, fotoId?: number | null) => {
      await request<Api['Aluno'] | undefined>(caminho(id), {
        method: id ? 'PUT' : 'POST',
        body: paraApi(form, fotoId),
      });
      await atualizarDepoisDeSalvar();
    },
    inativar: async (id: string) => {
      await request(caminho(id), { method: 'DELETE' });
      await atualizarDepoisDeSalvar();
    },
    convidar: async (id: string) =>
      request<Api['Convite']>(caminho(id) + '/convites', { method: 'POST' }),
  };
}
