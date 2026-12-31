import type { Api } from 'src/lib/treinopp';

import dynamic from 'next/dynamic';
import { useState, useEffect } from 'react';

import {
  Box,
  Card,
  Link,
  Stack,
  Button,
  Dialog,
  ButtonBase,
  Typography,
  IconButton,
  DialogTitle,
  DialogContent,
  LinearProgress,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';

import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { mostrarData, descricaoDias, mostrarAtividade } from 'src/features/acompanhamento/regras';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { EmptyContent } from 'src/components/empty-content';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useAuthContext } from 'src/auth/hooks';

import { consultarCarteira } from './regras';
import { Erro, Paginas, useCentral } from './consulta';
import { BuscaCentral, CabecalhoCentral } from '../layout';

const TriagemAluno = dynamic(
  () => import('src/features/treinos/triagem-aluno').then((m) => m.TriagemAluno),
  { loading: () => <LinearProgress aria-label="Carregando triagem" /> }
);
const AtribuirTreino = dynamic(() => import('./atribuir-treino').then((m) => m.AtribuirTreino), {
  loading: () => <LinearProgress aria-label="Carregando modelos" />,
});
const filtros = [
  ['todos', 'Todos', 'solar:users-group-rounded-bold-duotone', 'primary'],
  ['retornos', 'Retornos', 'solar:clock-circle-bold-duotone', 'warning'],
  ['inativos', '14+ dias sem atividade', 'solar:calendar-bold-duotone', 'error'],
  ['semTreino', 'Sem treino ativo', 'solar:dumbbell-large-linear', 'info'],
] as const;
type Filtro = (typeof filtros)[number][0];

export function Carteira() {
  const espaco = useEspacoAtual();
  const [busca, setBusca] = useState('');
  const [nome, setNome] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [page, setPage] = useState(0);
  const [destino, setDestino] = useState<Api['CentralAluno']>();
  const [ficha, setFicha] = useState<Api['CentralAluno']>();
  useEffect(() => {
    const timer = setTimeout(() => {
      setNome(busca);
      setPage(0);
    }, 250);
    return () => clearTimeout(timer);
  }, [busca]);
  const { data, error, mutate, isValidating } = useCentral<Api['CentralCarteira']>(
    consultarCarteira(nome, filtro, page)
  );
  if (espaco.error) return <Erro erro={espaco.error} repetir={espaco.mutate} />;
  const fuso = espaco.data?.fuso;
  return (
    <Stack spacing={2.5}>
      <Box
        role="group"
        aria-label="Filtrar alunos"
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', md: 'repeat(4,minmax(0,1fr))' },
          gap: { xs: 1, md: 2 },
        }}
      >
        {filtros.map(([key, label, icon, color]) => (
          <Card
            key={key}
            sx={{
              border: 1,
              borderColor: filtro === key ? 'primary.main' : 'divider',
              boxShadow: 'none',
            }}
          >
            <ButtonBase
              aria-pressed={filtro === key}
              onClick={() => {
                setFiltro(key);
                setPage(0);
              }}
              sx={{
                p: { xs: 1.5, sm: 2 },
                height: 1,
                width: 1,
                gap: 1.5,
                textAlign: 'left',
                justifyContent: 'space-between',
                bgcolor: filtro === key ? 'action.selected' : undefined,
                '&:hover': { bgcolor: 'action.hover' },
                '&.Mui-focusVisible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -4,
                },
              }}
            >
              <Box sx={{ flex: 1, display: 'grid', gap: 0.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.4 }}>
                  {label}
                </Typography>
                <Typography variant="h4" component="span">
                  {error ? '—' : (data?.[key] ?? '…')}
                </Typography>
              </Box>
              <Iconify
                width={30}
                icon={icon}
                sx={{ color: color + '.main', display: { xs: 'none', sm: 'inline-flex' } }}
              />
            </ButtonBase>
          </Card>
        ))}
      </Box>
      <Card aria-busy={isValidating}>
        <Box sx={{ p: 2.5 }}>
          <CabecalhoCentral titulo="Carteira de alunos">
            <BuscaCentral rotulo="Buscar aluno" valor={busca} mudar={setBusca} />
          </CabecalhoCentral>
        </Box>
        {!!data?.items.length && !error && (
          <Box
            aria-hidden
            sx={{
              display: { xs: 'none', md: 'grid' },
              gridTemplateColumns: 'minmax(0,1.2fr) minmax(0,1fr) 200px',
              gap: 2.5,
              bgcolor: 'background.neutral',
              color: 'text.secondary',
              typography: 'subtitle2',
              px: 2.5,
              py: 1.25,
            }}
          >
            <span>Aluno</span>
            <span>Treino e progresso</span>
            <Box sx={{ textAlign: 'right' }}>Ações</Box>
          </Box>
        )}
        {error ? (
          <Erro erro={error} repetir={mutate} />
        ) : !data || !fuso ? (
          <LinearProgress aria-label="Carregando alunos" />
        ) : (
          <>
            {!data.items.length && (
              <EmptyContent
                title={
                  nome
                    ? 'Nenhum aluno encontrado'
                    : filtro === 'todos'
                      ? 'Nenhum aluno cadastrado'
                      : 'Nenhum aluno neste filtro'
                }
                action={
                  nome || filtro !== 'todos' ? (
                    <Button
                      onClick={() => {
                        setBusca('');
                        setFiltro('todos');
                        setPage(0);
                      }}
                    >
                      Limpar filtros
                    </Button>
                  ) : (
                    <Button component={RouterLink} href="/aluno/list/">
                      Ver alunos
                    </Button>
                  )
                }
              />
            )}
            {data.items.map((aluno) => (
              <Linha
                key={aluno.id}
                aluno={aluno}
                fuso={fuso}
                abrir={() => setFicha(aluno)}
                atribuir={() => setDestino(aluno)}
              />
            ))}
            <Paginas total={data.total} page={page} mudar={setPage} />
          </>
        )}
      </Card>
      {destino && (
        <AtribuirTreino
          aluno={destino}
          fechar={() => setDestino(undefined)}
          concluido={() => {
            setDestino(undefined);
            void mutate();
          }}
        />
      )}
      {ficha && (
        <Dialog
          open
          fullWidth
          maxWidth="md"
          aria-labelledby="titulo-triagem-central"
          onClose={() => {
            setFicha(undefined);
            void mutate();
          }}
        >
          <DialogTitle
            id="titulo-triagem-central"
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              overflowWrap: 'anywhere',
            }}
          >
            Triagem · {ficha.nome}
            <IconButton
              aria-label="Fechar triagem"
              onClick={() => {
                setFicha(undefined);
                void mutate();
              }}
            >
              <Iconify icon="mingcute:close-line" />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <TriagemAluno alunoId={ficha.id} nome={ficha.nome} />
          </DialogContent>
        </Dialog>
      )}
    </Stack>
  );
}

function Linha({
  aluno: a,
  fuso,
  abrir,
  atribuir,
}: {
  aluno: Api['CentralAluno'];
  fuso: string;
  abrir: () => void;
  atribuir: () => void;
}) {
  const { selection } = useAuthContext();
  const semTreino = !a.treinoId && a.status === 'ativo';
  const acompanhamento = '/acompanhamento/?alunoId=' + a.id;
  return (
    <Box
      component="article"
      aria-label={a.nome}
      sx={{
        display: 'grid',
        alignItems: 'center',
        px: { xs: 2, md: 2.5 },
        py: 1.75,
        gap: { xs: 1.5, md: 2.5 },
        gridTemplateColumns: { md: 'minmax(0,1.2fr) minmax(0,1fr) 200px' },
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <AvatarCadastro
          nome={a.nome}
          fotoId={selection?.role === 'OWNER' ? a.fotoId : undefined}
          sx={{
            bgcolor: a.retornar ? 'warning.lighter' : 'action.selected',
            color: a.retornar ? 'warning.dark' : 'primary.main',
            fontSize: 14,
          }}
        />
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="subtitle2">
            <Link component={RouterLink} color="inherit" href={'/aluno/' + a.id + '/'}>
              {a.nome}
            </Link>{' '}
            {a.status !== 'ativo' && <Label>{a.status}</Label>}
          </Typography>
          <Typography
            variant="caption"
            color={a.diasSemAtividade >= 14 ? 'warning.dark' : 'text.secondary'}
          >
            {a.ultimaAtividade
              ? 'Atividade em ' + mostrarAtividade(a.ultimaAtividade, fuso)
              : a.diasSemAtividade > 0
                ? 'Sem atividade há ' + descricaoDias(a.diasSemAtividade)
                : 'Cadastro de hoje'}
          </Typography>
          {a.retornoEm && (
            <Box>
              <Label color={a.retornar ? 'warning' : 'default'}>
                Retorno · {mostrarData(a.retornoEm)}
              </Label>
            </Box>
          )}
        </Box>
      </Stack>
      <Stack spacing={0.5} sx={{ minWidth: 0 }}>
        {a.treinoId ? (
          <Link
            component={RouterLink}
            variant="subtitle2"
            href={paths.treino.details(String(a.treinoId))}
            sx={{ overflowWrap: 'anywhere' }}
          >
            {a.treino}
          </Link>
        ) : a.temTreinoConcluido ? (
          <Box>
            <Label color="success">Treino concluído</Label>
          </Box>
        ) : (
          <Typography variant="body2" color="text.secondary">
            Sem treino
          </Typography>
        )}
        {a.seriesPrevistas > 0 && (
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            <LinearProgress
              aria-label={'Séries de ' + a.nome}
              variant="determinate"
              value={Math.min(100, (100 * a.seriesFeitas) / a.seriesPrevistas)}
              sx={{ flex: 1 }}
            />
            <Typography variant="caption">
              {a.seriesFeitas}/{a.seriesPrevistas} séries
            </Typography>
          </Stack>
        )}
      </Stack>
      <Stack
        direction="row"
        sx={{
          gap: 0.5,
          justifyContent: { xs: 'space-between', md: 'flex-end' },
          alignItems: 'center',
        }}
      >
        {semTreino ? (
          <Button
            variant="soft"
            color="primary"
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={atribuir}
          >
            {a.temTreinoConcluido ? 'Próximo treino' : 'Atribuir treino'}
          </Button>
        ) : (
          <Button
            variant="soft"
            color="primary"
            component={RouterLink}
            href={acompanhamento}
            startIcon={<Iconify icon="solar:clipboard-check-bold-duotone" />}
          >
            Acompanhar
          </Button>
        )}
        <MenuAcoes
          nome={'Opções de ' + a.nome}
          opcoes={[
            semTreino && {
              rotulo: 'Acompanhar',
              icone: 'solar:clipboard-check-bold-duotone',
              href: acompanhamento,
            },
            {
              rotulo: 'Atendimento',
              icone: 'solar:chat-round-dots-bold-duotone',
              href: '/atendimento/?alunoId=' + a.id,
            },
            { rotulo: 'Triagem', icone: 'solar:user-id-bold-duotone', executar: abrir },
            {
              rotulo: 'Evolução',
              icone: 'solar:history-bold',
              href: '/central/?aba=historico&alunoId=' + a.id,
            },
          ]}
        />
      </Stack>
    </Box>
  );
}
