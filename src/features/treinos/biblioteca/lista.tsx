'use client';

import type { Api } from 'src/lib/treinopp';

import { Box, Stack, Button, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { IconeTreino } from '../visual/icone';
import { FotoExercicio } from '../visual/midia';
import { GradeCatalogo, type Visualizacao } from '../visual/controles';

export function Dificuldade({ valor }: { valor?: string }) {
  if (!valor) return null;
  const nivel = valor === 'Iniciante' ? 1 : valor === 'Intermediário' ? 2 : 3;
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: 0.75,
        px: 1,
        py: 0.5,
        borderRadius: '7px',
        bgcolor: nivel === 1 ? '#e0f2ea' : '#fff0d7',
        color: nivel === 1 ? '#006b50' : '#895100',
        fontSize: 12,
        fontWeight: 600,
        '[data-color-scheme="dark"] &': {
          bgcolor: nivel === 1 ? '#193c35' : '#49351c',
          color: nivel === 1 ? '#8fe1c2' : '#ffd18b',
        },
      }}
    >
      <Box aria-hidden sx={{ display: 'inline-flex', alignItems: 'end', gap: '2px', height: 13 }}>
        {[1, 2, 3].map((n) => (
          <Box
            key={n}
            sx={{
              width: 3,
              height: n * 4,
              borderRadius: '2px',
              bgcolor: 'currentColor',
              opacity: n <= nivel ? 1 : 0.25,
            }}
          />
        ))}
      </Box>
      {valor}
    </Box>
  );
}

const colunas = {
  xs: '76px minmax(0,1fr)',
  md: '86px minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) 110px',
};

export function ListaExercicios({
  itens,
  modo,
  selecionando,
  marcados,
  usados,
  podeAdicionar,
  gerenciar,
  onFicha,
  onEditar,
  onAdicionar,
}: {
  itens: Api['Exercicio'][];
  modo: Visualizacao;
  selecionando: boolean;
  marcados?: number[];
  usados: number[];
  podeAdicionar: (id: number) => boolean;
  gerenciar: boolean;
  onFicha: (e: Api['Exercicio']) => void;
  onEditar: (e: Api['Exercicio']) => void;
  onAdicionar: (e: Api['Exercicio']) => void;
}) {
  const lista = modo === 'lista';
  const compacta = lista && !!marcados;
  const grade = compacta
    ? { xs: '58px minmax(0,1fr) 42px', md: '66px minmax(0,2fr) minmax(0,1fr) minmax(0,1fr) 42px' }
    : colunas;
  return (
    <GradeCatalogo valor={modo}>
      {lista && (
        <Box
          sx={{
            display: { xs: 'none', md: 'grid' },
            gridTemplateColumns: grade,
            gap: 2,
            px: 2.5,
            py: 1.5,
            bgcolor: 'action.hover',
            borderRadius: 1,
          }}
        >
          <Box sx={{ gridColumn: 'span 2' }}>
            <Typography variant="caption">Exercício</Typography>
          </Box>
          <Typography variant="caption">Equipamento</Typography>
          <Typography variant="caption">Dificuldade</Typography>
          <span />
        </Box>
      )}
      {itens.map((e) => {
        const titulo = (
          <Box sx={{ minWidth: 0 }}>
            <Button
              onClick={() => onFicha(e)}
              sx={{
                p: 0,
                minWidth: 0,
                color: 'text.primary',
                textAlign: 'left',
                fontWeight: 700,
                fontSize: compacta ? 14 : 16,
                lineHeight: 1.4,
                justifyContent: 'flex-start',
                overflowWrap: 'anywhere',
              }}
            >
              {e.nome}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {e.movekit?.principais.join(' · ') || 'Não informado'}
            </Typography>
          </Box>
        );
        const marcado = marcados?.includes(e.id);
        const usado = usados.includes(e.id);
        const acoes = selecionando ? (
          <Button
            variant={compacta ? 'text' : 'soft'}
            color="primary"
            sx={
              compacta
                ? {
                    minWidth: 42,
                    width: 42,
                    height: 42,
                    p: 0,
                    borderRadius: '50%',
                    color: marcado ? 'primary.main' : 'text.secondary',
                    bgcolor: marcado ? 'action.selected' : 'action.hover',
                  }
                : undefined
            }
            title={usado ? 'Já incluído' : marcado ? 'Desmarcar' : 'Selecionar'}
            aria-pressed={marcado}
            aria-label={
              marcados
                ? (usado ? 'Já adicionado ' : marcado ? 'Desmarcar ' : 'Selecionar ') + e.nome
                : undefined
            }
            disabled={!podeAdicionar(e.id)}
            onClick={() => onAdicionar(e)}
          >
            {compacta ? (
              usado || marcado ? (
                <Iconify icon="solar:check-circle-bold" width={24} />
              ) : (
                <IconeTreino nome="adicionar" width={22} />
              )
            ) : marcados ? (
              usado ? (
                'Já incluído'
              ) : marcado ? (
                'Marcado'
              ) : (
                'Selecionar'
              )
            ) : (
              'Adicionar'
            )}
          </Button>
        ) : gerenciar ? (
          <Button
            color="inherit"
            size="small"
            sx={{ color: 'text.secondary', minHeight: 36 }}
            onClick={() => onEditar(e)}
            startIcon={<IconeTreino nome="editar" />}
          >
            Editar
          </Button>
        ) : null;
        const foto = (
          <>
            <FotoExercicio exercicio={e} />
            {e.videoId && (
              <Button
                size="small"
                aria-label={'Ver ficha com vídeo de ' + e.nome}
                onClick={() => onFicha(e)}
                sx={{
                  position: 'absolute',
                  right: compacta ? 0 : 8,
                  bottom: compacta ? 0 : 8,
                  gap: 0.5,
                  p: compacta ? 0.25 : 0.75,
                  minWidth: compacta ? 26 : 34,
                  minHeight: compacta ? 26 : 34,
                  color: 'common.white',
                  bgcolor: '#10263de6',
                  '&:hover': { bgcolor: 'primary.dark' },
                }}
              >
                <IconeTreino nome="video" width={20} />
                {!lista && 'Vídeo'}
              </Button>
            )}
          </>
        );
        if (lista)
          return (
            <Box
              key={e.id}
              sx={{
                display: 'grid',
                gridTemplateColumns: grade,
                gap: compacta ? { xs: 1.25, md: 2 } : 2,
                alignItems: 'center',
                px: compacta ? { xs: 0.5, md: 2.5 } : 2.5,
                py: compacta ? 1.25 : 1.5,
                bgcolor: marcado ? 'action.hover' : 'transparent',
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  height: compacta ? { xs: 58, md: 66 } : 76,
                  overflow: 'hidden',
                  borderRadius: 1.5,
                }}
              >
                {foto}
              </Box>
              {titulo}
              <Typography variant="body2" sx={{ display: { xs: 'none', md: 'block' } }}>
                {e.movekit?.equipamentos.join(' e ') || '—'}
              </Typography>
              <Box sx={{ display: { xs: 'none', md: 'block' } }}>
                <Dificuldade valor={e.movekit?.dificuldade} />
              </Box>
              <Box
                sx={{
                  gridColumn: compacta ? 'auto' : { xs: 'span 2', md: 'auto' },
                  textAlign: 'right',
                }}
              >
                {acoes}
              </Box>
            </Box>
          );
        return (
          <Box
            key={e.id}
            sx={{
              border: 1,
              borderColor: 'divider',
              borderRadius: '16px',
              overflow: 'hidden',
              minWidth: 0,
              bgcolor: 'background.paper',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <Box sx={{ height: 166, position: 'relative', bgcolor: '#edf0f3' }}>
              {foto}
              <Box sx={{ position: 'absolute', top: 12, left: 12 }}>
                <Dificuldade valor={e.movekit?.dificuldade} />
              </Box>
            </Box>
            <Stack sx={{ p: 2, flexGrow: 1 }} spacing={0.5}>
              {titulo}
            </Stack>
            <Stack
              direction="row"
              sx={{
                mx: 2,
                py: 1,
                borderTop: 1,
                borderColor: 'divider',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Button
                variant="soft"
                color="primary"
                size="small"
                sx={{ minHeight: 36 }}
                onClick={() => onFicha(e)}
                endIcon={<IconeTreino nome="seta" width={16} />}
              >
                Ver ficha
              </Button>
              {acoes}
            </Stack>
          </Box>
        );
      })}
    </GradeCatalogo>
  );
}
