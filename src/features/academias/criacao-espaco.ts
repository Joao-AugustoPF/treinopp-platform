import type { Api } from 'src/lib/treinopp';

export function criarEspaco(
  nome: string,
  fuso: string,
  tipo: 'academia' | 'personal',
  email: string
): Api['NovaAcademia'] {
  const body: Api['NovaAcademia'] = { nome: nome.trim(), fuso: fuso.trim(), tipo };
  if (!body.nome || body.nome.length > 120)
    throw new Error('Informe um nome de até 120 caracteres.');
  try {
    if (!body.fuso) throw new Error();
    new Intl.DateTimeFormat('pt-BR', { timeZone: body.fuso });
  } catch {
    throw new Error('Informe um fuso horário IANA válido.');
  }
  if (tipo === 'personal') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      throw new Error('Informe um e-mail profissional válido.');
    body.emailProfissional = email.trim();
  }
  return body;
}
