import type { Api } from 'src/lib/treinopp';

const grupos: Record<string, readonly string[]> = {
  'Pesos livres': ['Halter', 'Barra', 'Anilha', 'Kettlebell', 'Landmine'],
  Bancos: ['Banco', 'Cadeira', 'Caixote'],
  'Máquinas e polias': ['Máquina', 'Polia', 'Bicicleta', 'Trenó'],
  Estruturas: [
    'Barra fixa',
    'Barras paralelas',
    'Rack de agachamento',
    'Parede',
    'Poste ou bastão de apoio',
  ],
  Acessórios: [
    'Bastão',
    'Bola medicinal',
    'Bola suíça',
    'Corda naval',
    'Disco deslizante',
    'Elástico',
    'Fitas de suspensão',
    'Mochila',
    'Rolo de punho',
    'Rolo miofascial',
    'Toalha',
  ],
};

export const categorias = Object.keys(grupos);

export function categoriaEquipamento(tipo?: string) {
  if (!tipo) return 'Sem tipo';
  return Object.entries(grupos).find(([, tipos]) => tipos.includes(tipo))?.[0] ?? 'Outros';
}

export function tiposCategoria(categoria: string) {
  return [...(grupos[categoria] ?? [])];
}

export function paginaValida(pagina: number, tamanho: number, total: number) {
  return Math.max(0, Math.min(pagina, Math.ceil(total / tamanho) - 1));
}

export function consultaEquipamentos(
  page: number,
  size: number,
  busca: string,
  categoria: string,
  ordem: 'nome' | 'exercicios'
) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(size), ordem });
  if (busca.trim()) params.set('q', busca.trim());
  const tipos = tiposCategoria(categoria);
  if (tipos.length) params.set('tipos', tipos.join(','));
  return params.toString();
}

export function dadosEquipamento(
  nome: string,
  tipo: Api['NovoEquipamentoTreino']['tipo'],
  imagem: Api['NovoEquipamentoTreino']['imagem'],
  modelo?: string
): Api['NovoEquipamentoTreino'] {
  const limpo = nome.trim();
  if (!limpo || limpo.length > 160) throw new Error('Informe um nome de até 160 caracteres.');
  return {
    nome: limpo,
    ...(modelo ? { modelo } : {}),
    ...(tipo ? { tipo } : {}),
    ...(imagem ? { imagem } : {}),
  };
}

export type Modelo = Api['ModeloEquipamento'];
export type Equipamento = Api['EquipamentoTreino'];

export function normalizarBusca(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function corresponde(termo: string, nome: string, modelo?: Modelo) {
  const alvo = normalizarBusca([nome, modelo?.nome, ...(modelo?.apelidos ?? [])].join(' '));
  return normalizarBusca(termo)
    .split(' ')
    .every((palavra) => alvo.includes(palavra));
}

export function alternarModelos(
  antes: readonly string[],
  modelos: readonly Modelo[],
  marcado: boolean
) {
  const atual = new Set(antes);
  for (const m of modelos) {
    if (m.estado !== 'disponivel') continue;
    if (marcado) atual.add(m.modelo);
    else atual.delete(m.modelo);
  }
  return Array.from(atual);
}

export function filtroEquipamento(item: Pick<Equipamento, 'tipo' | 'modelo'>) {
  return item.modelo ? 'modelo:' + item.modelo : (item.tipo ?? '');
}
