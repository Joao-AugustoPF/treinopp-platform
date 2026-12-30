import test from 'node:test';
import assert from 'node:assert/strict';
import { centavosDeReais, competenciaValida, destinoMercadoPago, podeBaixar, podeEstornar } from '../../src/features/gym-plans/financeiro-regras.ts';
import { dataCivilNoFuso, formatarInstanteNoFuso, ordenarEPaginarPlanos } from '../../src/features/gym-plans/financeiro-regras.ts';
import { checkoutDisponivel, chaveAlunoDaAcademia, chavePlanoDaAcademia } from '../../src/features/gym-plans/financeiro-regras.ts';
import { duracaoEmMeses, formatarDataCivil, formatarCompetencia } from '../../src/features/gym-plans/financeiro-regras.ts';
import { dadosPlano, planoParaGrade, operacaoPlano, podeGerenciarPlanos } from '../../src/features/gym-plans/financeiro-regras.ts';

test('valores são convertidos em centavos inteiros', () => {
  assert.equal(centavosDeReais(19.99), 1999);
  assert.equal(centavosDeReais(0.1), 10);
  for (const valor of [0, -1, NaN, Infinity, 1.001, 0.000000001]) assert.throws(() => centavosDeReais(valor));
});

test('planos preservam preço, condições e situação ao editar sem alterar assinaturas', () => {
  const plano = { id: 7, nome: 'Mensal', valorCentavos: 1999, duracaoMeses: 1, condicoes: 'Aulas', ativo: false };
  const grade = planoParaGrade(plano);
  assert.deepEqual(grade, { Id: '7', Nome: 'Mensal', Valor: 19.99, Duracao: 1, Condicoes: 'Aulas', Ativo: false });
  const { Id, ...form } = grade;
  assert.deepEqual(dadosPlano(form), { nome: 'Mensal', valorCentavos: 1999, duracaoMeses: 1, condicoes: 'Aulas', ativo: false });
  assert.deepEqual(operacaoPlano(), { recurso: '/planos', method: 'POST' });
  assert.deepEqual(operacaoPlano(Id), { recurso: '/planos/7', method: 'PUT' });
  assert.throws(() => operacaoPlano('0'));
  assert.throws(() => dadosPlano({ ...form, Valor: 1.001 }));
  assert.throws(() => dadosPlano({ ...form, Duracao: 0 }));
  for (const alteracao of [{ valorCentavos: 0 }, { id: -1 }, { ativo: null }, { duracaoMeses: 1201 }])
    assert.throws(() => planoParaGrade({ ...plano, ...alteracao }));
});

test('ações de manutenção de planos exigem administração', () => {
  assert.equal(podeGerenciarPlanos('OWNER'), true);
  for (const papel of ['SUPPORT', 'TRAINER', 'USER', undefined])
    assert.equal(podeGerenciarPlanos(papel), false);
});

test('competências exigem ano e mês válidos', () => {
  assert.equal(competenciaValida('2026-02'), true);
  for (const valor of ['2026-00', '2026-13', '0000-01', '2026-2', '2026-02-01']) assert.equal(competenciaValida(valor), false);
});

test('destinos externos exigem HTTPS e domínio e caminho permitidos', () => {
  assert.ok(destinoMercadoPago('https://auth.mercadopago.com/authorization?state=x', 'oauth'));
  assert.ok(destinoMercadoPago('https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=abc', 'checkout'));
  for (const url of ['http://www.mercadopago.com.br/checkout/x?pref_id=abc', 'https://www.mercadopago.com.br.evil.test/checkout/x?pref_id=abc', 'https://evil@www.mercadopago.com.br/checkout/x?pref_id=abc', 'https://www.mercadopago.com.br/checkout/x?pref_id=a&pref_id=b', 'https://www.mercadopago.com.br/other?pref_id=a']) assert.equal(destinoMercadoPago(url, 'checkout'), null);
  assert.equal(destinoMercadoPago('https://auth.mercadopago.com.evil.test/authorization', 'oauth'), null);
});

test('baixa e estorno respeitam situação, origem e papel', () => {
  assert.equal(podeBaixar('pendente'), true);
  assert.equal(podeBaixar('atrasado'), true);
  assert.equal(podeBaixar('pago'), false);
  assert.equal(podeEstornar('manual', null, 'OWNER'), true);
  assert.equal(podeEstornar('online', null, 'OWNER'), false);
  assert.equal(podeEstornar('manual', '2026-01-01', 'OWNER'), false);
  assert.equal(podeEstornar('manual', null, 'SUPPORT'), false);
});

test('datas civis e horários seguem o fuso da academia na virada do mês', () => {
  const instante = new Date('2026-03-01T03:30:00Z');
  assert.equal(dataCivilNoFuso(instante, 'America/Sao_Paulo'), '2026-03-01');
  assert.equal(dataCivilNoFuso(instante, 'America/Rio_Branco'), '2026-02-28');
  assert.equal(dataCivilNoFuso(instante, 'America/Rio_Branco').slice(0, 7), '2026-02');
  assert.notEqual(
    formatarInstanteNoFuso(instante.toISOString(), 'America/Sao_Paulo'),
    formatarInstanteNoFuso(instante.toISOString(), 'America/Rio_Branco')
  );
  assert.throws(() => dataCivilNoFuso(instante, 'Fuso/Invalido'), RangeError);
});

test('ordenação decrescente acontece antes da paginação e preserva a origem', () => {
  const planos = [
    { Nome: 'A', Valor: 10, Duracao: 1 },
    { Nome: 'B', Valor: 30, Duracao: 2 },
    { Nome: 'C', Valor: 20, Duracao: 3 },
  ];
  assert.deepEqual(ordenarEPaginarPlanos(planos, 'Valor', 'desc', 0, 2).map((p) => p.Nome), ['B', 'C']);
  assert.deepEqual(ordenarEPaginarPlanos(planos, 'Valor', 'desc', 1, 2).map((p) => p.Nome), ['A']);
  assert.deepEqual(ordenarEPaginarPlanos(planos, 'Duracao', 'asc', 0, 2).map((p) => p.Nome), ['A', 'B']);
  assert.deepEqual(planos.map((p) => p.Nome), ['A', 'B', 'C']);
});

test('checkout desaparece após baixa de outra sessão ou remoção da cobrança', () => {
  assert.equal(checkoutDisponivel(12, [{ id: 12, status: 'atrasado' }]), true);
  assert.equal(checkoutDisponivel(12, [{ id: 12, status: 'pago' }]), false);
  assert.equal(checkoutDisponivel(12, [{ id: 13, status: 'pendente' }]), false);
});

test('invalidação alcança caches da academia correta', () => {
  assert.equal(chaveAlunoDaAcademia(['alunos', 7, 42, 'OWNER'], '42'), true);
  assert.equal(chaveAlunoDaAcademia(['aluno', 7, 42, 'OWNER'], '41'), false);
  assert.equal(chavePlanoDaAcademia(['planos-assinatura', '42'], '42'), true);
  assert.equal(chavePlanoDaAcademia(['planos', '41'], '42'), false);
  assert.equal(chavePlanoDaAcademia('planos', '42'), false);
});

test('datas e durações são exibidas em português sem alterar o transporte', () => {
  const inicio = '2026-12-22';
  const competencia = '2026-12';
  assert.equal(formatarDataCivil(inicio), '22/12/2026');
  assert.equal(formatarCompetencia(competencia), '12/2026');
  assert.equal(formatarDataCivil(''), '');
  assert.equal(formatarCompetencia('2026-13'), '');
  assert.equal(duracaoEmMeses(1), '1 mês');
  assert.equal(duracaoEmMeses(12), '12 meses');
  assert.equal(inicio, '2026-12-22');
  assert.equal(competencia, '2026-12');
});
