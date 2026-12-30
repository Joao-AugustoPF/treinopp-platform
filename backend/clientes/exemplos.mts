import type { operations, components } from "./api.js";

type Consulta = operations["listarAulas"];
type Reserva = operations["reservarVaga"];

const consulta: Consulta["parameters"] = {
  path: { id: 1 },
  query: { inicio: "2026-12-22T09:00:00Z", fim: "2026-12-23T09:00:00Z" }
};
const pedido: Reserva["requestBody"]["content"]["application/json"] = { alunoId: 2 };
const parametros: Reserva["parameters"] = {
  path: { id: 1, aulaId: 3 },
  header: { "Idempotency-Key": "exemplo-1" }
};
const resposta: Reserva["responses"][201]["content"]["application/json"] = { id: 4 };
const saude: operations["getHealth"]["responses"][200]["content"]["application/json"] = { status: "ok" };
// @ts-expect-error O intervalo exige fim.
const semFim: Consulta["parameters"] = { path: { id: 1 }, query: { inicio: "2026-12-22T09:00:00Z" } };
// @ts-expect-error A academia deve ser numérica.
const academiaInvalida: Reserva["parameters"] = { path: { id: "1", aulaId: 3 } };
// @ts-expect-error A resposta exige identificador numérico.
const respostaInvalida: components["schemas"]["Identificador"] = { id: "4" };
void [consulta, pedido, parametros, resposta, saude, semFim, academiaInvalida, respostaInvalida];
