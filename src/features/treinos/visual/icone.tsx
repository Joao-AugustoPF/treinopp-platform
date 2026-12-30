import { Iconify } from 'src/components/iconify';

const icones = {
  modelos: 'solar:layers-linear',
  alunos: 'solar:users-group-rounded-linear',
  exercicios: 'solar:dumbbell-large-linear',
  equipamentos: 'solar:dumbbell-small-linear',
  editar: 'solar:pen-2-linear',
  adicionar: 'solar:add-linear',
  fechar: 'solar:close-linear',
  busca: 'solar:magnifier-linear',
  abrir: 'solar:alt-arrow-down-linear',
  avancar: 'solar:alt-arrow-right-linear',
  voltar: 'solar:alt-arrow-left-linear',
  seta: 'solar:arrow-right-linear',
  ordem: 'solar:sort-vertical-linear',
  grade: 'solar:widget-linear',
  lista: 'solar:list-linear',
  arquivar: 'solar:archive-down-linear',
  imagem: 'solar:gallery-edit-linear',
  movimento: 'solar:running-linear',
  video: 'solar:play-circle-linear',
};

export function IconeTreino({ nome, width = 18 }: { nome: keyof typeof icones; width?: number }) {
  return <Iconify aria-hidden icon={icones[nome]} width={width} />;
}
