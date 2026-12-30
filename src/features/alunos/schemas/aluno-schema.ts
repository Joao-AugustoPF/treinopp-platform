import { z } from 'zod';

import type { Status } from '../types/aluno';

export function dataNascimentoValida(value: string, hoje: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value > hoje || value.startsWith('0000')) return false;
  const data = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === value;
}

const hoje = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};
export const criarAlunoSchema = (
  telefoneAnterior?: string,
  cepAnterior?: string,
  telefoneValido?: (valor: string) => boolean
) =>
  z.object({
    nome: z.string().trim().min(1, 'Informe o nome.').max(120),
    email: z.string().trim().email('E-mail inválido.').max(254),
    telefone: z
      .string()
      .trim()
      .min(1, 'Informe o telefone.')
      .max(40)
      .refine((v) => {
        if (v && v === telefoneAnterior) return true;
        return telefoneValido ? telefoneValido(v) : true;
      }, 'Informe um telefone válido com DDD.'),
    dataNascimento: z
      .string()
      .refine((v) => dataNascimentoValida(v, hoje()), 'Informe uma data de nascimento válida.'),
    cpf: z
      .string()
      .refine((v) => !v || /^(\d{11}|\d{3}\.\d{3}\.\d{3}-\d{2})$/.test(v), 'CPF inválido.'),
    endereco: z.object({
      logradouro: z.string().max(160),
      numero: z.string().max(20),
      complemento: z.string().max(120),
      bairro: z.string().max(100),
      cidade: z.string().max(100),
      estado: z.string().max(2),
      cep: z
        .string()
        .max(10)
        .refine(
          (v) => !v || v === cepAnterior || /^\d{5}-?\d{3}$/.test(v),
          'Informe um CEP completo.'
        ),
    }),
    treinadorId: z.string().refine((v) => !v || /^[1-9]\d*$/.test(v), 'Treinador inválido.'),
    status: z.custom<Status>(
      (value) =>
        typeof value === 'string' && ['ACTIVE', 'INACTIVE', 'PENDING', 'BLOCKED'].includes(value)
    ),
    maxReservas: z.number().int().min(0).max(2147483647),
  });
export const AlunoSchema = criarAlunoSchema();
export const AlunoSchemaWithLogging = AlunoSchema;
export type AlunoSchemaType = z.infer<typeof AlunoSchema>;
