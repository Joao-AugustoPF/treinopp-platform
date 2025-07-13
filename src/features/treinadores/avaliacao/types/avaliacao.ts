export enum StatusAvaliacao {
  AGENDADA = 'booked',
  CANCELADA = 'cancelled',
  REALIZADA = 'attended',
}

export interface IPerfil {
  UserId: string;
  Nome: string;
  AvatarUrl?: string;
  Email: string;
  Role: string;
  Telefone?: string;
  TenantId: string[];
  Status: string;
  Id: string;
}

export interface ISlotAvaliacao {
  Id: string;
  TenantId: string;
  DataInicio: string;
  DataFim: string;
  Local: string;
  PerfilTreinadorId: IPerfil;
  CreatedAt: string;
  CreatedBy: string;
  UpdatedAt: string;
  UpdatedBy: string;
  IsDeleted: boolean;
}

export interface IAvaliacao {
  Id: string;
  Status: StatusAvaliacao;
  DataCheckIn?: string;
  TenantId: string;
  PerfilMembroId: IPerfil;
  SlotAvaliacaoId: ISlotAvaliacao;
  Observacoes: string;
  Objetivos: string[];
  Restricoes: string[];
  HistoricoMedico: string;
  // Anamnese fields
  fitnessObjective?: string;
  physicalActivityHours?: number;
  sleepHours?: number;
  sleepQuality?: string;
  workHours?: number;
  professionalActivity?: string;
  fitnessLevel?: 'baixo' | 'medio' | 'alto';
  eatingHabits?: string;
  alcoholConsumption?: boolean;
  backPain?: boolean;
  restingHeartRate?: number;
  restingBloodPressure?: string;
  pressureChange?: boolean;
  anemia?: boolean;
  respiratoryCrisis?: boolean;
  highCholesterol?: boolean;
  depression?: boolean;
  irregularSleep?: boolean;
  diabetes?: boolean;
  gastritis?: boolean;
  insomnia?: boolean;
  shoulderNeckTension?: boolean;
  thyroid?: boolean;
  constantDizziness?: boolean;
  varicoseVeins?: boolean;
  tachycardia?: boolean;
  degenerativeDisease?: boolean;
  heartDisease?: boolean;
  otherDiseases?: string;
  medicationUse?: boolean;
  medicationDuration?: string;
  surgeryHistory?: boolean;
  surgeryDuration?: string;
  parqQuestion1?: boolean;
  parqQuestion2?: boolean;
  parqQuestion3?: boolean;
  parqQuestion4?: boolean;
  parqQuestion5?: boolean;
  parqQuestion6?: boolean;
  parqQuestion7?: boolean;
  CreatedAt: string;
  CreatedBy: string;
  UpdatedAt: string;
  UpdatedBy: string;
  TreinadorId?: string;
  IsDeleted: boolean;
}

export interface IAvaliacaoTableFilters {
  search?: string;
  status?: StatusAvaliacao;
  dataInicio?: string;
  dataFim?: string;
  tenantId?: string;
  treinadorId?: string;
}

export type AvaliacaoCreateSchemaType = Omit<
  IAvaliacao,
  'Id' | 'CreatedAt' | 'CreatedBy' | 'UpdatedAt' | 'UpdatedBy' | 'IsDeleted'
>;

export type AvaliacaoUpdateSchemaType = Partial<AvaliacaoCreateSchemaType> & {
  Id: string;
};

export type SlotAvaliacaoCreateSchemaType = Omit<
  ISlotAvaliacao,
  'Id' | 'CreatedAt' | 'CreatedBy' | 'UpdatedAt' | 'UpdatedBy' | 'IsDeleted'
>;

export type SlotAvaliacaoUpdateSchemaType = Partial<SlotAvaliacaoCreateSchemaType> & {
  Id: string;
};

export const transformAvaliacao = (data: any): IAvaliacao => ({
  Id: data.$id,
  Status: data.status as StatusAvaliacao,
  DataCheckIn: data.checkInAt,
  TenantId: data.tenantId,
  Observacoes: data.notes,
  Objetivos: data.objectives,
  Restricoes: data.restrictions,
  HistoricoMedico: data.medicalHistory,
  // Anamnese fields
  fitnessObjective: data.fitnessObjective,
  physicalActivityHours: data.physicalActivityHours,
  sleepHours: data.sleepHours,
  sleepQuality: data.sleepQuality,
  workHours: data.workHours,
  professionalActivity: data.professionalActivity,
  fitnessLevel: data.fitnessLevel,
  eatingHabits: data.eatingHabits,
  alcoholConsumption: data.alcoholConsumption,
  backPain: data.backPain,
  restingHeartRate: data.restingHeartRate,
  restingBloodPressure: data.restingBloodPressure,
  pressureChange: data.pressureChange,
  anemia: data.anemia,
  respiratoryCrisis: data.respiratoryCrisis,
  highCholesterol: data.highCholesterol,
  depression: data.depression,
  irregularSleep: data.irregularSleep,
  diabetes: data.diabetes,
  gastritis: data.gastritis,
  insomnia: data.insomnia,
  shoulderNeckTension: data.shoulderNeckTension,
  thyroid: data.thyroid,
  constantDizziness: data.constantDizziness,
  varicoseVeins: data.varicoseVeins,
  tachycardia: data.tachycardia,
  degenerativeDisease: data.degenerativeDisease,
  heartDisease: data.heartDisease,
  otherDiseases: data.otherDiseases,
  medicationUse: data.medicationUse,
  medicationDuration: data.medicationDuration,
  surgeryHistory: data.surgeryHistory,
  surgeryDuration: data.surgeryDuration,
  parqQuestion1: data.parqQuestion1,
  parqQuestion2: data.parqQuestion2,
  parqQuestion3: data.parqQuestion3,
  parqQuestion4: data.parqQuestion4,
  parqQuestion5: data.parqQuestion5,
  parqQuestion6: data.parqQuestion6,
  parqQuestion7: data.parqQuestion7,
  PerfilMembroId: {
    Id: data.memberProfileId.$id,
    UserId: data.memberProfileId.userId,
    Nome: data.memberProfileId.name,
    AvatarUrl: data.memberProfileId.avatarUrl,
    Email: data.memberProfileId.email,
    Role: data.memberProfileId.role,
    Telefone: data.memberProfileId.phoneNumber,
    TenantId: data.memberProfileId.tenantId as string[],
    Status: data.memberProfileId.status,
  },

  SlotAvaliacaoId: {
    Id: data.evaluationSlots.$id,
    TenantId: data.evaluationSlots.tenantId,
    DataInicio: data.evaluationSlots.start,
    DataFim: data.evaluationSlots.end,
    Local: data.evaluationSlots.location,
    PerfilTreinadorId: {
      Id: data.evaluationSlots.trainerProfileId.$id,
      UserId: data.evaluationSlots.trainerProfileId.userId,
      Nome: data.evaluationSlots.trainerProfileId.name,
      AvatarUrl: data.evaluationSlots.trainerProfileId.avatarUrl,
      Email: data.evaluationSlots.trainerProfileId.email,
      Role: data.evaluationSlots.trainerProfileId.role,
      Telefone: data.evaluationSlots.trainerProfileId.phoneNumber,
      TenantId: data.evaluationSlots.trainerProfileId.tenantId as string[],
      Status: data.evaluationSlots.trainerProfileId.status,
    },
    CreatedAt: data.evaluationSlots.$createdAt,
    CreatedBy: '',
    UpdatedAt: data.evaluationSlots.$updatedAt,
    UpdatedBy: '',
    IsDeleted: false,
  },
  CreatedAt: data.$createdAt,
  CreatedBy: '',
  UpdatedAt: data.$updatedAt,
  UpdatedBy: '',
  IsDeleted: false,
});
