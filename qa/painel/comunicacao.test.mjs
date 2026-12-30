import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buscarPaginaAvisos,
  consultaAvisos,
  comunicadoValido,
  formatarQuantidadeAvisos,
  podeEnviarComunicado,
  TentativaComunicado,
} from '../../src/features/notificacoes/regras.ts';
import {
  permissoesPublicacao,
  podePublicar,
  publicacaoValida,
} from '../../src/features/comunidade/regras.ts';
import { urlMidiaLocal } from '../../src/lib/midia.ts';

test('quantidade de avisos usa singular, plural e estado de carregamento', () => {
  assert.equal(formatarQuantidadeAvisos(), 'Carregando...');
  assert.equal(formatarQuantidadeAvisos(0), '0 avisos');
  assert.equal(formatarQuantidadeAvisos(1), '1 aviso');
  assert.equal(formatarQuantidadeAvisos(2), '2 avisos');
});

test('consulta de avisos compõe página, busca e tipo sem parâmetros vazios', () => {
  const params = new URLSearchParams(consultaAvisos(2, 10, '  treino & aula  ', 'warning'));
  assert.equal(params.get('page'), '2');
  assert.equal(params.get('pageSize'), '10');
  assert.equal(params.get('q'), 'treino & aula');
  assert.equal(params.get('tipo'), 'warning');
  assert.equal(new URLSearchParams(consultaAvisos(0, 100)).has('q'), false);
  for (const args of [
    [-1, 10],
    [0, 101],
    [0, 0],
    [0.5, 10],
  ]) {
    assert.throws(() => consultaAvisos(...args));
  }
  assert.throws(() => consultaAvisos(0, 10, '', 'outro'));
});

test('comunicados validam conteúdo e preservam a chave em reenvio do mesmo conteúdo', () => {
  const body = comunicadoValido('  Aula  ', '  Hoje  ', 'info');
  assert.deepEqual(body, { titulo: 'Aula', mensagem: 'Hoje', tipo: 'info' });
  for (const args of [
    ['', 'Hoje', 'info'],
    ['A', '', 'info'],
    ['A', 'B', 'desconhecido'],
    ['A'.repeat(161), 'B', 'info'],
    ['A', 'B'.repeat(4001), 'info'],
    ['A', '\0', 'info'],
  ]) {
    assert.throws(() => comunicadoValido(...args));
  }
  const tentativa = new TentativaComunicado();
  let numero = 0;
  const gerar = () => 'chave-' + ++numero;
  assert.equal(tentativa.chave(body, gerar), 'chave-1');
  assert.equal(tentativa.chave({ ...body }, gerar), 'chave-1');
  assert.equal(tentativa.chave({ ...body, mensagem: 'Amanhã' }, gerar), 'chave-2');
  tentativa.concluir();
  assert.equal(tentativa.chave(body, gerar), 'chave-3');
});

test('permissões usam o papel selecionado, autoria e janela de edição', () => {
  assert.equal(podeEnviarComunicado('OWNER'), true);
  assert.equal(podeEnviarComunicado('SUPPORT'), true);
  assert.equal(podeEnviarComunicado('TRAINER'), false);
  assert.equal(podeEnviarComunicado('USER'), false);
  assert.equal(podePublicar('OWNER'), true);
  assert.equal(podePublicar('TRAINER'), true);
  assert.equal(podePublicar('SUPPORT'), false);
  const publicacao = { autor: { usuarioId: 7 }, criadoEm: '2026-01-01T12:00:00Z' };
  const agora = Date.parse('2026-01-01T12:04:00Z');
  assert.deepEqual(permissoesPublicacao('TRAINER', 7, publicacao, agora), {
    editar: true,
    excluir: true,
  });
  assert.deepEqual(permissoesPublicacao('TRAINER', 8, publicacao, agora), {
    editar: false,
    excluir: false,
  });
  assert.deepEqual(permissoesPublicacao('OWNER', 8, publicacao, agora + 120000), {
    editar: false,
    excluir: true,
  });
  assert.deepEqual(permissoesPublicacao('USER', 7, publicacao, agora), {
    editar: false,
    excluir: false,
  });
});

test('publicações exigem texto ou imagem válida', () => {
  assert.deepEqual(publicacaoValida(' texto ', null), { conteudo: 'texto', midiaId: null });
  assert.deepEqual(publicacaoValida('', 12), { conteudo: '', midiaId: 12 });
  for (const args of [
    [' ', null],
    ['texto', -1],
    ['texto', 1.5],
    ['x'.repeat(4001), null],
  ]) {
    assert.throws(() => publicacaoValida(...args));
  }
});

test('links privados aceitam apenas o arquivo solicitado', () => {
  const token = 'a'.repeat(43);
  assert.equal(urlMidiaLocal('/midia/12?t=' + token, 12), '/api/midia/12/?t=' + token);
  for (const url of [
    'https://evil.test/midia/12?t=' + token,
    '//evil.test/midia/12',
    '/midia/13?t=' + token,
    '/midia/12?t=x',
    '/midia/12?t=' + token + '&extra=1',
  ]) {
    assert.throws(() => urlMidiaLocal(url, 12));
  }
});

test('o sino consulta uma página e usa totais da API mesmo com uma caixa grande', async () => {
  const consultas = [];
  const resposta = {
    items: [{ id: 1, lida: true }],
    total: 5000,
    naoLidas: 4210,
    porTipo: { info: 4000, warning: 500, success: 300, error: 200 },
  };
  const caixa = await buscarPaginaAvisos(
    async (consulta) => {
      consultas.push(new URLSearchParams(consulta));
      return resposta;
    },
    0,
    10
  );
  assert.equal(consultas.length, 1);
  assert.equal(consultas[0].get('page'), '0');
  assert.equal(consultas[0].get('pageSize'), '10');
  assert.equal(consultas[0].has('lida'), false);
  assert.equal(caixa.naoLidas, 4210);
  assert.equal(caixa.porTipo.info, 4000);
});

test('páginas solicitadas e filtros de leitura vão ao servidor', async () => {
  const consultas = [];
  const buscar = async (consulta) => {
    consultas.push(new URLSearchParams(consulta));
    return { items: [], total: 0, naoLidas: 0, porTipo: {} };
  };
  await buscarPaginaAvisos(buscar, 2, 10, ' aula ', 'warning', false);
  await buscarPaginaAvisos(buscar, 0, 10, '', '', true);
  assert.equal(consultas.length, 2);
  assert.equal(consultas[0].get('page'), '2');
  assert.equal(consultas[0].get('q'), 'aula');
  assert.equal(consultas[0].get('tipo'), 'warning');
  assert.equal(consultas[0].get('lida'), 'false');
  assert.equal(consultas[1].get('lida'), 'true');
});

import { proporcaoIndicador } from '../../src/components/indicadores/proporcao.ts';

test('indicadores de avisos preservam proporções e suportam carregamento e zero', () => {
  assert.equal(proporcaoIndicador(3, 8), 37.5);
  assert.equal(proporcaoIndicador(8, 8), 100);
  assert.equal(proporcaoIndicador(undefined, undefined), 0);
  assert.equal(proporcaoIndicador(0, 0), 0);
});
