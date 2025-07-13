import * as z from 'zod';
import { useForm } from 'react-hook-form';
import { useBoolean } from 'minimal-shared/hooks';
import { useMemo, useState, useEffect } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { getDay, parseISO, eachDayOfInterval } from 'date-fns';

import {
  Box,
  Chip,
  Grid,
  Card,
  Stack,
  Dialog,
  Button,
  Tooltip,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  CardContent,
  Autocomplete,
  DialogContent,
  DialogActions,
  CircularProgress,
  Grid2,
} from '@mui/material';
import { LoadingButton } from '@mui/lab';

import { Iconify } from 'src/components/iconify';

import {
  useListDisponibilidade,
  useCreateDisponibilidade,
  useDeleteDisponibilidade,
} from '../hooks/use-disponibilidade';
import { toast } from 'src/components/snackbar';
import { useSettingsContext } from 'src/components/settings';

const disponibilidadeSchema = z
  .object({
    start: z.string().min(1, 'Horário de início é obrigatório'),
    end: z.string().min(1, 'Horário de fim é obrigatório'),
    location: z.string().min(1, 'Local é obrigatório'),
    tenantId: z.string().min(1, 'Tenant ID é obrigatório'),
    selectedDays: z.array(z.number()), // Não obriga aqui
    month: z.string().min(1, 'Selecione o mês'),
    year: z.string().min(1, 'Selecione o ano'),
    useBatchMode: z.boolean().default(false),
    dayRangeStart: z.number().optional(),
    dayRangeEnd: z.number().optional(),
    timeIncrement: z.number().min(1, 'Incremento deve ser pelo menos 1 hora').default(1),
  })
  .superRefine((data, ctx) => {
    // Validação condicional para selectedDays
    if (!data.useBatchMode && (!data.selectedDays || data.selectedDays.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Selecione pelo menos um dia da semana',
        path: ['selectedDays'],
      });
    }
    // Validação condicional para intervalo de dias
    if (data.useBatchMode) {
      if (data.dayRangeStart === undefined || data.dayRangeEnd === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Selecione o intervalo de dias da semana',
          path: ['dayRangeStart'],
        });
      } else if (data.dayRangeStart > data.dayRangeEnd) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'O dia inicial deve ser anterior ou igual ao dia final',
          path: ['dayRangeEnd'],
        });
      }
    }
    // Validação de horário
    const startTime = new Date(`2000-01-01T${data.start}`);
    const endTime = new Date(`2000-01-01T${data.end}`);
    if (!(endTime > startTime)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'O horário de fim deve ser posterior ao horário de início',
        path: ['end'],
      });
    }
  });

type DisponibilidadeFormValues = z.infer<typeof disponibilidadeSchema>;

type DisponibilidadeFormProps = {
  open: boolean;
  onClose: () => void;
  treinadorId: string;
  tenantId: string;
  disponibilidades: Array<{
    tenantId: string;
    start: string;
    end: string;
    location: string;
    $id: string;
    $createdAt: string;
    $updatedAt: string;
    $permissions: string[];
    trainerProfileId: string;
    $databaseId: string;
    $collectionId: string;
  }>;
  isLoading: boolean;
};

const TIME_SLOTS = [
  '00:00',
  '01:00',
  '02:00',
  '03:00',
  '04:00',
  '05:00',
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
  '23:00',
];

const DAYS_OF_WEEK = [
  { value: 0, label: 'Domingo' },
  { value: 1, label: 'Segunda-feira' },
  { value: 2, label: 'Terça-feira' },
  { value: 3, label: 'Quarta-feira' },
  { value: 4, label: 'Quinta-feira' },
  { value: 5, label: 'Sexta-feira' },
  { value: 6, label: 'Sábado' },
];

const MONTHS = [
  { value: '0', label: 'Janeiro' },
  { value: '1', label: 'Fevereiro' },
  { value: '2', label: 'Março' },
  { value: '3', label: 'Abril' },
  { value: '4', label: 'Maio' },
  { value: '5', label: 'Junho' },
  { value: '6', label: 'Julho' },
  { value: '7', label: 'Agosto' },
  { value: '8', label: 'Setembro' },
  { value: '9', label: 'Outubro' },
  { value: '10', label: 'Novembro' },
  { value: '11', label: 'Dezembro' },
];

// Lista de locais comuns para avaliações
const COMMON_LOCATIONS = [
  'Academia Principal',
  'Sala de Avaliação',
  'Sala de Treino',
  'Área de Musculação',
  'Área de Cardio',
  'Sala de Aulas',
  'Espaço Funcional',
];

export function DisponibilidadeForm({
  open,
  onClose,
  treinadorId,
  tenantId,
  disponibilidades,
  isLoading,
}: DisponibilidadeFormProps) {
  const isSubmitting = useBoolean();
  const batchMode = useBoolean();
  const currentYear = new Date().getFullYear();
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth().toString());
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const [selectedLocation, setSelectedLocation] = useState<string>('');
  const [selectedTimeFilter, setSelectedTimeFilter] = useState<string>('');

  const { createDisponibilidade } = useCreateDisponibilidade();
  const { deleteDisponibilidade } = useDeleteDisponibilidade();
  const { mutate } = useListDisponibilidade(treinadorId, tenantId);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isValid },
  } = useForm<DisponibilidadeFormValues>({
    resolver: zodResolver(disponibilidadeSchema),
    defaultValues: {
      tenantId,
      selectedDays: [],
      start: '',
      end: '',
      location: '',
      month: selectedMonth,
      year: selectedYear,
      useBatchMode: false,
      dayRangeStart: undefined,
      dayRangeEnd: undefined,
      timeIncrement: 1,
    },
    mode: 'onChange',
  });

  // Ensure tenantId is always set
  useEffect(() => {
    setValue('tenantId', tenantId);
  }, [tenantId, setValue]);

  // Add form values watcher
  const formValues = watch();
  // Ajustar isFormValid para não exigir selectedDays no modo intervalo
  const isFormValid = useMemo(() => {
    const baseValidation =
      formValues.start &&
      formValues.end &&
      formValues.location &&
      formValues.month &&
      formValues.year &&
      Object.keys(errors).length === 0;

    if (formValues.useBatchMode) {
      return (
        baseValidation &&
        formValues.dayRangeStart !== undefined &&
        formValues.dayRangeEnd !== undefined
      );
    }

    return baseValidation && formValues.selectedDays?.length > 0;
  }, [formValues, errors]);

  const selectedDays = watch('selectedDays');
  const month = watch('month');
  const year = watch('year');
  const location = watch('location');
  const start = watch('start');
  const end = watch('end');

  // Get unique locations from disponibilidades
  const availableLocations = useMemo(() => {
    const locations = new Set(disponibilidades.map((disp) => disp.location));
    return Array.from(locations).sort();
  }, [disponibilidades]);

  const handleDayToggle = (day: number) => {
    const currentDays = selectedDays || [];
    if (currentDays.includes(day)) {
      setValue(
        'selectedDays',
        currentDays.filter((d) => d !== day)
      );
    } else {
      setValue('selectedDays', [...currentDays, day]);
    }
  };

  const handleMonthChange = (newMonth: string) => {
    setSelectedMonth(newMonth);
    setValue('month', newMonth);
    setValue('selectedDays', []);
  };

  const handleYearChange = (newYear: string) => {
    setSelectedYear(newYear);
    setValue('year', newYear);
  };

  const handleLocationChange = (newLocation: string) => {
    setSelectedLocation(newLocation);
    setValue('location', newLocation);
  };

  const formatDateTime = (dateString: string) => {
    // Extract time directly from the ISO string to avoid timezone issues
    const time = dateString.split('T')[1].substring(0, 5);
    return time;
  };

  const formatDate = (dateString: string) => {
    // Extract date directly from the ISO string to avoid timezone issues
    const date = dateString.split('T')[0];
    const [yearN, monthN, day] = date.split('-');
    return `${day}/${monthN}/${yearN}`;
  };

  const onSubmit = async (data: DisponibilidadeFormValues) => {
    try {
      isSubmitting.onTrue();

      const submissionYear = parseInt(data.year);
      const monthStart = new Date(submissionYear, parseInt(data.month), 1);
      const monthEnd = new Date(submissionYear, parseInt(data.month) + 1, 0);

      // Mostrar toast de criação em andamento
      toast.loading('Criando horários de disponibilidade...', {
        id: 'creating-slots',
      });

      if (data.useBatchMode && data.dayRangeStart !== undefined && data.dayRangeEnd !== undefined) {
        // Modo em lote: criar slots para intervalo de dias com incrementos de tempo
        const startHour = parseInt(data.start.split(':')[0]);
        const endHour = parseInt(data.end.split(':')[0]);
        const increment = data.timeIncrement || 1;

        for (let day = data.dayRangeStart; day <= data.dayRangeEnd; day++) {
          const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
          const matchingDays = monthDays.filter((date) => getDay(date) === day);

          for (const date of matchingDays) {
            // Criar slots com incrementos
            for (let hour = startHour; hour < endHour; hour += increment) {
              const slotStart = `${hour.toString().padStart(2, '0')}:00`;
              const slotEnd = `${Math.min(hour + increment, endHour)
                .toString()
                .padStart(2, '0')}:00`;

              const startDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${slotStart}`;
              const endDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${slotEnd}`;

              await createDisponibilidade(treinadorId, {
                start: startDate,
                end: endDate,
                location: data.location,
                tenantId: data.tenantId,
              });
            }
          }
        }
      } else {
        // Modo normal: criar para dias selecionados individualmente

        for (let day = 0; day < 7; day++) {
          if (data.selectedDays.includes(day)) {
            const monthDays = eachDayOfInterval({ start: monthStart, end: monthEnd });
            const matchingDays = monthDays.filter((date) => {
              const localDay = getDay(date);
              const utcDay = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
              const utcDayOfWeek = getDay(utcDay);

              console.log(
                `Data: ${date.toISOString()}, Local: ${localDay} (${DAYS_OF_WEEK[localDay]?.label}), UTC: ${utcDayOfWeek} (${DAYS_OF_WEEK[utcDayOfWeek]?.label}), Procurando: ${day} (${DAYS_OF_WEEK[day]?.label})`
              );

              return getDay(date) === day; // Voltar para local por enquanto
            });

            console.log(
              `Dia ${day} (${DAYS_OF_WEEK[day]?.label}): encontrou ${matchingDays.length} datas`
            );

            for (const date of matchingDays) {
              // Create the date string in ISO format with the exact time
              const startDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${data.start}:00`;
              const endDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${data.end}:00`;

              console.log(
                `Criando slot para ${DAYS_OF_WEEK[getDay(date)]?.label}: ${startDate} - ${endDate}`
              );

              await createDisponibilidade(treinadorId, {
                start: startDate,
                end: endDate,
                location: data.location,
                tenantId: data.tenantId,
              });
            }
          }
        }
      }

      // Refresh the list after adding new slots
      await mutate();

      // Atualizar toast para sucesso
      toast.success('Horários criados com sucesso!', {
        id: 'creating-slots',
      });

      // Reset form but keep current month/year/location selections
      reset({
        tenantId,
        selectedDays: [],
        start: '',
        end: '',
        location: data.location, // Manter local selecionado
        month: data.month, // Manter mês selecionado
        year: data.year, // Manter ano selecionado
        useBatchMode: data.useBatchMode,
        dayRangeStart: data.dayRangeStart,
        dayRangeEnd: data.dayRangeEnd,
        timeIncrement: data.timeIncrement,
      });
      // onClose();
    } catch (error) {
      console.error('Error in form submission:', error);

      // Atualizar toast para erro
      toast.error('Erro ao criar horários. Tente novamente.', {
        id: 'creating-slots',
      });
    } finally {
      isSubmitting.onFalse();
    }
  };

  const handleDelete = async (disponibilidadeId: string) => {
    try {
      await deleteDisponibilidade(treinadorId, disponibilidadeId);
      toast.success('Horário excluído com sucesso!');
      // Refresh the list after deleting a slot
      await mutate();
    } catch (error) {
      console.error('Error deleting availability:', error);
    }
  };

  const filteredDisponibilidades = disponibilidades.filter((disp) => {
    const date = parseISO(disp.start);
    const time = formatDateTime(disp.start);

    const matchesMonth = date.getMonth() === parseInt(selectedMonth);
    const matchesYear = date.getFullYear() === parseInt(selectedYear);
    const matchesLocation = !selectedLocation || disp.location === selectedLocation;
    const matchesTime = !selectedTimeFilter || time === selectedTimeFilter;

    console.log(
      `Filtro: ${disp.start} - Mês: ${matchesMonth} (${date.getMonth()} vs ${selectedMonth}), Ano: ${matchesYear} (${date.getFullYear()} vs ${selectedYear}), Local: ${matchesLocation}, Horário: ${matchesTime}`
    );

    return matchesMonth && matchesYear && matchesLocation && matchesTime;
  });

  console.log(
    `Total disponibilidades: ${disponibilidades.length}, Filtradas: ${filteredDisponibilidades.length}`
  );
  console.log(`Mês selecionado: ${selectedMonth}, Ano selecionado: ${selectedYear}`);
  console.log(`Local selecionado: ${selectedLocation}, Horário selecionado: ${selectedTimeFilter}`);

  // Group disponibilidades by day of week
  const disponibilidadesByDay = DAYS_OF_WEEK.map((day) => {
    const slots = filteredDisponibilidades.filter((disp) => {
      const date = parseISO(disp.start);
      const dayOfWeek = getDay(date);
      const matches = dayOfWeek === day.value;

      console.log(
        `${disp.start} - Dia da semana: ${dayOfWeek} (${DAYS_OF_WEEK[dayOfWeek]?.label}), Procurando: ${day.value} (${day.label}), Match: ${matches}`
      );

      return matches;
    });

    console.log(`${day.label}: ${slots.length} slots encontrados`);

    return {
      day: day.label,
      slots: slots.sort((a, b) => parseISO(a.start).getTime() - parseISO(b.start).getTime()),
    };
  });

  return (
    <Dialog fullWidth maxWidth="md" open={open} onClose={onClose}>
      <DialogTitle>Gerenciar Horários para Avaliações</DialogTitle>

      <DialogContent>
        <Stack spacing={3} sx={{ mt: 2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <Stack direction="row" spacing={1} alignItems="center">
                <TextField
                  select
                  fullWidth
                  label="Mês"
                  value={selectedMonth}
                  onChange={(e) => handleMonthChange(e.target.value)}
                >
                  {MONTHS.map((option) => (
                    <MenuItem key={option.value} value={option.value}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  sx={{ width: '120px' }}
                  value={selectedYear}
                  onChange={(e) => handleYearChange(e.target.value)}
                  size="small"
                >
                  {[currentYear - 1, currentYear, currentYear + 1].map((yearOption) => (
                    <MenuItem key={yearOption} value={yearOption.toString()}>
                      {yearOption}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                select
                fullWidth
                label="Local da Avaliação"
                value={selectedLocation}
                onChange={(e) => handleLocationChange(e.target.value)}
                error={!!errors.location}
                helperText={errors.location?.message}
              >
                <MenuItem value="">
                  <em>Todos os locais</em>
                </MenuItem>
                {availableLocations.map((loc) => (
                  <MenuItem key={loc} value={loc}>
                    {loc}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          </Grid>

          <Typography variant="h6">Horários Disponíveis</Typography>

          {isLoading ? (
            <Stack alignItems="center" spacing={2}>
              <CircularProgress />
              <Typography>Carregando disponibilidades...</Typography>
            </Stack>
          ) : (
            <>
              {/* Filtros */}
              <Box sx={{ mb: 2 }}>
                <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1 }}>
                  <Typography variant="subtitle2">Filtros:</Typography>
                  <Button
                    size="small"
                    variant={selectedLocation ? 'contained' : 'outlined'}
                    onClick={() => setSelectedLocation('')}
                  >
                    Todos os Locais
                  </Button>
                  {availableLocations.map((loc) => (
                    <Button
                      key={loc}
                      size="small"
                      variant={selectedLocation === loc ? 'contained' : 'outlined'}
                      onClick={() => setSelectedLocation(loc)}
                    >
                      {loc}
                    </Button>
                  ))}
                </Stack>

                {/* Filtro por horário */}
                <Stack direction="row" spacing={2} alignItems="center" sx={{ mt: 1 }}>
                  <Typography variant="subtitle2">Horário:</Typography>
                  <Button
                    size="small"
                    variant={selectedTimeFilter ? 'contained' : 'outlined'}
                    onClick={() => setSelectedTimeFilter('')}
                  >
                    Todos os Horários
                  </Button>
                  {Array.from(
                    new Set(filteredDisponibilidades.map((disp) => formatDateTime(disp.start)))
                  )
                    .sort()
                    .map((time) => (
                      <Button
                        key={time}
                        size="small"
                        variant={selectedTimeFilter === time ? 'contained' : 'outlined'}
                        onClick={() => setSelectedTimeFilter(time)}
                      >
                        {time}
                      </Button>
                    ))}
                </Stack>
              </Box>

              {/* Grid sem scroll principal */}
              <Grid container spacing={2}>
                {disponibilidadesByDay.map(({ day, slots }) => (
                  <Grid item xs={12} key={day}>
                    <Card>
                      <CardContent>
                        <Typography variant="h6" gutterBottom>
                          {day} ({slots.length} horários)
                        </Typography>
                        {slots.length > 0 ? (
                          <Box sx={{ maxHeight: '300px', overflow: 'auto' }}>
                            <Stack spacing={1}>
                              {slots.map((slot) => (
                                <Box
                                  key={slot.$id}
                                  sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    p: 1,
                                    bgcolor: 'background.neutral',
                                    borderRadius: 1,
                                    minHeight: '48px',
                                  }}
                                >
                                  <Stack
                                    direction="row"
                                    spacing={2}
                                    alignItems="center"
                                    sx={{ minWidth: 0, flex: 1 }}
                                  >
                                    <Typography variant="body2" sx={{ minWidth: '80px' }}>
                                      {formatDate(slot.start)}
                                    </Typography>
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{ minWidth: '120px' }}
                                    >
                                      {formatDateTime(slot.start)} - {formatDateTime(slot.end)}
                                    </Typography>
                                    <Typography
                                      variant="body2"
                                      color="text.secondary"
                                      sx={{
                                        minWidth: 0,
                                        flex: 1,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap',
                                      }}
                                    >
                                      {slot.location}
                                    </Typography>
                                  </Stack>
                                  <Tooltip title="Excluir horário">
                                    <IconButton
                                      size="small"
                                      color="error"
                                      onClick={() => handleDelete(slot.$id)}
                                    >
                                      <Iconify icon="mdi:delete" />
                                    </IconButton>
                                  </Tooltip>
                                </Box>
                              ))}
                            </Stack>
                          </Box>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            Nenhum horário disponível
                          </Typography>
                        )}
                      </CardContent>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </>
          )}

          <Typography variant="h6" sx={{ mt: 4 }}>
            Adicionar Novos Horários
          </Typography>

          <Box sx={{ mb: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="subtitle1">Modo de Criação:</Typography>
              <Button
                variant={!batchMode.value ? 'contained' : 'outlined'}
                size="small"
                onClick={() => {
                  batchMode.onFalse();
                  setValue('useBatchMode', false);
                  setValue('selectedDays', []);
                }}
              >
                Dias Individuais
              </Button>
              <Button
                variant={batchMode.value ? 'contained' : 'outlined'}
                size="small"
                onClick={() => {
                  batchMode.onTrue();
                  setValue('useBatchMode', true);
                  setValue('selectedDays', []);
                }}
              >
                Intervalo de Dias
              </Button>
            </Stack>

            {!batchMode.value ? (
              // Modo dias individuais
              <Box>
                <Typography variant="subtitle2" sx={{ mb: 1 }}>
                  Selecione os dias da semana:
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {DAYS_OF_WEEK.map((day) => (
                    <Chip
                      key={day.value}
                      label={day.label}
                      onClick={() => handleDayToggle(day.value)}
                      color={selectedDays?.includes(day.value) ? 'primary' : 'default'}
                      sx={{ m: 0.5 }}
                    />
                  ))}
                </Stack>
                {errors.selectedDays && (
                  <Typography color="error" variant="caption">
                    {errors.selectedDays.message}
                  </Typography>
                )}
              </Box>
            ) : (
              // Modo intervalo de dias
              <Grid2 container spacing={2}>
                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    label="Dia Inicial da Semana"
                    {...register('dayRangeStart', { valueAsNumber: true })}
                    error={!!errors.dayRangeStart}
                    helperText={errors.dayRangeStart?.message}
                    slotProps={{
                      select: {
                        MenuProps: {
                          PaperProps: {
                            style: {
                              maxHeight: 300,
                            },
                          },
                        },
                      },
                    }}
                  >
                    {DAYS_OF_WEEK.map((day) => (
                      <MenuItem key={day.value} value={day.value}>
                        {day.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid2>
                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    select
                    fullWidth
                    label="Dia Final da Semana"
                    {...register('dayRangeEnd', { valueAsNumber: true })}
                    error={!!errors.dayRangeEnd}
                    helperText={errors.dayRangeEnd?.message}
                    slotProps={{
                      select: {
                        MenuProps: {
                          PaperProps: {
                            style: {
                              maxHeight: 300,
                            },
                          },
                        },
                      },
                    }}
                  >
                    {DAYS_OF_WEEK.map((day) => (
                      <MenuItem key={day.value} value={day.value}>
                        {day.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid2>
                <Grid2 size={{ xs: 12, md: 6 }}>
                  <TextField
                    type="number"
                    fullWidth
                    label="Incremento de Horas"
                    {...register('timeIncrement', { valueAsNumber: true })}
                    error={!!errors.timeIncrement}
                    helperText={
                      errors.timeIncrement?.message ||
                      'Ex: 1 = slots de 1 hora, 2 = slots de 2 horas'
                    }
                    inputProps={{ min: 1, max: 12 }}
                  />
                </Grid2>
              </Grid2>
            )}
          </Box>

          <Grid2 container spacing={2}>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                label="Horário de Início"
                {...register('start')}
                error={!!errors.start}
                helperText={errors.start?.message}
                slotProps={{
                  select: {
                    MenuProps: {
                      PaperProps: {
                        style: {
                          maxHeight: 300,
                        },
                      },
                    },
                  },
                }}
              >
                {TIME_SLOTS.map((time) => (
                  <MenuItem key={time} value={time}>
                    {time}
                  </MenuItem>
                ))}
              </TextField>
            </Grid2>
            <Grid2 size={{ xs: 12, md: 6 }}>
              <TextField
                select
                fullWidth
                label="Horário de Fim"
                {...register('end')}
                error={!!errors.end}
                helperText={errors.end?.message}
                SelectProps={{
                  MenuProps: {
                    PaperProps: {
                      style: {
                        maxHeight: 300,
                      },
                    },
                  },
                }}
              >
                {TIME_SLOTS.map((time) => (
                  <MenuItem key={time} value={time}>
                    {time}
                  </MenuItem>
                ))}
              </TextField>
            </Grid2>
            <Grid2 size={{ xs: 12 }}>
              <Autocomplete
                freeSolo
                options={availableLocations}
                value={location}
                onChange={(_, newValue) => {
                  setValue('location', newValue || '', { shouldValidate: true });
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    {...register('location')}
                    fullWidth
                    label="Local da Avaliação"
                    error={!!errors.location}
                    helperText={errors.location?.message}
                    placeholder="Digite ou selecione um local"
                  />
                )}
              />
            </Grid2>
          </Grid2>

          {((selectedDays?.length > 0 && !batchMode.value) ||
            (batchMode.value &&
              watch('dayRangeStart') !== undefined &&
              watch('dayRangeEnd') !== undefined)) &&
            start &&
            end &&
            location && (
              <Box sx={{ mt: 2, p: 2, bgcolor: 'background.neutral', borderRadius: 1 }}>
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  O que será criado:
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {!batchMode.value ? (
                    <>
                      • Horários de avaliação para cada dia selecionado no mês de{' '}
                      {MONTHS[parseInt(month)]?.label}/{year}
                      <br />• Horário: {start} às {end}
                      <br />• Local: {location}
                      <br />• Total de horários: {selectedDays.length * 4} (aproximadamente 4
                      semanas no mês)
                    </>
                  ) : (
                    <>
                      • Horários de avaliação de {DAYS_OF_WEEK[watch('dayRangeStart') || 0]?.label}{' '}
                      a {DAYS_OF_WEEK[watch('dayRangeEnd') || 0]?.label}
                      <br />• Período: {start} às {end} com incrementos de {watch('timeIncrement')}{' '}
                      hora(s)
                      <br />• Local: {location}
                      <br />• Mês: {MONTHS[parseInt(month)]?.label}/{year}
                      <br />• Slots criados:{' '}
                      {Math.ceil(
                        (parseInt(end.split(':')[0]) - parseInt(start.split(':')[0])) /
                          (watch('timeIncrement') || 1)
                      )}{' '}
                      por dia
                    </>
                  )}
                </Typography>
              </Box>
            )}
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <LoadingButton
          variant="contained"
          onClick={handleSubmit(onSubmit)}
          loading={isSubmitting.value}
          disabled={!isFormValid}
        >
          Salvar
        </LoadingButton>
      </DialogActions>
    </Dialog>
  );
}
