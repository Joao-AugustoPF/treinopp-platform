import { z } from 'zod';
import { useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useFieldArray } from 'react-hook-form';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Divider from '@mui/material/Divider';
import MenuItem from '@mui/material/MenuItem';
import CardHeader from '@mui/material/CardHeader';
import Typography from '@mui/material/Typography';
import LoadingButton from '@mui/lab/LoadingButton';

import { Form, Field } from 'src/components/hook-form';

import { StatusAvaliacao } from '../types';
import { useUpdateAvaliacao } from '../hooks/use-update-avaliacao';

import type { IAvaliacao, AvaliacaoCreateSchemaType } from '../types';
import { toast } from 'src/components/snackbar';

const statusTranslation: Record<StatusAvaliacao, string> = {
  [StatusAvaliacao.AGENDADA]: 'Agendada',
  [StatusAvaliacao.CANCELADA]: 'Cancelada',
  [StatusAvaliacao.REALIZADA]: 'Realizada',
};

const AvaliacaoSchema = z.object({
  Status: z.nativeEnum(StatusAvaliacao),
  DataCheckIn: z.string().optional(),
  TenantId: z.string(),
  PerfilMembroId: z.object({
    Id: z.string(),
    UserId: z.string(),
    Nome: z.string(),
    Email: z.string(),
    Role: z.string(),
    TenantId: z.array(z.string()),
    Status: z.string(),
  }),
  SlotAvaliacaoId: z.object({
    Id: z.string(),
    TenantId: z.string(),
    DataInicio: z.string(),
    DataFim: z.string(),
    Local: z.string(),
    PerfilTreinadorId: z.object({
      Id: z.string(),
      UserId: z.string(),
      Nome: z.string(),
      Email: z.string(),
      Role: z.string(),
      TenantId: z.array(z.string()),
      Status: z.string(),
    }),
  }),
  Observacoes: z.string().optional(),
  Objetivos: z.array(z.string()).optional(),
  Restricoes: z.array(z.string()).optional(),
  HistoricoMedico: z.string().optional(),
  // Anamnese fields
  fitnessObjective: z.string().optional(),
  physicalActivityHours: z.number().optional(),
  sleepHours: z.number().optional(),
  sleepQuality: z.string().optional(),
  workHours: z.number().optional(),
  professionalActivity: z.string().optional(),
  fitnessLevel: z.enum(['baixo', 'medio', 'alto']).optional(),
  eatingHabits: z.string().optional(),
  alcoholConsumption: z.boolean().optional(),
  backPain: z.boolean().optional(),
  restingHeartRate: z.number().optional(),
  restingBloodPressure: z.string().optional(),
  pressureChange: z.boolean().optional(),
  anemia: z.boolean().optional(),
  respiratoryCrisis: z.boolean().optional(),
  highCholesterol: z.boolean().optional(),
  depression: z.boolean().optional(),
  irregularSleep: z.boolean().optional(),
  diabetes: z.boolean().optional(),
  gastritis: z.boolean().optional(),
  insomnia: z.boolean().optional(),
  shoulderNeckTension: z.boolean().optional(),
  thyroid: z.boolean().optional(),
  constantDizziness: z.boolean().optional(),
  varicoseVeins: z.boolean().optional(),
  tachycardia: z.boolean().optional(),
  degenerativeDisease: z.boolean().optional(),
  heartDisease: z.boolean().optional(),
  otherDiseases: z.string().optional(),
  medicationUse: z.boolean().optional(),
  medicationDuration: z.string().optional(),
  surgeryHistory: z.boolean().optional(),
  surgeryDuration: z.string().optional(),
  parqQuestion1: z.boolean().optional(),
  parqQuestion2: z.boolean().optional(),
  parqQuestion3: z.boolean().optional(),
  parqQuestion4: z.boolean().optional(),
  parqQuestion5: z.boolean().optional(),
  parqQuestion6: z.boolean().optional(),
  parqQuestion7: z.boolean().optional(),
  Medidas: z
    .object({
      weight: z.number().optional(),
      body_fat_pct: z.number().optional(),
      lean_mass_pct: z.number().optional(),
      bmi: z.number().optional(),
      muscle_mass: z.number().optional(),
      bone_mass: z.number().optional(),
      body_water_pct: z.number().optional(),
      bmr: z.number().optional(),
      metabolic_age: z.number().optional(),
      visceral_fat: z.number().optional(),
      waist_circ: z.number().optional(),
      hip_circ: z.number().optional(),
      wh_ratio: z.number().optional(),
      chest_circ: z.number().optional(),
      arm_circ: z.number().optional(),
      thigh_circ: z.number().optional(),
      calf_circ: z.number().optional(),
      rest_hr: z.number().optional(),
      bp_systolic: z.number().optional(),
      bp_diastolic: z.number().optional(),
      vo2max: z.number().optional(),
      height: z.number().optional(),
      body_temp: z.number().optional(),
    })
    .optional(),
});

type AvaliacaoFormValues = z.infer<typeof AvaliacaoSchema>;

type Props = {
  currentAvaliacao: IAvaliacao;
  metrics: Record<string, number>;
  treinadorId: string;
  onSuccess?: () => void;
};

const calculateBMI = (weight: number, height: number) => {
  // height in cm to m
  const heightInMeters = height / 100;
  return weight / (heightInMeters * heightInMeters);
};

const calculateWHRatio = (waist: number, hip: number) => waist / hip;

const adaptApiToForm = (
  apiData: any,
  metricsData: Record<string, number> = {}
): AvaliacaoFormValues => ({
  Status: apiData.Status || StatusAvaliacao.AGENDADA,
  DataCheckIn: apiData.DataCheckIn || '',
  TenantId: apiData.TenantId || '',
  PerfilMembroId: {
    Id: apiData.PerfilMembroId?.$id || '',
    UserId: apiData.PerfilMembroId?.userId || '',
    Nome: apiData.PerfilMembroId?.name || '',
    Email: apiData.PerfilMembroId?.email || '',
    Role: apiData.PerfilMembroId?.role || '',
    TenantId: apiData.PerfilMembroId?.tenantId || [],
    Status: apiData.PerfilMembroId?.status || '',
  },
  SlotAvaliacaoId: {
    Id: apiData.SlotAvaliacaoId?.$id || '',
    TenantId: apiData.SlotAvaliacaoId?.tenantId || '',
    DataInicio: apiData.SlotAvaliacaoId?.start || '',
    DataFim: apiData.SlotAvaliacaoId?.end || '',
    Local: apiData.SlotAvaliacaoId?.location || '',
    PerfilTreinadorId: {
      Id: apiData.SlotAvaliacaoId?.trainerProfileId?.$id || '',
      UserId: apiData.SlotAvaliacaoId?.trainerProfileId?.userId || '',
      Nome: apiData.SlotAvaliacaoId?.trainerProfileId?.name || '',
      Email: apiData.SlotAvaliacaoId?.trainerProfileId?.email || '',
      Role: apiData.SlotAvaliacaoId?.trainerProfileId?.role || '',
      TenantId: apiData.SlotAvaliacaoId?.trainerProfileId?.tenantId || [],
      Status: apiData.SlotAvaliacaoId?.trainerProfileId?.status || '',
    },
  },
  Observacoes: apiData.Observacoes || '',
  Objetivos: apiData.Objetivos || [],
  Restricoes: apiData.Restricoes || [],
  HistoricoMedico: apiData.HistoricoMedico || '',
  // Anamnese fields
  fitnessObjective: apiData.fitnessObjective || '',
  physicalActivityHours: apiData.physicalActivityHours || undefined,
  sleepHours: apiData.sleepHours || undefined,
  sleepQuality: apiData.sleepQuality || '',
  workHours: apiData.workHours || undefined,
  professionalActivity: apiData.professionalActivity || '',
  fitnessLevel: apiData.fitnessLevel || undefined,
  eatingHabits: apiData.eatingHabits || '',
  alcoholConsumption: apiData.alcoholConsumption === true,
  backPain: apiData.backPain === true,
  restingHeartRate: apiData.restingHeartRate || undefined,
  restingBloodPressure: apiData.restingBloodPressure || '',
  pressureChange: apiData.pressureChange === true,
  anemia: apiData.anemia === true,
  respiratoryCrisis: apiData.respiratoryCrisis === true,
  highCholesterol: apiData.highCholesterol === true,
  depression: apiData.depression === true,
  irregularSleep: apiData.irregularSleep === true,
  diabetes: apiData.diabetes === true,
  gastritis: apiData.gastritis === true,
  insomnia: apiData.insomnia === true,
  shoulderNeckTension: apiData.shoulderNeckTension === true,
  thyroid: apiData.thyroid === true,
  constantDizziness: apiData.constantDizziness === true,
  varicoseVeins: apiData.varicoseVeins === true,
  tachycardia: apiData.tachycardia === true,
  degenerativeDisease: apiData.degenerativeDisease === true,
  heartDisease: apiData.heartDisease === true,
  otherDiseases: apiData.otherDiseases || '',
  medicationUse: apiData.medicationUse === true,
  medicationDuration: apiData.medicationDuration || '',
  surgeryHistory: apiData.surgeryHistory === true,
  surgeryDuration: apiData.surgeryDuration || '',
  parqQuestion1: apiData.parqQuestion1 === true,
  parqQuestion2: apiData.parqQuestion2 === true,
  parqQuestion3: apiData.parqQuestion3 === true,
  parqQuestion4: apiData.parqQuestion4 === true,
  parqQuestion5: apiData.parqQuestion5 === true,
  parqQuestion6: apiData.parqQuestion6 === true,
  parqQuestion7: apiData.parqQuestion7 === true,
  Medidas: {
    ...metricsData,
    ...(typeof (apiData as any).Medidas === 'object' ? (apiData as any).Medidas : {}),
  },
});

export function AvaliacaoNewEditForm({ currentAvaliacao, metrics, treinadorId, onSuccess }: Props) {
  const { updateAvaliacao } = useUpdateAvaliacao(treinadorId);
  const defaultValues: AvaliacaoFormValues = {
    ...adaptApiToForm(currentAvaliacao, metrics),
  };

  const methods = useForm<AvaliacaoFormValues>({
    resolver: zodResolver(AvaliacaoSchema),
    defaultValues,
    mode: 'onSubmit',
  });

  const {
    reset,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { isSubmitting, errors },
  } = methods;

  const currentStatus = watch('Status');
  const weight = watch('Medidas.weight');
  const height = watch('Medidas.height');
  const waist = watch('Medidas.waist_circ');
  const hip = watch('Medidas.hip_circ');

  // Calculate BMI when weight or height changes
  useEffect(() => {
    if (weight && height) {
      const bmi = calculateBMI(weight, height);
      setValue('Medidas.bmi', Number(bmi.toFixed(2)));
    }
  }, [weight, height, setValue]);

  // Calculate WH Ratio when waist or hip changes
  useEffect(() => {
    if (waist && hip) {
      const whRatio = calculateWHRatio(waist, hip);
      setValue('Medidas.wh_ratio', Number(whRatio.toFixed(2)));
    }
  }, [waist, hip, setValue]);

  useEffect(() => {
    if (currentAvaliacao) {
      reset(defaultValues);
    }
  }, [currentAvaliacao, reset]);

  // Log validation errors when they occur
  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      console.error('Zod validation errors:', errors);
    }
  }, [errors]);

  const onSubmit = handleSubmit(async (data) => {
    if (currentAvaliacao) {
      await updateAvaliacao(currentAvaliacao.Id, data as AvaliacaoCreateSchemaType);
      toast.success('Avaliação atualizada com sucesso');
    }
    if (onSuccess) onSuccess();
  });

  // Renderização dinâmica para Objetivos e Restrições
  const objetivosArray = useFieldArray({ control, name: 'Objetivos' as never });
  const restricoesArray = useFieldArray({ control, name: 'Restricoes' as never });

  return (
    <Form methods={methods} onSubmit={onSubmit}>
      <Stack spacing={3}>
        {/* Status e Check-in */}
        <Card>
          <CardHeader title="Status da Avaliação" />
          <Divider />
          <Stack spacing={3} sx={{ p: 3 }}>
            <Field.Select name="Status" label="Status">
              {Object.values(StatusAvaliacao).map((status) => (
                <MenuItem key={status} value={status}>
                  {statusTranslation[status]}
                </MenuItem>
              ))}
            </Field.Select>
            <Field.MobileDateTimePicker
              format="DD/MM/YYYY - HH:mm"
              name="DataCheckIn"
              label="Data e Hora do Check-in"
            />
          </Stack>
        </Card>

        {/* Informações do Membro */}
        <Card>
          <CardHeader title="Informações do Membro" />
          <Divider />
          <Stack spacing={3} sx={{ p: 3 }}>
            <Field.Text name="PerfilMembroId.Nome" label="Nome do Membro" disabled />
            <Field.Text name="PerfilMembroId.Email" label="Email do Membro" disabled />
          </Stack>
        </Card>

        {/* Informações do Slot */}
        <Card>
          <CardHeader title="Informações do Horário" />
          <Divider />
          <Stack spacing={3} sx={{ p: 3 }}>
            <Field.Text name="SlotAvaliacaoId.Local" label="Local" disabled />
            <Field.DatePicker
              format="DD/MM/YYYY - HH:mm"
              name="SlotAvaliacaoId.DataInicio"
              label="Data de Início"
              disabled
            />
            <Field.DatePicker
              format="DD/MM/YYYY - HH:mm"
              name="SlotAvaliacaoId.DataFim"
              label="Data de Término"
              disabled
            />
          </Stack>
        </Card>

        {/* Métricas Corporais */}
        {currentStatus === StatusAvaliacao.REALIZADA && (
          <Card>
            <CardHeader title="Métricas Corporais" />
            <Divider />
            <Stack spacing={3} sx={{ p: 3 }}>
              <Typography variant="subtitle1" sx={{ mb: 2 }}>
                Medidas Básicas
              </Typography>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.weight" label="Peso (kg)" />
                <Field.Text type="number" name="Medidas.height" label="Altura (cm)" />
                <Field.Text type="number" name="Medidas.bmi" label="IMC" disabled />
              </Stack>

              <Typography variant="subtitle1" sx={{ mb: 2 }}>
                Composição Corporal
              </Typography>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.body_fat_pct" label="Gordura (%)" />
                <Field.Text type="number" name="Medidas.lean_mass_pct" label="Massa Magra (%)" />
                <Field.Text type="number" name="Medidas.muscle_mass" label="Massa Muscular (kg)" />
                <Field.Text type="number" name="Medidas.bone_mass" label="Massa Óssea (kg)" />
              </Stack>

              <Typography variant="subtitle1" sx={{ mb: 2 }}>
                Medidas de Circunferência
              </Typography>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.waist_circ" label="Cintura (cm)" />
                <Field.Text type="number" name="Medidas.hip_circ" label="Quadril (cm)" />
                <Field.Text type="number" name="Medidas.wh_ratio" label="Relação C/Q" disabled />
                <Field.Text type="number" name="Medidas.chest_circ" label="Peito (cm)" />
                <Field.Text type="number" name="Medidas.arm_circ" label="Braço (cm)" />
              </Stack>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.thigh_circ" label="Coxa (cm)" />
                <Field.Text type="number" name="Medidas.calf_circ" label="Panturrilha (cm)" />
              </Stack>

              <Typography variant="subtitle1" sx={{ mb: 2 }}>
                Saúde e Metabolismo
              </Typography>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.body_water_pct" label="Água (%)" />
                <Field.Text type="number" name="Medidas.bmr" label="TMB" />
                <Field.Text type="number" name="Medidas.metabolic_age" label="Idade Metabólica" />
                <Field.Text type="number" name="Medidas.visceral_fat" label="Gordura Visceral" />
              </Stack>

              <Typography variant="subtitle1" sx={{ mb: 2 }}>
                Vitalidade
              </Typography>
              <Stack direction="row" spacing={2}>
                <Field.Text type="number" name="Medidas.rest_hr" label="FC Repouso" />
                <Field.Text type="number" name="Medidas.bp_systolic" label="Pressão Sistólica" />
                <Field.Text type="number" name="Medidas.bp_diastolic" label="Pressão Diastólica" />
                <Field.Text type="number" name="Medidas.vo2max" label="VO2 Máximo" />
                <Field.Text type="number" name="Medidas.body_temp" label="Temperatura (°C)" />
              </Stack>
            </Stack>
          </Card>
        )}

        {/* Observações e Anotações */}
        <Card>
          <CardHeader title="Observações e Anotações" />
          <Divider />
          <Stack spacing={3} sx={{ p: 3 }}>
            <Field.Text name="Observacoes" label="Observações" multiline rows={4} />
            <Typography variant="subtitle2">Objetivos</Typography>
            <Stack spacing={1}>
              {objetivosArray.fields.map((field, idx) => (
                <Box key={field.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Field.Text name={`Objetivos.${idx}`} label={`Objetivo ${idx + 1}`} fullWidth />
                  <LoadingButton
                    color="error"
                    onClick={() => objetivosArray.remove(idx)}
                    disabled={objetivosArray.fields.length === 1}
                  >
                    Remover
                  </LoadingButton>
                </Box>
              ))}
              <LoadingButton onClick={() => objetivosArray.append('')}>
                Adicionar Objetivo
              </LoadingButton>
            </Stack>
            <Typography variant="subtitle2">Restrições</Typography>
            <Stack spacing={1}>
              {restricoesArray.fields.map((field, idx) => (
                <Box key={field.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <Field.Text name={`Restricoes.${idx}`} label={`Restrição ${idx + 1}`} fullWidth />
                  <LoadingButton
                    color="error"
                    onClick={() => restricoesArray.remove(idx)}
                    disabled={restricoesArray.fields.length === 1}
                  >
                    Remover
                  </LoadingButton>
                </Box>
              ))}
              <LoadingButton onClick={() => restricoesArray.append('')}>
                Adicionar Restrição
              </LoadingButton>
            </Stack>
            <Field.Text name="HistoricoMedico" label="Histórico Médico" multiline rows={4} />
          </Stack>
        </Card>

        {/* Anamnese - Informações do Cliente */}
        <Card>
          <CardHeader title="Anamnese - Informações do Cliente" />
          <Divider />
          <Stack spacing={3} sx={{ p: 3 }}>
            <Typography variant="subtitle1" sx={{ mb: 2 }}>
              Objetivos e Estilo de Vida
            </Typography>
            <Stack direction="row" spacing={2}>
              <Field.Text name="fitnessObjective" label="Objetivo da Atividade Física" fullWidth />
              <Field.Text
                type="number"
                name="physicalActivityHours"
                label="Horas de Atividade Física"
              />
            </Stack>
            <Stack direction="row" spacing={2}>
              <Field.Text type="number" name="sleepHours" label="Horas de Sono" />
              <Field.Text name="sleepQuality" label="Qualidade do Sono" />
              <Field.Text type="number" name="workHours" label="Horas de Trabalho" />
            </Stack>
            <Stack direction="row" spacing={2}>
              <Field.Text name="professionalActivity" label="Atividade Profissional" fullWidth />
              <Field.Select name="fitnessLevel" label="Nível de Aptidão Física" fullWidth>
                <MenuItem value="baixo">Baixo</MenuItem>
                <MenuItem value="medio">Médio</MenuItem>
                <MenuItem value="alto">Alto</MenuItem>
              </Field.Select>
            </Stack>
            <Field.Text name="eatingHabits" label="Hábitos Alimentares" fullWidth />

            <Typography variant="subtitle1" sx={{ mb: 2 }}>
              Condições de Saúde
            </Typography>
            <Stack direction="row" spacing={2}>
              <Field.Text
                type="number"
                name="restingHeartRate"
                label="Frequência Cardíaca em Repouso"
              />
              <Field.Text name="restingBloodPressure" label="Pressão Arterial em Repouso" />
            </Stack>

            <Typography variant="subtitle2" sx={{ mt: 2 }}>
              Condições Médicas (Marque se aplicável)
            </Typography>
            <Stack direction="row" spacing={2} flexWrap="wrap">
              <Field.Checkbox name="alcoholConsumption" label="Ingere bebidas alcoólicas" />
              <Field.Checkbox name="backPain" label="Dores na coluna" />
              <Field.Checkbox name="pressureChange" label="Alteração da pressão" />
              <Field.Checkbox name="anemia" label="Anemia" />
              <Field.Checkbox name="respiratoryCrisis" label="Crise respiratória" />
              <Field.Checkbox name="highCholesterol" label="Colesterol elevado" />
              <Field.Checkbox name="depression" label="Depressão" />
              <Field.Checkbox name="irregularSleep" label="Sono irregular" />
              <Field.Checkbox name="diabetes" label="Diabetes" />
              <Field.Checkbox name="gastritis" label="Gastrite" />
              <Field.Checkbox name="insomnia" label="Insônia" />
              <Field.Checkbox name="shoulderNeckTension" label="Tensão ombro e pescoço" />
              <Field.Checkbox name="thyroid" label="Tireóide" />
              <Field.Checkbox name="constantDizziness" label="Tonturas constantes" />
              <Field.Checkbox name="varicoseVeins" label="Varizes" />
              <Field.Checkbox name="tachycardia" label="Taquicardia" />
              <Field.Checkbox name="degenerativeDisease" label="Doença degenerativa" />
              <Field.Checkbox name="heartDisease" label="Doenças cardíacas" />
            </Stack>
            <Field.Text name="otherDiseases" label="Outras doenças" multiline rows={2} />

            <Typography variant="subtitle2" sx={{ mt: 2 }}>
              Medicamentos e Cirurgias
            </Typography>
            <Stack direction="row" spacing={2}>
              <Field.Checkbox name="medicationUse" label="Faz uso de medicamentos" />
              <Field.Text name="medicationDuration" label="Tempo de uso (se aplicável)" fullWidth />
            </Stack>
            <Stack direction="row" spacing={2}>
              <Field.Checkbox name="surgeryHistory" label="Fez alguma cirurgia" />
              <Field.Text
                name="surgeryDuration"
                label="Tempo da cirurgia (se aplicável)"
                fullWidth
              />
            </Stack>

            <Typography variant="subtitle1" sx={{ mb: 2 }}>
              PAR-Q - Questionário de Prontidão para Atividade Física
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Responda SIM ou NÃO para cada pergunta:
            </Typography>
            <Stack spacing={2}>
              <Field.Checkbox
                value={true}
                name="parqQuestion1"
                label="1. Alguma vez um médico disse que você possui um problema no coração e lhe recomendou que só fizesse atividade física sob supervisão médica?"
              />
              <Field.Checkbox
                name="parqQuestion2"
                label="2. Você sente dor no peito, causada pela prática de atividade física?"
              />
              <Field.Checkbox
                name="parqQuestion3"
                label="3. Você sentiu dor no peito no último mês?"
              />
              <Field.Checkbox
                name="parqQuestion4"
                label="4. Você tende a perder a consciência ou cair, como resultado de tonteira ou desmaio?"
              />
              <Field.Checkbox
                name="parqQuestion5"
                label="5. Você tem algum problema ósseo ou muscular que poderia ser agravado com a prática de atividade física?"
              />
              <Field.Checkbox
                name="parqQuestion6"
                label="6. Algum médico já lhe recomendou o uso de medicamentos para a sua pressão arterial, para circulação ou coração?"
              />
              <Field.Checkbox
                name="parqQuestion7"
                label="7. Você tem conhecimento, através da sua própria experiência ou aconselhamento médico, de alguma outra razão física que impeça sua prática de atividade física sem supervisão médica?"
              />
            </Stack>
          </Stack>
        </Card>

        {/* Botão de Submit */}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          <LoadingButton type="submit" variant="contained" loading={isSubmitting}>
            {currentAvaliacao ? 'Salvar alterações' : 'Criar avaliação'}
          </LoadingButton>
        </Box>
      </Stack>
    </Form>
  );
}
