import type { Api } from 'src/lib/treinopp';

export type TipoEquipamento = NonNullable<Api['EquipamentoTreino']['tipo']>;
export type ImagemEquipamento = NonNullable<Api['EquipamentoTreino']['imagem']>;

export const tiposEquipamento = [
  'Anilha',
  'Banco',
  'Barra',
  'Barra fixa',
  'Barras paralelas',
  'Bastão',
  'Bicicleta',
  'Bola medicinal',
  'Bola suíça',
  'Cadeira',
  'Caixote',
  'Corda naval',
  'Disco deslizante',
  'Elástico',
  'Fitas de suspensão',
  'Halter',
  'Kettlebell',
  'Landmine',
  'Máquina',
  'Mochila',
  'Parede',
  'Polia',
  'Poste ou bastão de apoio',
  'Rack de agachamento',
  'Rolo de punho',
  'Rolo miofascial',
  'Toalha',
  'Trenó',
] as const satisfies readonly TipoEquipamento[];
export const gruposMusculares = [
  'Adutores',
  'Antebraços',
  'Bíceps',
  'Core',
  'Costas',
  'Glúteos',
  'Lombar',
  'Ombros',
  'Panturrilhas',
  'Peitoral',
  'Pescoço',
  'Posteriores de coxa',
  'Quadríceps',
  'Tibial anterior',
  'Trapézio',
  'Tríceps',
] as const;

export const modelosEquipamento = [
  { tipo: 'Halter', nome: 'Halteres', imagem: 'halter' },
  { tipo: 'Banco', nome: 'Banco regulável', imagem: 'banco' },
  { tipo: 'Barra', nome: 'Barra olímpica', imagem: 'barra' },
  { tipo: 'Kettlebell', nome: 'Kettlebell', imagem: 'kettlebell' },
  { tipo: 'Anilha', nome: 'Anilhas', imagem: 'anilha' },
  { tipo: 'Bola suíça', nome: 'Bola suíça', imagem: 'bola' },
] as const satisfies readonly Api['NovoEquipamentoTreino'][];

// A posição de cada item corresponde à sua célula na imagem de três colunas.
export const movimentosIlustrados = ['106', '94', '114', '130', '88', '545'];
export const destaques = movimentosIlustrados.join(',');

export function nomeTipo(tipo: string) {
  return tipo === 'Halter' ? 'Halteres' : tipo === 'Anilha' ? 'Anilhas' : tipo;
}

export function imagemPadrao(tipo?: string) {
  return modelosEquipamento.find((modelo) => modelo.tipo === tipo)?.imagem;
}
