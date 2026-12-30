import openapiTS, { astToString } from "openapi-typescript";
import { writeFile } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";

export const contratoPadrao = fileURLToPath(new URL("../api/openapi.yaml", import.meta.url));
export const tiposPadrao = fileURLToPath(new URL("./api.d.ts", import.meta.url));

export async function gerar(contrato, destino) {
  const tipos = await openapiTS(pathToFileURL(contrato));
  await writeFile(destino, astToString(tipos), "utf8");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await gerar(contratoPadrao, tiposPadrao);
}
