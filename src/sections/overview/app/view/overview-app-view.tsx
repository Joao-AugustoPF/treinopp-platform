'use client';

import type { Api, Page } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Card,
  Grid,
  Alert,
  Button,
  Skeleton,
  CardHeader,
  Typography,
  CardContent,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { CONFIG } from 'src/global-config';
import { DashboardContent } from 'src/layouts/dashboard';
import { consultarCaixa } from 'src/features/caixa/caixa-dados';
import { request, academyPath, errorMessage } from 'src/lib/treinopp';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { dataCivilNoFuso } from 'src/features/gym-plans/financeiro-regras';
import { descricaoAlunos, mostrarAtividade } from 'src/features/acompanhamento/regras';

import { Iconify } from 'src/components/iconify';
import { SvgColor } from 'src/components/svg-color';

import { useAuthContext } from 'src/auth/hooks';

import { Destaques, CabecalhoDoDia } from './destaques';
import {
  CourseReminders,
  AnalyticsWidgetSummary,
  EcommerceSalesOverview,
} from './dashboard-widgets';
import {
  ocupacaoAula,
  destaquesDoDia,
  upcomingEvents,
  dashboardRoutes,
  dashboardQueries,
  podeConsultarCaixa,
} from '../dashboard-data';

import type { DashboardEvent, DashboardQuery } from '../dashboard-data';

type Scope = { accountId: number; academyId: number; role: string };

function useDashboardPage<T>(scope: Scope, query: DashboardQuery | undefined) {
  const path = query?.path;
  const previous = useRef(path);
  const [resource, search] = (path || '').split('?');
  const filters = new URLSearchParams(search);
  const eventQuery = !!query && ['classes', 'agenda', 'reservations'].includes(query.key);
  if (eventQuery) {
    filters.delete('inicio');
    filters.delete('fim');
  }
  const result = useSWR<Page<T>>(
    path
      ? ['dashboard', scope.accountId, scope.academyId, scope.role, resource, filters.toString()]
      : null,
    () => request<Page<T>>(academyPath(scope.academyId, path!)),
    eventQuery ? { dedupingInterval: 0, revalidateOnFocus: false } : undefined
  );
  const { mutate } = result;
  useEffect(() => {
    if (previous.current !== path) {
      previous.current = path;
      if (eventQuery) void mutate();
    }
  }, [path, eventQuery, mutate]);
  return result;
}

function QueryError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" onClick={retry}>
          Tentar novamente
        </Button>
      }
    >
      {errorMessage(error)}
    </Alert>
  );
}

function Summary({
  scope,
  query,
  title,
  href,
  icon,
  cor,
  descricao,
}: {
  scope: Scope;
  query: DashboardQuery;
  title: string;
  href: string;
  icon: string;
  cor: 'primary' | 'info' | 'warning' | 'success';
  descricao?: string;
}) {
  const { data, error, mutate } = useDashboardPage(scope, query);
  if (error) return <QueryError error={error} retry={() => void mutate()} />;
  if (!data) return <Skeleton variant="rounded" height={110} />;
  return (
    <AnalyticsWidgetSummary
      titulo={title}
      total={data.total}
      href={href}
      icon={icon}
      cor={cor}
      descricao={descricao}
    />
  );
}

function Events({
  query,
  now,
  fuso,
  data,
  error,
  retry,
}: {
  query: DashboardQuery;
  now: number;
  fuso: string;
  data?: Page<DashboardEvent>;
  error: unknown;
  retry: () => void;
}) {
  const events = data ? upcomingEvents(data.items, now).slice(0, 5) : [];
  const format = (date: string) =>
    new Intl.DateTimeFormat('pt-BR', {
      timeZone: fuso,
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(new Date(date));
  return (
    <Card sx={{ height: 1 }}>
      <CardHeader
        sx={{ p: { xs: 1.5, md: 2 }, pb: 1 }}
        title={query.key === 'reservations' ? 'Próximas reservas' : 'Próximos horários'}
        action={
          query.key === 'classes' && (
            <Button component={RouterLink} href={dashboardRoutes.classes} size="small">
              Ver aulas
            </Button>
          )
        }
      />
      <CardContent sx={{ p: { xs: 1.5, md: 2 }, pt: 0, '&:last-child': { pb: 2 } }}>
        {error ? (
          <QueryError error={error} retry={retry} />
        ) : !data ? (
          <Skeleton height={64} />
        ) : !events.length ? (
          <Typography color="text.secondary">Nenhum horário próximo encontrado.</Typography>
        ) : (
          <CourseReminders
            list={events.map((event) => ({
              event,
              horario: format(event.inicio),
              ocupacao: query.key === 'classes' ? ocupacaoAula(event) : null,
            }))}
          />
        )}
      </CardContent>
    </Card>
  );
}

function Caixa({ scope, mes }: { scope: Scope; mes: string }) {
  const { data, error, mutate, isLoading } = useSWR(
    ['caixa-resumo', String(scope.accountId), String(scope.academyId), scope.role, mes],
    () => consultarCaixa(String(scope.academyId), mes)
  );
  return (
    <Card sx={{ height: 1 }}>
      <CardHeader
        sx={{ p: { xs: 1.5, md: 2 }, pb: 1 }}
        title="Caixa do mês"
        subheader={mes.split('-').reverse().join('/')}
        action={
          <Button component={RouterLink} href={dashboardRoutes.cash} size="small">
            Financeiro
          </Button>
        }
      />
      <CardContent sx={{ p: { xs: 1.5, md: 2 }, pt: 0, '&:last-child': { pb: 2 } }}>
        {error ? (
          <QueryError error={error} retry={() => void mutate()} />
        ) : isLoading || !data ? (
          <Skeleton height={110} />
        ) : (
          <EcommerceSalesOverview dados={data} />
        )}
      </CardContent>
    </Card>
  );
}

function Acompanhamento({
  consulta,
  fuso,
}: {
  consulta: ReturnType<typeof useDashboardPage<Api['AcompanhamentoAluno']>>;
  fuso?: string;
}) {
  const { data, error, mutate } = consulta;
  return (
    <Card>
      <CardHeader
        sx={{ p: { xs: 1.5, md: 2 }, pb: 0.5 }}
        title="Alunos para acompanhar"
        subheader={
          data
            ? descricaoAlunos(data.total) + ' · inativos ou sem atividade há pelo menos 14 dias'
            : 'Inativos ou sem atividade há pelo menos 14 dias'
        }
        action={
          <Button component={RouterLink} href={dashboardRoutes.monitoring + '?dias=14'}>
            Ver lista
          </Button>
        }
      />
      <CardContent sx={{ p: { xs: 1.5, md: 2 }, pt: 0.5, '&:last-child': { pb: 2 } }}>
        {error ? (
          <QueryError error={error} retry={() => void mutate()} />
        ) : !data ? (
          <Skeleton height={64} />
        ) : !data.items.length ? (
          <Typography color="text.secondary">Nenhum aluno neste filtro.</Typography>
        ) : (
          <Box sx={{ display: 'grid', gap: 1 }}>
            {data.items.slice(0, 3).map((aluno) => (
              <Button
                key={aluno.id}
                component={RouterLink}
                href={'/aluno/' + aluno.id + '/'}
                sx={{
                  justifyContent: 'space-between',
                  textAlign: 'left',
                  p: 1.5,
                  bgcolor: 'action.hover',
                }}
                endIcon={<Iconify icon="solar:arrow-right-linear" />}
              >
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography variant="subtitle2">{aluno.nome}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {!aluno.ultimaAtividade
                      ? 'Sem atividade registrada'
                      : 'Última atividade · ' +
                        (fuso
                          ? mostrarAtividade(aluno.ultimaAtividade, fuso)
                          : 'Fuso indisponível')}
                  </Typography>
                </Box>
              </Button>
            ))}
          </Box>
        )}
      </CardContent>
    </Card>
  );
}

function DashboardForScope({
  scope,
  trainerId,
  name,
}: {
  scope: Scope;
  trainerId?: number | null;
  name?: string;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') setNow(Date.now());
    };
    const timer = window.setInterval(refresh, 60000);
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const role =
    scope.role === 'OWNER' ||
    scope.role === 'SUPPORT' ||
    scope.role === 'TRAINER' ||
    scope.role === 'USER'
      ? scope.role
      : undefined;
  const queries = dashboardQueries(role, trainerId, now, { pageSizeInativos: 3 });
  const indicadores = queries.filter((q) => ['students', 'trainers', 'classes'].includes(q.key));
  const academy = useEspacoAtual();
  const eventQuery = queries.find((q) => ['classes', 'agenda', 'reservations'].includes(q.key));
  const events = useDashboardPage<DashboardEvent>(scope, eventQuery);
  const inativos = queries.find((query) => query.key === 'inactive');
  const acompanhamento = useDashboardPage<Api['AcompanhamentoAluno']>(scope, inativos);
  const destaques = destaquesDoDia({
    role,
    trainerId,
    now,
    fuso: academy.error ? undefined : academy.data?.fuso,
    eventos: events.error ? undefined : events.data?.items,
    inativos: acompanhamento.error ? undefined : acompanhamento.data?.total,
  });
  const shortcuts =
    role === 'USER'
      ? [
          { title: 'Meu perfil', href: dashboardRoutes.account, icon: 'solar:user-bold-duotone' },
          {
            title: 'Comunidade',
            href: dashboardRoutes.community,
            icon: 'conversa',
          },
        ]
      : [
          ...(role === 'TRAINER' && trainerId && trainerId > 0
            ? [
                {
                  title: 'Minha agenda',
                  href: dashboardRoutes.agenda(trainerId),
                  icon: 'solar:clock-circle-bold-duotone',
                },
                {
                  title: 'Avaliações',
                  href: dashboardRoutes.evaluations(trainerId),
                  icon: 'solar:check-circle-bold-duotone',
                },
              ]
            : []),
          ...(role === 'OWNER' || role === 'SUPPORT' || role === 'TRAINER'
            ? [
                {
                  title: role === 'TRAINER' ? 'Meus alunos' : 'Alunos',
                  href: dashboardRoutes.students,
                  icon: 'solar:users-group-rounded-linear',
                },
                {
                  title: 'Aulas',
                  href: dashboardRoutes.classes,
                  icon: 'solar:clock-circle-bold-duotone',
                },
                {
                  title: 'Atendimento',
                  href: dashboardRoutes.inbox,
                  icon: 'conversa',
                },
              ]
            : []),
          ...(role === 'OWNER' || role === 'TRAINER'
            ? [
                {
                  title: 'Central',
                  href: dashboardRoutes.central,
                  icon: 'solar:chart-2-bold-duotone',
                },
                {
                  title: 'Treinos',
                  href: dashboardRoutes.workouts,
                  icon: 'solar:dumbbell-small-linear',
                },
              ]
            : []),
          ...(role === 'OWNER' || role === 'SUPPORT'
            ? [{ title: 'Treinadores', href: dashboardRoutes.trainers, icon: 'solar:user-id-bold' }]
            : []),
          ...(role
            ? [{ title: 'Avisos', href: dashboardRoutes.notifications, icon: 'solar:bell-bold' }]
            : []),
        ];
  return (
    <DashboardContent maxWidth="xl">
      <Grid container spacing={{ xs: 1.5, md: 2 }}>
        <Grid size={12}>
          <CabecalhoDoDia now={now} fuso={academy.data?.fuso} nome={name} />
        </Grid>
        {!!destaques.length && (
          <Grid size={{ xs: 12, md: 7 }}>
            <Destaques itens={destaques} />
          </Grid>
        )}
        <Grid size={{ xs: 12, md: destaques.length ? 5 : 12 }}>
          <Card sx={{ height: 1 }}>
            <CardHeader title="Atalhos" sx={{ p: 2, pb: 0.75 }} />
            <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns:
                    'repeat(' + Math.max(1, Math.min(3, shortcuts.length)) + ',minmax(0,1fr))',
                  gap: 1,
                }}
              >
                {shortcuts.slice(0, 3).map((item, i) => (
                  <Button
                    key={item.href}
                    component={RouterLink}
                    href={item.href}
                    variant="soft"
                    color={i === 0 ? 'primary' : i === 1 ? 'info' : 'success'}
                    sx={{
                      minHeight: { xs: 80, md: 86 },
                      minWidth: 0,
                      whiteSpace: 'normal',
                      overflowWrap: 'anywhere',
                      fontSize: { xs: 12, sm: 13 },
                      textAlign: 'center',
                      gap: 1,
                      px: 0.5,
                      flexDirection: 'column',
                      '& .MuiButton-startIcon': { m: 0, flexShrink: 0 },
                    }}
                    startIcon={
                      item.icon === 'conversa' ? (
                        <SvgColor
                          src={CONFIG.assetsDir + '/assets/icons/navbar/ic-chat.svg'}
                          sx={{ width: 20, height: 20 }}
                        />
                      ) : (
                        <Iconify icon={item.icon} width={20} />
                      )
                    }
                  >
                    {item.title}
                  </Button>
                ))}
              </Box>
              {shortcuts.length > 3 && (
                <Box
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                    mt: 1.5,
                    gap: 0.5,
                    columnGap: 1,
                  }}
                >
                  {shortcuts.slice(3).map((item) => (
                    <Button
                      component={RouterLink}
                      href={item.href}
                      key={item.href}
                      color="inherit"
                      sx={{
                        minHeight: 42,
                        justifyContent: 'flex-start',
                        minWidth: 0,
                        px: 1,
                        whiteSpace: 'normal',
                        textAlign: 'left',
                        overflowWrap: 'anywhere',
                        '& .MuiButton-startIcon': { color: 'text.secondary' },
                      }}
                      startIcon={
                        item.icon === 'conversa' ? (
                          <SvgColor
                            src={CONFIG.assetsDir + '/assets/icons/navbar/ic-chat.svg'}
                            sx={{ width: 20, height: 20 }}
                          />
                        ) : (
                          <Iconify icon={item.icon} width={20} />
                        )
                      }
                    >
                      {item.title}
                    </Button>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
        {academy.error && (
          <Grid size={12}>
            <QueryError error={academy.error} retry={() => void academy.mutate()} />
          </Grid>
        )}
        {indicadores.map((query) => {
          const config = {
            students: {
              title: role === 'TRAINER' ? 'Meus alunos ativos' : 'Alunos ativos',
              href: dashboardRoutes.students,
              icon: 'solar:users-group-rounded-linear',
              cor: 'primary',
            },
            trainers: {
              title: 'Treinadores ativos',
              href: dashboardRoutes.trainers,
              icon: 'solar:user-id-bold',
              cor: 'info',
            },
            classes: {
              title: 'Aulas nos próximos 7 dias',
              href: dashboardRoutes.classes,
              icon: 'solar:clock-circle-bold-duotone',
              cor: 'success',
            },
          } as const;
          if (!(query.key in config)) return null;
          const item = config[query.key as keyof typeof config];
          return (
            <Grid
              key={query.key}
              size={{
                xs: 12,
                sm: 12 / indicadores.length,
              }}
            >
              {query.key === 'classes' ? (
                events.error ? (
                  <QueryError error={events.error} retry={() => void events.mutate()} />
                ) : !events.data ? (
                  <Skeleton variant="rounded" height={110} />
                ) : (
                  <AnalyticsWidgetSummary
                    titulo={item.title}
                    total={events.data.total}
                    href={item.href}
                    icon={item.icon}
                    cor={item.cor}
                  />
                )
              ) : (
                <Summary scope={scope} query={query} {...item} />
              )}
            </Grid>
          );
        })}
        {eventQuery &&
          (academy.isLoading ? (
            <Grid size={12}>
              <Skeleton height={100} />
            </Grid>
          ) : academy.data && !academy.error ? (
            <>
              <Grid size={{ xs: 12, lg: podeConsultarCaixa(role) ? 7 : 12 }}>
                <Events
                  query={eventQuery}
                  now={now}
                  fuso={academy.data.fuso}
                  data={events.data}
                  error={events.error}
                  retry={() => void events.mutate()}
                />
              </Grid>
              {podeConsultarCaixa(role) && (
                <Grid size={{ xs: 12, lg: 5 }}>
                  <Caixa
                    scope={scope}
                    mes={dataCivilNoFuso(new Date(now), academy.data.fuso).slice(0, 7)}
                  />
                </Grid>
              )}
            </>
          ) : null)}
        {inativos && (
          <Grid size={12}>
            <Acompanhamento consulta={acompanhamento} fuso={academy.data?.fuso} />
          </Grid>
        )}
        {role === 'TRAINER' && !(trainerId && trainerId > 0) && (
          <Grid size={12}>
            <Alert severity="warning">
              Seu vínculo ainda não tem um treinador associado. Entre em contato com a
              administração.
            </Alert>
          </Grid>
        )}
      </Grid>
    </DashboardContent>
  );
}

export function OverviewAppView() {
  const { account, selection, membership, user } = useAuthContext();
  if (!account || !selection)
    return (
      <Box sx={{ p: 3 }}>
        <Skeleton height={100} />
      </Box>
    );
  const scope = { accountId: account.id, academyId: selection.academyId, role: selection.role };
  return (
    <DashboardForScope
      key={JSON.stringify([scope, membership?.treinadorId])}
      scope={scope}
      trainerId={membership?.treinadorId}
      name={user?.name || account.nome || account.email}
    />
  );
}
