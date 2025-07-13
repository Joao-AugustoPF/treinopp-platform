// Enums baseados na estrutura do Appwrite
export enum TipoEquipamento {
  FORCA = 'Força',
  CARDIO = 'Cardio',
  FLEXIBILIDADE = 'Flexibilidade',
  HIIT = 'HIIT',
  RESISTENCIA = 'Resistência',
  MOBILIDADE = 'Mobilidade',
}

// Interface para Equipment baseada na coleção Equipments do Appwrite
export interface IEquipamento {
  Id: string;
  Name: string;
  Category?: string;
  MuscleGroup?: string;
  ImageUrl?: string;
  TenantId: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para Exercise baseada na coleção Exercises do Appwrite
export interface IExercise {
  Id: string;
  Name: string;
  TutorialUrl?: string;
  TenantId: string;
  EquipmentId: IEquipamento; // Relacionamento obrigatório com Equipments (ID do equipamento)
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para WorkoutTemplate baseada na coleção WorkoutTemplates do Appwrite
export interface IWorkoutTemplate {
  Id: string;
  Title: string;
  Description?: string;
  CreatedBy: string; // Relacionamento com Profiles (trainer)
  TenantId: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para TemplateExercise baseada na coleção TemplateExercises do Appwrite
export interface ITemplateExercise {
  Id: string;
  TemplateId: string; // Relacionamento com WorkoutTemplates
  ExerciseId: string; // Relacionamento com Exercises
  Series: number;
  Reps: number;
  LoadKg?: number;
  Rest?: number;
  Order: number;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para WorkoutInstance baseada na coleção WorkoutInstances do Appwrite
export interface IWorkoutInstance {
  Id: string;
  TemplateId: string; // Relacionamento com WorkoutTemplates
  MemberProfileId: string; // Relacionamento com Profiles (aluno)
  AssignedAt: string;
  TenantId: string;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para InstanceExercise baseada na coleção InstanceExercises do Appwrite
export interface IInstanceExercise {
  Id: string;
  InstanceId: string; // Relacionamento com WorkoutInstances
  ExerciseId: string; // Relacionamento com Exercises
  Series: number;
  Reps: number;
  LoadKg?: number;
  Rest?: number;
  Order: number;
  CreatedAt: string;
  UpdatedAt: string;
}

// Interface para filtros da tabela de equipamentos
export interface IEquipamentoTableFilters {
  search?: string;
  category?: string;
  muscleGroup?: string;
  tenantId?: string;
}

// Interface para filtros da tabela de templates de treino
export interface IWorkoutTemplateTableFilters {
  search?: string;
  createdBy?: string;
  tenantId?: string;
}

// Interface para filtros da tabela de instâncias de treino
export interface IWorkoutInstanceTableFilters {
  search?: string;
  templateId?: string;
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

// Schemas de criação e atualização para WorkoutTemplate
export type WorkoutTemplateCreateSchemaType = Omit<
  IWorkoutTemplate,
  'Id' | 'CreatedAt' | 'UpdatedAt'
>;

export type WorkoutTemplateUpdateSchemaType = Partial<WorkoutTemplateCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para TemplateExercise
export type TemplateExerciseCreateSchemaType = Omit<
  ITemplateExercise,
  'Id' | 'CreatedAt' | 'UpdatedAt'
>;

export type TemplateExerciseUpdateSchemaType = Partial<TemplateExerciseCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para WorkoutInstance
export type WorkoutInstanceCreateSchemaType = Omit<
  IWorkoutInstance,
  'Id' | 'CreatedAt' | 'UpdatedAt'
>;

export type WorkoutInstanceUpdateSchemaType = Partial<WorkoutInstanceCreateSchemaType> & {
  Id: string;
};

// Schemas de criação e atualização para InstanceExercise
export type InstanceExerciseCreateSchemaType = Omit<
  IInstanceExercise,
  'Id' | 'CreatedAt' | 'UpdatedAt'
>;

export type InstanceExerciseUpdateSchemaType = Partial<InstanceExerciseCreateSchemaType> & {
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
  TutorialUrl: data.tutorialUrl,
  TenantId: data.tenantId,
  EquipmentId: data.equipmentId?.$id || data.equipmentId || '',
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para WorkoutTemplate
export const transformWorkoutTemplate = (data: any): IWorkoutTemplate => ({
  Id: data.$id,
  Title: data.title,
  Description: data.description,
  CreatedBy: data.createdBy?.$id || data.createdBy,
  TenantId: data.tenantId,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para TemplateExercise
export const transformTemplateExercise = (data: any): ITemplateExercise => ({
  Id: data.$id,
  TemplateId: data.templateId?.$id || data.templateId,
  ExerciseId: data.exerciseId?.$id || data.exerciseId,
  Series: data.series,
  Reps: data.reps,
  LoadKg: data.loadKg,
  Rest: data.rest,
  Order: data.order,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para WorkoutInstance
export const transformWorkoutInstance = (data: any): IWorkoutInstance => ({
  Id: data.$id,
  TemplateId: data.templateId?.$id || data.templateId,
  MemberProfileId: data.memberProfileId?.$id || data.memberProfileId,
  AssignedAt: data.assignedAt,
  TenantId: data.tenantId,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});

// Função de transformação para InstanceExercise
export const transformInstanceExercise = (data: any): IInstanceExercise => ({
  Id: data.$id,
  InstanceId: data.instanceId?.$id || data.instanceId,
  ExerciseId: data.exerciseId?.$id || data.exerciseId,
  Series: data.series,
  Reps: data.reps,
  LoadKg: data.loadKg,
  Rest: data.rest,
  Order: data.order,
  CreatedAt: data.$createdAt,
  UpdatedAt: data.$updatedAt,
});
