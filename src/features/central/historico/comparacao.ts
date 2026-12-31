import type { Api } from 'src/lib/treinopp';

type Registro = Api['HistoricoRegistro'];

export function acessoHistoricoConfirmado(
  consulta: { data?: unknown; isValidating: boolean; error?: unknown },
  trocando: boolean
) {
  return !!consulta.data && !consulta.isValidating && !consulta.error && !trocando;
}

export function chaveRegistro(registro: Registro) {
  return registro.tipo + ':' + registro.id;
}

export function compararHistorico(a: Registro, b: Registro) {
  if (a.tipo !== b.tipo || chaveRegistro(a) === chaveRegistro(b))
    throw new Error('Escolha dois registros diferentes do mesmo tipo.');
  const [antes, depois] = Date.parse(a.data) <= Date.parse(b.data) ? [a, b] : [b, a];
  const tipos = new Set(
    [...antes.metricas, ...depois.metricas].map((m) => m.tipo + ':' + m.unidade)
  );
  const metricas = [...tipos].map((chave) => {
    const procurar = (registro: Registro) =>
      registro.metricas.find((m) => m.tipo + ':' + m.unidade === chave);
    const inicial = procurar(antes);
    const final = procurar(depois);
    return {
      tipo: (inicial ?? final)!.tipo,
      unidade: (inicial ?? final)!.unidade,
      antes: inicial?.valor ?? null,
      depois: final?.valor ?? null,
      variacao: inicial && final ? final.valor - inicial.valor : null,
    };
  });
  const campos = new Set([...antes.respostas, ...depois.respostas].map((r) => r.campo));
  const respostas = [...campos].map((campo) => ({
    campo,
    antes: antes.respostas.find((r) => r.campo === campo)?.resposta ?? null,
    depois: depois.respostas.find((r) => r.campo === campo)?.resposta ?? null,
  }));
  return { antes, depois, metricas, respostas };
}

export function consultaHistorico(pagina: number, tamanho: number, tipo = '') {
  if (
    !Number.isSafeInteger(pagina) ||
    pagina < 0 ||
    !Number.isSafeInteger(tamanho) ||
    tamanho < 1 ||
    tamanho > 100 ||
    !['', 'avaliacao', 'triagem'].includes(tipo)
  )
    throw new Error('Filtro de histórico inválido.');
  const params = new URLSearchParams({ page: String(pagina), pageSize: String(tamanho) });
  if (tipo) params.set('tipo', tipo);
  return params.toString();
}

export function consultaAlunosHistorico(pagina: number, busca: string) {
  if (!Number.isSafeInteger(pagina) || pagina < 0 || busca.trim().length > 160)
    throw new Error('Busca de alunos inválida.');
  return new URLSearchParams({ page: String(pagina), pageSize: '10', q: busca.trim() }).toString();
}
