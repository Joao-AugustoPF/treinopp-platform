import useSWR, { useSWRConfig } from 'swr';
import { useRef, useState, useCallback } from 'react';

import {
  pages,
  request,
  ApiError,
  type Api,
  academyPath,
  errorMessage,
  type RequestOptions,
} from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

export function mensagemTreinos(erro: unknown) {
  if (erro instanceof ApiError) {
    if (erro.status === 401) return 'Sua sessão expirou. Entre novamente.';
    if (erro.status === 403) return 'Você não tem permissão para esta operação.';
    if (erro.status === 404) return 'O recurso não foi encontrado nesta academia.';
    if (erro.status === 409)
      return 'O recurso mudou ou já foi utilizado. Atualize os dados antes de tentar novamente.';
    if (erro.status === 503) return 'O serviço está indisponível. Tente novamente.';
  }
  return errorMessage(erro);
}

export function useDadosTreino() {
  const { selection, membership } = useAuthContext();
  const academia = selection?.academyId;
  const conta = selection?.accountId;
  const papel = selection?.role;
  const treinadorId = membership?.treinadorId;
  const { mutate } = useSWRConfig();

  const alterar = useCallback(
    async <T>(caminho: string, opcoes: RequestOptions): Promise<T> => {
      if (!academia || !conta || !papel) throw new Error('Selecione uma academia.');
      const result = await request<T>(academyPath(academia, caminho), opcoes);
      // Revalida somente dados desta conta, academia e papel.
      await mutate(
        (key) =>
          Array.isArray(key) &&
          key[0] === 'treinos' &&
          key[1] === conta &&
          key[2] === academia &&
          key[3] === papel
      );
      return result;
    },
    [academia, conta, papel, mutate]
  );

  return { academia, conta, papel, treinadorId, alterar };
}

export function useRecursoTreino<T>(caminho: string | null) {
  const { academia, conta, papel } = useDadosTreino();
  const key =
    academia && conta && papel && caminho ? ['treinos', conta, academia, papel, caminho] : null;
  const { data, error, isLoading, mutate } = useSWR<T>(
    key,
    () => request<T>(academyPath(academia!, caminho!)),
    { revalidateOnFocus: false }
  );
  return { data, error, isLoading, atualizar: mutate };
}

export function useCatalogoEquipamentos() {
  return useRecursoTreino<Api['CatalogoEquipamentos']>('/equipamentos-treino/catalogo');
}

export function useModelosTreino(ativo: boolean) {
  const { academia, conta, papel } = useDadosTreino();
  const key =
    ativo && academia && conta && papel
      ? ['treinos', conta, academia, papel, '/modelos-treino/todos']
      : null;
  const { data, error, isLoading, mutate } = useSWR<Api['ResumoModeloTreino'][]>(
    key,
    () => pages<Api['ResumoModeloTreino']>(academyPath(academia!, '/modelos-treino')),
    { revalidateOnFocus: false }
  );
  return { data, error, isLoading, atualizar: mutate };
}

export function useEquipamentosTreino() {
  const { academia, conta, papel } = useDadosTreino();
  const key =
    academia && conta && papel
      ? ['treinos', conta, academia, papel, '/equipamentos-treino/todos']
      : null;
  const { data, error, isLoading, mutate } = useSWR<Api['EquipamentoTreino'][]>(
    key,
    () => pages<Api['EquipamentoTreino']>(academyPath(academia!, '/equipamentos-treino')),
    { revalidateOnFocus: false }
  );
  return { data, error, isLoading, atualizar: mutate };
}

export function useFusoTreino() {
  const { academia, conta, papel } = useDadosTreino();
  const key = academia && conta && papel ? ['treinos', conta, academia, papel, '/academia'] : null;
  const { data } = useSWR<Api['Academia']>(key, () =>
    request<Api['Academia']>(academyPath(academia!))
  );
  return data?.fuso;
}

export function useAcaoTreino() {
  const { alterar } = useDadosTreino();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const executando = useRef(false);
  async function executar<T>(caminho: string, opcoes: RequestOptions): Promise<T> {
    if (executando.current) throw new Error('Aguarde a operação em andamento.');
    executando.current = true;
    setOcupado(true);
    setErro('');
    try {
      return await alterar<T>(caminho, opcoes);
    } catch (e) {
      setErro(mensagemTreinos(e));
      throw e;
    } finally {
      executando.current = false;
      setOcupado(false);
    }
  }
  return { executar, erro, setErro, ocupado };
}
