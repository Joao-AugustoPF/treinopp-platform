export const fusos = [
  { id: 'America/Sao_Paulo', cidade: 'São Paulo, Brasília, Rio de Janeiro' },
  { id: 'America/Manaus', cidade: 'Manaus' },
  { id: 'America/Belem', cidade: 'Belém' },
  { id: 'America/Fortaleza', cidade: 'Fortaleza' },
  { id: 'America/Recife', cidade: 'Recife' },
  { id: 'America/Cuiaba', cidade: 'Cuiabá' },
  { id: 'America/Boa_Vista', cidade: 'Boa Vista' },
  { id: 'America/Rio_Branco', cidade: 'Rio Branco, parte do Acre' },
  { id: 'America/Porto_Velho', cidade: 'Porto Velho' },
  { id: 'America/Noronha', cidade: 'Fernando de Noronha' },
  { id: 'America/Campo_Grande', cidade: 'Campo Grande' },
];

export function nomeFuso(id: string) {
  return fusos.find((fuso) => fuso.id === id)?.cidade ?? id;
}
