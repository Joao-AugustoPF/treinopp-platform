import { z } from 'zod';

export const EquipamentoSchema = z.object({
  Name: z.string().min(1, 'Nome é obrigatório'),
  Category: z.string().min(1, 'Categoria é obrigatória'),
  MuscleGroup: z.string().min(1, 'Grupo muscular é obrigatório'),
  ImageUrl: z.union([z.string(), z.instanceof(File)]).optional(),
});

export type EquipamentoSchemaType = z.infer<typeof EquipamentoSchema>;
