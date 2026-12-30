import test from 'node:test';
import assert from 'node:assert/strict';

import { destaquesDoDia, saudacao } from '../../src/sections/overview/app/dashboard-data.ts';
import {
  identificarPrestador,
  configurarTributos,
  exibirDocumento,
  erroCertificado,
} from '../../src/features/caixa/emissor-regras.ts';

const agora = { now: Date.parse('2026-12-20T13:00:00Z'), fuso: 'America/Sao_Paulo' };
const aula = {
  nome: 'Pilates',
  local: 'Sala 2',
  inicio: '2026-12-20T13:35:00Z',
  capacidade: 6,
  vagas: 1,
};
test('a home acompanha o fuso e o próximo horário, sem expor e-mail como nome', () => {
  assert.equal(saudacao(agora.now, agora.fuso, 'Ana Lima'), 'Bom dia, Ana!');
  assert.equal(saudacao(agora.now, 'UTC', 'pessoa@example.org'), 'Boa tarde!');
  const lista = destaquesDoDia({
    ...agora,
    role: 'OWNER',
    eventos: [{ ...aula, status: 'cancelled', nome: 'Cancelada' }, aula],
    inativos: 4,
  });
  assert.equal(lista[0].titulo, 'Pilates');
  assert.match(lista[0].tema, /35 min/);
  assert.match(lista[0].texto, /Hoje às 10:35.*Sala 2.*1 vaga livre/);
  assert.ok(lista[1].texto.includes('4 alunos'));
  assert.ok(lista.some((d) => d.href === '/caixa/?aba=fiscal'));
});
test('a agenda não é declarada vazia durante falha ou carregamento e o fiscal só aparece para o administrador', () => {
  const filtrar = (role, eventos) => destaquesDoDia({ ...agora, role, eventos, inativos: 2 });
  assert.ok(!filtrar('OWNER').some((d) => d.tema === 'Agenda da semana'));
  assert.ok(filtrar('OWNER', []).some((d) => d.tema === 'Agenda da semana'));
  for (const role of ['SUPPORT', 'TRAINER', 'USER', undefined]) {
    assert.ok(!filtrar(role, [aula]).some((d) => /caixa|acompanhamento/.test(d.href)));
  }
  assert.deepEqual(filtrar(undefined, []), []);
});
test('prestador aceita documentos brasileiros, exige os códigos completos e normaliza pontuação', () => {
  const d = {
    documento: '00.000.000/0001-91',
    nome: 'Emissor',
    inscricaoMunicipal: '',
    cep: '01001000',
    municipio: '3550308',
    logradouro: 'Rua',
    bairro: 'Centro',
    numero: '10',
  };
  assert.equal(identificarPrestador.parse(d).documento, '00000000000191');
  assert.equal(exibirDocumento('00000000000191'), d.documento);
  assert.equal(exibirDocumento('52998224725'), '529.982.247-25');
  assert.equal(identificarPrestador.safeParse({ ...d, municipio: '55' }).success, false);
});
test('a numeração da DPS não perde zeros da série e alíquota é convertida em centésimos', () => {
  const d = {
    layout: 'NT009',
    opSimpNac: '1',
    regEspTrib: '0',
    cTribNac: '060401',
    cTribMun: '',
    cNBS: '',
    serie: '003',
    primeiroNumero: '23',
    retido: 'nao',
    aliquotaCentesimos: '2,45',
  };
  assert.deepEqual(configurarTributos.parse(d), {
    ...d,
    primeiroNumero: 23,
    retido: false,
    aliquotaCentesimos: 245,
  });
  for (const erro of [
    { retido: 'sim', opSimpNac: '2' },
    { primeiroNumero: '0' },
    { aliquotaCentesimos: '100,01' },
    { serie: '123456' },
    { cTribNac: '00' },
    { retido: '' },
  ])
    assert.equal(configurarTributos.safeParse({ ...d, ...erro }).success, false);
});
test('arquivo inválido, vazio ou grande demais é recusado antes do envio', () => {
  for (const f of [
    null,
    { name: 'chave.pem', size: 99 },
    { name: 'teste.pfx', size: 0 },
    { name: 'teste.p12', size: 524289 },
  ]) {
    assert.ok(erroCertificado(f));
  }
  assert.equal(erroCertificado({ name: 'teste.PFX', size: 524288 }), '');
});
