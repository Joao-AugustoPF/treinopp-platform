import { comPainel } from './contexto.mjs';
import assert from 'node:assert/strict';

const modo = process.argv[2] ?? 'producao';
const contagem = process.argv[3] ?? '3';
assert.ok(['dev', 'preparado', 'producao'].includes(modo), 'Modo inválido.');
assert.ok(
  process.argv.length <= 4 &&
    /^\d+$/.test(contagem) &&
    Number(contagem) >= 1 &&
    Number(contagem) <= 30,
  'Informe uma contagem inteira decimal de 1 a 30.'
);

await comPainel(async ({ page, painel, req }) => {
  await req('GET', '/me');
  await req(
    'POST',
    '/academias',
    { nome: 'Painel para navegação', tipo: 'personal', emailProfissional: 'ensaio@example.org' },
    201
  );
  const destino = (p) => page.locator('a[href="' + p + '"]:visible').first();
  page.setDefaultTimeout(65000);
  await page.goto(painel + '/');
  await page.getByText('Atalhos', { exact: true }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  const planos = '/plans/list/',
    caixa = '/caixa/',
    aulas = '/aula/list/';
  const logs = [];
  page.on('requestfinished', (req) => {
    const url = new URL(req.url());
    if (url.origin !== painel) return;
    const t = req.timing();
    const tipo = url.pathname.startsWith('/api/')
      ? 'api'
      : req.resourceType() === 'script'
        ? 'js'
        : null;
    if (!tipo) return;
    logs.push({
      tipo,
      total: Math.round(t.responseEnd),
      req,
    });
  });
  const respostas = [];
  let coletando = false;
  const requisicoesDoClique = new Set();
  page.on('request', (r) => {
    const headers = r.headers();
    if (
      coletando &&
      !headers['next-router-prefetch'] &&
      !headers['sec-purpose']?.includes('prefetch') &&
      !headers['purpose']?.includes('prefetch')
    ) {
      requisicoesDoClique.add(r);
    }
  });
  page.on('response', (r) => {
    const url = new URL(r.url());
    if (
      requisicoesDoClique.has(r.request()) &&
      url.searchParams.has('_rsc') &&
      url.origin === painel
    )
      respostas.push(r);
  });
  const resultados = [];
  for (let rodada = 0; rodada <= Number(contagem); rodada++) {
    for (const path of [planos, caixa, aulas]) {
      const pronto =
        path === aulas
          ? page.getByLabel(/^Pesquisar aulas/).first()
          : path === planos
            ? page.getByLabel(/^Buscar planos/).first()
            : page.getByText('Resumo mensal', { exact: true });
      const link = destino(path);
      await link.waitFor();
      logs.length = 0;
      respostas.length = 0;
      requisicoesDoClique.clear();
      coletando = true;
      const inicio = performance.now();
      await link.click();
      await pronto.waitFor();
      await page.evaluate(
        () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)))
      );
      const tela = Math.round(performance.now() - inicio);
      coletando = false;
      assert.equal(new URL(page.url()).pathname, path);
      const rsc = respostas
        .find((x) => new URL(x.url()).pathname === path)
        ?.request()
        .timing();
      const js = await Promise.all(
        logs
          .filter((x) => x.tipo === 'js')
          .map((x) => x.req.sizes().catch(() => ({ responseBodySize: 0 })))
      );
      const api = logs.filter((x) => x.tipo === 'api').map((x) => x.total);
      const dado = {
        rodada,
        path,
        rsc:
          rsc && rsc.responseStart >= 0 && rsc.requestStart >= 0
            ? Math.round(rsc.responseStart - rsc.requestStart)
            : null,
        tela,
        api,
        js: js.length,
        bytes: js.reduce((n, x) => n + x.responseBodySize, 0),
      };
      resultados.push(dado);
      console.log('Medição', JSON.stringify(dado));
    }
  }
  for (const path of [planos, caixa, aulas]) {
    const visitas = resultados.filter((x) => x.rodada > 0 && x.path === path);
    const mediana = (k) => {
      const valores = visitas
        .map((x) => x[k])
        .filter(Number.isFinite)
        .sort((a, b) => a - b);
      if (!valores.length) return null;
      const meio = Math.floor(valores.length / 2);
      return valores.length % 2 ? valores[meio] : (valores[meio - 1] + valores[meio]) / 2;
    };
    console.log(
      'Revisitas',
      path,
      'mediana dos tempos em ms',
      JSON.stringify({ rsc: mediana('rsc'), tela: mediana('tela') })
    );
  }
  for (const [path, nome] of [
    [aulas, 'Nova Aula'],
    [planos, 'Novo Plano'],
  ]) {
    if (new URL(page.url()).pathname !== path) await destino(path).click();
    await page.getByRole('button', { name: nome, exact: true }).click();
    const modal = page.getByRole('dialog', { name: nome });
    await modal.waitFor();
    await modal.getByRole('button', { name: 'Cancelar' }).click();
    await modal.waitFor({ state: 'hidden' });
  }
  console.log('Formulários de aula e plano abrem e fecham sem salvar.');
}, modo);
