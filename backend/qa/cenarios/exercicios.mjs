import assert from 'node:assert/strict';

export default async function exercicios({ owner, second, post, get, request, sql }) {
  const criar = async (usuario) => {
    const { id } = await post(usuario, '/academias', { nome: 'Catálogo ' + usuario, fuso: 'America/Sao_Paulo' });
    return '/academias/' + id + '/exercicios';
  };
  const a = await criar(owner);
  const b = await criar(second);
  const todos = [];
  for (let page = 0; page < 8; page++) {
    const resultado = await get(owner, a + '?pageSize=100&page=' + page);
    assert.equal(resultado.total, 708);
    todos.push(...resultado.items);
  }
  assert.equal(todos.length, 708);
  assert.equal(new Set(todos.map((item) => item.movekit.id)).size, 708);
  assert.equal(new Set(todos.map((item) => item.movekit.slug)).size, 708);
  assert.doesNotMatch(JSON.stringify(todos), /previews\.movekit|\.webp|\.mp4/);
  for (const [nivel, total] of [['Iniciante', 418], ['Intermediário', 240], ['Avançado', 50]]) {
    const busca = a + '?dificuldade=' + encodeURIComponent(nivel);
    const pagina = await get(owner, busca + '&page=1&pageSize=10');
    assert.equal(pagina.total, total);
    const ids = todos.filter((item) => item.movekit.dificuldade === nivel).slice(10, 20).map((item) => item.id);
    assert.deepEqual(pagina.items.map((item) => item.id), ids);
    const combinado = await get(owner, busca + '&q=supino&pageSize=100');
    assert.ok(combinado.items.every((item) => item.movekit.dificuldade === nivel));
  }
  await get(owner, a + '?dificuldade=invalida', 400);
  await get(owner, a + '?dificuldade=Iniciante&dificuldade=Iniciante', 400);
  const supino = todos.find((item) => item.movekit.slug === 'barbell-bench-press');
  assert.equal(supino.nome, 'Supino reto com barra');
  assert.ok(supino.movekit.principais.includes('Peitoral'));
  assert.ok(supino.movekit.equipamentos.includes('Barra'));
  const filtro = '?equipamento=Barra&musculo=Peitoral&dificuldade=' + encodeURIComponent(supino.movekit.dificuldade);
  const combinados = await get(owner, a + filtro + '&q=supino&destaques=' + supino.movekit.id + '&pageSize=100');
  assert.equal(combinados.items[0].id, supino.id);
  assert.ok(combinados.items.every((item) => item.movekit.equipamentos.includes('Barra') &&
    item.movekit.principais.includes('Peitoral') && item.movekit.dificuldade === supino.movekit.dificuldade));
  const destacados = await get(owner, a + '?destaques=' + todos[2].movekit.id + ',' + todos[0].movekit.id);
  assert.deepEqual(destacados.items.slice(0, 2).map((item) => item.id), [todos[2].id, todos[0].id]);
  for (const query of ['?equipamento=barra', '?musculo=Invalido', '?destaques=0',
    '?destaques=1,1', '?destaques=999999999', '?musculo=Core&musculo=Core']) {
    await get(owner, a + query, 400);
  }
  const equipamentos = a.replace('/exercicios', '/equipamentos-treino');
  const { id: barra } = await post(owner, equipamentos, { nome: 'Barra catálogo', tipo: 'Barra' });
  const contar = async () => (await get(owner, equipamentos + '?tipos=Barra')).items.find((item) => item.id === barra).totalExercicios;
  const antes = await contar();
  const porBusca = (q) => get(owner, a + '?pageSize=100&q=' + encodeURIComponent(q));
  for (const nome of ['Supino reto com barra', 'Barbell bench press', 'supino com barra']) {
    assert.ok((await porBusca(nome)).items.some((item) => item.id === supino.id));
  }
  assert.ok((await porBusca('eversao de tornozelo')).items.some((item) => item.movekit.id === '698'));
  const id = a.split('/')[2];
  assert.match(id, /^[1-9]\d*$/);
  await get(second, b + '/' + supino.id, 404);
  await request(owner, 'PUT', a + '/' + supino.id, { nome: 'Supino da turma' }, 204);
  const outro = (await get(second, b + '?q=Supino%20reto%20com%20barra')).items;
  assert.ok(outro.some((item) => item.nome === supino.nome && item.id !== supino.id));
  await request(owner, 'DELETE', a + '/' + supino.id, undefined, 204);
  assert.equal(await contar(), antes - 1);
  sql('SELECT instalar_exercicios(' + id + ')');
  assert.equal((await get(owner, a)).total, 707);
  assert.equal((await get(owner, a + '/' + supino.id)).nome, 'Supino da turma');
  assert.equal((await get(second, b)).total, 708);
  console.log('MoveKit verificado com 708 exercícios, paginação, busca, isolamento e reexecução.');
}
