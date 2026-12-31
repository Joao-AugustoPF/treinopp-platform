'use client';

import type { ReactNode } from 'react';
import type { Api } from 'src/lib/treinopp';

import { useId, useState } from 'react';

import { Box, Stack, Collapse, ButtonBase, Typography } from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { IconeTreino } from '../visual/icone';
import { FotoExercicio } from '../visual/midia';
import { CreditosMoveKit } from '../componentes';
import { FichaExercicio } from '../biblioteca/ficha';
import { cargaEmKg, frequenciaSemanal } from '../regras';

type Item = Api['ExercicioTreino'];

export function ResumoTreino({ treino }: { treino: Api['DetalheModeloTreino'] | Api['Treino'] }) {
  return (
    <Stack spacing={1.5}>
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          flexWrap: 'wrap',
          columnGap: 2,
          rowGap: 1,
          typography: 'body2',
          color: 'text.secondary',
        }}
      >
        {treino.tipo && (
          <Label
            color="primary"
            sx={{ height: 'auto', minHeight: 26, py: 0.5, whiteSpace: 'normal' }}
          >
            {treino.tipo}
          </Label>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Iconify icon="solar:calendar-bold-duotone" width={18} />
          {frequenciaSemanal(treino.frequenciaSemanal)}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <IconeTreino nome="exercicios" />
          {treino.exercicios.length} {treino.exercicios.length === 1 ? 'exercício' : 'exercícios'}
        </Box>
      </Stack>
      {treino.orientacoes && (
        <Typography
          variant="body2"
          sx={{
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            bgcolor: 'action.hover',
            borderRadius: 1.25,
            px: 1.75,
            py: 1.25,
          }}
        >
          {treino.orientacoes}
        </Typography>
      )}
    </Stack>
  );
}

export function NumeroExercicio({
  numero,
  movekit,
}: {
  numero: number;
  movekit?: Item['movekit'];
}) {
  return (
    <Box
      component="span"
      sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.5 }, flexShrink: 0 }}
    >
      <Box
        component="span"
        sx={{
          typography: 'caption',
          fontWeight: 700,
          color: 'text.secondary',
          minWidth: 16,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {String(numero).padStart(2, '0')}
      </Box>
      {movekit && (
        <Box
          component="span"
          sx={{
            width: { xs: 40, sm: 50 },
            height: { xs: 40, sm: 50 },
            borderRadius: 1,
            overflow: 'hidden',
          }}
        >
          <FotoExercicio exercicio={{ movekit }} />
        </Box>
      )}
    </Box>
  );
}

const colunas = 'minmax(0,1fr) 114px 82px 88px 22px';
const alinhamento = {
  px: { xs: 1.25, sm: 1.75 },
  gap: { xs: 1, sm: 1.5 },
  alignItems: 'center',
  gridTemplateColumns: { xs: 'auto minmax(0,1fr) 20px', sm: colunas },
};

export function Sequencia({
  itens,
  acao,
  historico,
}: {
  itens: Item[];
  acao?: (e: Item) => ReactNode;
  historico?: (e: Item) => ReactNode;
}) {
  const [aberto, setAberto] = useState<number>();
  const id = useId();
  return (
    <Stack spacing={1.25}>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
        <Box
          aria-hidden
          sx={{
            ...alinhamento,
            display: { xs: 'none', sm: 'grid' },
            py: 1.25,
            color: 'text.secondary',
            bgcolor: 'background.neutral',
            typography: 'caption',
            fontWeight: 600,
          }}
        >
          <span>Exercício</span>
          <span>Séries × reps.</span>
          <span>Carga</span>
          <span>Descanso</span>
        </Box>
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {itens.map((e, i) => {
            const ver = aberto === e.exercicioId;
            const painel = id + '-' + e.exercicioId;
            const carga = e.pesoGramas ? cargaEmKg(e.pesoGramas).replace('.', ',') + ' kg' : '';
            const descanso = e.descansoSegundos ? e.descansoSegundos + ' s' : 'Sem pausa';
            const resumo = [
              e.series + ' × ' + e.repeticoes,
              carga,
              e.descansoSegundos ? 'Pausa ' + descanso : descanso,
            ]
              .filter(Boolean)
              .join(' · ');
            const detalhes = !!(e.movekit || e.descricao || e.videoId);
            const registros = historico?.(e);
            const expansivel = detalhes || !!registros;
            return (
              <Box
                component="li"
                key={e.exercicioId}
                sx={{ '& + li': { borderTop: 1, borderColor: 'divider' } }}
              >
                <ButtonBase
                  component={expansivel ? 'button' : 'div'}
                  disabled={!expansivel}
                  aria-expanded={expansivel ? ver : undefined}
                  aria-controls={ver ? painel : undefined}
                  onClick={() => setAberto(ver ? undefined : e.exercicioId)}
                  sx={{
                    ...alinhamento,
                    display: 'grid',
                    width: 1,
                    textAlign: 'left',
                    py: 1.375,
                    typography: 'body2',
                    bgcolor: ver ? 'action.hover' : 'transparent',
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
                      display: 'flex',
                      alignItems: 'center',
                      gap: { xs: 1, sm: 1.5 },
                      gridColumn: { xs: '1 / 3', sm: 'auto' },
                      minWidth: 0,
                    }}
                  >
                    <NumeroExercicio numero={i + 1} movekit={e.movekit} />
                    <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography component="span" variant="subtitle2" sx={{ display: 'block' }}>
                        {e.nome}
                      </Typography>
                      {!!e.movekit?.principais.length && (
                        <Typography
                          component="span"
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: { xs: 'none', sm: 'block' } }}
                        >
                          {e.movekit.principais.join(' · ')}
                        </Typography>
                      )}
                      <Typography
                        component="span"
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: { sm: 'none' } }}
                      >
                        {resumo}
                      </Typography>
                    </Box>
                  </Box>
                  <Box component="span" sx={{ display: { xs: 'none', sm: 'contents' } }}>
                    <strong>
                      {e.series} × {e.repeticoes}
                    </strong>
                    <span>{carga || '—'}</span>
                    <span>{descanso}</span>
                  </Box>
                  {expansivel && (
                    <Iconify
                      icon="solar:alt-arrow-down-linear"
                      sx={{ color: 'text.secondary', transform: ver ? 'rotate(180deg)' : 'none' }}
                    />
                  )}
                </ButtonBase>
                {e.orientacoes && (
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', px: 2, pb: 1.5, overflowWrap: 'anywhere' }}
                  >
                    {e.orientacoes}
                  </Typography>
                )}
                {acao?.(e)}
                <Collapse in={ver} unmountOnExit timeout={150}>
                  <Box
                    id={painel}
                    sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1, overflowWrap: 'anywhere' }}
                  >
                    {registros}
                    {detalhes && <FichaExercicio exercicio={e} />}
                  </Box>
                </Collapse>
              </Box>
            );
          })}
        </Box>
      </Box>
      {itens.some((e) => e.movekit) && <CreditosMoveKit />}
    </Stack>
  );
}
