import test from 'node:test';
import assert from 'node:assert/strict';

import {
  authUrl,
  beginSessionCheck,
  failedSessionCheck,
  hasMembershipRole,
  isAccount,
  invitationRequest,
  membershipRoles,
  resolveSelection,
  refreshedSelection,
  safeReturnTo,
  sessionUser,
} from '../../src/auth/session.ts';
import { ApiError, request } from '../../src/lib/treinopp.ts';

const account = {
  id: 42,
  nome: 'Maria',
  email: 'maria@example.test',
  vinculos: [
    { academiaId: 3, nome: 'Centro', papeis: ['aluno', 'treinador'], treinadorId: 7, alunoId: 9 },
    { academiaId: 8, nome: 'Norte', papeis: ['recepcao', 'admin'] },
  ],
};

test('revalidação preserva a tela de uma sessão disponível e carrega a sessão inicial', () => {
  const selection = { accountId: 42, academyId: 3, role: 'TRAINER' };
  const initial = { account: null, selection: null, loading: true, expired: false, error: null };
  assert.equal(beginSessionCheck(initial).loading, true);
  const active = { ...initial, account, selection, loading: false, error: new Error('offline') };
  const checking = beginSessionCheck(active);
  assert.equal(checking.loading, false);
  assert.equal(checking.account, account);
  assert.equal(checking.selection, selection);
  assert.equal(checking.error, null);
});

test('falha transitória preserva a sessão e falta de autorização a encerra', () => {
  const selection = { accountId: 42, academyId: 3, role: 'TRAINER' };
  const active = { account, selection, loading: false, expired: false, error: null };
  const offline = new Error('offline');
  const retry = failedSessionCheck(active, offline, false);
  assert.equal(retry.account, account);
  assert.equal(retry.selection, selection);
  assert.equal(retry.error, offline);
  assert.equal(retry.loading, false);
  const expired = failedSessionCheck(active, new Error('401'), true);
  assert.equal(expired.account, null);
  assert.equal(expired.selection, null);
  assert.equal(expired.expired, true);
  assert.equal(expired.error, null);
});

test('revalidação descarta a seleção quando a conta ou o vínculo muda', () => {
  const selection = { accountId: 42, academyId: 3, role: 'TRAINER' };
  assert.deepEqual(refreshedSelection(account, account, selection, null), selection);
  const other = { ...account, id: 99 };
  assert.equal(refreshedSelection(other, account, selection, selection), null);
  const revoked = { ...account, vinculos: [account.vinculos[1]] };
  assert.equal(refreshedSelection(revoked, account, selection, selection), null);
  const roleRemoved = {
    ...account,
    vinculos: [{ ...account.vinculos[0], papeis: ['aluno'] }, account.vinculos[1]],
  };
  assert.equal(refreshedSelection(roleRemoved, account, selection, selection), null);
  assert.equal(refreshedSelection(account, account, null, null), null);
  assert.deepEqual(refreshedSelection(account, null, null, selection), selection);
});

test('seleciona vínculo e papel reais, preservando papéis simultâneos', () => {
  const selected = { accountId: 42, academyId: 3, role: 'TRAINER' };
  assert.deepEqual(membershipRoles(account.vinculos[0]), ['TRAINER', 'USER']);
  assert.deepEqual(resolveSelection(account, selected), selected);
  const session = sessionUser(account, selected);
  assert.equal(session.user.profile.tenantId, '3');
  assert.equal(session.user.profile.role, 'TRAINER');
  assert.equal(session.user.profile.id, '7');
  assert.equal(hasMembershipRole(session.membership, 'USER'), true);
  assert.equal(hasMembershipRole(session.membership, 'OWNER'), false);
});

test('descarta seleção de outra conta e exige nova escolha após revogação', () => {
  const fallback = { accountId: 42, academyId: 3, role: 'TRAINER' };
  assert.deepEqual(
    resolveSelection(account, { accountId: 99, academyId: 8, role: 'OWNER' }),
    fallback
  );
  for (const selection of [
    { accountId: 42, academyId: 999, role: 'OWNER' },
    { accountId: 42, academyId: 3, role: 'OWNER' },
  ]) {
    assert.equal(resolveSelection(account, selection), null);
  }
  const noMembership = sessionUser({ id: 42, vinculos: [] }, null);
  assert.equal(noMembership.membership, null);
  assert.equal(noMembership.user.profile.tenantId, '');
  assert.equal(noMembership.user.profile.role, '');
  assert.equal(hasMembershipRole(null, 'OWNER'), false);
});

test('valida a resposta de sessão antes de usá-la', () => {
  assert.equal(isAccount(account), true);
  assert.equal(isAccount({ id: 1, vinculos: [] }), true);
  for (const value of [
    null,
    {},
    { id: 0, vinculos: [] },
    { id: 1, vinculos: null },
    { id: 1, vinculos: [{ academiaId: 2, nome: 'A', papeis: ['owner'] }] },
  ]) {
    assert.equal(isAccount(value), false);
  }
});

test('limita o retorno a rotas internas e direciona ações ao provedor', () => {
  assert.equal(safeReturnTo('/aluno/list?pagina=2'), '/aluno/list?pagina=2');
  for (const value of [
    'https://example.test',
    '//example.test',
    '/\\example.test',
    '/%2fexample.test',
    '/auth/jwt/sign-in',
    '/a\nb',
  ]) {
    assert.equal(safeReturnTo(value), '/');
  }
  assert.equal(authUrl('login'), '/api/auth/login/');
  assert.equal(
    authUrl('register', '/aluno/list'),
    '/api/auth/login/?action=register&returnTo=%2Faluno%2Flist'
  );
  assert.equal(authUrl('reset', '//example.test'), '/api/auth/login/?action=reset');
});

test('encaminha convites ao aceite correto e rejeita código vazio', () => {
  assert.deepEqual(invitationRequest('aluno', ' codigo '), {
    path: '/convites/aceitar',
    body: { token: 'codigo' },
  });
  assert.deepEqual(invitationRequest('equipe', 'codigo'), {
    path: '/equipe/aceitar',
    body: { token: 'codigo' },
  });
  assert.throws(() => invitationRequest('aluno', '  '), /código do convite/);
});

test('propaga convite inválido e falha de rede', async (context) => {
  const fetchMock = context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'convite_invalido', message: 'Convite inválido.' }, { status: 400 })
  );
  const invitation = invitationRequest('aluno', 'codigo');
  await assert.rejects(
    request(invitation.path, { method: 'POST', body: invitation.body }),
    (error) =>
      error instanceof ApiError && error.status === 400 && error.code === 'convite_invalido'
  );
  fetchMock.mock.mockImplementation(async () => {
    throw new TypeError('offline');
  });
  await assert.rejects(request('/me'), (error) => error instanceof ApiError && error.status === 0);
});

test('avisa a sessão expirada nas operações protegidas sem criar loop em /me', async (context) => {
  const previousWindow = globalThis.window;
  const events = new EventTarget();
  globalThis.window = events;
  let expired = 0;
  events.addEventListener('treinopp:expired', () => {
    expired += 1;
  });
  context.mock.method(globalThis, 'fetch', async () =>
    Response.json({ code: 'nao_autenticado', message: 'Autenticação necessária.' }, { status: 401 })
  );
  try {
    await assert.rejects(
      request('/me'),
      (error) => error instanceof ApiError && error.status === 401
    );
    assert.equal(expired, 0);
    await assert.rejects(
      request('/academias/3/alunos'),
      (error) => error instanceof ApiError && error.status === 401
    );
    assert.equal(expired, 1);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
  }
});
