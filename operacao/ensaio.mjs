import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { generateKeyPairSync, privateDecrypt, randomBytes, randomInt } from 'node:crypto';
import { once } from 'node:events';
import {
  copyFileSync,
  constants,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as esperar } from 'node:timers/promises';
import { preparar } from './preparar.mjs';

const versao = process.argv[2];
const dokploy = process.argv.includes('--dokploy');
const fechado = process.argv.includes('--fechado');
const reimplantar = process.argv.includes('--reimplantar');
const primeira = process.argv.includes('--primeira-academia');
const demo = process.argv.includes('--demonstracao');
if (demo && !primeira) throw Error('O ensaio de demonstração exige --primeira-academia.');
if (primeira && !(fechado && dokploy)) {
  throw Error('O primeiro acesso exige --dokploy --fechado.');
}
if (reimplantar && !dokploy) throw Error('O ensaio de atualização exige --dokploy.');
if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(versao ?? '')) {
  throw Error('Informe a etiqueta das duas imagens locais para o ensaio.');
}

const projeto = 'treinopp-qa-' + randomBytes(8).toString('hex');
const tmp = mkdtempSync(join(tmpdir(), projeto + '-'));
const pasta = join(tmp, 'config');
const bloco = 2 * randomInt(1, 126);
const env = {
  ...process.env,
  TREINOPP_CONFIG: pasta.replaceAll('\\', '/'),
  VERSAO: versao,
  TREINOPP_CADASTRO: fechado ? 'fechado' : 'aberto',
  PAINEL_HOST: 'painel.example.org',
  API_HOST: 'api.example.org',
  LOGIN_HOST: 'login.example.org',
  QA_PRIVADA: '10.216.' + bloco + '.0/24',
  QA_PUBLICA: '10.216.' + (bloco + 1) + '.0/24',
  QA_ENTRADA: '10.217.' + bloco + '.0/24',
  COMPOSE_PROFILES: '',
  GESTOR_NOME: 'Gestor Inicial',
  GESTOR_EMAIL: 'gestor@example.org',
  ACADEMIA_NOME: demo ? 'TreinOPP Demo' : 'Academia Inicial',
  DEMO_CONFIRMAR: '',
  GESTOR_CHAVE_PUBLICA: '',
  AVISOS_EXPO_HABILITADO: 'false',
};
delete env.COMPOSE_ENV_FILES;
const base = [
  'compose',
  '--env-file',
  join(pasta, dokploy && !fechado ? '.env.dokploy' : 'dominios.env'),
  '-p',
  projeto,
  '-f',
  dokploy ? 'dokploy.yaml' : 'compose.yaml',
  '-f',
  'ensaio.yaml',
  ...(dokploy ? ['-f', 'ensaio.dokploy.yaml'] : []),
];
const opcoes = { env, cwd: import.meta.dirname, windowsHide: true };

function compose(...args) {
  return execFileSync('docker', [...base, ...args], {
    ...opcoes,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function prepararPilotoFechado() {
  const montar = (origem, destino) => [
    '--mount',
    'type=bind,source=' + join(import.meta.dirname, origem) + ',target=' + destino + ',readonly',
  ];
  execFileSync(
    'docker',
    [
      'run',
      '--rm',
      '--pull',
      'never',
      '--network',
      'none',
      '--read-only',
      ...(process.getuid ? ['--user', process.getuid() + ':' + process.getgid()] : []),
      ...montar('preparar.mjs', '/codigo/operacao/preparar.mjs'),
      ...montar(
        '../backend/dev/keycloak/treinopp-realm.json',
        '/codigo/backend/dev/keycloak/treinopp-realm.json'
      ),
      '--mount',
      'type=bind,source=' + tmp + ',target=/privado',
      '-e',
      'TREINOPP_CADASTRO',
      '-e',
      'PAINEL_HOST',
      '-e',
      'API_HOST',
      '-e',
      'LOGIN_HOST',
      'node:22-alpine',
      'node',
      '/codigo/operacao/preparar.mjs',
      '/privado/config',
      '--dokploy',
    ],
    opcoes
  );
}

function prepararEnsaio() {
  if (fechado && dokploy) {
    prepararPilotoFechado();
  } else {
    preparar(
      pasta,
      {
        ...env,
        SMTP_HOST: 'smtp.example.org',
        SMTP_FROM: 'qa@example.org',
        SMTP_USER: 'qa',
        SMTP_PORT: '587',
        SMTP_PASSWORD: randomBytes(16).toString('hex'),
      },
      { dokploy }
    );
  }
  if (dokploy) {
    // Na interpolação do Compose, o shell tem preferência sobre o arquivo de QA.
    for (const linha of readFileSync(join(pasta, '.env.dokploy'), 'utf8').trim().split('\n')) {
      delete env[linha.split('=', 1)[0]];
    }
  }
  mkdirSync(join(pasta, 'ca'));
  mkdirSync(join(pasta, 'amostras'));
  if (demo && process.env.TREINOPP_FOTOS_QA) {
    copyFileSync(process.env.TREINOPP_FOTOS_QA, join(pasta, 'amostras', 'equipamentos.json'));
  }
  const caddy = dokploy
    ? '{\n  admin off\n}\npainel.example.org, login.example.org, api.example.org {\n  reverse_proxy entrada-treinopp:8085\n}\n'
    : readFileSync(new URL('Caddyfile', import.meta.url), 'utf8');
  writeFileSync(join(pasta, 'Caddyfile'), caddy.replace('admin off', 'admin off\n  local_certs'));
  if (!fechado) {
    const arquivo = join(pasta, 'treinopp-realm.json');
    const realm = JSON.parse(readFileSync(arquivo, 'utf8'));
    realm.smtpServer = {
      host: 'mailpit',
      port: '1025',
      from: 'qa@example.org',
      auth: 'false',
      ssl: 'false',
      starttls: 'false',
    };
    writeFileSync(arquivo, JSON.stringify(realm));
    if (dokploy) env.TREINOPP_REALM = JSON.stringify(realm);
  }
  if (primeira) {
    // Reproduz uma instalação anterior à adição do escopo, em volumes descartáveis.
    const modelo = JSON.parse(readFileSync(join(import.meta.dirname, '../backend/dev/keycloak/treinopp-realm.json'), 'utf8'));
    const app = modelo.clients.find(c => c.clientId === 'treinopp-app');
    assert.deepEqual(app.optionalClientScopes, ['offline_access']);
    delete app.optionalClientScopes;
    writeFileSync(join(pasta, 'realm-anterior.json'), JSON.stringify(modelo));
    const arquivoQA = join(pasta, 'cliente-anterior.json');
    writeFileSync(arquivoQA, JSON.stringify({services:{preparar:{volumes:[
      {type:'bind',source:env.TREINOPP_CONFIG+'/realm-anterior.json',target:'/codigo/backend/dev/keycloak/treinopp-realm.json',read_only:true}
    ]}}}));
    base.push('-f', arquivoQA);
  }
  const conf = JSON.parse(compose('--profile', 'ensaio', 'config', '--format', 'json'));
  if (dokploy && fechado) {
    assert.equal(conf.configs.realm.content, 'automatico');
    assert.ok(!conf.services.preparar.environment.POSTGRES_PASSWORD);
  }
  assert.equal(conf.name, projeto);
  assert.ok(Object.values(conf.networks).every((n) => n.internal && !n.external));
  assert.ok(
    Object.values(conf.volumes).every((v) => !v.external && v.name.startsWith(projeto + '_'))
  );
  assert.ok(Object.values(conf.services).every((s) => !s.ports?.length));
}

function subir(...servicos) {
  compose('up', '-d', '--no-build', '--pull', 'never', ...servicos);
}

function conferirHttps() {
  console.log(compose('exec', '-T', 'painel', 'node', '/operacao/verificar.mjs').trim());
}

function estadoPersistido() {
  const consultar = (base, sql) =>
    compose(
      'exec',
      '-T',
      'db',
      'psql',
      '-XAtq',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'treinopp_admin',
      '-d',
      base,
      '-c',
      sql
    ).trim();
  const quantidade = fechado ? 0 : 2;
  const dados = consultar(
    'treinopp',
    `
    SELECT system_identifier FROM pg_control_system();
    SELECT versao, checksum, aplicada_em FROM migracoes_aplicadas ORDER BY versao;
    SELECT academia_id, usuario_id FROM vinculos WHERE ativo ORDER BY academia_id, usuario_id;`
  );
  assert.equal(
    consultar(
      'treinopp',
      'SELECT (SELECT count(*) FROM academias), (SELECT count(*) FROM usuarios)'
    ),
    quantidade + '|' + quantidade
  );
  const realm = consultar('treinopp_keycloak', "SELECT id FROM realm WHERE name = 'treinopp'");
  assert.ok(realm);
  assert.equal(
    consultar(
      'treinopp_keycloak',
      `
    SELECT count(*) FROM user_entity u JOIN realm r ON r.id = u.realm_id
    WHERE r.name = 'treinopp' AND u.email_verified`
    ),
    String(quantidade)
  );
  return { dados, realm };
}

function testarAtualizacao() {
  const antes = estadoPersistido();
  const anterior = compose('ps', '-q', 'db').trim();
  assert.ok(anterior);
  subir(
    '--force-recreate',
    '--wait',
    '--wait-timeout',
    '240',
    'preparar',
    'db',
    'migrar',
    'identidade',
    'entrada-treinopp',
    'api',
    'mensagens',
    'painel'
  );
  assert.notEqual(compose('ps', '-q', 'db').trim(), anterior);
  const depois = estadoPersistido();
  assert.ok(antes.dados === depois.dados, 'Banco, migrações ou vínculos mudaram na atualização.');
  assert.ok(antes.realm === depois.realm, 'A atualização recriou o realm.');
  conferirHttps();
  console.log('Atualização verificada com o banco e o realm originais.');
}

function ensaiarDemonstracao(executar, chavePublica, chavePrivada) {
  const sql = (consulta) =>
    compose(
      'exec',
      '-T',
      'db',
      'psql',
      '-XAtq',
      '-v',
      'ON_ERROR_STOP=1',
      '-U',
      'treinopp_admin',
      '-d',
      'treinopp',
      '-c',
      "SET TIME ZONE 'America/Sao_Paulo'; " + consulta
    ).trim();
  const carregar = (...extra) => executar('demonstracao', extra);
  const midias = () => carregar('-e', 'DEMO_CONFIRMAR=TreinOPP Demo - midias');
  const revisar = (...extra) =>
    executar('revisao-apple', [
      '-e',
      'DEMO_CONFIRMAR=TreinOPP Demo - revisao Apple',
      '-e',
      'REVISAO_CHAVE_PUBLICA=' + chavePublica,
      ...extra,
    ]);
  assert.throws(() => revisar(), /Academia de demonstração indisponível/);
  assert.throws(midias, /não é a demonstração privada/);
  assert.throws(carregar, /Demonstração não confirmada/);
  env.DEMO_CONFIRMAR = 'TreinOPP Demo';
  assert.throws(() => carregar('-e', 'TREINOPP_CADASTRO=aberto'), /cadastro aberto/);
  const outra = sql("INSERT INTO academias(nome) VALUES ('TreinOPP Demo') RETURNING id");
  assert.match(outra, /^\d+$/);
  assert.throws(carregar, /gset/);
  sql(`UPDATE academias SET nome='Controle' WHERE id=${outra}`);
  sql(
    "INSERT INTO treinadores(academia_id,nome,email) SELECT id,'Controle','teste@example.invalid' FROM academias"
  );
  assert.throws(carregar, /bloqueada por dados/);
  assert.equal(sql('SELECT count(*) FROM alunos'), '0');
  sql(`DELETE FROM treinadores WHERE academia_id<>${outra}`);

  // A falta de um exercício só é detectada no fim, depois das baixas simuladas.
  const filtro = `academia_id<>${outra} AND movekit_id='56'`;
  sql(`UPDATE exercicios SET arquivado_em=now() WHERE ${filtro}`);
  assert.throws(carregar, /Carga inconsistente/);
  assert.equal(sql('SELECT count(*) FROM alunos'), '0');
  assert.equal(sql('SELECT count(*) FROM pagamentos'), '0');
  sql(`UPDATE exercicios SET arquivado_em=NULL WHERE ${filtro}`);
  const resultado = carregar();
  assert.match(resultado, /DEMO_OK alunos=36 treinadores=5 planos=5 matriculas=32 pausas=2/);
  assert.match(resultado, /DEMO_FICHAS ativa=\d+ trancada=\d+ congelada=\d+/);
  console.log(resultado.trim());
  sql("UPDATE planos SET nome='Plano editado' WHERE nome='Livre mensal'");
  assert.match(carregar(), /DEMO_EXISTENTE/);
  // Uma imagem já enviada, em um cadastro da própria amostra, é intocável.
  const logo = readFileSync(join(import.meta.dirname, 'demonstracao/midia/marca.png')).toString(
    'base64'
  );
  const anterior = sql(`WITH foto AS (
    INSERT INTO arquivos_privados (academia_id,usuario_id,chave,tipo,conteudo)
    SELECT academia_id,usuario_id,'controle','image/png',decode('${logo}','base64') FROM vinculos RETURNING id
  ) UPDATE alunos SET foto_id=foto.id FROM foto WHERE email='aluno.36@demo.treinopp.invalid' RETURNING foto_id`);
  assert.match(anterior, /^\d+$/);
  const comprovante = midias();
  assert.match(
    comprovante,
    /MIDIAS_OK alunos=36 equipe=5 capa=1 posts=3 videos=30 prescricoes=180 arquivos_novos=75/
  );
  console.log(comprovante.trim());
  assert.match(midias(), /MIDIAS_EXISTENTES/);
  assert.equal(
    sql("SELECT foto_id FROM alunos WHERE email='aluno.36@demo.treinopp.invalid'"),
    anterior
  );
  assert.equal(sql('SELECT count(DISTINCT foto_id) FROM alunos'), '36');
  assert.equal(sql('SELECT count(*) FROM arquivos_privados'), '76');
  assert.equal(sql('SELECT count(*) FROM publicacoes_sociais WHERE notificar'), '0');
  assert.equal(sql('SELECT count(*) FROM publicacoes_sociais'), '3');
  assert.equal(sql("SELECT count(*) FROM planos WHERE nome='Plano editado'"), '1');
  assert.equal(sql('SELECT count(*) FROM alunos'), '36');
  assert.equal(sql('SELECT count(*) FROM usuarios'), '1');
  assert.equal(
    sql(`SELECT count(*) FROM treinadores WHERE academia_id=${outra} AND nome='Controle'`),
    '1'
  );
  for (const tabela of [
    'alunos',
    'planos',
    'assinaturas',
    'mensalidades',
    'pagamentos',
    'despesas',
    'aulas',
    'treinos',
    'arquivos_privados',
    'publicacoes_sociais',
    'perfis_sociais',
  ]) {
    assert.equal(sql(`SELECT count(*) FROM ${tabela} WHERE academia_id=${outra}`), '0', tabela);
  }
  assert.equal(
    sql(`SELECT count(*) FROM aulas a WHERE a.capacidade <
    (SELECT count(*) FROM reservas r WHERE r.aula_id=a.id)`),
    '0'
  );
  assert.equal(
    sql(`SELECT count(*) FROM reservas r JOIN espera_aulas e USING (academia_id,aula_id,aluno_id)`),
    '0'
  );
  assert.equal(sql('SELECT count(*) FROM treinos WHERE concluido_em IS NOT NULL'), '12');
  assert.equal(
    sql(`SELECT count(DISTINCT CASE WHEN m.vencimento<current_date THEN 'atrasada'
    WHEN m.vencimento=current_date THEN 'hoje' ELSE 'futura' END)
    FROM mensalidades m LEFT JOIN pagamentos p ON p.mensalidade_id=m.id AND p.estornado_em IS NULL
    WHERE p.id IS NULL`),
    '3'
  );
  console.log('Demonstração isolada, edição preservada, agenda e parcelas aprovadas.');
  const pagamentos = sql('SELECT count(*) FROM pagamentos');
  assert.throws(() => revisar('-e', 'TREINOPP_CADASTRO=aberto'), /demonstração fechada/);
  assert.throws(() => revisar('-e', 'REVISAO_CHAVE_PUBLICA='), /Chave pública/);
  const completarAluno = () => carregar('-e', 'DEMO_CONFIRMAR=TreinOPP Demo - aluno');
  const avisarAluno = () => carregar('-e', 'DEMO_CONFIRMAR=TreinOPP Demo - avisos');
  const comunidade = () => carregar('-e', 'DEMO_CONFIRMAR=TreinOPP Demo - comunidade');
  const fotosAgenda = () => carregar('-e', 'DEMO_CONFIRMAR=TreinOPP Demo - fotos da agenda');
  assert.throws(fotosAgenda, /gset/);
  assert.throws(comunidade, /gset/);
  assert.throws(avisarAluno, /gset/);
  assert.throws(completarAluno, /gset/);
  const acesso = revisar();
  assert.match(acesso, /REVISAO_OK/);
  assert.throws(() => revisar(), /Demonstração já utilizada/);
  assert.equal(sql('SELECT count(*) FROM pagamentos'), pagamentos);
  assert.equal(
    sql(`SELECT count(*) FROM alunos a JOIN papeis_do_vinculo p USING (academia_id, usuario_id)
         WHERE a.email='revisao.ios@demo.treinopp.invalid' AND p.papel='aluno'
           AND a.academia_id<>${outra} AND NOT EXISTS (
             SELECT FROM liberacoes_espacos l WHERE l.usuario_id=a.usuario_id)`),
    '1'
  );
  const senha = privateDecrypt(
    { key: chavePrivada, oaepHash: 'sha256' },
    Buffer.from(acesso.match(/Entrega cifrada: (\S+)/)[1], 'base64')
  );
  assert.ok(!acesso.includes(senha.toString()));
  assert.match(completarAluno(), /ALUNO_DEMO_OK pagamentos=4 medidas=24 reservas=\d+ treinos=15/);
  assert.match(completarAluno(), /ALUNO_DEMO_EXISTENTE/);
  assert.match(avisarAluno(), /AVISOS_DEMO_OK novos=3/);
  assert.match(comunidade(), /COMUNIDADE_DEMO_OK/);
  assert.match(comunidade(), /COMUNIDADE_DEMO_EXISTENTE/);
  const fotosVisiveis = () => sql('SELECT count(*) FROM treinadores WHERE foto_agenda_id=foto_id');
  assert.equal(fotosVisiveis(), '4');
  // Reproduz a instalação anterior à migração com uma das fotos trocada.
  const marina = "email='equipe.1@demo.treinopp.invalid'";
  const original = sql(`SELECT foto_id FROM treinadores WHERE ${marina}`);
  sql('UPDATE treinadores SET foto_agenda_id=NULL');
  sql(`UPDATE treinadores SET foto_id=(SELECT foto_id FROM treinadores
       WHERE email='equipe.2@demo.treinopp.invalid') WHERE ${marina}`);
  assert.match(fotosAgenda(), /FOTOS_AGENDA_OK novas=3/);
  assert.equal(sql(`SELECT foto_agenda_id IS NULL FROM treinadores WHERE ${marina}`), 't');
  sql(`UPDATE treinadores SET foto_id=${original} WHERE ${marina}`);
  assert.match(fotosAgenda(), /FOTOS_AGENDA_OK novas=1/);
  assert.equal(fotosVisiveis(), '4');
  assert.match(fotosAgenda(), /FOTOS_AGENDA_OK novas=0/);
  sql(`UPDATE treinadores SET foto_agenda_id=NULL, atualizado_em=clock_timestamp() WHERE ${marina}`);
  assert.match(fotosAgenda(), /FOTOS_AGENDA_OK novas=0/);
  assert.equal(fotosVisiveis(), '3');
  assert.equal(sql('SELECT count(*) FROM publicacoes_sociais WHERE midia_id IS NOT NULL AND NOT notificar'), '8');
  assert.equal(sql('SELECT count(*) FROM comentarios_sociais'), '19');
  assert.equal(sql('SELECT count(*) FROM curtidas_sociais'), '30');
  assert.equal(sql(`SELECT count(*) FROM usuarios u JOIN perfis_sociais p ON p.usuario_id=u.id
    WHERE u.issuer='https://perfis.demo.treinopp.invalid' AND p.foto_id IS NOT NULL`), '6');
  assert.equal(sql(`SELECT count(*) FROM avisos a JOIN alunos al USING(academia_id,usuario_id)
    WHERE al.email='revisao.ios@demo.treinopp.invalid' AND a.lido_em IS NULL
      AND (a.origem='comentario' OR a.origem LIKE 'curtida:%')`), '2');
  assert.equal(sql(`SELECT count(*) FROM entregas_avisos d JOIN avisos a ON d.aviso_id=a.id
    WHERE (a.origem='comentario' OR a.origem LIKE 'curtida:%') AND d.estado<>'suprimido'`),'0');
  assert.match(avisarAluno(), /AVISOS_DEMO_OK novos=0/);
  assert.equal(Number(sql('SELECT count(*) FROM pagamentos')), Number(pagamentos) + 4);
  assert.equal(sql('SELECT count(*) FROM fiscal_notas'), '0');
  assert.equal(sql(`SELECT count(*) FROM aulas a WHERE capacidade < (
    SELECT count(*) FROM reservas r WHERE r.aula_id=a.id AND r.cancelada_em IS NULL)`), '0');
  executar('navegador', ['-e', 'QA_REVISAO=1'], senha);
  assert.match(avisarAluno(), /AVISOS_DEMO_OK novos=0/);
  assert.equal(sql(`SELECT count(*) FROM avisos a JOIN comunicados c ON c.id=a.comunicado_id
    WHERE c.chave LIKE 'demo-inbox-%' AND a.lido_em IS NULL`), '2');
  console.log('Histórico do aluno validado, sem gestão nem cobrança externa.');
}

function primeiroAcesso() {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 3072 });
  env.GESTOR_CHAVE_PUBLICA = publicKey.export({ format: 'der', type: 'spki' }).toString('base64');
  const executar = (servico, extra = [], input) =>
    execFileSync(
      'docker',
      [...base, 'run', '--no-deps', '--pull', 'never', '--rm', '-T', ...extra, servico],
      { ...opcoes, input, timeout: 120000, encoding: 'utf8', stdio: 'pipe' }
    );
  assert.match(executar('sessao-aluno'), /SESSAO_ALUNO_OK/);
  assert.match(executar('sessao-aluno'), /SESSAO_ALUNO_OK/);
  const saida = executar('primeira-academia');
  assert.ok(saida.includes('Administrador ativo.'));
  const pacote = saida.match(/Entrega cifrada: (\S+)/)?.[1];
  assert.ok(pacote);
  const senha = privateDecrypt(
    { key: privateKey, oaepHash: 'sha256' },
    Buffer.from(pacote, 'base64')
  );
  assert.ok(!saida.includes(senha.toString()) && !saida.includes(env.GESTOR_EMAIL));
  assert.throws(() => executar('primeira-academia'), /base já utilizada/);
  if (demo) ensaiarDemonstracao(executar, env.GESTOR_CHAVE_PUBLICA, privateKey);
  executar('navegador', ['-e', 'QA_PRIMEIRA=1', '-e', 'QA_DEMO=' + Number(demo)], senha);
  console.log('Primeira academia, repetição bloqueada, troca de senha e painel aprovados.');
}

async function cadastro() {
  // Só o controlador tem acesso ao Docker. O navegador pede a liberação pelo terminal.
  const filho = spawn(
    'docker',
    [
      ...base,
      'run',
      '--no-deps',
      '--pull',
      'never',
      '--rm',
      '-T',
      '-e',
      'QA_REIMPLANTAR=' + Number(reimplantar),
      'navegador',
    ],
    { ...opcoes, stdio: ['pipe', 'pipe', 'inherit'], timeout: reimplantar ? 480000 : 180000 }
  );
  const encerrado = once(filho, 'close');
  const tipos = new Set(fechado ? [] : ['academia', 'personal']);
  let atualizou = false;
  try {
    for await (const linha of createInterface({ input: filho.stdout })) {
      if (linha === 'reimplantar') {
        assert.ok(reimplantar && !atualizou && tipos.size === 0);
        testarAtualizacao();
        atualizou = true;
        filho.stdin.write('ok\n');
        continue;
      }
      const pedido = /^liberar ([1-9]\d*) (academia|personal)$/.exec(linha);
      if (!pedido) continue;
      const [, id, tipo] = pedido;
      assert.ok(tipos.delete(tipo));
      const operar = (acao) =>
        compose('run', '--no-deps', '--pull', 'never', '--rm', '-T', 'operador', acao, id, tipo);
      operar('liberar');
      operar('revogar');
      operar('liberar');
      filho.stdin.write('ok\n');
    }
    const [codigo] = await encerrado;
    assert.equal(codigo, 0, 'Falha no navegador isolado');
    assert.equal(tipos.size, 0);
    assert.equal(atualizou, reimplantar);
  } finally {
    filho.stdin.end();
  }
}

let iniciou = false;
try {
  prepararEnsaio();
  iniciou = true;
  subir('entrada', 'mailpit', 'db');
  const raiz = '/data/caddy/pki/authorities/local/root.crt';
  for (let tentativa = 1; tentativa <= 30; tentativa++) {
    const pronta = compose(
      'exec',
      '-T',
      'entrada',
      'sh',
      '-c',
      'test -s ' + raiz + ' && echo ok || true'
    );
    if (pronta.trim() === 'ok') break;
    await esperar(500);
  }
  compose('cp', 'entrada:' + raiz, join(pasta, 'ca', 'root.crt'));
  subir('--wait', '--wait-timeout', '200');
  conferirHttps();
  await cadastro();
  if (primeira) primeiroAcesso();
  if (process.env.TREINOPP_CAPTURAS) {
    mkdirSync(process.env.TREINOPP_CAPTURAS, { recursive: true });
    if (demo) {
      for (const arquivo of ['venda-390.png', 'entrada-390.png'])
        copyFileSync(
          join(pasta, 'amostras', arquivo),
          join(process.env.TREINOPP_CAPTURAS, arquivo),
          constants.COPYFILE_EXCL
        );
      for (const perfil of [
        'aluno',
        'treinador',
        'equipamentos',
        'modelos',
        'modelo',
        'editar-modelo',
        'atribuir',
        'selecionar',
        'aluno-treinos',
        'agente',
        'fontes',
        'previa',
        'treino',
        'editar-equipamento',
        'cardio',
        'loja-vazia',
        'produto',
        'estoque',
        'comissoes',
        'alunos',
        'agenda',
        'historico',
        'relatorios',
        'auditoria',
        'rede',
      ]) {
        for (const largura of [1440, 390]) {
          const arquivo = perfil + '-' + largura + '.png';
          copyFileSync(
            join(pasta, 'amostras', arquivo),
            join(process.env.TREINOPP_CAPTURAS, arquivo),
            constants.COPYFILE_EXCL
          );
        }
      }
    }
    for (const tipo of ['academia', 'personal']) {
      for (const tela of fechado ? ['entrar', 'fechado'] : ['entrar', 'cadastro']) {
        const nome = tela + '-' + tipo + '.png';
        copyFileSync(
          join(pasta, 'amostras', nome),
          join(process.env.TREINOPP_CAPTURAS, nome),
          constants.COPYFILE_EXCL
        );
      }
    }
  }
  console.log(
    fechado
      ? 'Piloto fechado verificado no painel e no Keycloak. Sem envio de e-mail.'
      : 'Cadastro, confirmação, liberação manual e acesso de academia e personal aprovados.'
  );
} finally {
  if (iniciou) compose('down', '--volumes', '--timeout', '12');
  rmSync(tmp, { recursive: true });
}
