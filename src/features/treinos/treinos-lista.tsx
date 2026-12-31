'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import {
  Box,
  Tab,
  Card,
  Chip,
  Tabs,
  Alert,
  Stack,
  Button,
  Dialog,
  Divider,
  TextField,
  Typography,
  ButtonBase,
  DialogTitle,
  ListItemText,
  DialogActions,
  DialogContent,
  ListItemButton,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { RoleBasedGuard } from 'src/auth/guard';

import { IconeTreino } from './visual/icone';
import { Equipamentos } from './equipamentos';
import { TriagemAluno } from './triagem-aluno';
import { PrescricaoForm } from './prescricao-form';
import { FichaExercicio, CatalogoExercicios } from './catalogo';
import { linkCatalogo, TituloCatalogo } from './visual/controles';
import { useAcaoTreino, useDadosTreino, useRecursoTreino } from './dados';
import { cargaEmKg, podeAtribuir, consultaExercicios, consultaAlunosTreino } from './regras';
import { EstadoConsulta, useTotalTreino, PaginacaoTreino, useBuscaPaginada } from './componentes';

type AlunoSelecao = Pick<Api['Aluno'], 'id' | 'nome' | 'status' | 'treinadorId'>;

export function TreinoListView() {
  const { papel, academia, conta } = useDadosTreino();
  return (
    <RoleBasedGuard currentRole={papel ?? ''} acceptRoles={['OWNER', 'TRAINER']} hasContent>
      <ConteudoTreinos key={JSON.stringify([conta, academia, papel])} />
    </RoleBasedGuard>
  );
}

function ConteudoTreinos() {
  const params = useSearchParams();
  const [aba, setAba] = useState(
    params.get('triagem') === '1' ? 1 : params.get('aba') === 'equipamentos' ? 3 : 0
  );
  const [equipamento, setEquipamento] = useState('');
  return (
    <DashboardContent>
      <Tabs
        value={aba}
        onChange={(_, value: number) => {
          setEquipamento('');
          setAba(value);
        }}
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          minHeight: 48,
          '& .MuiTabs-list': {
            gap: { xs: 0, sm: '28px' },
            justifyContent: { xs: 'space-between', sm: 'flex-start' },
          },
          '& .MuiTabs-scrollButtons': { display: { xs: 'none', sm: 'inline-flex' } },
          '& .MuiTab-root': {
            minHeight: 48,
            textTransform: 'none',
            fontWeight: 600,
            px: { xs: 0, sm: 0.5 },
            gap: { xs: 0.5, sm: '8px' },
            flexDirection: { xs: 'column', sm: 'row' },
            minWidth: 0,
            mr: '0 !important',
            py: { xs: 1.25, sm: 1.5 },
            fontSize: { xs: 'clamp(10px,3.05vw,12px)', sm: 14 },
            '& .MuiTab-icon': { m: 0 },
          },
          '& .MuiTab-root:first-of-type': { pl: 0 },
          '& .MuiTab-iconWrapper': { m: 0 },
          '& .MuiTab-root.Mui-selected, & .MuiTabs-indicator': {
            color: '#1c5ebe',
          },
          '[data-color-scheme="dark"] & .MuiTab-root.Mui-selected, [data-color-scheme="dark"] & .MuiTabs-indicator':
            {
              color: '#78adff',
            },
          '& .MuiTabs-indicator': { height: 3, borderRadius: 2, bgcolor: 'currentColor' },
        }}
      >
        <Tab label="Modelos" icon={<IconeTreino nome="modelos" />} iconPosition="start" />
        <Tab
          aria-label="Treinos de alunos"
          label={
            <>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Treinos de alunos
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Alunos
              </Box>
            </>
          }
          icon={<IconeTreino nome="alunos" />}
          iconPosition="start"
        />
        <Tab label="Exercícios" icon={<IconeTreino nome="exercicios" />} iconPosition="start" />
        <Tab label="Equipamentos" icon={<IconeTreino nome="equipamentos" />} iconPosition="start" />
      </Tabs>
      {aba === 0 && (
        <ListaModelos
          explorar={() => {
            setEquipamento('');
            setAba(2);
          }}
        />
      )}
      {aba === 1 && <TreinosAluno />}
      {aba === 2 && <CatalogoExercicios equipamentoInicial={equipamento || undefined} />}
      {aba === 3 && (
        <Equipamentos
          abrirExercicios={(tipo) => {
            setEquipamento(tipo);
            setAba(2);
          }}
        />
      )}
    </DashboardContent>
  );
}

function ListaModelos({ explorar }: { explorar: () => void }) {
  const { academia, conta, papel } = useDadosTreino();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [novo, setNovo] = useState(false);
  const [modelo, setModelo] = useState<number | null>(null);
  const [acaoModelo, setAcaoModelo] = useState<'detalhe' | 'editar' | 'atribuir' | 'arquivar'>(
    'detalhe'
  );
  const consulta = useRecursoTreino<Api['PaginaModeloTreino']>(
    '/modelos-treino?' + consultaExercicios(page, size, '')
  );
  const total = useTotalTreino(
    JSON.stringify([conta, academia, papel, size]),
    consulta.data?.total
  );
  function abrir(id: number, acao: typeof acaoModelo) {
    setAcaoModelo(acao);
    setModelo(id);
  }
  return (
    <Stack spacing={2}>
      <TituloCatalogo
        titulo="Modelos de treino"
        total={consulta.data?.total}
        acao="Novo modelo"
        onNovo={() => setNovo(true)}
      />
      {!consulta.isLoading && !consulta.error && consulta.data?.total === 0 ? (
        <EstadoVazio
          icone="modelos"
          titulo="Crie seu primeiro modelo"
          texto="Organize exercícios em um modelo reutilizável para seus alunos."
          acaoSecundaria={
            <Button onClick={explorar} sx={linkCatalogo} endIcon={<IconeTreino nome="seta" />}>
              Explorar exercícios
            </Button>
          }
        />
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={!consulta.data?.items.length}
        >
          <Card component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
            {consulta.data?.items.map((m) => (
              <Stack
                component="li"
                key={m.id}
                direction="row"
                sx={{
                  alignItems: 'center',
                  p: { xs: 1.75, sm: 2.5 },
                  gap: { xs: 1, sm: 2 },
                  flexWrap: 'wrap',
                  '& + li': { borderTop: 1, borderColor: 'divider' },
                }}
              >
                <ButtonBase
                  onClick={() => abrir(m.id, 'detalhe')}
                  sx={{
                    borderRadius: 1,
                    gap: 1.75,
                    justifyContent: 'flex-start',
                    textAlign: 'left',
                    minWidth: 0,
                    flex: '1 1 210px',
                    '&:hover .MuiTypography-subtitle1': { color: 'primary.main' },
                  }}
                >
                  <Box
                    sx={{
                      flexShrink: 0,
                      width: 48,
                      height: 48,
                      borderRadius: 1.5,
                      display: 'grid',
                      placeItems: 'center',
                      bgcolor: 'action.selected',
                      color: 'primary.main',
                    }}
                  >
                    <Iconify icon="solar:dumbbell-large-linear" width={26} />
                  </Box>
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography component="span" variant="subtitle1" sx={{ display: 'block' }}>
                      {m.nome}
                    </Typography>
                    <Typography component="span" variant="body2" color="text.secondary">
                      {m.tipo || 'Sem tipo'} · {m.frequenciaSemanal}x por semana
                    </Typography>
                  </Box>
                </ButtonBase>
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, ml: 'auto' }}>
                  <Button
                    variant="soft"
                    color="primary"
                    startIcon={<Iconify icon="solar:user-id-bold-duotone" />}
                    onClick={() => abrir(m.id, 'atribuir')}
                  >
                    Atribuir
                  </Button>
                  <MenuAcoes
                    nome={'Opções de ' + m.nome}
                    opcoes={[
                      {
                        rotulo: 'Ver modelo',
                        icone: 'solar:eye-bold',
                        executar: () => abrir(m.id, 'detalhe'),
                      },
                      {
                        rotulo: 'Editar',
                        icone: 'solar:pen-2-linear',
                        executar: () => abrir(m.id, 'editar'),
                      },
                      {
                        rotulo: 'Arquivar',
                        icone: 'solar:archive-down-linear',
                        perigo: true,
                        executar: () => abrir(m.id, 'arquivar'),
                      },
                    ]}
                  />
                </Stack>
              </Stack>
            ))}
          </Card>
        </EstadoConsulta>
      )}
      {total > size && (
        <PaginacaoTreino page={page} size={size} total={total} onPage={setPage} onSize={setSize} />
      )}
      {novo && <PrescricaoForm onClose={() => setNovo(false)} />}
      {modelo !== null && (
        <ModeloDialog id={modelo} acao={acaoModelo} onClose={() => setModelo(null)} />
      )}
    </Stack>
  );
}

function ModeloDialog({
  id,
  acao,
  onClose,
}: {
  id: number;
  acao: 'detalhe' | 'editar' | 'atribuir' | 'arquivar';
  onClose: () => void;
}) {
  const consulta = useRecursoTreino<Api['DetalheModeloTreino']>('/modelos-treino/' + id);
  const operacao = useAcaoTreino();
  const m = consulta.data;
  if (m && acao === 'editar') return <PrescricaoForm origem={m} onClose={onClose} />;
  if (m && acao === 'atribuir') return <AtribuirModelo modelo={m} onClose={onClose} />;
  async function arquivar() {
    try {
      await operacao.executar('/modelos-treino/' + id, { method: 'DELETE' });
      onClose();
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogTitle>{acao === 'arquivar' ? 'Arquivar modelo' : 'Detalhe do modelo'}</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={!m}
        >
          {m &&
            (acao === 'arquivar' ? (
              <Typography>Arquivar {m.nome}? Treinos atribuídos serão preservados.</Typography>
            ) : (
              <Stack spacing={2} sx={{ pt: 1 }}>
                <Typography variant="h5">{m.nome}</Typography>
                <Typography>
                  {m.tipo} · {m.frequenciaSemanal} por semana
                </Typography>
                <Typography>{m.orientacoes}</Typography>
                {m.exercicios.map((e) => (
                  <Card key={e.exercicioId} variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="subtitle1">{e.nome}</Typography>
                    <Typography variant="body2">
                      {e.series} × {e.repeticoes} · {cargaEmKg(e.pesoGramas)} kg ·{' '}
                      {e.descansoSegundos} s
                    </Typography>
                    <Typography variant="body2">{e.orientacoes}</Typography>
                    <FichaExercicio exercicio={e} />
                  </Card>
                ))}
              </Stack>
            ))}
        </EstadoConsulta>
        {operacao.erro && <Alert severity="error">{operacao.erro}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
        {acao === 'arquivar' && m && (
          <Button
            color="error"
            variant="contained"
            disabled={operacao.ocupado}
            onClick={() => {
              void arquivar();
            }}
          >
            Arquivar
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

function BuscaAluno({
  selecionar,
  apenasAtivos = false,
}: {
  selecionar: (a: AlunoSelecao) => void;
  apenasAtivos?: boolean;
}) {
  const { academia, conta, papel, treinadorId } = useDadosTreino();
  const busca = useBuscaPaginada();
  const params = consultaAlunosTreino(
    busca.page,
    busca.size,
    busca.busca,
    apenasAtivos,
    papel,
    treinadorId
  );
  const consulta = useRecursoTreino<Api['PaginaAluno']>(params ? '/alunos?' + params : null);
  const total = useTotalTreino(
    JSON.stringify([conta, academia, papel, treinadorId, busca.busca, busca.size, apenasAtivos]),
    consulta.data?.total
  );
  const itens = (consulta.data?.items ?? []).filter(
    (a) =>
      (!apenasAtivos || a.status === 'ativo') &&
      (papel === 'OWNER' || (!!treinadorId && a.treinadorId === treinadorId))
  );
  if (!params)
    return (
      <Alert severity="warning">
        O vínculo ativo de treinador é necessário para consultar alunos.
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <TextField
        label="Pesquisar aluno por nome"
        size="small"
        value={busca.texto}

        onChange={(e) => busca.setTexto(e.target.value)}
        slotProps={{ htmlInput: { maxLength: 160 } }}
      />
      {!consulta.isLoading && !consulta.error && !itens.length ? (
        <EstadoVazio
          icone="alunos"
          titulo={busca.busca ? 'Nenhum aluno encontrado' : 'Nenhum aluno disponível'}
          texto={
            busca.busca
              ? 'Confira o nome informado ou tente outra busca.'
              : 'Os alunos disponíveis aparecerão aqui para seleção.'
          }
        />
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={false}
        >
          <Stack divider={<Divider />}>
            {itens.map((a) => (
              <ListItemButton
                key={a.id}
                aria-label={a.nome + ' · cadastro #' + a.id}
                onClick={() => selecionar(a)}
                sx={{ py: 1.25, gap: 1.5, borderRadius: 1 }}
              >
                <AvatarCadastro
                  nome={a.nome}
                  fotoId={papel === 'OWNER' ? a.fotoId : undefined}
                  sx={{
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    width: 38,
                    height: 38,
                    typography: 'subtitle1',
                  }}
                />
                <ListItemText
                  primary={a.nome}
                  secondary={'Cadastro #' + a.id}
                  slotProps={{
                    primary: { variant: 'subtitle2', sx: { overflowWrap: 'anywhere' } },
                    secondary: { variant: 'caption' },
                  }}
                />
                <Iconify icon="solar:alt-arrow-right-linear" sx={{ color: 'text.disabled' }} />
              </ListItemButton>
            ))}
          </Stack>
        </EstadoConsulta>
      )}
      {!consulta.error && total > busca.size && (
        <PaginacaoTreino
          page={busca.page}
          size={busca.size}
          total={total}
          onPage={busca.setPage}
          onSize={busca.setSize}
        />
      )}
    </Stack>
  );
}

function AtribuirModelo({
  modelo,
  onClose,
}: {
  modelo: Api['DetalheModeloTreino'];
  onClose: () => void;
}) {
  const { papel, treinadorId } = useDadosTreino();
  const [aluno, setAluno] = useState<AlunoSelecao | null>(null);
  const operacao = useAcaoTreino();
  const router = useRouter();
  async function atribuir() {
    if (!aluno || !podeAtribuir(papel, treinadorId, aluno)) return;
    try {
      const resultado = await operacao.executar<Api['Identificador']>('/treinos', {
        method: 'POST',
        body: { alunoId: aluno.id, modeloId: modelo.id },
      });
      if (resultado) {
        onClose();
        router.push(paths.treino.details(String(resultado.id)));
      }
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={onClose}>
      <DialogTitle>Atribuir {modelo.nome}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2">
            Selecione um aluno ativo. A atribuição cria uma cópia independente do modelo.
          </Typography>
          <BuscaAluno apenasAtivos selecionar={setAluno} />
          {aluno && (
            <Chip
              color="primary"
              label={'Selecionado · ' + aluno.nome + ' · cadastro #' + aluno.id}
            />
          )}
          {operacao.erro && <Alert severity="error">{operacao.erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button
          variant="contained"
          disabled={!aluno || !podeAtribuir(papel, treinadorId, aluno) || operacao.ocupado}
          onClick={() => {
            void atribuir();
          }}
        >
          Atribuir treino
        </Button>
      </DialogActions>
    </Dialog>
  );
}

function EstadoVazio({
  icone,
  titulo,
  texto,
  acaoSecundaria,
}: {
  icone: 'modelos' | 'alunos';
  titulo: string;
  texto: string;
  acaoSecundaria?: React.ReactNode;
}) {
  return (
    <Stack
      sx={{
        alignItems: 'center',
        textAlign: 'center',
        py: 7,
        px: 2,
        border: 1,
        borderColor: 'divider',
        borderRadius: 2,
      }}
    >
      <Box sx={{ color: 'primary.main', mb: 1.5 }}>
        <IconeTreino nome={icone} width={36} />
      </Box>
      <Typography variant="h6">{titulo}</Typography>
      <Typography color="text.secondary" variant="body2">
        {texto}
      </Typography>
      {acaoSecundaria}
    </Stack>
  );
}

function TreinosAluno() {
  const { papel, treinadorId } = useDadosTreino();
  const [aluno, setAluno] = useState<AlunoSelecao | null>(null);
  const [buscar, setBuscar] = useState(true);
  return (
    <Stack spacing={2}>
      <TituloCatalogo
        titulo="Treinos de alunos"
        acao="Selecionar aluno"
        onNovo={buscar ? undefined : () => setBuscar(true)}
      />
      {buscar && (
        <BuscaAluno
          selecionar={(a) => {
            setAluno(a);
            setBuscar(false);
          }}
        />
      )}
      {aluno && !buscar && (
        <>
          <Typography variant="h6">Treinos de {aluno.nome}</Typography>
          {podeAtribuir(papel, treinadorId, aluno) && (
            <TriagemAluno key={'triagem' + aluno.id} alunoId={aluno.id} nome={aluno.nome} />
          )}
          <ListaTreinosAluno key={aluno.id} alunoId={aluno.id} />
        </>
      )}
    </Stack>
  );
}

function ListaTreinosAluno({ alunoId }: { alunoId: number }) {
  const { academia, conta, papel } = useDadosTreino();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const consulta = useRecursoTreino<Api['PaginaResumoTreino']>(
    '/alunos/' + alunoId + '/treinos?' + consultaExercicios(page, size, '')
  );
  const total = useTotalTreino(
    JSON.stringify([conta, academia, papel, alunoId, size]),
    consulta.data?.total
  );
  if (!consulta.isLoading && !consulta.error && !consulta.data?.items.length) {
    return (
      <Typography variant="body2" color="text.secondary">
        Nenhum treino atribuído
      </Typography>
    );
  }
  return (
    <>
      <EstadoConsulta
        carregando={consulta.isLoading}
        erro={consulta.error}
        atualizar={() => {
          void consulta.atualizar();
        }}
        vazio={!consulta.data?.items.length}
      >
        <Box
          sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)' }, gap: 2 }}
        >
          {consulta.data?.items.map((t) => (
            <Card key={t.id} sx={{ p: 2.5 }}>
              <Stack
                direction="row"
                sx={{
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 1,
                }}
              >
                <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere' }}>
                  {t.nome}
                </Typography>
                <Label
                  color={
                    t.status === 'concluido'
                      ? 'success'
                      : t.status === 'em_andamento'
                        ? 'info'
                        : 'warning'
                  }
                >
                  {
                    { pendente: 'Pendente', em_andamento: 'Em andamento', concluido: 'Concluído' }[
                      t.status
                    ]
                  }
                </Label>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                {t.tipo || 'Sem tipo'} · {t.frequenciaSemanal}x por semana
              </Typography>
              <Button
                component={Link}
                variant="soft"
                color="primary"
                endIcon={<Iconify icon="solar:arrow-right-linear" />}
                href={paths.treino.details(String(t.id))}
              >
                Ver treino
              </Button>
            </Card>
          ))}
        </Box>
      </EstadoConsulta>
      {!consulta.error && total > size && (
        <PaginacaoTreino page={page} size={size} total={total} onPage={setPage} onSize={setSize} />
      )}
    </>
  );
}
