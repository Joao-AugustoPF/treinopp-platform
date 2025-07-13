import { z } from 'zod';

// Enums baseados na estrutura do Appwrite
export enum TipoTreino {
  FORCA = 'Força',
  CARDIO = 'Cardio',
  FLEXIBILIDADE = 'Flexibilidade',
  HIIT = 'HIIT',
}

// Re-export dos tipos atualizados
export * from './treino';
export * from './treino-filters';

// Interface para filtros da tabela - definida em use-treino-filters.ts

// Schemas de validação para criação
export const ExerciseCreateSchema = z.object({
  Name: z.string().min(1, 'Nome é obrigatório'),
  TutorialUrl: z.string().url('URL inválida').optional(),
  TenantId: z.string().min(1, 'Tenant ID é obrigatório'),
  EquipmentId: z.string().optional(),
});

export const WorkoutSetCreateSchema = z.object({
  ExerciseId: z.string().min(1, 'Exercício é obrigatório'),
  Order: z.number().min(0, 'Ordem deve ser maior ou igual a 0'),
  Series: z.number().min(1, 'Séries deve ser maior que 0'),
  Reps: z.number().min(1, 'Repetições deve ser maior que 0'),
  LoadKg: z.number().min(0, 'Peso deve ser maior ou igual a 0').optional(),
  Rest: z.number().min(0, 'Descanso deve ser maior ou igual a 0'),
});

export const TreinoCreateSchema = z.object({
  Title: z.string().min(1, 'Título é obrigatório'),
  TenantId: z.string().min(1, 'Tenant ID é obrigatório'),
  Plan: z.string().min(1, 'Plano é obrigatório'),
  MemberProfileId: z.string().min(1, 'Aluno é obrigatório'),
  Sets: z.array(WorkoutSetCreateSchema).min(1, 'Pelo menos um exercício é obrigatório'),
});

export type ExerciseCreateSchemaType = z.infer<typeof ExerciseCreateSchema>;
export type WorkoutSetCreateSchemaType = z.infer<typeof WorkoutSetCreateSchema>;
export type TreinoCreateSchemaType = z.infer<typeof TreinoCreateSchema>;
