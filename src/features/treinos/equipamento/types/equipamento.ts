// Enums baseados na estrutura do Appwrite
export enum TipoEquipamento {
  FORCA = 'Força',
  CARDIO = 'Cardio',
  FLEXIBILIDADE = 'Flexibilidade',
  HIIT = 'HIIT',
}

// Interface para Equipment baseada na coleção Equipments do Appwrite
export interface IEquipamento {
  Id: string;
  Name: string;
  Category?: string;
  MuscleGroup?: string;
  ImageUrl?: string | File;
  TenantId: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para Exercise baseada na coleção Exercises do Appwrite
export interface IExercise {
  Id: string;
  Name: string;
  MuscleGroup?: string;
  TutorialUrl?: string;
  TenantId: string;
  EquipmentId?: string; // Relacionamento com Equipments
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para Workout baseada na coleção Workouts do Appwrite
export interface IWorkout {
  Id: string;
  Title: string;
  TenantId: string;
  Plan: string;
  MemberProfileId?: string; // Relacionamento com Profiles (aluno)
  ImageUrl?: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para WorkoutSet baseada na coleção WorkoutSets do Appwrite
export interface IWorkoutSet {
  Id: string;
  WorkoutId?: string; // Relacionamento com Workouts
  ExerciseId?: string; // Relacionamento com Exercises
  Order: number;
  Series: number;
  Reps: number;
  LoadKg?: number;
  Rest: number;
  ImageUrl?: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para filtros da tabela de exercícios
export interface IExerciseTableFilters {
  search?: string;
  muscleGroup?: string;
  equipmentId?: string;
  tenantId?: string;
}

// Interface para filtros da tabela de treinos
export interface IWorkoutTableFilters {
  search?: string;
  plan?: string;
  memberProfileId?: string;
  tenantId?: string;
}

// Schemas de criação e atualização para Equipamento
export type EquipamentoCreateSchemaType = Omit<IEquipamento, 'Id' | 'CreatedAt' | 'UpdatedAt'>;

export type EquipamentoUpdateSchemaType = Partial<EquipamentoCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para Exercise
export type ExerciseCreateSchemaType = Omit<IExercise, 'Id' | 'CreatedAt' | 'UpdatedAt'>;

export type ExerciseUpdateSchemaType = Partial<ExerciseCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para Workout
export type WorkoutCreateSchemaType = Omit<IWorkout, 'Id' | 'CreatedAt' | 'UpdatedAt'>;

export type WorkoutUpdateSchemaType = Partial<WorkoutCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para WorkoutSet
export type WorkoutSetCreateSchemaType = Omit<IWorkoutSet, 'Id' | 'CreatedAt' | 'UpdatedAt'>;

export type WorkoutSetUpdateSchemaType = Partial<WorkoutSetCreateSchemaType> & {
  Id: string;
};

// Função de transformação para Equipamento
export const transformEquipamento = (data: any): IEquipamento => ({
  Id: data.$id,
  Name: data.name,
  Category: data.category,
  MuscleGroup: data.muscleGroup,
  ImageUrl: data.imageUrl,
  TenantId: data.tenantId,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para Exercise
export const transformExercise = (data: any): IExercise => ({
  Id: data.$id,
  Name: data.name,
  MuscleGroup: data.muscleGroup,
  TutorialUrl: data.tutorialUrl,
  TenantId: data.tenantId,
  EquipmentId: data.equipmentId?.$id,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para Workout
export const transformWorkout = (data: any): IWorkout => ({
  Id: data.$id,
  Title: data.title,
  TenantId: data.tenantId,
  Plan: data.plan,
  MemberProfileId: data.memberProfileId?.$id,
  ImageUrl: data.imageUrl,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para WorkoutSet
export const transformWorkoutSet = (data: any): IWorkoutSet => ({
  Id: data.$id,
  WorkoutId: data.workoutId?.$id,
  ExerciseId: data.exerciseId?.$id,
  Order: data.order,
  Series: data.series,
  Reps: data.reps,
  LoadKg: data.loadKg,
  Rest: data.rest,
  ImageUrl: data.imageUrl,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});
