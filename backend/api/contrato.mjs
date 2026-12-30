import assert from 'node:assert/strict';
import Ajv from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { contrato } from './gerar.mjs';

const document = contrato();
const base = 'https://treinopp.invalid/openapi';
const ajv = new Ajv({ allErrors: true });
addFormats(ajv);
// Os $ref locais dos schemas apontam para o documento OpenAPI.
ajv.addKeyword('components');
ajv.addSchema({ components: document.components }, base);

const routes = [];
for (const [path, item] of Object.entries(document.paths)) {
  if (!path.startsWith('/v1/')) continue;
  const pattern = new RegExp('^' + path.replace(/\{(\w+)\}/g, (_, name) =>
    item.parameters?.some((p) => p.name === name && p.schema?.format === 'uuid')
      ? '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'
      : '[0-9]+'
  ) + '$');
  for (const [verb, operation] of Object.entries(item)) {
    if (operation.operationId) routes.push({ pattern, method: verb.toUpperCase(), operation });
  }
}

function validateBody(label, definition, value, contentType) {
  if (definition.content?.['image/jpeg']?.schema?.format === 'binary') {
    assert.ok(definition.content[contentType]?.schema?.format === 'binary', label + ' tipo binário inválido');
    const limite = contentType === 'video/mp4' ? 50 : 10;
    assert.ok(Buffer.isBuffer(value) && value.length > 0 && value.length <= limite * 1024 * 1024,
      label + ' deve conter mídia binária dentro do limite');
    return;
  }
  const schema = definition.content?.['application/json']?.schema;
  if (!schema) {
    assert.equal(value, undefined, label + ' deve estar sem corpo');
    return;
  }
  const validate = schema.$ref ? ajv.getSchema(base + schema.$ref) : ajv.compile(schema);
  assert.ok(validate, label + ' com schema ausente');
  if (!validate(value)) throw new Error(label + ' ' + ajv.errorsText(validate.errors));
}

export function createContractCheck() {
  const pending = new Set(routes.map(({ operation }) => operation.operationId));
  return {
    verify(method, route, input, { status, body }, contentType) {
      const path = '/v1' + route.split('?')[0];
      const match = routes.find((r) => r.method === method && r.pattern.test(path));
      const label = method + ' ' + path + ' (' + status + ')';
      assert.ok(match, label + ' sem operação OpenAPI');
      const op = match.operation;
      const response = op.responses[status];
      assert.ok(response, label + ' sem resposta OpenAPI');
      const definition = response.$ref
        ? document.components.responses[response.$ref.split('/').at(-1)]
        : response;
      validateBody(label, definition, body);
      if (status >= 200 && status < 300) {
        if (op.requestBody && (op.requestBody.required || input !== undefined)) {
          validateBody(label + ' entrada', op.requestBody, input, contentType);
        }
        pending.delete(op.operationId);
      }
    },
    finish() {
      assert.ok(routes.length > 0, 'Sem operações privadas');
      assert.deepEqual([...pending], [], 'Operações sem teste de sucesso');
      console.log(routes.length, 'operações de /v1 conferidas contra o OpenAPI.');
    },
  };
}
