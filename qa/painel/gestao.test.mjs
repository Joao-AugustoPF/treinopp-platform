import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { capaAcademia } from '../../src/features/academias/academia/academia-capa.ts';
import {
  identificarMembro,
  nomeInicialPerfil,
  enderecoApi, enderecoCampos, validarEndereco, coordenada, validarFuso, telefoneValido,
  podeAdministrar, conviteEquipe, mensagemGestao, validarPerfil, alteracaoDadosPerfil,
  alteracaoPreferencias,
} from '../../src/features/academias/gestao-regras.ts';
import { urlMidiaLocal } from '../../src/lib/midia.ts';

test('as três capas de perfil são WebP distintas e públicas', () => {
  const capas = [capaAcademia, '/assets/images/banners/aluno.webp', '/assets/images/banners/treinador.webp']
    .map((path) => readFileSync(new URL('../../public' + path, import.meta.url)));
  for (const arquivo of capas) {
    assert.equal(arquivo.toString('ascii', 0, 4), 'RIFF');
    assert.equal(arquivo.toString('ascii', 8, 12), 'WEBP');
    assert.equal(arquivo.readUInt32LE(4) + 8, arquivo.length);
  }
  assert.equal(new Set(capas.map((foto) => foto.toString('base64'))).size, 3);
});

test('academia selecionada e papel ativo limitam a administração', () => {
  assert.equal(podeAdministrar({ academyId: 2, role: 'OWNER' }, 2), true);
  assert.equal(podeAdministrar({ academyId: 2, role: 'OWNER' }, 3), false);
  for (const role of ['SUPPORT', 'TRAINER', 'USER'])
    assert.equal(podeAdministrar({ academyId: 2, role }, 2), false);
  assert.equal(podeAdministrar(null, 2), false);
});

test('endereço preserva campos e valida formatos', () => {
  const campos = enderecoCampos({ logradouro: 'Rua A', cidade: 'Recife', estado: 'PE', cep: '50000-000' });
  assert.equal(validarEndereco(campos), null);
  assert.deepEqual(enderecoApi(campos), { logradouro: 'Rua A', cidade: 'Recife', estado: 'PE', cep: '50000-000' });
  assert.equal(enderecoApi(enderecoCampos()), null);
  assert.ok(validarEndereco({ ...campos, estado: 'P' }));
  assert.ok(validarEndereco({ ...campos, cep: 'abc' }));
  assert.ok(validarEndereco({ ...campos, logradouro: 'a'.repeat(161) }));
});

test('fuso, telefone e coordenadas são validados antes de enviar', () => {
  assert.equal(validarFuso('America/Sao_Paulo'), true);
  assert.equal(validarFuso('Inexistente/Fuso'), false);
  assert.equal(telefoneValido('+55 (11) 99999-9999'), true);
  assert.equal(telefoneValido('abc'), false);
  assert.equal(coordenada('-23,5', 90), -23.5);
  assert.equal(coordenada('', 90), undefined);
  assert.throws(() => coordenada('91', 90));
  assert.throws(() => coordenada('Infinity', 180));
});

test('perfil valida nascimento e envia somente campos alterados', () => {
  const perfil = {
    nome: 'Ana', telefone: '11999999999', dataNascimento: '1990-02-01',
    endereco: { cidade: 'Recife' },
    preferencias: { notifications: true, emailUpdates: false, language: 'Português' },
    privacidade: { publicProfile: false, showProgress: true },
  };
  const endereco = enderecoCampos(perfil.endereco);
  assert.equal(validarPerfil('Ana', perfil.telefone, perfil.dataNascimento, endereco), null);
  assert.ok(validarPerfil('', '', '', endereco));
  assert.ok(validarPerfil('Ana', '', '2001-02-29', endereco));
  assert.ok(validarPerfil('Ana', '', '2999-01-01', endereco));
  assert.deepEqual(alteracaoDadosPerfil(perfil, 'Ana', perfil.telefone, perfil.dataNascimento, endereco, true), {});
  assert.deepEqual(alteracaoDadosPerfil(perfil, ' Bia ', '21999999999', '', endereco, false), { nome: 'Bia' });
  assert.deepEqual(alteracaoPreferencias(perfil, { notifications: false, emailUpdates: false }, { publicProfile: true }),
    { preferencias: { notifications: false }, privacidade: { publicProfile: true } });
});

test('convites aceitam apenas papéis e treinadores válidos', () => {
  assert.deepEqual(conviteEquipe('recepcao', 8), { papel: 'recepcao' });
  assert.deepEqual(conviteEquipe('treinador', 8), { papel: 'treinador', treinadorId: 8 });
  for (const id of [undefined, 0, -1, 1.5]) assert.throws(() => conviteEquipe('treinador', id));
});

test('mídia privada exige o arquivo correto e um link local válido', () => {
  const token = 'a'.repeat(43);
  assert.equal(urlMidiaLocal('/midia/12?t=' + token, 12), '/api/midia/12/?t=' + token);
  for (const url of ['/midia/13?t=' + token, 'https://example.org/midia/12?t=' + token, '/midia/12?t=abc'])
    assert.throws(() => urlMidiaLocal(url, 12));
});

test('erros de acesso, conflito e indisponibilidade têm feedback distinto', () => {
  const mensagens = [401, 403, 404, 409, 503].map((status) => mensagemGestao({ status }));
  assert.equal(new Set(mensagens).size, 5);
});



test('equipe identifica o vínculo pelo nome e ID ou informa nome indisponível', () => {
  assert.equal(identificarMembro({ usuarioId: 12, nome: '  Ana Lima  ' }), 'Ana Lima · conta #12');
  assert.equal(identificarMembro({ usuarioId: 12 }), 'Conta #12 (nome indisponível)');
  assert.equal(identificarMembro({ usuarioId: 12, nome: '   ' }), 'Conta #12 (nome indisponível)');
});

test('perfil prioriza o nome da academia e sugere o nome da conta quando vazio', () => {
  assert.equal(nomeInicialPerfil('Ana na academia', 'Ana da conta'), 'Ana na academia');
  assert.equal(nomeInicialPerfil('  ', '  Ana da conta  '), 'Ana da conta');
  assert.equal(nomeInicialPerfil('', undefined), '');
});
