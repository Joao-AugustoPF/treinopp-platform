import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import timezone from 'dayjs/plugin/timezone.js';

dayjs.extend(utc);
dayjs.extend(timezone);

// O navegador pode estar em outra região. O formulário sempre mostra a hora da academia.
export function horarioLocal(instante: string | Date, fuso: string): string {
  const data = dayjs(instante);
  if (
    !data.isValid() ||
    !fuso ||
    (typeof instante === 'string' && !/(Z|[+-]\d{2}:\d{2})$/i.test(instante))
  ) {
    throw new Error('Informe um instante com fuso horário.');
  }
  return data.tz(fuso).format('YYYY-MM-DDTHH:mm');
}

export function instanteDaAcademia(local: string, fuso: string): string {
  const mensagem = 'Confira a data e a hora na academia.';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) || !fuso) throw new Error(mensagem);
  const data = dayjs.tz(local, fuso);
  if (!data.isValid() || data.format('YYYY-MM-DDTHH:mm') !== local) throw new Error(mensagem);
  return data.toISOString();
}
