'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useState } from 'react';
import Calendar from '@fullcalendar/react';
import listPlugin from '@fullcalendar/list';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import ptBrLocale from '@fullcalendar/core/locales/pt-br';

import { Card, Alert, Stack, Button, useTheme, Typography, useMediaQuery } from '@mui/material';

import { DashboardContent } from 'src/layouts/dashboard';
import { horarioLocal, instanteDaAcademia } from 'src/lib/horarios';

import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { EstadoDados } from './treinador-ui';
import { EditorDisponibilidade } from './treinador/sections/agenda-form';
import {
  dataEmPortugues,
  horarioEmPortugues,
  podeEditarDisponibilidade,
  identificadorTreinadorValido,
} from './treinadores-regras';
import {
  consultaPeriodo,
  caminhoTreinador,
  useFusoTreinadores,
  useDadosTreinadores,
  useEscopoTreinadores,
  usePaginasTreinadores,
} from './treinadores-dados';

function somarDias(data: string, quantidade: number) {
  const d = new Date(data + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + quantidade);
  return d.toISOString().slice(0, 10);
}

function inicioDia(data: string, fuso: string) {
  // Algumas transições de fuso eliminam a meia-noite local.
  for (let minuto = 0; minuto <= 180; minuto += 1) {
    const hora = String(Math.floor(minuto / 60)).padStart(2, '0');
    const parte = String(minuto % 60).padStart(2, '0');
    try {
      return instanteDaAcademia(data + 'T' + hora + ':' + parte, fuso);
    } catch {
      /* Tenta o primeiro minuto local existente. */
    }
  }
  return null;
}

function AgendaComFuso({ id, fuso }: { id: string; fuso: string }) {
  const theme = useTheme();
  const celular = useMediaQuery(theme.breakpoints.down('sm'));
  const { papel, treinadorId } = useEscopoTreinadores();
  const [dataInicial] = useState(() => horarioLocal(new Date(), fuso).slice(0, 10));
  const [periodo, setPeriodo] = useState({ inicio: dataInicial, fim: somarDias(dataInicial, 7) });
  const [editor, setEditor] = useState(false);
  const caminho = caminhoTreinador(id);
  const {
    data: treinador,
    error: erroPerfil,
    mutate: repetirPerfil,
  } = useDadosTreinadores<Api['Treinador']>(caminho);
  const inicio = inicioDia(periodo.inicio, fuso);
  const fim = inicioDia(periodo.fim, fuso);
  const consulta = inicio && fim ? consultaPeriodo(inicio, fim) : null;
  const { data, error, isLoading, mutate } = usePaginasTreinadores<Api['CompromissoTreinador']>(
    consulta ? caminho + '/agenda?' + consulta : null
  );
  const eventos = (data ?? []).map((c) => ({
    id: c.tipo + '-' + c.id,
    title: c.nome || 'Avaliação',
    start: horarioLocal(c.inicio, fuso) + ':00Z',
    end: horarioLocal(c.fim, fuso) + ':00Z',
    backgroundColor: c.tipo === 'aula' ? theme.palette.success.main : theme.palette.info.main,
    borderColor: c.tipo === 'aula' ? theme.palette.success.main : theme.palette.info.main,
    extendedProps: {
      local: c.local,
      tipo: c.tipo,
      inicio: horarioEmPortugues(horarioLocal(c.inicio, fuso)),
      fim: horarioEmPortugues(horarioLocal(c.fim, fuso)),
    },
  }));
  if (
    !['OWNER', 'SUPPORT'].includes(papel ?? '') &&
    !(papel === 'TRAINER' && String(treinadorId) === id)
  )
    return <Alert severity="warning">Acesso negado à agenda.</Alert>;
  return (
    <DashboardContent maxWidth="xl">
      <CustomBreadcrumbs
        heading="Agenda"
        backHref={'/treinador/' + id}
        links={
          papel === 'TRAINER'
            ? [{ name: 'Meu perfil', href: '/treinador/' + id }, { name: 'Agenda' }]
            : [
                { name: 'Treinadores', href: '/treinador/list' },
                { name: treinador?.nome || id, href: '/treinador/' + id },
                { name: 'Agenda' },
              ]
        }
        action={
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <Button component={Link} href={'/treinador/' + id + '/avaliacoes'}>
              Avaliações
            </Button>
            <Button variant="outlined" onClick={() => setEditor(true)}>
              Disponibilidade
            </Button>
          </Stack>
        }
      />
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {dataEmPortugues(periodo.inicio)} a {dataEmPortugues(somarDias(periodo.fim, -1))} · Fuso da
        academia · {fuso}
      </Typography>
      {!consulta && (
        <Alert severity="error">
          Não foi possível converter o período para o fuso da academia.
        </Alert>
      )}
      <EstadoDados error={erroPerfil} retry={() => void repetirPerfil()} />
      <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />
      <Card
        sx={{
          p: { xs: 1.5, sm: 3 },
          minWidth: 0,
          '& .fc': {
            '--fc-border-color': theme.palette.divider,
            '--fc-page-bg-color': theme.palette.background.paper,
            '--fc-neutral-bg-color': theme.palette.action.hover,
            '--fc-button-bg-color': theme.palette.primary.main,
            '--fc-button-border-color': theme.palette.primary.main,
            '--fc-button-hover-bg-color': theme.palette.primary.dark,
            '--fc-button-hover-border-color': theme.palette.primary.dark,
            '--fc-button-active-bg-color': theme.palette.primary.dark,
            '--fc-button-active-border-color': theme.palette.primary.dark,
          },
          '& .fc .fc-timegrid-slot': { height: '1.5em' },
          '& .fc .fc-toolbar-title': { typography: 'h6' },
          '& .fc .fc-toolbar': { gap: 1, flexWrap: 'wrap' },
          '& .fc .fc-event': { whiteSpace: 'normal', overflowWrap: 'anywhere' },
          [theme.breakpoints.down('sm')]: {
            '& .fc .fc-header-toolbar': { flexWrap: 'wrap', rowGap: 1.5, columnGap: 0.5 },
            '& .fc .fc-toolbar-chunk:has(.fc-toolbar-title)': { order: -1, width: 1 },
            '& .fc .fc-toolbar-title': { fontSize: '1.2rem', textAlign: 'center' },
            '& .fc .fc-button': { px: 1, fontSize: '0.875rem', minHeight: 40 },
          },
        }}
      >
        <Calendar
          key={celular ? 'celular' : 'desktop'}
          plugins={[dayGridPlugin, timeGridPlugin, listPlugin]}
          locale={ptBrLocale}
          timeZone="UTC"
          initialView={celular ? 'listWeek' : 'timeGridWeek'}
          initialDate={dataInicial}
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: celular
              ? 'listWeek,dayGridMonth'
              : 'dayGridMonth,timeGridWeek,timeGridDay,listWeek',
          }}
          buttonText={{ today: 'Hoje', month: 'Mês', week: 'Semana', day: 'Dia', list: 'Lista' }}
          events={eventos}
          height="auto"
          datesSet={(r) =>
            setPeriodo({ inicio: r.startStr.slice(0, 10), fim: r.endStr.slice(0, 10) })
          }
          eventContent={(e) => (
            <div>
              <b>{e.event.title}</b>
              <div>
                {e.event.extendedProps.inicio} a {e.event.extendedProps.fim}
              </div>
              <div>
                {e.event.extendedProps.tipo === 'aula' ? 'Aula' : 'Avaliação'} ·{' '}
                {e.event.extendedProps.local}
              </div>
            </div>
          )}
        />
      </Card>
      {editor && (
        <EditorDisponibilidade
          id={id}
          fechar={() => setEditor(false)}
          podeEditar={podeEditarDisponibilidade(papel, treinadorId, Number(id))}
        />
      )}
    </DashboardContent>
  );
}

export function TreinadorAgenda({ id }: { id: string }) {
  const { papel, treinadorId, academia, conta } = useEscopoTreinadores();
  const { data, error, isLoading, mutate } = useFusoTreinadores();
  if (!identificadorTreinadorValido(id)) return <Alert severity="error">Treinador inválido.</Alert>;
  if (
    !['OWNER', 'SUPPORT'].includes(papel ?? '') &&
    !(papel === 'TRAINER' && String(treinadorId) === id)
  )
    return <Alert severity="warning">Acesso negado à agenda.</Alert>;
  if (!data) return <EstadoDados loading={isLoading} error={error} retry={() => void mutate()} />;
  return (
    <AgendaComFuso key={JSON.stringify([conta, academia, papel, id])} id={id} fuso={data.fuso} />
  );
}
