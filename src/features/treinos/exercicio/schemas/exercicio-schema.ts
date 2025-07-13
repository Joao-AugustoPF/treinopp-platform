import { z } from 'zod';

export const ExerciseSchema = z.object({
  Name: z.string().min(1, 'Nome é obrigatório'),
  TutorialUrl: z.string().optional(),
  EquipmentId: z.string().min(1, 'Equipamento é obrigatório'),
  VideoFile: z.any().optional(), // File ou null
});

export type ExerciseSchemaType = z.infer<typeof ExerciseSchema>;
