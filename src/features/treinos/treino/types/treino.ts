// Interface para Treino (WorkoutInstance) baseada na coleção WorkoutInstances do Appwrite
export interface ITreino {
  Id: string;
  Title: string;
  TenantId: string;
  Plan: string;
  MemberProfileId?: string; // Relacionamento com Profiles (aluno)
  ImageUrl?: string;
  AssignedAt?: string; // Data de atribuição do treino
  TemplateId?: IWorkoutTemplate; // Relacionamento com WorkoutTemplates
  Exercises?: IInstanceExercise[]; // Exercícios do treino
}

// Interface para WorkoutTemplate baseada na coleção WorkoutTemplates do Appwrite
export interface IWorkoutTemplate {
  Id: string;
  Title: string;
  Description?: string;
  TenantId: string;
  CreatedBy?: string; // Relacionamento com Profiles (treinador)
  CreatedAt?: string;
  UpdatedAt?: string;
}

// Interface para TemplateExercise baseada na coleção TemplateExercises do Appwrite
export interface ITemplateExercise {
  Id: string;
  TemplateId?: string; // Relacionamento com WorkoutTemplates
  ExerciseId?: string; // Relacionamento com Exercises
  Series: number;
  Reps: number;
  LoadKg?: number;
  Rest?: number;
  Order: number;
}

// Interface para InstanceExercise baseada na coleção InstanceExercises do Appwrite
export interface IInstanceExercise {
  Id: string;
  InstanceId?: string; // Relacionamento com WorkoutInstances
  ExerciseId?: string; // Relacionamento com Exercises
  Exercise?: IExercise; // Dados do exercício
  Series: number;
  Reps: number;
  LoadKg?: number;
  Rest?: number;
  Order: number;
}

// Interface para Exercise baseada na coleção Exercises do Appwrite
export interface IExercise {
  Id: string;
  Name: string;
  TutorialUrl?: string;
  TenantId: string;
  EquipmentId?: string; // Relacionamento com Equipments
  Equipment?: IEquipment; // Dados do equipamento
}

// Interface para Equipment baseada na coleção Equipments do Appwrite
export interface IEquipment {
  Id: string;
  Name: string;
  Category?: string;
  MuscleGroup?: string;
  ImageUrl?: string;
  TenantId: string;
}

// Interface para WorkoutSet (legacy - mantida para compatibilidade)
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
}
