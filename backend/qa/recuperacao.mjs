import assert from 'node:assert/strict';
import { withDatabase } from './banco.mjs';
import { withServer } from './servidor.mjs';

// PNG sintético de 16 × 16 para conferir os bytes do arquivo privado.
const imagem = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAANUlEQVQoFZXBAQEAAAABIL72f4MNqsijyKPIo8ijyKPIo8ijyKPIo8ijyKPIo8ijyKPIo8hjeroS0UezU3QAAAAASUVORK5CYII=',
  'base64'
);

let etapa = 'início';

async function ensaiar() {
  if (process.argv.length !== 2) throw new Error('Argumentos recusados.');
  await withDatabase(({ connection, withBackup }) =>
    withServer(connection, async (api) => {
      const request = async (...args) => (await api.requestWithStatus(...args)).body;
      const get = (quem, path, status = 200) => request(quem, 'GET', path, undefined, status);
      const post = (quem, path, body, status = 201) => request(quem, 'POST', path, body, status);
      const gestorA = 'recuperacao-gestor-a';
      const gestorB = 'recuperacao-gestor-b';
      const aluno = 'recuperacao-aluno';
      etapa = 'preparação pelo HTTP';
      const { id: a } = await post(gestorA, '/academias', { nome: 'Academia ensaio A' });
      const { id: b } = await post(gestorB, '/academias', { nome: 'Academia ensaio B' });
      assert.notEqual(a, b);
      const A = '/academias/' + a;
      const B = '/academias/' + b;
      const { id: alunoId } = await post(gestorA, A + '/alunos', {
        nome: 'Aluno de ensaio', email: 'aluno@example.org',
        telefone: '11999992222', dataNascimento: '1998-10-10',
      });
      const convite = await post(gestorA, A + '/alunos/' + alunoId + '/convites', {});
      await post(aluno, '/convites/aceitar', convite, 204);
      const identidade = await get(aluno, '/me');
      assert.ok(identidade.vinculos.some((v) => v.academiaId === a && v.papeis.includes('aluno')));
      await post(gestorA, A + '/exercicios', { nome: 'Exercício antes da cópia' });
      const plano = { nome: 'Plano de ensaio', valorCentavos: 12345, duracaoMeses: 1 };
      const { id: planoId } = await post(gestorA, A + '/planos', plano);
      const { id: arquivoId } = await request(
        aluno, 'POST', A + '/arquivos', imagem, 201, { 'Content-Type': 'image/png' }
      );
      const conferirArquivo = async (servidor) => {
        const link = await servidor.requestWithStatus(aluno, 'GET', A + '/arquivos/' + arquivoId + '/link');
        const resposta = await servidor.media(link.body.url);
        assert.equal(resposta.status, 200);
        assert.equal(resposta.headers.get('content-type'), 'image/png');
        assert.ok(Buffer.from(await resposta.arrayBuffer()).equals(imagem), 'Arquivo divergente');
      };
      assert.equal((await get(aluno, A + '/exercicios')).total, 709);
      assert.equal((await get(gestorB, B + '/exercicios')).total, 708);
      await conferirArquivo(api);

      etapa = 'cópia e restauração';
      await withBackup(async ({ restaurar }) => {
        await post(gestorA, A + '/exercicios', { nome: 'Exercício após a cópia' });
        assert.equal((await get(aluno, A + '/exercicios')).total, 710);
        const copia = await restaurar();
        etapa = 'verificação da cópia pelo HTTP';
        await withServer(copia.connection, async (restaurada) => {
          const consultar = async (...args) => (await restaurada.requestWithStatus(...args)).body;
          const copiarGet = (quem, path, status = 200) => consultar(quem, 'GET', path, undefined, status);
          const alunoRestaurado = await copiarGet(aluno, '/me');
          assert.equal(alunoRestaurado.id, identidade.id);
          assert.deepEqual(alunoRestaurado.vinculos, identidade.vinculos);
          assert.ok((await copiarGet(gestorA, '/me')).vinculos.some(
            (v) => v.academiaId === a && v.papeis.includes('admin')
          ));
          assert.ok((await copiarGet(gestorB, '/me')).vinculos.some(
            (v) => v.academiaId === b && v.papeis.includes('admin')
          ));
          await copiarGet(gestorB, A, 403);
          await copiarGet(aluno, B, 403);
          assert.equal((await copiarGet(aluno, A + '/exercicios')).total, 709);
          assert.equal((await copiarGet(gestorB, B + '/exercicios')).total, 708);
          assert.equal((await copiarGet(aluno, A + '/planos/' + planoId)).valorCentavos, plano.valorCentavos);
          await conferirArquivo(restaurada);
          await consultar(gestorA, 'POST', A + '/exercicios', { nome: 'Exercício só na cópia' }, 201);
          assert.equal((await copiarGet(aluno, A + '/exercicios?q=Exerc%C3%ADcio%20s%C3%B3%20na%20c%C3%B3pia')).total, 1);
          assert.equal((await copiarGet(aluno, A + '/exercicios?q=Exerc%C3%ADcio%20ap%C3%B3s%20a%20c%C3%B3pia')).total, 0);
        });
        assert.equal((await get(aluno, A + '/exercicios?q=Exerc%C3%ADcio%20s%C3%B3%20na%20c%C3%B3pia')).total, 0);
        assert.equal((await get(aluno, A + '/exercicios?q=Exerc%C3%ADcio%20ap%C3%B3s%20a%20c%C3%B3pia')).total, 1);
      });
      etapa = 'limpeza';
    })
  );
}

try {
  await ensaiar();
  console.log('Restauração verificada. Duas academias, vínculos, catálogo, plano, arquivo privado e independência conferidos.');
} catch {
  console.error('Ensaio de recuperação falhou na etapa de ' + etapa + '.');
  process.exitCode = 1;
}
