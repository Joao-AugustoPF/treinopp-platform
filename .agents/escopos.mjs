import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readlinkSync, writeFileSync } from 'node:fs';

export const ler = (nome) =>
  readFileSync(nome, 'utf8')
    .replace(/^\uFEFF/, '')
    .trim();
const hash = (dados) => createHash('sha256').update(dados).digest('hex');
const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', stdio: 'pipe', maxBuffer: 16 * 1024 ** 2 });

function validarId(id) {
  if (typeof id !== 'string' || !/^\d{3,}-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) {
    throw new Error(`Identificador inválido no lote: ${id}`);
  }
}

function validarEscopos(tarefas) {
  const reservados = new Map();
  const codigos = new Set();
  for (const { id, escopo } of tarefas) {
    validarId(id);
    const codigo = id.split('-')[0];
    if (codigos.has(codigo)) throw new Error(`Código repetido: ${codigo}`);
    codigos.add(codigo);
    if (!Array.isArray(escopo) || !escopo.length) throw new Error(`Escopo vazio em ${id}`);
    for (const item of escopo) {
      // Arquivos exatos ou diretórios com barra final. O Windows ignora diferenças de caixa.
      if (typeof item !== 'string' || /[\\:*?"<>|\x00-\x1f]/.test(item))
        throw new Error(`Caminho inválido em ${id}`);
      const caminho = item.toLowerCase().replace(/\/$/, '');
      const partes = caminho.split('/');
      if (partes.some((p) => !p || /[. ]$/.test(p) || p === '.git' || p === '.agents')) {
        throw new Error(`Caminho inválido: ${item}`);
      }
      for (const [outro, dono] of reservados) {
        if (
          outro === caminho ||
          caminho.startsWith(outro + '/') ||
          outro.startsWith(caminho + '/')
        ) {
          throw new Error(`Escopos sobrepostos entre ${dono} e ${id}: ${outro} e ${item}`);
        }
      }
      reservados.set(caminho, id);
    }
  }
}

export function carregarLote() {
  const id = ler('.agents/ATIVA');
  validarId(id);
  const pasta = '.agents/lotes/' + id;
  const plano = pasta + '/plano.json';
  const integracao = pasta + '/integracao.md';
  const { tarefas } = JSON.parse(ler(plano));
  if (!Array.isArray(tarefas) || tarefas.length < 1 || tarefas.length > 3) {
    throw new Error('Um lote aceita de uma a três tarefas independentes.');
  }
  validarEscopos(tarefas);
  const fichas = tarefas.map(({ id, escopo }) => ({
    id,
    codigo: id.split('-')[0],
    escopo,
    pasta: '.agents/tarefas/' + id,
  }));
  const documentos = [plano, integracao, ...fichas.map((t) => t.pasta + '/tarefa.md')];
  for (const nome of documentos) if (!ler(nome)) throw new Error('Documento vazio em ' + nome);
  return { id, pasta, integracao, tarefas: fichas, documentos };
}

// O Next 16 mantém saídas separadas para dev e build. Só o par de imports
// gerado no arquivo da raiz pode alternar sem invalidar os pareceres.
const tiposNext = 'next-env.d.ts';
const importsDev =
  /^import "\.\/\.next\/dev\/types\/routes\.d\.ts";(\r?\n)import "\.\/\.next\/dev\/types\/root-params\.d\.ts";$/m;

function resumo(nome, indiceNext) {
  const item = lstatSync(nome, { throwIfNoEntry: false });
  if (!item) return 'removido';
  if (item.isSymbolicLink()) return 'link ' + hash(readlinkSync(nome));
  if (!item.isFile()) throw new Error('Verifique separadamente o diretório ' + nome);
  const dados = readFileSync(nome);
  if (nome !== tiposNext || !indiceNext) return hash(dados);
  const texto = dados.toString('utf8');
  const tipos = texto.replace(importsDev, (par) => par.replaceAll('/dev/types/', '/types/'));
  return hash(indiceNext + tipos);
}

function capturar(commit, lote) {
  const alterados = git('diff', '--name-only', '-z', '--no-renames', '--no-ext-diff', commit, '--');
  // Se a cópia em disco foi restaurada, ainda pode haver uma edição só no índice.
  const preparados = git('diff', '--cached', '--name-only', '-z', '--no-renames', commit, '--');
  const novos = git('ls-files', '--others', '--exclude-standard', '-z');
  // Os relatos e pareceres não são alterações do produto. Os critérios são congelados.
  const arquivos = (alterados + preparados + novos)
    .split('\0')
    .filter(
      (nome) =>
        nome &&
        !/^\.agents\/tarefas\/[^/]+\/\d+-(entrega|revisao)\.md$/.test(nome) &&
        !/^\.agents\/lotes\/[^/]+\/(?:base\.json|\d+-integracao\.md)$/.test(nome)
    );
  // Inclua o arquivo rastreado mesmo quando estiver idêntico ao HEAD.
  const indiceNext = git('ls-files', '--stage', '--', tiposNext);
  if (indiceNext) arquivos.push(tiposNext);
  const todos = [...new Set([...arquivos, ...lote.documentos])].sort();
  return Object.fromEntries(todos.map((nome) => [nome, resumo(nome, indiceNext)]));
}

function pertence(nome, tarefa) {
  return tarefa.escopo.some((regra) =>
    regra.endsWith('/') ? nome.startsWith(regra) : nome === regra
  );
}

export function comparar(lote, iniciar, temHistorico) {
  const base = lote.pasta + '/base.json';
  if (!existsSync(base)) {
    if (temHistorico)
      throw new Error('Há registros sem a base local. Confira o histórico antes de retomar.');
    if (!iniciar) return null;
    const commit = git('rev-parse', 'HEAD').trim();
    const dados = { commit, arquivos: capturar(commit, lote) };
    writeFileSync(base, JSON.stringify(dados, null, 2) + '\n', { flag: 'wx' });
  }
  const { commit, arquivos: antes } = JSON.parse(ler(base));
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(commit)) throw new Error('Commit inicial inválido');
  const atual = capturar(commit, lote);
  const regras = lote.documentos.map((nome) => {
    if (antes[nome] !== atual[nome])
      throw new Error('Critérios modificados durante o lote: ' + nome);
    return atual[nome];
  });
  const nomes = [...new Set([...Object.keys(antes), ...Object.keys(atual)])].sort();
  const mudancas = nomes.filter((nome) => antes[nome] !== atual[nome]);
  const fora = mudancas.filter((nome) => !lote.tarefas.some((t) => pertence(nome, t)));
  const tarefas = lote.tarefas.map((tarefa) => {
    const arquivos = mudancas.filter((nome) => pertence(nome, tarefa));
    const conteudo = arquivos.map((nome) => [nome, antes[nome], atual[nome]]);
    const versao = hash(JSON.stringify([commit, regras, tarefa.id, conteudo])).slice(0, 16);
    return { ...tarefa, arquivos, versao };
  });
  return { tarefas, fora };
}
