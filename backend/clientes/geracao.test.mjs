import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { gerar, contratoPadrao, tiposPadrao } from "./gerar.mjs";

test("geração estável e divergência detectada sem alterar os tipos", async () => {
  const diretorio = await mkdtemp(join(tmpdir(), "treinopp-ensaio-tipos-"));
  try {
    const primeiro = join(diretorio, "primeiro.d.ts");
    const segundo = join(diretorio, "segundo.d.ts");
    await gerar(contratoPadrao, primeiro);
    await gerar(contratoPadrao, segundo);
    assert.deepEqual(await readFile(primeiro), await readFile(segundo));
    const contrato = JSON.parse(await readFile(contratoPadrao, "utf8"));
    contrato.paths["/healthz"].get.responses["200"].content["application/json"].schema.properties.status.const = "indisponivel";
    const alterado = join(diretorio, "openapi.json");
    await writeFile(alterado, JSON.stringify(contrato));
    const original = await readFile(tiposPadrao);
    const resultado = spawnSync(process.execPath, [fileURLToPath(new URL("./verificar.mjs", import.meta.url)), alterado, tiposPadrao], { encoding: "utf8" });
    assert.equal(resultado.status, 1, resultado.stderr);
    assert.match(resultado.stderr, /Tipos desatualizados/);
    assert.deepEqual(await readFile(tiposPadrao), original);
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
});

test("sincronização recusa projeto errado e destino ausente", async () => {
  const diretorio = await mkdtemp(join(tmpdir(), "treinopp-destino-"));
  const sincronizar = fileURLToPath(new URL("./sincronizar.mjs", import.meta.url));
  try {
    await writeFile(join(diretorio, "package.json"), JSON.stringify({ name: "outro-projeto" }));
    const errado = spawnSync(process.execPath, [sincronizar, diretorio], { encoding: "utf8" });
    assert.equal(errado.status, 1);
    assert.match(errado.stderr, /raiz do repositório treinup-app/);
    await writeFile(join(diretorio, "package.json"), JSON.stringify({ name: "treinup-app" }));
    await mkdir(join(diretorio, ".git"));
    const ausente = spawnSync(process.execPath, [sincronizar, join(diretorio, "ausente")], { encoding: "utf8" });
    assert.equal(ausente.status, 1);
    const semTipos = spawnSync(process.execPath, [sincronizar, diretorio], { encoding: "utf8" });
    assert.equal(semTipos.status, 1);
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
});

test('app divergente é detectado sem escrita e pode ser sincronizado', async () => {
  const diretorio = await mkdtemp(join(tmpdir(), 'treinopp-app-'));
  const sincronizar = fileURLToPath(new URL('./sincronizar.mjs', import.meta.url));
  const executar = (...args) => spawnSync(process.execPath, [sincronizar, diretorio, ...args], { encoding: 'utf8' });
  try {
    await mkdir(join(diretorio, '.git'));
    await mkdir(join(diretorio, 'types'));
    await writeFile(join(diretorio, 'package.json'), JSON.stringify({ name: 'treinup-app' }));
    const tipos = join(diretorio, 'types', 'treinopp-api.d.ts');
    await writeFile(tipos, 'tipos antigos\n');
    const divergente = executar('--check');
    assert.equal(divergente.status, 1);
    assert.match(divergente.stderr, /node clientes\/sincronizar\.mjs/);
    assert.equal(await readFile(tipos, 'utf8'), 'tipos antigos\n');
    const geracao = executar();
    assert.equal(geracao.status, 0, geracao.stderr);
    assert.deepEqual(await readFile(tipos), await readFile(tiposPadrao));
    const conferido = executar('--check');
    assert.equal(conferido.status, 0, conferido.stderr);
  } finally {
    await rm(diretorio, { recursive: true, force: true });
  }
});
