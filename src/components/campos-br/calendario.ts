import type { Dayjs } from 'dayjs';

export function diaDaSemana(data: Dayjs) {
  return ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][data.day()];
}
