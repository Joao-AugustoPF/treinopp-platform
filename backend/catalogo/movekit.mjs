// Atualização explícita. Toda instalação usa somente o SQL já gerado.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const revisao = 'cbc2d87cd509eee820e0ea661379e3e7842cec09';
const pasta = process.argv[2];
const repositorio = 'movekit-dev/exercise-database';
const origem = `https://raw.githubusercontent.com/${repositorio}/${revisao}/data`;
const destino = new URL('../db/migrations/012_movekit.up.sql', import.meta.url);

async function ler(arquivo, esperado) {
  const dados = pasta
    ? await readFile(join(pasta, arquivo.split('/').at(-1)))
    : await baixar(arquivo);
  assert.equal(createHash('sha256').update(dados).digest('hex'), esperado, arquivo);
  return JSON.parse(dados.toString('utf8'));
}

async function baixar(arquivo) {
  const resposta = await fetch(`${origem}/${arquivo}`, { signal: AbortSignal.timeout(30000) });
  if (!resposta.ok) throw new Error(`${arquivo} indisponível (${resposta.status})`);
  return Buffer.from(await resposta.arrayBuffer());
}

const base = await ler('exercises.json', '6ca8dd6eca86a62918ca597efd2d754c903e5947dd71106a8242809e63c0f0c7');
const pt = await ler('i18n/pt-BR.json', '9dddfcc06ec1301e91fd92872cff46baf52105d474501eaa4ad5ad6ce97ef0b3');

// Os últimos 11 nomes ainda não fazem parte da tradução de origem.
const nomes = {
  'ankle-eversion': 'Eversão de tornozelo com elástico',
  'band-d2-flexion': 'Flexão diagonal D2 com elástico',
  'cable-straight-bar-reverse-curl': 'Rosca inversa com barra reta no cabo',
  'horizontal-calf-extension-machine': 'Extensão de panturrilhas na máquina horizontal',
  'machine-seated-lateral-raise': 'Elevação lateral sentada na máquina com apoio nos braços',
  'medicine-ball-slam': 'Arremesso de medicine ball ao chão',
  'seated-machine-lateral-raise-elbow-pads': 'Elevação lateral sentada na máquina com apoio nos cotovelos',
  'shoulder-width-neutral-grip-bar-lat-pulldown': 'Puxada alta com pegada neutra na largura dos ombros',
  'single-arm-reverse-pec-deck': 'Crucifixo inverso unilateral na máquina',
  teaser: 'Teaser de pilates',
  'thread-the-needle': 'Rotação torácica passando a linha na agulha',
};

function traduzir(valores, tabela) {
  return valores.map((valor) => {
    assert.ok(tabela[valor], valor);
    return tabela[valor];
  });
}

function converter(item) {
  const local = pt.exercises[item.slug];
  const nome = local?.name ?? nomes[item.slug];
  assert.ok(nome && nome.length <= 160 && pt.difficulties[item.difficulty], item.slug);
  const principais = traduzir(item.primaryMuscles, pt.muscles);
  const equipamentos = traduzir(item.equipment, pt.equipment);
  const descricao = local?.description ?? `Grupos principais · ${principais.join(', ')}. Equipamento · ${equipamentos.join(', ')}.`;
  const ficha = {
    id: item.id,
    slug: item.slug,
    original: item.name,
    aliases: [...new Set([...(local?.aliases ?? []), ...item.aliases])],
    principais,
    secundarios: traduzir(item.secondaryMuscles, pt.muscles),
    equipamentos,
    movimentos: traduzir(item.movementPattern, pt.movementPatterns),
    dificuldade: pt.difficulties[item.difficulty],
  };
  const busca = [item.name, ...ficha.aliases, ...principais, ...equipamentos, ...ficha.movimentos].join(' ');
  return { nome, descricao, ficha, busca };
}

const dados = base.exercises.map(converter);
assert.equal(base.license.name, 'CC BY 4.0');
assert.equal(pt.license, base.license.name);
assert.equal(dados.length, 708);
for (const chave of [(x) => x.ficha.id, (x) => x.ficha.slug, (x) => x.nome.trim().toLowerCase()]) {
  assert.equal(new Set(dados.map(chave)).size, dados.length);
}
const linhas = dados.map((x) => JSON.stringify(x)).join(',\n');
assert.doesNotMatch(linhas, /\$movekit\$|https?:|previews\.movekit/i);

const sql = `BEGIN;

-- Dados de MoveKit (https://movekit.com), CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).
-- https://github.com/${repositorio}/tree/${revisao}
-- Adaptados para pt-BR, sem mídia. Gerado por catalogo/movekit.mjs.
CREATE TABLE catalogo_movekit (
    id text PRIMARY KEY,
    nome text NOT NULL UNIQUE,
    descricao text NOT NULL,
    ficha jsonb NOT NULL CHECK (ficha->>'id'=id),
    busca text NOT NULL
);

INSERT INTO catalogo_movekit (id, nome, descricao, ficha, busca)
SELECT ficha->>'id', nome, descricao, ficha, busca
FROM jsonb_to_recordset($movekit$[
${linhas}
]$movekit$::jsonb) AS x(nome text, descricao text, ficha jsonb, busca text);

ALTER TABLE exercicios
    ADD COLUMN movekit_id text REFERENCES catalogo_movekit(id),
    ADD UNIQUE (academia_id, movekit_id);

CREATE FUNCTION instalar_exercicios(academia bigint) RETURNS void LANGUAGE sql AS $instalar$
    INSERT INTO exercicios (academia_id,nome,descricao,movekit_id)
    SELECT academia,nome,descricao,id FROM catalogo_movekit ORDER BY id
    ON CONFLICT DO NOTHING;
$instalar$;

SELECT instalar_exercicios(id) FROM academias;

COMMIT;
`;
await writeFile(destino, sql);
console.log(`${dados.length} exercícios com nomes em português. Fonte ${revisao}.`);
