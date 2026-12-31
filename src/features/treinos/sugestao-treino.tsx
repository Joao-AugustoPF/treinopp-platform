'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  useMediaQuery,
  DialogActions,
  DialogContent,
  FormControlLabel,
} from '@mui/material';

import { request, ApiError, academyPath } from 'src/lib/treinopp';

import { frequenciaSemanal } from './regras';
import { ResumoTriagem } from './resumo-triagem';
import { botaoPrincipal } from './visual/controles';
import { SeletorExercicios } from './prescricao/seletor';
import { useDadosTreino, mensagemTreinos, useRecursoTreino } from './dados';
import {
  entradaSugestao,
  converterSugestao,
  podeGerarSugestao,
  aceitaExercicioSugestao,
} from './sugestao-regras';

import type { FormularioPrescricao } from './regras';

type Entrada = Api['EntradaSugestaoTreinoIA'];
const objetivos: [Entrada['objetivo'], string][] = [
  ['forca', 'Força'],
  ['hipertrofia', 'Hipertrofia'],
  ['resistencia', 'Resistência'],
  ['condicionamento', 'Condicionamento'],
  ['mobilidade', 'Mobilidade'],
  ['geral', 'Geral'],
];
const orientacoes: [NonNullable<Entrada['orientacoes']>[number], string][] = [
  ['movimentos_controlados', 'Movimentos controlados'],
  ['priorizar_tecnica', 'Priorizar técnica'],
  ['progressao_gradual', 'Progressão gradual'],
  ['atencao_amplitude', 'Atenção à amplitude'],
];

type Props = {
  alunoId?: number;
  ficha?: Api['FichaTriagem'];
  aplicar: (form: FormularioPrescricao) => void;
};
export function SugestaoTreino(props: Props) {
  const consulta = useRecursoTreino<Api['FichaTriagem']>(
    props.alunoId && !props.ficha ? '/alunos/' + props.alunoId + '/triagem' : null
  );
  if (!props.ficha && props.alunoId && (consulta.error || !consulta.data))
    return consulta.error ? (
      <Alert
        severity="warning"
        action={<Button onClick={() => void consulta.atualizar()}>Atualizar</Button>}
      >
        Ficha indisponível.
      </Alert>
    ) : null;
  const dados = props.ficha ?? consulta.data;
  if (dados?.estado === 'aberta' || dados?.estado === 'recusada')
    return (
      <Typography variant="body2" color="text.secondary">
        A sugestão com IA exige uma ficha concluída.
      </Typography>
    );
  return (
    <GerarSugestao
      key={dados?.versao}
      {...props}
      ficha={dados?.estado === 'concluida' ? dados : undefined}
    />
  );
}
function GerarSugestao({ alunoId, ficha, aplicar }: Props) {
  const [revisada, setRevisada] = useState(false);
  const { academia, papel } = useDadosTreino();
  const config = useRecursoTreino<Api['ConfiguracaoIA']>(
    papel === 'OWNER' || papel === 'TRAINER' ? '/ia/configuracao' : null
  );
  const [aberto, setAberto] = useState(false);
  const [objetivo, setObjetivo] = useState<Entrada['objetivo']>(ficha?.objetivo ?? 'geral');
  const [nivel, setNivel] = useState<Entrada['nivel']>(ficha?.nivel ?? 'iniciante');
  const [frequencia, setFrequencia] = useState(String(ficha?.frequenciaSemanal ?? 3));
  const [opcoes, setOpcoes] = useState<NonNullable<Entrada['orientacoes']>>([]);
  const [restringir, setRestringir] = useState(!!ficha?.revisao);
  const [exercicios, setExercicios] = useState<Api['Exercicio'][]>([]);
  const [catalogo, setCatalogo] = useState(false);
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [previa, setPrevia] = useState<FormularioPrescricao | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const emCurso = useRef(false);
  const disponivel =
    !!config.data?.treinosHabilitados &&
    config.data.provedoresDisponiveis.includes(config.data.provedor);

  function fechar() {
    if (emCurso.current) return;
    setAberto(false);
    setPrevia(null);
    setConfirmar(false);
    setErro('');
  }
  async function gerar() {
    if (!academia || emCurso.current || !disponivel || !podeGerarSugestao(!!previa, ocupado))
      return;
    setErro('');
    try {
      const body = entradaSugestao({
        objetivo,
        nivel,
        frequenciaSemanal: Number(frequencia),
        orientacoes: opcoes,
        ...(restringir ? { exercicioIds: exercicios.map((e) => e.id) } : {}),
        ...(alunoId ? { alunoId } : {}),
      });
      emCurso.current = true;
      setOcupado(true);
      const resultado = await request<Api['SugestaoTreinoIA']>(
        academyPath(academia, '/ia/treinos'),
        {
          method: 'POST',
          body: ficha ? { ...body, triagemVersao: ficha.versao, revisada } : body,
        }
      );
      setPrevia(converterSugestao(resultado.modelo));
    } catch (e) {
      setErro(
        e instanceof ApiError && e.status === 429
          ? 'Cota diária atingida. Tente novamente após a renovação.'
          : mensagemTreinos(e)
      );
    } finally {
      emCurso.current = false;
      setOcupado(false);
      void config.atualizar();
    }
  }
  function editarCampo(campo: 'nome' | 'tipo' | 'frequencia' | 'orientacoes', valor: string) {
    setPrevia((p) => p && { ...p, [campo]: valor });
  }
  function editarExercicio(
    i: number,
    campo: 'series' | 'repeticoes' | 'descanso' | 'orientacoes',
    valor: string
  ) {
    setPrevia(
      (p) =>
        p && {
          ...p,
          exercicios: p.exercicios.map((e, index) => (index === i ? { ...e, [campo]: valor } : e)),
        }
    );
  }
  if (papel !== 'OWNER' && papel !== 'TRAINER') return null;
  if (!ficha && !disponivel && !config.error && !aberto) return null;
  return (
    <>
      <Button
        variant={ficha ? 'contained' : 'outlined'}
        color={ficha ? 'primary' : 'inherit'}
        disabled={!disponivel || !!config.error}
        onClick={() => setAberto(true)}
      >
        Sugerir com IA
      </Button>
      {!config.isLoading && !disponivel && (
        <Typography variant="caption" color="text.secondary">
          Sugestões indisponíveis nesta academia.
        </Typography>
      )}
      {config.error && (
        <Alert
          severity="warning"
          action={<Button onClick={() => void config.atualizar()}>Tentar novamente</Button>}
        >
          Não foi possível consultar a IA.
        </Alert>
      )}
      <Dialog open={aberto} fullWidth fullScreen={celular} maxWidth="md" onClose={fechar}>
        <DialogTitle>Sugestão de treino com IA</DialogTitle>
        <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {ficha ? (
              <ResumoTriagem ficha={ficha} />
            ) : (
              <Alert severity="info">Revise a sugestão antes de aplicar.</Alert>
            )}
            <Typography variant="body2">
              Cota diária restante: {config.data?.cotaRestante ?? 'indisponível'}
            </Typography>
            {erro && <Alert severity="error">{erro}</Alert>}
            {!previa && (
              <>
                {!ficha && (
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: { xs: '1fr', sm: 'repeat(3,minmax(0,1fr))' },
                      gap: 2,
                    }}
                  >
                    <TextField
                      select
                      label="Objetivo"
                      value={objetivo}
                      disabled={ocupado}
                      onChange={(e) => {
                        const v = objetivos.find(([id]) => id === e.target.value);
                        if (v) setObjetivo(v[0]);
                      }}
                    >
                      {objetivos.map(([id, label]) => (
                        <MenuItem key={id} value={id}>
                          {label}
                        </MenuItem>
                      ))}
                    </TextField>
                    <TextField
                      select
                      label="Nível"
                      value={nivel}
                      disabled={ocupado}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === 'iniciante' || v === 'intermediario' || v === 'avancado')
                          setNivel(v);
                      }}
                    >
                      <MenuItem value="iniciante">Iniciante</MenuItem>
                      <MenuItem value="intermediario">Intermediário</MenuItem>
                      <MenuItem value="avancado">Avançado</MenuItem>
                    </TextField>
                    <TextField
                      select
                      label="Frequência semanal"
                      value={frequencia}
                      disabled={ocupado}
                      onChange={(e) => setFrequencia(e.target.value)}
                    >
                      {Array.from({ length: 7 }, (_, i) => (
                        <MenuItem key={i} value={String(i + 1)}>
                          {frequenciaSemanal(i + 1)}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>
                )}
                {ficha?.revisao && (
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={revisada}
                        disabled={ocupado}
                        onChange={(_, v) => setRevisada(v)}
                      />
                    }
                    label="Revisei os cuidados com o aluno"
                  />
                )}
                {orientacoes.map(([id, label]) => (
                  <FormControlLabel
                    key={id}
                    control={
                      <Checkbox
                        disabled={ocupado}
                        checked={opcoes.includes(id)}
                        onChange={(_, v) =>
                          setOpcoes((p) => (v ? [...p, id] : p.filter((x) => x !== id)))
                        }
                      />
                    }
                    label={label}
                  />
                ))}
                <FormControlLabel
                  control={
                    <Checkbox
                      disabled={ocupado || !!ficha?.revisao}
                      checked={restringir}
                      onChange={(_, v) => setRestringir(v)}
                    />
                  }
                  label="Restringir aos exercícios selecionados"
                />
                {restringir && (
                  <>
                    {exercicios.map((e) => (
                      <Stack
                        key={e.id}
                        direction="row"
                        sx={{ alignItems: 'center', gap: 1, overflowWrap: 'anywhere' }}
                      >
                        <Typography sx={{ flex: 1 }}>{e.nome}</Typography>
                        <Button
                          disabled={ocupado}
                          onClick={() => setExercicios((p) => p.filter((x) => x.id !== e.id))}
                        >
                          Remover
                        </Button>
                      </Stack>
                    ))}
                    <Button
                      disabled={ocupado || exercicios.length >= 100}
                      onClick={() => {
                        setCatalogo(true);
                      }}
                    >
                      Selecionar do catálogo
                    </Button>
                  </>
                )}
                <Button
                  variant="contained"
                  sx={{ ...botaoPrincipal, alignSelf: 'flex-end' }}
                  disabled={
                    !podeGerarSugestao(!!previa, ocupado) ||
                    (!!ficha?.revisao && !revisada) ||
                    (restringir && !exercicios.length) ||
                    !disponivel ||
                    config.data?.cotaRestante === 0
                  }
                  onClick={() => void gerar()}
                >
                  {ocupado ? 'Gerando sugestão…' : 'Gerar sugestão'}
                </Button>
              </>
            )}
            {config.data?.cotaRestante === 0 && (
              <Alert severity="warning">Cota diária atingida.</Alert>
            )}
            {previa && (
              <Stack spacing={2}>
                <Typography variant="h6">Prévia editável</Typography>
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', sm: 'minmax(0,1.3fr) minmax(0,1fr) 172px' },
                    gap: 2,
                  }}
                >
                  <TextField
                    label="Nome"
                    value={previa.nome}
                    onChange={(e) => editarCampo('nome', e.target.value)}
                  />
                  <TextField
                    label="Tipo"
                    value={previa.tipo}
                    onChange={(e) => editarCampo('tipo', e.target.value)}
                  />
                  <TextField
                    label="Frequência"
                    select
                    value={previa.frequencia}
                    onChange={(e) => editarCampo('frequencia', e.target.value)}
                  >
                    {Array.from({ length: 8 }, (_, i) => (
                      <MenuItem key={i} value={String(i)}>
                        {frequenciaSemanal(i)}
                      </MenuItem>
                    ))}
                  </TextField>
                </Box>
                <TextField
                  label="Orientações gerais"
                  multiline
                  value={previa.orientacoes}
                  onChange={(e) => editarCampo('orientacoes', e.target.value)}
                />
                {previa.exercicios.map((e, i) => (
                  <Box key={e.exercicioId} sx={{ borderTop: 1, borderColor: 'divider', pt: 1.5 }}>
                    <Typography variant="subtitle2" sx={{ mb: 1.75, overflowWrap: 'anywhere' }}>
                      {i + 1}. {e.nome}
                    </Typography>
                    <Box
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                          xs: 'repeat(2,minmax(0,1fr))',
                          sm: 'repeat(3,minmax(0,1fr)) minmax(0,1.7fr)',
                        },
                        gap: 1.5,
                      }}
                    >
                      {(
                        [
                          ['series', 'Séries'],
                          ['repeticoes', 'Repetições'],
                          ['descanso', 'Descanso (s)'],
                          ['orientacoes', 'Orientações'],
                        ] as const
                      ).map(([campo, label]) => (
                        <TextField
                          key={campo}
                          label={label}
                          value={e[campo]}
                          onChange={(ev) => editarExercicio(i, campo, ev.target.value)}
                        />
                      ))}
                    </Box>
                  </Box>
                ))}
                <Typography variant="caption" color="text.secondary">
                  Ajuste as cargas após aplicar a sugestão.
                </Typography>
                <Button variant="contained" disabled={ocupado} onClick={() => setConfirmar(true)}>
                  Aplicar ao formulário
                </Button>
                <Button disabled={ocupado} onClick={() => setPrevia(null)}>
                  Descartar prévia
                </Button>
              </Stack>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupado} onClick={fechar}>
            Fechar sem aplicar
          </Button>
        </DialogActions>
      </Dialog>
      {catalogo && (
        <SeletorExercicios
          usados={exercicios.map((e) => e.id)}
          validar={(e) =>
            aceitaExercicioSugestao(e) ? undefined : 'A sugestão requer uma ficha MoveKit.'
          }
          adicionar={(itens) => {
            setExercicios((antes) => [...antes, ...itens]);
            setCatalogo(false);
          }}
          cancelar={() => setCatalogo(false)}
        />
      )}
      {confirmar && previa && (
        <Dialog open onClose={() => setConfirmar(false)}>
          <DialogTitle>Aplicar sugestão?</DialogTitle>
          <DialogContent>
            Os campos atuais serão substituídos. Você poderá revisar e salvar a prescrição depois.
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setConfirmar(false)}>Cancelar</Button>
            <Button
              onClick={() => {
                aplicar(previa);
                fechar();
              }}
            >
              Confirmar aplicação
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
