import { useMemo } from 'react';
import { Page, Text, View, Font, Document, PDFDownloadLink, StyleSheet } from '@react-pdf/renderer';

import Tooltip from '@mui/material/Tooltip';
import IconButton from '@mui/material/IconButton';
import CircularProgress from '@mui/material/CircularProgress';
import Button from '@mui/material/Button';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';

import { fDate } from 'src/utils/format-time';
import { fNumber } from 'src/utils/format-number';

import { Iconify } from 'src/components/iconify';

import type { IAvaliacao } from '../types';

// ----------------------------------------------------------------------
try {
  Font.register({
    family: 'Roboto',
    fonts: [
      {
        src: '/fonts/Roboto-Regular.ttf',
        fontWeight: 400,
      },
      {
        src: '/fonts/Roboto-Bold.ttf',
        fontWeight: 700,
      },
    ],
  });
} catch (error) {
  console.warn('Erro ao registrar fontes Roboto:', error);
}

const useStyles = () =>
  useMemo(
    () =>
      StyleSheet.create({
        page: {
          fontSize: 10,
          lineHeight: 1.4,
          fontFamily: 'Roboto',
          backgroundColor: '#FFFFFF',
          padding: '30px 20px 50px 20px',
        },
        header: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 30,
          paddingBottom: 20,
          borderBottomWidth: 2,
          borderBottomColor: '#1976d2',
        },
        title: {
          fontSize: 24,
          fontFamily: 'Roboto',
          fontWeight: 700,
          color: '#1976d2',
        },
        subtitle: {
          fontSize: 14,
          fontFamily: 'Roboto',
          fontWeight: 700,
          marginBottom: 8,
          color: '#333',
        },
        section: {
          marginBottom: 20,
        },
        row: {
          flexDirection: 'row',
          marginBottom: 8,
        },
        label: {
          width: '30%',
          fontSize: 10,
          fontFamily: 'Roboto',
          fontWeight: 700,
          color: '#666',
        },
        value: {
          width: '70%',
          fontSize: 10,
          fontFamily: 'Roboto',
          fontWeight: 400,
          color: '#333',
        },
        metricsGrid: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginTop: 10,
        },
        metricItem: {
          width: '33.33%',
          marginBottom: 12,
          paddingRight: 8,
        },
        metricLabel: {
          fontSize: 9,
          fontFamily: 'Roboto',
          fontWeight: 700,
          color: '#666',
          marginBottom: 2,
        },
        metricValue: {
          fontSize: 12,
          fontFamily: 'Roboto',
          fontWeight: 700,
          color: '#1976d2',
        },
        list: {
          marginLeft: 20,
        },
        listItem: {
          fontSize: 10,
          fontFamily: 'Roboto',
          fontWeight: 400,
          marginBottom: 4,
          color: '#333',
        },
        footer: {
          position: 'absolute',
          bottom: 20,
          left: 20,
          right: 20,
          textAlign: 'center',
          fontSize: 8,
          color: '#999',
          borderTopWidth: 1,
          borderTopColor: '#eee',
          paddingTop: 10,
        },
        checkboxGrid: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          marginTop: 8,
        },
        checkboxItem: {
          width: '50%',
          marginBottom: 6,
          flexDirection: 'row',
          alignItems: 'center',
        },
        checkbox: {
          fontSize: 10,
          fontFamily: 'Roboto',
          fontWeight: 400,
          color: '#333',
          marginLeft: 4,
        },
        checkboxMark: {
          fontSize: 12,
          fontFamily: 'Roboto',
          fontWeight: 700,
          color: '#1976d2',
          marginRight: 4,
        },
        checkboxUnmark: {
          fontSize: 12,
          fontFamily: 'Roboto',
          fontWeight: 400,
          color: '#ccc',
          marginRight: 4,
        },
        parqSection: {
          marginTop: 15,
        },
        parqQuestion: {
          fontSize: 9,
          fontFamily: 'Roboto',
          fontWeight: 400,
          color: '#333',
          marginBottom: 4,
          lineHeight: 1.3,
        },
        parqGrid: {
          flexDirection: 'column',
          marginTop: 8,
        },
        parqItem: {
          width: '100%',
          marginBottom: 8,
          flexDirection: 'row',
          alignItems: 'flex-start',
        },
      }),
    []
  );

type AvaliacaoPDFProps = {
  avaliacao: IAvaliacao;
  metrics: Record<string, number>;
};

export function AvaliacaoPDFDownload({ avaliacao, metrics }: AvaliacaoPDFProps) {
  // Modificar a condição para permitir PDF mesmo sem métricas, já que temos anamnese
  const hasMetrics =
    Object.keys(metrics).length > 0 && Object.values(metrics).some((value) => value > 0);

  // Verificar se há dados de anamnese
  const hasAnamnese =
    avaliacao &&
    (avaliacao.fitnessObjective ||
      avaliacao.physicalActivityHours ||
      avaliacao.sleepHours ||
      avaliacao.alcoholConsumption !== undefined ||
      avaliacao.backPain !== undefined ||
      avaliacao.medicationUse !== undefined ||
      avaliacao.surgeryHistory !== undefined ||
      avaliacao.parqQuestion1 !== undefined);

  const renderButton = (loading: boolean) => (
    <Tooltip title="Gerar PDF da Avaliação">
      <IconButton color="primary">
        {loading ? (
          <CircularProgress size={24} color="inherit" />
        ) : (
          <Iconify icon="eva:file-text-fill" />
        )}
      </IconButton>
    </Tooltip>
  );

  // Permitir geração se há métricas OU anamnese
  if (!hasMetrics && !hasAnamnese) {
    return (
      <Tooltip title="Adicione métricas ou dados da anamnese para gerar o PDF">
        <span>
          <IconButton disabled>
            <Iconify icon="eva:file-text-fill" />
          </IconButton>
        </span>
      </Tooltip>
    );
  }

  return (
    <PDFDownloadLink
      document={<AvaliacaoPdfDocument avaliacao={avaliacao} metrics={metrics} />}
      fileName={`avaliacao-${(avaliacao.PerfilMembroId as any)?.name || 'aluno'}-${fDate(avaliacao.CreatedAt)}.pdf`}
      style={{ textDecoration: 'none' }}
    >
      {/* @ts-expect-error: https://github.com/diegomura/react-pdf/issues/2886 */}
      {({ loading }) => renderButton(loading)}
    </PDFDownloadLink>
  );
}

// Componente alternativo com botão mais visível
export function AvaliacaoPDFButton({ avaliacao, metrics }: AvaliacaoPDFProps) {
  const hasMetrics =
    Object.keys(metrics).length > 0 && Object.values(metrics).some((value) => value > 0);

  // Verificar se há dados de anamnese
  const hasAnamnese =
    avaliacao &&
    (avaliacao.fitnessObjective ||
      avaliacao.physicalActivityHours ||
      avaliacao.sleepHours ||
      avaliacao.alcoholConsumption !== undefined ||
      avaliacao.backPain !== undefined ||
      avaliacao.medicationUse !== undefined ||
      avaliacao.surgeryHistory !== undefined ||
      avaliacao.parqQuestion1 !== undefined);

  const renderButton = (loading: boolean) => (
    <Button
      variant="contained"
      color="primary"
      startIcon={
        loading ? (
          <CircularProgress size={20} color="inherit" />
        ) : (
          <Iconify icon="solar:printer-minimalistic-bold" />
        )
      }
      disabled={loading || (!hasMetrics && !hasAnamnese)}
    >
      {loading ? 'Gerando PDF...' : 'Gerar PDF da Avaliação'}
    </Button>
  );

  // Permitir geração se há métricas OU anamnese
  if (!hasMetrics && !hasAnamnese) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        <Button
          variant="outlined"
          color="warning"
          startIcon={<Iconify icon="eva:alert-triangle-fill" />}
          disabled
        >
          Adicione métricas ou dados da anamnese para gerar PDF
        </Button>
        <Alert severity="info" sx={{ fontSize: '0.875rem' }}>
          Para gerar o PDF da avaliação, é necessário adicionar pelo menos uma métrica de avaliação
          física ou dados da anamnese.
        </Alert>
      </Box>
    );
  }

  return (
    <PDFDownloadLink
      document={<AvaliacaoPdfDocument avaliacao={avaliacao} metrics={metrics} />}
      fileName={`avaliacao-${(avaliacao.PerfilMembroId as any)?.name || 'aluno'}-${fDate(avaliacao.CreatedAt)}.pdf`}
      style={{ textDecoration: 'none' }}
    >
      {/* @ts-expect-error: https://github.com/diegomura/react-pdf/issues/2886 */}
      {({ loading }) => renderButton(loading)}
    </PDFDownloadLink>
  );
}

// ----------------------------------------------------------------------

type AvaliacaoPdfDocumentProps = {
  avaliacao: IAvaliacao;
  metrics: Record<string, number>;
};

function AvaliacaoPdfDocument({ avaliacao, metrics }: AvaliacaoPdfDocumentProps) {
  const styles = useStyles();

  const metricLabels: Record<string, string> = {
    weight: 'Peso (kg)',
    height: 'Altura (cm)',
    bmi: 'IMC',
    body_fat_pct: 'Gordura Corporal (%)',
    lean_mass_pct: 'Massa Magra (%)',
    muscle_mass: 'Massa Muscular (kg)',
    bone_mass: 'Massa Óssea (kg)',
    body_water_pct: 'Água Corporal (%)',
    bmr: 'Taxa Metabólica Basal',
    metabolic_age: 'Idade Metabólica',
    visceral_fat: 'Gordura Visceral',
    waist_circ: 'Circunferência Cintura (cm)',
    hip_circ: 'Circunferência Quadril (cm)',
    wh_ratio: 'Relação Cintura/Quadril',
    chest_circ: 'Circunferência Torácica (cm)',
    arm_circ: 'Circunferência Braço (cm)',
    thigh_circ: 'Circunferência Coxa (cm)',
    calf_circ: 'Circunferência Panturrilha (cm)',
    rest_hr: 'Frequência Cardíaca Repouso',
    bp_systolic: 'Pressão Sistólica',
    bp_diastolic: 'Pressão Diastólica',
    vo2max: 'VO2 Máximo',
    body_temp: 'Temperatura Corporal (°C)',
  };

  const renderHeader = () => (
    <View style={styles.header}>
      <View>
        <Text style={styles.title}>Relatório de Avaliação Física</Text>
        <Text style={{ fontSize: 12, color: '#666', marginTop: 15 }}>
          Data: {fDate(avaliacao.CreatedAt)}
        </Text>
      </View>
      <View style={{ textAlign: 'right' }}>
        <Text style={{ fontSize: 12, fontFamily: 'Roboto', fontWeight: 700 }}>TreinOPP</Text>
        <Text style={{ fontSize: 10, color: '#666', fontFamily: 'Roboto' }}>Academia</Text>
      </View>
    </View>
  );

  const renderAlunoInfo = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Informações do Aluno</Text>

      <View style={styles.row}>
        <Text style={styles.label}>Nome:</Text>
        <Text style={styles.value}>{(avaliacao.PerfilMembroId as any)?.name || 'N/A'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Email:</Text>
        <Text style={styles.value}>{(avaliacao.PerfilMembroId as any)?.email || 'N/A'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Telefone:</Text>
        <Text style={styles.value}>{(avaliacao.PerfilMembroId as any)?.phoneNumber || 'N/A'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Treinador:</Text>
        <Text style={styles.value}>
          {(avaliacao.SlotAvaliacaoId as any)?.trainerProfileId?.name || 'N/A'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Data da Avaliação:</Text>
        <Text style={styles.value}>
          {avaliacao.DataCheckIn ? fDate(avaliacao.DataCheckIn) : fDate(avaliacao.CreatedAt)}
        </Text>
      </View>
    </View>
  );

  const renderMetrics = () => {
    const hasMetrics =
      Object.keys(metrics).length > 0 && Object.values(metrics).some((value) => value > 0);

    return (
      <View style={styles.section}>
        <Text style={styles.subtitle}>Medidas e Avaliações</Text>

        {hasMetrics ? (
          <View style={styles.metricsGrid}>
            {Object.entries(metrics)
              .filter(([_, value]) => value && value > 0)
              .map(([key, value]) => (
                <View key={key} style={styles.metricItem}>
                  <Text style={styles.metricLabel}>{metricLabels[key] || key}</Text>
                  <Text style={styles.metricValue}>
                    {key === 'bmi' || key === 'wh_ratio'
                      ? fNumber(value, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                      : key === 'body_fat_pct' ||
                          key === 'lean_mass_pct' ||
                          key === 'body_water_pct'
                        ? `${fNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
                        : key === 'weight' || key === 'muscle_mass' || key === 'bone_mass'
                          ? `${fNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`
                          : key === 'height' ||
                              key === 'waist_circ' ||
                              key === 'hip_circ' ||
                              key === 'chest_circ' ||
                              key === 'arm_circ' ||
                              key === 'thigh_circ' ||
                              key === 'calf_circ'
                            ? `${fNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} cm`
                            : key === 'body_temp'
                              ? `${fNumber(value, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}°C`
                              : fNumber(value, {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}
                  </Text>
                </View>
              ))}
          </View>
        ) : (
          <Text style={{ fontSize: 10, color: '#999', fontStyle: 'italic' }}>
            Nenhuma métrica registrada
          </Text>
        )}
      </View>
    );
  };

  const renderObjetivos = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Objetivos</Text>
      {avaliacao.Objetivos && avaliacao.Objetivos.length > 0 ? (
        <View style={styles.list}>
          {avaliacao.Objetivos.map((objetivo, index) => (
            <Text key={index} style={styles.listItem}>
              • {objetivo}
            </Text>
          ))}
        </View>
      ) : (
        <Text style={{ fontSize: 10, color: '#999', fontStyle: 'italic' }}>
          Nenhum objetivo definido
        </Text>
      )}
    </View>
  );

  const renderRestricoes = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Restrições</Text>
      {avaliacao.Restricoes && avaliacao.Restricoes.length > 0 ? (
        <View style={styles.list}>
          {avaliacao.Restricoes.map((restricao, index) => (
            <Text key={index} style={styles.listItem}>
              • {restricao}
            </Text>
          ))}
        </View>
      ) : (
        <Text style={{ fontSize: 10, color: '#999', fontStyle: 'italic' }}>
          Nenhuma restrição registrada
        </Text>
      )}
    </View>
  );

  const renderHistoricoMedico = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Histórico Médico</Text>
      <Text style={{ fontSize: 10, color: '#333', lineHeight: 1.5 }}>
        {avaliacao.HistoricoMedico || 'Nenhum histórico médico registrado'}
      </Text>
    </View>
  );

  const renderObservacoes = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Observações</Text>
      <Text style={{ fontSize: 10, color: '#333', lineHeight: 1.5 }}>
        {avaliacao.Observacoes || 'Nenhuma observação registrada'}
      </Text>
    </View>
  );

  const renderAnamnese = () => (
    <View style={styles.section}>
      <Text style={styles.subtitle}>Anamnese - Informações do Cliente</Text>

      {/* Objetivos e Estilo de Vida */}
      <Text
        style={{
          fontSize: 11,
          fontFamily: 'Roboto',
          fontWeight: 700,
          marginTop: 12,
          marginBottom: 8,
          color: '#333',
        }}
      >
        Objetivos e Estilo de Vida
      </Text>

      <View style={styles.row}>
        <Text style={styles.label}>Objetivo da Atividade Física:</Text>
        <Text style={styles.value}>{avaliacao.fitnessObjective || 'Não informado'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Horas de Atividade Física:</Text>
        <Text style={styles.value}>
          {avaliacao.physicalActivityHours
            ? `${avaliacao.physicalActivityHours}h/semana`
            : 'Não informado'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Horas de Sono:</Text>
        <Text style={styles.value}>
          {avaliacao.sleepHours ? `${avaliacao.sleepHours}h/dia` : 'Não informado'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Qualidade do Sono:</Text>
        <Text style={styles.value}>{avaliacao.sleepQuality || 'Não informado'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Horas de Trabalho:</Text>
        <Text style={styles.value}>
          {avaliacao.workHours ? `${avaliacao.workHours}h/dia` : 'Não informado'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Atividade Profissional:</Text>
        <Text style={styles.value}>{avaliacao.professionalActivity || 'Não informado'}</Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Nível de Aptidão Física:</Text>
        <Text style={styles.value}>
          {avaliacao.fitnessLevel === 'baixo'
            ? 'Baixo'
            : avaliacao.fitnessLevel === 'medio'
              ? 'Médio'
              : avaliacao.fitnessLevel === 'alto'
                ? 'Alto'
                : 'Não informado'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Hábitos Alimentares:</Text>
        <Text style={styles.value}>{avaliacao.eatingHabits || 'Não informado'}</Text>
      </View>

      {/* Condições de Saúde */}
      <Text
        style={{
          fontSize: 11,
          fontFamily: 'Roboto',
          fontWeight: 700,
          marginTop: 12,
          marginBottom: 8,
          color: '#333',
        }}
      >
        Condições de Saúde
      </Text>

      <View style={styles.row}>
        <Text style={styles.label}>FC Repouso:</Text>
        <Text style={styles.value}>
          {avaliacao.restingHeartRate ? `${avaliacao.restingHeartRate} bpm` : 'Não informado'}
        </Text>
      </View>

      <View style={styles.row}>
        <Text style={styles.label}>Pressão Arterial Repouso:</Text>
        <Text style={styles.value}>{avaliacao.restingBloodPressure || 'Não informado'}</Text>
      </View>

      {/* Condições Médicas */}
      <Text
        style={{
          fontSize: 11,
          fontFamily: 'Roboto',
          fontWeight: 700,
          marginTop: 12,
          marginBottom: 8,
          color: '#333',
        }}
      >
        Condições Médicas (Marque se aplicável)
      </Text>

      <View style={styles.checkboxGrid}>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.alcoholConsumption ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.alcoholConsumption ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Ingere bebidas alcoólicas</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.backPain ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.backPain ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Dores na coluna</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.pressureChange ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.pressureChange ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Alteração da pressão</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.anemia ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.anemia ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Anemia</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.respiratoryCrisis ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.respiratoryCrisis ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Crise respiratória</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.highCholesterol ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.highCholesterol ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Colesterol elevado</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.depression ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.depression ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Depressão</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.irregularSleep ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.irregularSleep ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Sono irregular</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.diabetes ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.diabetes ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Diabetes</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.gastritis ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.gastritis ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Gastrite</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.insomnia ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.insomnia ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Insônia</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.shoulderNeckTension ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.shoulderNeckTension ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Tensão ombro e pescoço</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.thyroid ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.thyroid ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Tireóide</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.constantDizziness ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.constantDizziness ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Tonturas constantes</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.varicoseVeins ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.varicoseVeins ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Varizes</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.tachycardia ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.tachycardia ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Taquicardia</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.degenerativeDisease ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.degenerativeDisease ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Doença degenerativa</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.heartDisease ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.heartDisease ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Doenças cardíacas</Text>
        </View>
      </View>

      {avaliacao.otherDiseases && (
        <View style={styles.row}>
          <Text style={styles.label}>Outras doenças:</Text>
          <Text style={styles.value}>{avaliacao.otherDiseases}</Text>
        </View>
      )}

      {/* Medicamentos e Cirurgias */}
      <Text
        style={{
          fontSize: 11,
          fontFamily: 'Roboto',
          fontWeight: 700,
          marginTop: 12,
          marginBottom: 8,
          color: '#333',
        }}
      >
        Medicamentos e Cirurgias
      </Text>

      <View style={styles.checkboxGrid}>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.medicationUse ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.medicationUse ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Faz uso de medicamentos</Text>
        </View>
        <View style={styles.checkboxItem}>
          <Text style={avaliacao.surgeryHistory ? styles.checkboxMark : styles.checkboxUnmark}>
            {avaliacao.surgeryHistory ? '☑' : '☐'}
          </Text>
          <Text style={styles.checkbox}>Fez alguma cirurgia</Text>
        </View>
      </View>

      {avaliacao.medicationDuration && (
        <View style={styles.row}>
          <Text style={styles.label}>Tempo de uso de medicamentos:</Text>
          <Text style={styles.value}>{avaliacao.medicationDuration}</Text>
        </View>
      )}

      {avaliacao.surgeryDuration && (
        <View style={styles.row}>
          <Text style={styles.label}>Tempo da cirurgia:</Text>
          <Text style={styles.value}>{avaliacao.surgeryDuration}</Text>
        </View>
      )}

      {/* PAR-Q */}
      <View style={styles.parqSection}>
        <Text
          style={{
            fontSize: 11,
            fontFamily: 'Roboto',
            fontWeight: 700,
            marginBottom: 8,
            color: '#333',
          }}
        >
          PAR-Q - Questionário de Prontidão para Atividade Física
        </Text>
        <Text style={{ fontSize: 9, color: '#666', marginBottom: 8, fontStyle: 'italic' }}>
          Responda SIM ou NÃO para cada pergunta:
        </Text>

        <View style={styles.parqGrid}>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion1 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion1 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              1. Alguma vez um médico disse que você possui um problema no coração e lhe recomendou
              que só fizesse atividade física sob supervisão médica?
            </Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion2 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion2 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              2. Você sente dor no peito, causada pela prática de atividade física?
            </Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion3 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion3 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>3. Você sentiu dor no peito no último mês?</Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion4 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion4 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              4. Você tende a perder a consciência ou cair, como resultado de tonteira ou desmaio?
            </Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion5 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion5 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              5. Você tem algum problema ósseo ou muscular que poderia ser agravado com a prática de
              atividade física?
            </Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion6 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion6 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              6. Algum médico já lhe recomendou o uso de medicamentos para a sua pressão arterial,
              para circulação ou coração?
            </Text>
          </View>
          <View style={styles.parqItem}>
            <Text style={avaliacao.parqQuestion7 ? styles.checkboxMark : styles.checkboxUnmark}>
              {avaliacao.parqQuestion7 ? '☑' : '☐'}
            </Text>
            <Text style={styles.parqQuestion}>
              7. Você tem conhecimento, através da sua própria experiência ou aconselhamento médico,
              de alguma outra razão física que impeça sua prática de atividade física sem supervisão
              médica?
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  const renderFooter = () => (
    <View style={styles.footer} fixed>
      <Text style={{}}>
        Relatório gerado automaticamente pelo sistema TreinUp em {fDate(new Date())}
      </Text>
      <Text style={{ marginTop: 5 }}>
        Este documento contém informações confidenciais sobre a avaliação física do aluno
      </Text>
    </View>
  );

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {renderHeader()}
        {renderAlunoInfo()}
        {renderMetrics()}
        {renderFooter()}
      </Page>

      <Page size="A4" style={styles.page}>
        {renderObjetivos()}
        {renderRestricoes()}
        {renderHistoricoMedico()}
        {renderObservacoes()}
        {renderFooter()}
      </Page>

      <Page size="A4" style={styles.page}>
        {renderAnamnese()}
        {renderFooter()}
      </Page>
    </Document>
  );
}
