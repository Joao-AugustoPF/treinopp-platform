import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

export default async function testarConfiguracaoIA({ A, B, owner, second, teacher, student, reception, get, request, sql, ia, connection }) {
  const chamadasIniciais = { ...ia.chamadas };
  const caminho = A + '/ia/configuracao';
  const inicial = await get(owner, caminho);
  assert.deepEqual(inicial, {
    provedor: 'openai', respostasHabilitadas: false, treinosHabilitados: false,
    provedoresDisponiveis: ['openai', 'anthropic'], cotaRestante: 3, respostasLiberadas: false,
    consumoDiario: 0, limiteDiario: 3, respostasElegiveis: true,
  });
  assert.deepEqual(await get(teacher, caminho), inicial);
  assert.deepEqual(await get(reception, caminho), inicial);
  await get(student, caminho, 403);
  await get(second, caminho, 403);
  await get(owner, B + '/ia/configuracao', 403);
  await get(null, caminho, 401);
  const entrada = { provedor: 'anthropic', respostasHabilitadas: true, treinosHabilitados: false };
  const put = (quem, body, status = 200) => request(quem, 'PUT', caminho, body, status);
  await put(teacher, entrada, 403);
  await put(reception, entrada, 403);
  await put(owner, { ...entrada, provedor: 'outro' }, 400);
  await put(owner, { provedor: 'openai' }, 400);
  await put(owner, { ...entrada, chave: 'não aceitar' }, 400);
  const salvo = await put(owner, entrada);
  assert.equal(salvo.provedor, 'anthropic');
  assert.equal(salvo.respostasLiberadas, true);
  assert.equal(salvo.treinosHabilitados, false);
  const outra = await get(second, B + '/ia/configuracao');
  assert.equal(outra.respostasHabilitadas, false);
  const id = Number(A.split('/').at(-1));
  assert.ok(Number.isSafeInteger(id) && id > 0);
  // Exercita a leitura da cota com o contador isolado deste espaço.
  sql(`INSERT INTO ia_consumo_diario (academia_id,dia,qtd) VALUES (${id},(now() AT TIME ZONE 'UTC')::date,3)
    ON CONFLICT (academia_id,dia) DO UPDATE SET qtd=3`);
  const esgotado = await get(owner, caminho);
  assert.equal(esgotado.cotaRestante, 0);
  assert.equal(esgotado.consumoDiario, 3);
  assert.equal(esgotado.limiteDiario, 3);
  assert.equal((await get(second, B + '/ia/configuracao')).cotaRestante, 3);
  sql(`DELETE FROM ia_consumo_diario WHERE academia_id=${id}`);
  assert.deepEqual(await put(owner, { provedor: 'openai', respostasHabilitadas: false, treinosHabilitados: false }), inicial);
  assert.deepEqual(ia.chamadas, chamadasIniciais);
  // O ensaio usa o banco temporário da QA e um transporte Go em memória.
  try {
    execFileSync('go', ['test', '-count=1', './internal/ia', '-run', '^TestIntegracaoCotaPostgres$'], {
      env: { ...process.env, IA_TESTE_ISOLADO: '1', IA_TEST_DATABASE_URL: connection, GOPROXY: 'off', GOSUMDB: 'off' },
      stdio: 'pipe', timeout: 120000,
    });
  } catch {
    throw new Error('Falhou o ensaio isolado de cota concorrente da IA.');
  }
  console.log('Configuração de IA, permissões, isolamento e cota verificados.');
}
