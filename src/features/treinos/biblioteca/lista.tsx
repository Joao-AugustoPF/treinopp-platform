'use client';

import type { Api } from 'src/lib/treinopp';

import { Box, Stack, Button, Typography } from '@mui/material';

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
  podeAdicionar,
  gerenciar,
  onFicha,
  onEditar,
  onAdicionar,
}: {
  itens: Api['Exercicio'][];
  modo: Visualizacao;
  selecionando: boolean;
  podeAdicionar: (id: number) => boolean;
  gerenciar: boolean;
  onFicha: (e: Api['Exercicio']) => void;
  onEditar: (e: Api['Exercicio']) => void;
  onAdicionar: (e: Api['Exercicio']) => void;
}) {
  const lista = modo === 'lista';
  return (
    <GradeCatalogo valor={modo}>
      {lista && (
        <Box
          sx={{
            display: { xs: 'none', md: 'grid' },
            gridTemplateColumns: colunas,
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
                fontSize: 16,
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
        const acoes = selecionando ? (
          <Button
            variant="soft"
            color="primary"
            disabled={!podeAdicionar(e.id)}
            onClick={() => onAdicionar(e)}
          >
            Adicionar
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
                  right: 8,
                  bottom: 8,
                  gap: 0.5,
                  p: 0.75,
                  minWidth: 34,
                  minHeight: 34,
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
                gridTemplateColumns: colunas,
                gap: 2,
                alignItems: 'center',
                px: 2.5,
                py: 1.5,
                borderBottom: 1,
                borderColor: 'divider',
              }}
            >
              <Box
                sx={{
                  position: 'relative',
                  width: '100%',
                  height: 76,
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
              <Box sx={{ gridColumn: { xs: 'span 2', md: 'auto' }, textAlign: 'right' }}>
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
