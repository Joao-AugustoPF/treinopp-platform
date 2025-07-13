import { z } from 'zod';

// Schema para exercício individual no treino
export const WorkoutSetSchema = z.object({
  ExerciseId: z.string().min(1, 'Exercício é obrigatório'),
  Order: z.number().min(1, 'Ordem deve ser maior que 0'),
  Series: z.number().min(1, 'Séries deve ser maior que 0'),
  Reps: z.number().min(1, 'Repetições deve ser maior que 0'),
  LoadKg: z.number().min(0, 'Peso deve ser maior ou igual a 0').optional(),
  Rest: z.number().min(0, 'Descanso deve ser maior ou igual a 0').default(60),
});

// Schema principal para treino
export const TreinoSchema = z.object({
  Title: z.string().min(1, 'Título é obrigatório'),
  Plan: z.string().min(1, 'Plano é obrigatório'),
  MemberProfileId: z.string().min(1, 'Aluno é obrigatório'),
  Sets: z.array(WorkoutSetSchema).min(1, 'Pelo menos um exercício é obrigatório'),
});

export type TreinoSchemaType = z.infer<typeof TreinoSchema>;
export type WorkoutSetSchemaType = z.infer<typeof WorkoutSetSchema>;
