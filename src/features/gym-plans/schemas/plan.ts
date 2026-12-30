import { z } from 'zod';

export const PlanSchema = z.object({
  Nome: z.string().trim().min(1, 'Nome é obrigatório').max(160, 'Use até 160 caracteres no nome'),
  Valor: z
    .number({ invalid_type_error: 'Informe um preço válido' })
    .positive('Informe um preço positivo')
    .refine(
      (n) =>
        Number.isSafeInteger(Math.round(n * 100)) &&
        Math.abs(n * 100 - Math.round(n * 100)) < 0.000001,
      'Use até duas casas decimais'
    ),
  Duracao: z
    .number({ invalid_type_error: 'Informe a duração em meses' })
    .int('Use um número inteiro de meses')
    .min(1, 'A duração mínima é 1 mês')
    .max(1200, 'A duração máxima é 1.200 meses'),
  Condicoes: z.string().max(2000, 'Use até 2.000 caracteres nas condições'),
  Ativo: z.boolean(),
});

export type PlanSchemaType = z.infer<typeof PlanSchema>;
