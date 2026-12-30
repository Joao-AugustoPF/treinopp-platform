import test from 'node:test';
import assert from 'node:assert/strict';

import {
  createNavigationProgress,
  isPageNavigation,
} from '../../src/components/progress-bar/navigation.ts';

const currentUrl = 'https://painel.example/alunos?pagina=1';
const click = { currentUrl, button: 0 };

test('inicia para troca interna de página ou consulta, inclusive por teclado', () => {
  for (const href of [
    '/planos',
    '/alunos?pagina=2',
    '?pagina=2',
    'https://painel.example/agenda',
  ]) {
    assert.equal(isPageNavigation({ ...click, href }), true, href);
  }
});

test('ignora destinos que não trocam a página atual', () => {
  for (const href of [
    '',
    '/alunos?pagina=1',
    '#detalhes',
    '/alunos?pagina=1#detalhes',
    'https://outro.example/alunos',
    'mailto:teste@example.com',
    'javascript:void(0)',
    'http://[',
  ]) {
    assert.equal(isPageNavigation({ ...click, href }), false, href);
  }
});

test('ignora outros alvos, download, cliques modificados e eventos cancelados', () => {
  const href = '/planos';
  assert.equal(isPageNavigation({ ...click, href, target: '_self' }), true);
  for (const extra of [
    { target: '_blank' },
    { target: 'outra-janela' },
    { download: true },
    { button: 1 },
    { button: 2 },
    { altKey: true },
    { ctrlKey: true },
    { metaKey: true },
    { shiftKey: true },
    { defaultPrevented: true },
  ]) {
    assert.equal(isPageNavigation({ ...click, href, ...extra }), false, JSON.stringify(extra));
  }
});

test('encerra na mudança de rota e também quando a navegação é cancelada', () => {
  const events = [];
  let timeout;
  const progress = createNavigationProgress({
    start: () => events.push('início'),
    done: () => events.push('fim'),
    schedule: (callback) => {
      timeout = callback;
      return () => {
        timeout = undefined;
      };
    },
  });

  progress.start();
  progress.start();
  progress.finish();
  assert.equal(timeout, undefined);
  progress.start();
  timeout();
  progress.finish();
  assert.deepEqual(events, ['início', 'fim', 'início', 'fim']);
});
