import test from 'node:test';
import assert from 'node:assert/strict';

import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SWRConfig, useSWRConfig } from 'swr';

import { accountInitials, sessionUser } from '../../src/auth/session.ts';
import { PerfilContext, usePerfilAcademia } from '../../src/features/account/perfil-contexto.ts';
import { fotoPerfilKey, perfilKey } from '../../src/features/account/perfil-identidade.ts';
import { alteracaoDadosPerfil, enderecoCampos, alteracaoPreferencias } from '../../src/features/academias/gestao-regras.ts';

const account = {
  id: 42,
  nome: 'Nome da conta',
  email: 'conta@example.test',
  vinculos: [{ academiaId: 3, nome: 'Centro', papeis: ['treinador'], treinadorId: 7 }],
};
const selection = { accountId: 42, academyId: 3, role: 'TRAINER' };
const perfil = {
  id: 12,
  usuarioId: 42,
  nome: 'Nome da academia',
  fotoId: 18,
  preferencias: { notifications: true },
  privacidade: { publicProfile: true },
};

test('perfil próprio muda a identidade e preserva o identificador do treinador', () => {
  const user = sessionUser(account, selection, perfil, '/api/midia/18/').user;
  assert.equal(user.name, 'Nome da academia');
  assert.equal(user.profile.avatarUrl, '/api/midia/18/');
  assert.equal(user.profile.id, '7');
  assert.equal(user.profile.tenantId, '3');
  assert.equal(user.profile.role, 'TRAINER');
  assert.equal(sessionUser(account, selection, { ...perfil, nome: 'Novo nome' }).user.name, 'Novo nome');
});

test('sem perfil ou com titular diferente usa a conta e descarta a foto', () => {
  for (const profile of [undefined, { ...perfil, usuarioId: 99 }, { ...perfil, nome: ' ', fotoId: null }]) {
    const user = sessionUser(account, selection, profile, '/foto').user;
    assert.equal(user.name, account.nome);
    assert.equal(user.profile.avatarUrl, '');
  }
  assert.equal(sessionUser(account, null, perfil, '/foto').user.profile.avatarUrl, '');
  assert.equal(accountInitials('  Ana Maria Silva  '), 'AS');
  assert.equal(accountInitials('Ana'), 'A');
  assert.equal(accountInitials(''), '');
});

test('consulta e foto são isoladas por conta, academia, papel e arquivo', () => {
  const others = [
    { ...selection, accountId: 99 },
    { ...selection, academyId: 8 },
    { ...selection, role: 'USER' },
  ];
  for (const other of others) {
    assert.notDeepEqual(perfilKey(selection), perfilKey(other));
    assert.notEqual(fotoPerfilKey(selection, 18), fotoPerfilKey(other, 18));
  }
  assert.notEqual(fotoPerfilKey(selection, 18), fotoPerfilKey(selection, 19));
  assert.equal(perfilKey(null), null);
  assert.equal(fotoPerfilKey(selection, 0), null);
  assert.equal(fotoPerfilKey(null, 18), null);
});

test('edições enviam somente campos alterados em relação ao formulário inicial', () => {
  const endereco = enderecoCampos();
  assert.deepEqual(alteracaoDadosPerfil(perfil, perfil.nome, '', '', endereco, false), {});
  assert.deepEqual(alteracaoDadosPerfil(perfil, 'Novo nome', '', '', endereco, false), { nome: 'Novo nome' });
  assert.deepEqual(alteracaoPreferencias(perfil, { notifications: false }, { publicProfile: true }), {
    preferencias: { notifications: false },
  });
});

test('formulário e cabeçalho recebem o mesmo perfil mesmo com caches SWR distintos', () => {
  const caches = [];
  const atualizacoes = [];
  function Leitor() {
    const compartilhado = usePerfilAcademia();
    caches.push(useSWRConfig().cache);
    atualizacoes.push(compartilhado.atualizar);
    return createElement('span', null, compartilhado.data.nome + '/' + compartilhado.data.fotoId);
  }
  function renderizar(data) {
    const value = { id: 3, data, loading: false, reload() {}, atualizar() {} };
    return renderToStaticMarkup(
      createElement(
        SWRConfig,
        { value: { provider: () => new Map() } },
        createElement(
          PerfilContext.Provider,
          { value },
          createElement(Leitor),
          createElement(SWRConfig, { value: { provider: () => new Map() } }, createElement(Leitor))
        )
      )
    );
  }
  assert.equal(renderizar(perfil), '<span>Nome da academia/18</span><span>Nome da academia/18</span>');
  assert.notEqual(caches[0], caches[1]);
  assert.equal(atualizacoes[0], atualizacoes[1]);
  assert.equal(
    renderizar({ ...perfil, nome: 'Novo nome', fotoId: 19 }),
    '<span>Novo nome/19</span><span>Novo nome/19</span>'
  );
});
