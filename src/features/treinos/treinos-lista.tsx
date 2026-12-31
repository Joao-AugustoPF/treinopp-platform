'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';

import {
  Box,
  Tab,
  Tabs,
  Card,
  Alert,
  Stack,
  Button,
  Skeleton,
  Collapse,
  ButtonBase,
  Typography,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { DashboardContent } from 'src/layouts/dashboard';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { RoleBasedGuard } from 'src/auth/guard';

import { IconeTreino } from './visual/icone';
import { Equipamentos } from './equipamentos';
import { TriagemAluno } from './triagem-aluno';
import { CatalogoExercicios } from './catalogo';
import { ListaModelos } from './prescricao/modelos';
import { TituloCatalogo } from './visual/controles';
import { useFusoTreino, useDadosTreino, useRecursoTreino } from './dados';
import { EstadoConsulta, useTotalTreino, PaginacaoTreino } from './componentes';
import { dataTreino, podeAtribuir, frequenciaSemanal, consultaExercicios } from './regras';
import {
  BuscaAluno,
  AlunoEscolhido,
  AtribuirModelo,
  type AlunoSelecao,
} from './prescricao/atribuicao';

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
  const abas = ['modelos', 'alunos', 'exercicios', 'equipamentos'];
  const aba =
    params.get('triagem') === '1' ? 1 : Math.max(0, abas.indexOf(params.get('aba') ?? ''));
  function setAba(valor: number) {
    const destino = new URL(window.location.href);
    destino.searchParams.delete('triagem');
    destino.searchParams.delete('alunoId');
    if (valor) destino.searchParams.set('aba', abas[valor]);
    else destino.searchParams.delete('aba');
    window.history.replaceState(null, '', destino);
  }
  const [equipamento, setEquipamento] = useState('');
  return (
    <DashboardContent>
      <Tabs
        aria-label="Treinos"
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

function TreinosAluno() {
  const { papel, treinadorId } = useDadosTreino();

  const [atribuir, setAtribuir] = useState(false);
  const params = useSearchParams();
  const [triagem, setTriagem] = useState(params.get('triagem') === '1');
  const id = params.get('alunoId') ?? '';
  const valido = /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  const consulta = useRecursoTreino<Api['Aluno']>(
    valido && (papel === 'OWNER' || (papel === 'TRAINER' && treinadorId)) ? '/alunos/' + id : null
  );
  const aluno =
    !consulta.error &&
    (papel === 'OWNER' || (!!treinadorId && consulta.data?.treinadorId === treinadorId))
      ? consulta.data
      : undefined;
  function selecionar(cadastro: AlunoSelecao | null) {
    const destino = new URL(window.location.href);
    if (cadastro) destino.searchParams.set('alunoId', String(cadastro.id));
    else destino.searchParams.delete('alunoId');
    window.history.replaceState(null, '', destino);
    setTriagem(params.get('triagem') === '1');
  }
  const ativo = !!aluno && podeAtribuir(papel, treinadorId, aluno);
  return (
    <Stack sx={{ gap: 2 }}>
      <TituloCatalogo
        semMargem
        titulo="Treinos de alunos"
        acaoCurta="Atribuir"
        acao="Atribuir modelo"
        onNovo={ativo ? () => setAtribuir(true) : undefined}
      />
      {!id && <BuscaAluno selecionar={selecionar} />}
      {id &&
        !aluno &&
        (consulta.isLoading ? (
          <Skeleton variant="rounded" height={76} />
        ) : (
          <Alert
            severity="warning"
            action={<Button onClick={() => selecionar(null)}>Trocar aluno</Button>}
          >
            Cadastro indisponível.
          </Alert>
        ))}
      {aluno && (
        <>
          <AlunoEscolhido aluno={aluno} trocar={() => selecionar(null)} />
          {atribuir && ativo && (
            <AtribuirModelo alunoInicial={aluno} onClose={() => setAtribuir(false)} />
          )}
          {ativo && (
            <Button
              aria-expanded={triagem}
              onClick={() => setTriagem(!triagem)}
              color="inherit"
              sx={{
                justifyContent: 'start',
                px: 1.25,
                minHeight: 44,
                borderBottom: 1,
                borderColor: 'divider',
                '& .MuiButton-endIcon': {
                  ml: 'auto',
                  transform: triagem ? 'rotate(180deg)' : 'none',
                },
              }}
              startIcon={<Iconify icon="solar:document-text-bold-duotone" />}
              endIcon={<IconeTreino nome="abrir" />}
            >
              Triagem e treino personalizado
            </Button>
          )}
          {ativo && (
            <Collapse mountOnEnter in={triagem}>
              <TriagemAluno key={'triagem' + aluno.id} alunoId={aluno.id} nome={aluno.nome} />
            </Collapse>
          )}
          <ListaTreinosAluno key={aluno.id} alunoId={aluno.id} />
        </>
      )}
    </Stack>
  );
}

function ListaTreinosAluno({ alunoId }: { alunoId: number }) {
  const { academia, conta, papel } = useDadosTreino();
  const fuso = useFusoTreino();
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
        Este aluno ainda não tem treinos.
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
        <Card
          component="ul"
          variant="outlined"
          sx={{ p: 0, m: 0, listStyle: 'none', boxShadow: 'none' }}
        >
          {consulta.data?.items.map((t) => (
            <Box
              component="li"
              key={t.id}
              sx={{ '& + li': { borderTop: 1, borderColor: 'divider' } }}
            >
              <ButtonBase
                component={Link}
                aria-label={'Ver treino ' + t.nome}
                href={paths.treino.details(String(t.id))}
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.5,
                  width: 1,
                  p: { xs: 1.75, sm: 2.25 },
                  textAlign: 'left',
                  '&:hover': { bgcolor: 'action.hover' },
                  '&.Mui-focusVisible': {
                    outline: '2px solid',
                    outlineColor: 'primary.main',
                    outlineOffset: -3,
                  },
                }}
              >
                <Box
                  component="span"
                  sx={{
                    flex: 1,
                    display: 'flex',
                    alignItems: { xs: 'start', sm: 'center' },
                    gap: { xs: 1, sm: 2 },
                    flexDirection: { xs: 'column', sm: 'row' },
                    minWidth: 0,
                  }}
                >
                  <Box component="span" sx={{ flex: 1, overflowWrap: 'anywhere', minWidth: 0 }}>
                    <Typography variant="subtitle1" component="span" sx={{ display: 'block' }}>
                      {t.nome}
                    </Typography>
                    <Typography
                      variant="body2"
                      component="span"
                      sx={{ display: 'block', color: 'text.secondary' }}
                    >
                      {[
                        t.tipo,
                        frequenciaSemanal(t.frequenciaSemanal),
                        fuso && dataTreino(t.criadoEm, fuso),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Typography>
                  </Box>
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
                      {
                        pendente: 'Pendente',
                        em_andamento: 'Em andamento',
                        concluido: 'Concluído',
                      }[t.status]
                    }
                  </Label>
                </Box>
                <IconeTreino nome="avancar" />
              </ButtonBase>
            </Box>
          ))}
        </Card>
      </EstadoConsulta>
      {!consulta.error && total > size && (
        <PaginacaoTreino page={page} size={size} total={total} onPage={setPage} onSize={setSize} />
      )}
    </>
  );
}
