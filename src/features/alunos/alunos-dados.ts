import { z } from 'zod';

import type { Api } from '../../lib/treinopp';
import type { IAluno, Status } from './types/aluno';

const idApi = z.number().int().positive().safe();
const enderecoApi = z.object({
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().optional(),
  cep: z.string().optional(),
});
const alunoApi = z.object({
  id: idApi,
  nome: z.string().min(1),
  email: z.string().email(),
  telefone: z.string().min(1),
  dataNascimento: z.string().date(),
  cpf: z.string().optional(),
  endereco: enderecoApi.optional(),
  treinadorId: idApi.optional(),
  fotoId: idApi.optional(),
  status: z.enum(['ativo', 'inativo', 'pendente', 'bloqueado']),
  maxReservas: z.number().int().min(0).max(2147483647),
  criadoEm: z.string().datetime({ offset: true }),
  atualizadoEm: z.string().datetime({ offset: true }),
});

export const statusApi = {
  ACTIVE: 'ativo',
  INACTIVE: 'inativo',
  PENDING: 'pendente',
  BLOCKED: 'bloqueado',
} as const;

export function statusPainel(status: Api['Aluno']['status']): Status {
  const valores = {
    ativo: 'ACTIVE',
    inativo: 'INACTIVE',
    pendente: 'PENDING',
    bloqueado: 'BLOCKED',
  } as const;
  return valores[status] as Status;
}

export function paraPainel(dados: unknown): IAluno {
  const resultado = alunoApi.safeParse(dados);
  if (!resultado.success) throw new Error('A API retornou dados de aluno inválidos.');
  const a: Api['Aluno'] = resultado.data;
  const e = a.endereco;
  return {
    Id: String(a.id),
    Nome: a.nome,
    Email: a.email,
    Telefone: a.telefone,
    DataNascimento: a.dataNascimento,
    CPF: a.cpf ?? '',
    Endereco: {
      Logradouro: e?.logradouro ?? '',
      Numero: e?.numero ?? '',
      Complemento: e?.complemento ?? '',
      Bairro: e?.bairro ?? '',
      Cidade: e?.cidade ?? '',
      Estado: e?.estado ?? '',
      CEP: e?.cep ?? '',
    },
    Status: statusPainel(a.status),
    MaxBookings: a.maxReservas,
    TreinadorId: a.treinadorId ? String(a.treinadorId) : undefined,
    FotoId: resultado.data.fotoId,
    CreatedAt: a.criadoEm,
    UpdatedAt: a.atualizadoEm,
  };
}

export function paginaAlunos(dados: unknown) {
  const resultado = z
    .object({ items: z.array(z.unknown()), total: z.number().int().min(0).safe() })
    .safeParse(dados);
  if (!resultado.success) throw new Error('A API retornou uma página de alunos inválida.');
  return { items: resultado.data.items.map(paraPainel), total: resultado.data.total };
}

export const ordensAluno = [
  { campo: 'Nome', api: 'nome', label: 'Nome' },
  { campo: 'Telefone', api: 'telefone', label: 'Telefone' },
  { campo: 'Status', api: 'status', label: 'Status' },
  { campo: 'MaxBookings', api: 'maxReservas', label: 'Reservas' },
  { campo: 'CreatedAt', api: 'criadoEm', label: 'Data de cadastro' },
] as const;

export function consultaAlunos(
  page: number,
  size: number,
  busca: string,
  status: string,
  sort = 'Nome',
  direction: 'asc' | 'desc' = 'asc',
  treinadorId?: number
) {
  if (
    !Number.isSafeInteger(page) ||
    page < 0 ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > 100
  )
    throw new Error('Paginação inválida.');
  const params = new URLSearchParams({ page: String(Math.max(0, page)), pageSize: String(size) });
  const ordem = ordensAluno.find((opcao) => opcao.campo === sort);
  if (!ordem || (direction !== 'asc' && direction !== 'desc'))
    throw new Error('Ordenação inválida.');
  params.set('orderBy', ordem.api);
  params.set('direction', direction);
  if (treinadorId !== undefined) {
    if (!Number.isSafeInteger(treinadorId) || treinadorId < 1)
      throw new Error('Treinador inválido.');
    params.set('treinadorId', String(treinadorId));
  }
  if (busca.trim()) params.set('q', busca.trim());
  if (status) {
    const valor = Object.keys(statusApi).find((item) => item === status) as
      keyof typeof statusApi | undefined;
    if (!valor) throw new Error('Status inválido.');
    params.set('status', statusApi[valor]);
  }
  return params.toString();
}

export type FormAluno = {
  nome: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  cpf: string;
  endereco: {
    logradouro: string;
    numero: string;
    complemento: string;
    bairro: string;
    cidade: string;
    estado: string;
    cep: string;
  };
  treinadorId: string;
  status: Status;
  maxReservas: number;
};

export function formularioAluno(a?: IAluno | null): FormAluno {
  return {
    nome: a?.Nome ?? '',
    email: a?.Email ?? '',
    telefone: a?.Telefone ?? '',
    dataNascimento: a?.DataNascimento?.slice(0, 10) ?? '',
    cpf: a?.CPF ?? '',
    endereco: {
      logradouro: a?.Endereco.Logradouro ?? '',
      numero: a?.Endereco.Numero ?? '',
      complemento: a?.Endereco.Complemento ?? '',
      bairro: a?.Endereco.Bairro ?? '',
      cidade: a?.Endereco.Cidade ?? '',
      estado: a?.Endereco.Estado ?? '',
      cep: a?.Endereco.CEP ?? '',
    },
    treinadorId: a?.TreinadorId ?? '',
    status: a?.Status ?? ('PENDING' as Status),
    maxReservas: a?.MaxBookings ?? 0,
  };
}

export function paraApi(f: FormAluno, fotoId?: number | null): Api['NovoAluno'] {
  if (
    !Object.hasOwn(statusApi, f.status) ||
    (f.treinadorId &&
      (!/^[1-9]\d*$/.test(f.treinadorId) || !Number.isSafeInteger(Number(f.treinadorId)))) ||
    !Number.isSafeInteger(f.maxReservas) ||
    f.maxReservas < 0 ||
    f.maxReservas > 2147483647 ||
    (fotoId !== undefined && fotoId !== null && (!Number.isSafeInteger(fotoId) || fotoId < 1))
  )
    throw new Error('Dados do aluno inválidos.');
  const endereco = Object.fromEntries(
    Object.entries(f.endereco)
      .filter(([, v]) => v.trim())
      .map(([k, v]) => [k, v.trim()])
  );
  return {
    nome: f.nome.trim(),
    email: f.email.trim(),
    telefone: f.telefone.trim(),
    dataNascimento: f.dataNascimento,
    ...(f.cpf.trim() ? { cpf: f.cpf.trim() } : {}),
    ...(Object.keys(endereco).length ? { endereco } : {}),
    ...(f.treinadorId ? { treinadorId: Number(f.treinadorId) } : {}),
    ...(fotoId !== undefined ? { fotoId } : {}),
    status: statusApi[f.status],
    maxReservas: f.maxReservas,
  };
}

export function podeGerenciarAlunos(role: string | undefined): boolean {
  return role === 'OWNER' || role === 'SUPPORT';
}

export type ContagemAlunos = { escopo: string; total: number };

export function escopoContagemAlunos(
  conta: number,
  academia: number | string,
  papel: string,
  consulta: string
) {
  const filtros = new URLSearchParams(consulta);
  filtros.delete('page');
  return JSON.stringify([conta, String(academia), papel, filtros.toString()]);
}

export function contagemAlunos(
  escopo: string | null,
  total: number | undefined,
  anterior: ContagemAlunos | null
): ContagemAlunos | null {
  if (!escopo) return null;
  if (total !== undefined) return { escopo, total };
  return anterior?.escopo === escopo ? anterior : null;
}
