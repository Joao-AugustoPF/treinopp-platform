import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  chaveMesa,
  personal,
  podeUsarFonte,
  resumoFontes,
  sugestoes,
  titulos,
} from '../../src/features/inteligencia/agentes.ts';

const contrato = JSON.parse(
  readFileSync(new URL('../../backend/api/openapi.yaml', import.meta.url), 'utf8')
);
const fontes = contrato.components.schemas.FonteIA.enum;

test('cada fonte do contrato tem um rótulo próprio e visibilidade por perfil', () => {
  assert.deepEqual(Object.keys(titulos).sort(), [...fontes].sort());
  assert.equal(new Set(Object.values(titulos)).size, fontes.length);
  const opcoes = (papel) => fontes.filter((f) => podeUsarFonte(f, papel));
  assert.deepEqual(opcoes('OWNER'), fontes);
  assert.deepEqual(
    opcoes('TRAINER'),
    fontes.filter((f) => f !== 'produtos')
  );
  assert.deepEqual(opcoes('SUPPORT').sort(), [
    'aulas',
    'biblioteca',
    'espacos',
    'especialidades',
    'planos',
  ]);
  assert.deepEqual(opcoes('USER'), []);
  assert.deepEqual(opcoes(undefined), []);
});

test('o atalho do personal anexa treino e acompanhamento sem ativar fontes da loja', () => {
  const mesa = { planosAtivos: 0, aulasHoje: 0 };
  const revisar = sugestoes(mesa, 'TRAINER').find((o) => o.agente.nome === 'Personal');
  assert.deepEqual(revisar.agente.fontes, [
    'exercicios',
    'modelos',
    'equipamentos',
    'frequencia',
    'treinos',
  ]);
  assert.ok(!sugestoes(mesa, 'SUPPORT').some((o) => o.agente.nome === 'Personal'));
  assert.equal(resumoFontes({ ...personal, fontes: ['equipamentos'] }), 'Equipamentos');
  assert.equal(
    resumoFontes({ ...personal, fontes: [], conhecimento: 'Meu método' }),
    'Conhecimento próprio'
  );
  assert.equal(resumoFontes({ ...personal, conhecimento: 'Meu método' }), '6 fontes');
});

test('o chat compartilha a mesa só no mesmo perfil, espaço e usuário', () => {
  const dados = { academyId: 3, accountId: 1, role: 'OWNER' };
  assert.equal(chaveMesa(null), null);
  for (const outro of [{ academyId: 5 }, { accountId: 2 }, { role: 'TRAINER' }])
    assert.notDeepEqual(chaveMesa(dados), chaveMesa({ ...dados, ...outro }));
});
