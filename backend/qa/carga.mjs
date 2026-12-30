import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';
import { checkAccess } from './acesso.mjs';
import { withDatabase } from './banco.mjs';
import { withServer } from './servidor.mjs';

const REPETICOES = 30;
const CONCORRENCIA = 6;
const LIMITE = 240;
const CATEGORIAS = ['identidade', 'alunos', 'catalogo', 'isolamento'];

class FalhaLeitura extends Error {
  constructor(categoria) {
    super('Falha de leitura na categoria ' + categoria);
  }
}

export function percentis(duracoes) {
  if (!duracoes.length || duracoes.some((valor) => !Number.isFinite(valor) || valor < 0)) {
    throw new Error('Durações inválidas');
  }
  const ordenadas = [...duracoes].sort((a, b) => a - b);
  const meio = Math.floor(ordenadas.length / 2);
  const mediana = ordenadas.length % 2
    ? ordenadas[meio]
    : (ordenadas[meio - 1] + ordenadas[meio]) / 2;
  return {
    mediana,
    p95: ordenadas[Math.ceil(ordenadas.length * 0.95) - 1],
    maior: ordenadas.at(-1),
  };
}

// Aguarda todos os pedidos em andamento antes de devolver uma falha ao dono do banco.
export async function executarLeituras(tarefas, concorrencia, agora = () => performance.now()) {
  if (!Array.isArray(tarefas) || !tarefas.length || tarefas.length > LIMITE ||
      !Number.isInteger(concorrencia) || concorrencia < 1 || concorrencia > CONCORRENCIA ||
      tarefas.some((t) => !CATEGORIAS.includes(t.categoria) || typeof t.executar !== 'function')) {
    throw new Error('Limites ou tarefas de leitura inválidos');
  }
  const grupos = new Map();
  let proxima = 0;
  let ativas = 0;
  let pico = 0;
  let falha;

  async function trabalhador() {
    while (!falha && proxima < tarefas.length) {
      const tarefa = tarefas[proxima++];
      let grupo = grupos.get(tarefa.categoria);
      if (!grupo) {
        grupo = { duracoes: [], ativas: 0, pico: 0 };
        grupos.set(tarefa.categoria, grupo);
      }
      ativas++;
      pico = Math.max(pico, ativas);
      grupo.ativas++;
      grupo.pico = Math.max(grupo.pico, grupo.ativas);
      try {
        const inicio = agora();
        await tarefa.executar();
        grupo.duracoes.push(agora() - inicio);
      } catch {
        falha ??= tarefa.categoria;
      } finally {
        ativas--;
        grupo.ativas--;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concorrencia, tarefas.length) }, trabalhador));
  if (falha) throw new FalhaLeitura(falha);
  const categorias = Object.fromEntries([...grupos].map(([nome, grupo]) => [nome, {
    total: grupo.duracoes.length,
    concorrencia: grupo.pico,
    ...percentis(grupo.duracoes),
  }]));
  return { total: tarefas.length, concorrencia: pico, categorias };
}

function exigir(condicao) {
  if (!condicao) throw new Error('Resposta de leitura inválida');
}

export function criarLeituras(contexto, requestWithStatus) {
  const { owner, second, student, A, B, alunos } = contexto;
  const academia = Number(A.split('/').at(-1));
  const ler = async (ator, caminho, status = 200) => {
    const resposta = await requestWithStatus(ator, 'GET', caminho, undefined, status);
    exigir(resposta.status === status && resposta.body && typeof resposta.body === 'object');
    return resposta.body;
  };

  const leituras = {
    identidade: async (i) => {
      const aluno = i % 2 === 1;
      const me = await ler(aluno ? student : owner, '/me');
      exigir(Number.isSafeInteger(me.id) && me.id > 0 && Array.isArray(me.vinculos) &&
        me.vinculos.some((v) => v.academiaId === academia &&
          Array.isArray(v.papeis) && v.papeis.includes(aluno ? 'aluno' : 'admin')));
    },
    alunos: async (i) => {
      const pagina = i % 4;
      const lista = await ler(owner, A + '/alunos?page=' + pagina + '&pageSize=10');
      exigir(lista.total === alunos.length && Array.isArray(lista.items) &&
        lista.items.length === [10, 10, 3, 0][pagina] &&
        new Set(lista.items.map((item) => item.id)).size === lista.items.length &&
        lista.items.every((item) => alunos.includes(item.id)));
    },
    catalogo: async (i) => {
      const busca = i % 2 === 1;
      const lista = await ler(student, A + (busca
        ? '/exercicios?pageSize=100&q=Barbell%20bench%20press'
        : '/exercicios?pageSize=10'));
      exigir(Number.isInteger(lista.total) && Array.isArray(lista.items) && (busca
        ? lista.total >= 1 && lista.items.some((item) => item.nome === 'Supino reto com barra' &&
          item.movekit?.slug === 'barbell-bench-press')
        : lista.total >= 708 && lista.items.length === 10));
    },
    isolamento: async (i) => {
      const erro = i % 2 === 0
        ? await ler(second, A + '/alunos?pageSize=10', 403)
        : await ler(student, B + '/exercicios?pageSize=10', 403);
      exigir(typeof erro.code === 'string' && typeof erro.message === 'string' &&
        !Object.hasOwn(erro, 'items'));
    },
  };
  return (categoria, i) => ({ categoria, executar: () => leituras[categoria](i) });
}

export async function medirCarga() {
  let resultado;
  await withDatabase(async ({ connection }) => {
    await withServer(connection, async (api) => {
      const request = async (...args) => (await api.requestWithStatus(...args)).body;
      const contexto = await checkAccess({ request, token: api.token });
      // O catálogo é instalado para cada academia. Confira o mínimo antes da medição.
      const catalogo = await api.requestWithStatus(contexto.student, 'GET',
        contexto.A + '/exercicios?pageSize=1', undefined, 200);
      exigir(catalogo.status === 200 && catalogo.body?.total >= 708 &&
        catalogo.body.items?.length === 1);
      const criar = criarLeituras(contexto, api.requestWithStatus);
      const aquecimento = await executarLeituras(CATEGORIAS.map((categoria) => criar(categoria, 0)), 1);
      const tarefas = Array.from({ length: REPETICOES }, (_, i) =>
        CATEGORIAS.map((categoria) => criar(categoria, i))).flat();
      const medicao = await executarLeituras(tarefas, CONCORRENCIA);
      resultado = { ...medicao, aquecimento: aquecimento.total };
    });
  });
  return resultado;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 2) {
    console.error('Este ensaio local não aceita argumentos.');
    process.exitCode = 1;
  } else {
    try {
      const resultado = await medirCarga();
      console.log('Leituras locais com autenticação sintética. Aquecimento separado:', resultado.aquecimento);
      console.log('Total:', resultado.total, 'Concorrência observada:', resultado.concorrencia);
      for (const [categoria, grupo] of Object.entries(resultado.categorias)) {
        console.log(categoria, {
          total: grupo.total,
          concorrencia: grupo.concorrencia,
          medianaMs: Number(grupo.mediana.toFixed(2)),
          p95Ms: Number(grupo.p95.toFixed(2)),
          maiorMs: Number(grupo.maior.toFixed(2)),
        });
      }
    } catch (erro) {
      console.error(erro instanceof FalhaLeitura ? erro.message : 'O ensaio local de leituras falhou.');
      process.exitCode = 1;
    }
  }
}
