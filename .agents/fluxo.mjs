import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { carregarLote, comparar, ler } from './escopos.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));

const numero = (n) => String(n).padStart(2, '0');
const proxima = (rodada) => numero(rodada + 1);
const uso = 'node .agents/fluxo.mjs [iniciar | pedido ID | conferir ID | integrar]';

function ultima(pasta, tipo) {
  const rodadas = readdirSync(pasta)
    .map((nome) => nome.match(/^(\d+)-(entrega|revisao|integracao)\.md$/))
    .filter((m) => m && tipo.includes(m[2]))
    .map((m) => Number(m[1]));
  return Math.max(0, ...rodadas);
}

function lerRegistro(caminho, titulos) {
  const [titulo, linha, ...resto] = ler(caminho).split(/\r?\n/);
  const versao = linha?.match(/^Versão (.+)$/)?.[1];
  const texto = resto.join('\n').trim();
  if (!titulos.includes(titulo) || !versao || !texto) {
    throw new Error('Registro incompleto ou inválido em ' + caminho);
  }
  return { titulo, versao, texto, caminho };
}

function integracaoAnterior(lote, rodada) {
  if (!rodada) return null;
  const caminho = `${lote.pasta}/${numero(rodada)}-integracao.md`;
  const registro = lerRegistro(caminho, ['# INTEGRADA', '# CORRIGIR']);
  const itens = registro.versao.split(' ');
  const ids = lote.tarefas.map((t) => t.codigo);
  if (itens.length !== ids.length) throw new Error('Versão incompleta em ' + caminho);
  // O retorno continua vinculado à rodada que falhou, mesmo após uma nova entrega.
  for (const [i, item] of itens.entries()) {
    const [id, numeroRevisao, versao] = item.split('/');
    if (!/^\d+\/\d{2,}\/[a-f0-9]{16}$/.test(item) || id !== ids[i]) {
      throw new Error('Versão de integração inválida em ' + caminho);
    }
    const revisao = lote.tarefas[i].pasta + '/' + numeroRevisao + '-revisao.md';
    if (lerRegistro(revisao, ['# APROVADA']).versao !== versao) {
      throw new Error('A integração diverge do parecer de ' + id);
    }
  }
  const linhas = registro.texto.split('\n');
  const reabrir =
    registro.titulo === '# CORRIGIR' ? linhas[0].match(/^Reabrir ([0-9 ]+)$/)?.[1].split(' ') : [];
  if (
    !reabrir ||
    reabrir.some((id) => !ids.includes(id)) ||
    (reabrir.length && !linhas.slice(1).join('').trim())
  ) {
    throw new Error('Indique os responsáveis em “Reabrir 001 003” e descreva o erro em ' + caminho);
  }
  return { ...registro, pendentes: itens.filter((item, i) => reabrir.includes(ids[i])) };
}

function estado(t, rodada, integracao) {
  const prefixo = `${t.pasta}/${numero(rodada)}`;
  const chave = `${t.codigo}/${numero(rodada)}/${t.versao}`;
  const entrega = prefixo + '-entrega.md';
  const parecer = prefixo + '-revisao.md';
  const luna = (acao) => ({
    ...t,
    chave,
    papel: 'LUNA',
    pedido: `${acao} Registre ${t.pasta}/${proxima(rodada)}-entrega.md.`,
  });

  if (!rodada) return luna('Implemente os critérios da sua ficha.');
  const enviada = lerRegistro(entrega, ['# ENTREGA']);
  if (!/^[a-f0-9]{16}$/.test(enviada.versao)) throw new Error('Versão inválida em ' + entrega);
  const revisao = existsSync(parecer) ? lerRegistro(parecer, ['# CORRIGIR', '# APROVADA']) : null;
  if (revisao && revisao.versao !== enviada.versao) {
    throw new Error('O parecer não corresponde à entrega em ' + parecer);
  }
  if (revisao?.titulo === '# CORRIGIR') return luna('Resolva os IDs de ' + parecer + '.');
  if (integracao?.pendentes.includes(`${t.codigo}/${numero(rodada)}/${enviada.versao}`)) {
    return luna(`Corrija os itens de ${t.codigo} em ${integracao.caminho}.`);
  }
  if (enviada.versao !== t.versao)
    return luna('O escopo mudou. Confira as alterações e repita os testes.');
  if (!t.arquivos.length) throw new Error('Entrega sem mudanças no escopo de ' + t.id);
  if (revisao) return { ...t, chave, papel: 'APROVADA' };
  return { ...t, chave, papel: 'CODEX', pedido: `Revise ${entrega} e registre ${parecer}.` };
}

function pedido(t, lote) {
  if (!t.pedido) return t.id + ' já foi aprovada nesta versão.';
  const papel = t.papel === 'LUNA' ? 'Luna' : 'Codex';
  const guia = '.agents/' + papel.toLowerCase() + '.md';
  return (
    `${papel}, leia AGENTS.md, ${guia}, ${t.pasta}/tarefa.md e o acordo em ${lote.integracao}. ` +
    `Tarefa ${t.codigo}. Escopo exclusivo da implementação: ${t.escopo.join(', ')}. ` +
    `${t.pedido} Confira com node .agents/fluxo.mjs conferir ${t.codigo}.`
  );
}

function executar(comando, codigo, ...extras) {
  const individual = comando === 'pedido' || comando === 'conferir';
  if (
    extras.length ||
    individual !== Boolean(codigo) ||
    ![undefined, 'iniciar', 'pedido', 'conferir', 'integrar'].includes(comando)
  )
    throw new Error(uso);

  const lote = carregarLote();
  if (codigo && !lote.tarefas.some((t) => t.codigo === codigo))
    throw new Error('Tarefa inativa: ' + codigo);
  const ciclo = ultima(lote.pasta, ['integracao']);
  const rodadas = new Map(
    lote.tarefas.map((t) => [t.codigo, ultima(t.pasta, ['entrega', 'revisao'])])
  );
  const historico = ciclo > 0 || [...rodadas.values()].some(Boolean);
  const dados = comparar(lote, comando === 'iniciar', historico);

  if (!dados) {
    if (comando) throw new Error('Primeiro rode node .agents/fluxo.mjs iniciar');
    return [
      `Lote ${lote.id} · PLANEJADO`,
      ...lote.tarefas.map((t, i) => `Luna ${i + 1} · ${t.id} · ${t.escopo.join(', ')}`),
      'Codex inicia a base comum com node .agents/fluxo.mjs iniciar.',
    ].join('\n');
  }
  const { tarefas, fora } = dados;
  const alerta = fora.length ? 'Fora do escopo do lote: ' + fora.join(', ') : '';
  const alvo = tarefas.find((t) => t.codigo === codigo);
  if (comando === 'conferir') {
    return [`Versão ${alvo.versao}`, ...alvo.arquivos, alerta].filter(Boolean).join('\n');
  }
  const anterior = integracaoAnterior(lote, ciclo);
  const avaliar = (t) => estado(t, rodadas.get(t.codigo), anterior);
  if (comando === 'pedido') return pedido(avaliar(alvo), lote);

  const estados = tarefas.map(avaliar);
  const pendentes = estados.filter((t) => t.papel !== 'APROVADA');
  const versao = estados.map((t) => t.chave).join(' ');
  const encerrado =
    !alerta &&
    !pendentes.length &&
    anterior?.titulo === '# INTEGRADA' &&
    anterior.versao === versao;
  const arquivo = `${lote.pasta}/${proxima(ciclo)}-integracao.md`;
  if (comando === 'integrar') {
    if (alerta) throw new Error(alerta);
    if (pendentes.length)
      throw new Error('Faltam aprovações: ' + pendentes.map((t) => t.codigo).join(', '));
    if (encerrado) return 'INTEGRADA · ' + anterior.caminho;
    return `Versão ${versao}\nCodex, execute ${lote.integracao} e registre ${arquivo}.`;
  }
  let situacao = pendentes.length ? 'EM ANDAMENTO' : 'AGUARDA INTEGRAÇÃO';
  if (encerrado) situacao = 'INTEGRADA';
  if (alerta) situacao = 'BLOQUEADA';
  const linhas = estados.map(
    (t) => `${t.id} · ${t.papel}` + (t.pedido ? ` · node .agents/fluxo.mjs pedido ${t.codigo}` : '')
  );
  if (!pendentes.length && !encerrado && !alerta)
    linhas.push('Codex · node .agents/fluxo.mjs integrar');
  return [`Lote ${lote.id} · ${situacao}`, ...linhas, alerta].filter(Boolean).join('\n');
}

try {
  console.log(executar(...process.argv.slice(2)));
} catch (erro) {
  console.error(erro.message);
  process.exitCode = 1;
}
