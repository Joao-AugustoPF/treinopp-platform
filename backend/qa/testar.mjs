import { readdirSync } from 'node:fs';
import { withDatabase } from './banco.mjs';
import { withServer } from './servidor.mjs';
import { checkTeam } from './equipe.mjs';
import { checkAccess } from './acesso.mjs';
import { verificarLiberacoes } from './liberacoes.mjs';
import { checkOperations } from './operacao.mjs';
import { createContractCheck } from '../api/contrato.mjs';

await withDatabase(({ connection, sql }) =>
  withServer(connection, async (api) => {
    const contract = createContractCheck();
    const requestWithStatus = async (...args) => {
      const result = await api.requestWithStatus(...args);
      const [, method, route, input] = args;
      contract.verify(method, route, input, result, args[5]?.['Content-Type']);
      return result;
    };
    const request = async (...args) => (await requestWithStatus(...args)).body;
    await verificarLiberacoes(api, contract);
    const context = await checkAccess({ request, token: api.token });
    await checkOperations({ ...context, request, requestWithStatus, sql });
    await checkTeam({ ...context, request, requestWithStatus, sql });
    const pasta = new URL('./cenarios/', import.meta.url);
    for (const nome of readdirSync(pasta)
      .filter((nome) => nome.endsWith('.mjs'))
      .sort()) {
      const cenario = await import(new URL(nome, pasta));
      await cenario.default({
        ...context, request, requestWithStatus, sql, connection,
        media: api.media, mp: api.mp, wa: api.wa, ia: api.ia,
        evolution: api.evolution, nfse: api.nfse, rodada: api.rodada,
      });
    }
    contract.finish();
  })
);
