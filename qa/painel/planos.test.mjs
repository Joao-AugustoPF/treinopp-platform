import test from 'node:test';
import assert from 'node:assert/strict';

import { precoDigitadoEmReais } from '../../src/features/gym-plans/preco-plano.ts';
import { filtrarPlanosPorDuracao } from '../../src/features/gym-plans/plano-filtros.ts';
import { PlanSchema } from '../../src/features/gym-plans/schemas/plan.ts';
import {
  dadosPlano,
  ordenarEPaginarPlanos,
} from '../../src/features/gym-plans/financeiro-regras.ts';

test('preços digitados em português preservam centavos no contrato', () => {
  for (const [texto, centavos] of [
    ['19,99', 1999],
    ['0,10', 10],
    ['120', 12000],
    ['1.05', 105],
  ]) {
    const valor = precoDigitadoEmReais(texto);
    const dados = { Nome: 'Plano', Valor: valor, Duracao: 1, Condicoes: '', Ativo: true };
    assert.equal(PlanSchema.safeParse(dados).success, true);
    assert.equal(dadosPlano(dados).valorCentavos, centavos);
  }
  for (const texto of ['', '0', '-2', '1,001', '1.000,00', '1e3', 'abc']) {
    const dados = {
      Nome: 'Plano',
      Valor: precoDigitadoEmReais(texto),
      Duracao: 1,
      Condicoes: '',
      Ativo: true,
    };
    assert.equal(PlanSchema.safeParse(dados).success, false);
  }
});

test('cadastro rejeita nome e duração inválidos sem flexibilizar o contrato', () => {
  const dados = { Nome: ' Plano ', Valor: 10, Duracao: 1, Condicoes: '', Ativo: true };
  assert.equal(PlanSchema.parse(dados).Nome, 'Plano');
  for (const alteracao of [{ Nome: ' ' }, { Duracao: 0 }, { Duracao: 1201 }, { Duracao: 1.5 }])
    assert.equal(PlanSchema.safeParse({ ...dados, ...alteracao }).success, false);
});

test('duração filtra antes de ordenar e paginar e preserva o total filtrado', () => {
  const planos = [
    { Nome: 'A', Valor: 10, Duracao: 1 },
    { Nome: 'B', Valor: 30, Duracao: 3 },
    { Nome: 'C', Valor: 20, Duracao: 2 },
    { Nome: 'D', Valor: 40, Duracao: 6 },
  ];
  const filtrados = filtrarPlanosPorDuracao(planos, 2, 3);
  assert.equal(filtrados.length, 2);
  assert.deepEqual(
    ordenarEPaginarPlanos(filtrados, 'Valor', 'desc', 0, 1).map((p) => p.Nome),
    ['B']
  );
  assert.deepEqual(
    ordenarEPaginarPlanos(filtrados, 'Valor', 'desc', 1, 1).map((p) => p.Nome),
    ['C']
  );
  assert.deepEqual(filtrarPlanosPorDuracao(planos, 7, 12), []);
  assert.equal(filtrarPlanosPorDuracao(planos).length, 4);
});

test('preços próximos ao limite só são aceitos quando os centavos sobrevivem ao contrato', () => {
  for (const texto of ['90071992547409,90', '90071992547409,92', '90071992547409,99'])
    assert.ok(Number.isNaN(precoDigitadoEmReais(texto)));
  for (const [texto, centavos] of [
    ['90071992547409,91', 9007199254740991],
    ['90071992547409,89', 9007199254740989],
    ['123456789,01', 12345678901],
  ]) {
    const valor = precoDigitadoEmReais(texto);
    assert.ok(Number.isFinite(valor));
    assert.equal(
      dadosPlano({ Nome: 'Plano', Valor: valor, Duracao: 1, Condicoes: '', Ativo: true })
        .valorCentavos,
      centavos
    );
  }
});
