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
  imagem: Api['NovoEquipamentoTreino']['imagem']
): Api['NovoEquipamentoTreino'] {
  const limpo = nome.trim();
  if (!limpo || limpo.length > 160) throw new Error('Informe um nome de até 160 caracteres.');
  return { nome: limpo, ...(tipo ? { tipo } : {}), ...(imagem ? { imagem } : {}) };
}
