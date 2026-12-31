'use client';

import { useId } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Tooltip,
  TextField,
  ButtonBase,
  IconButton,
  Typography,
  Autocomplete,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { NumeroExercicio } from './sequencia';
import { IconeTreino } from '../visual/icone';
import { FotoEquipamento } from '../visual/midia';
import { corresponde } from '../equipamentos/regras';
import { useEquipamentosTreino, useCatalogoEquipamentos } from '../dados';

import type { ItemFormulario } from '../regras';

type Alterar = (
  campo: 'series' | 'repeticoes' | 'carga' | 'descanso' | 'equipamento' | 'orientacoes',
  valor: string
) => void;

function Equipamento({ item, alterar }: { item: ItemFormulario; alterar: Alterar }) {
  const equipamentos = useEquipamentosTreino();
  const catalogo = useCatalogoEquipamentos();
  const porModelo = new Map(catalogo.data?.items.map((m) => [m.modelo, m]));
  const porId = new Map(equipamentos.data?.map((eq) => [String(eq.id), eq]));
  const indicado = (id: string) =>
    item.movekit?.equipamentos.includes(porId.get(id)?.tipo ?? '') ?? false;
  const opcoes = [...porId.keys()].sort((a, b) => Number(indicado(b)) - Number(indicado(a)));
  if (equipamentos.error)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => void equipamentos.atualizar()}>Tentar novamente</Button>}
      >
        Falha ao carregar equipamentos.
      </Alert>
    );
  return (
    <Autocomplete
      options={opcoes}
      value={item.equipamento || null}
      getOptionLabel={(id) =>
        porId.get(id)?.nome ??
        (equipamentos.isLoading ? 'Carregando…' : 'Equipamento #' + id + ' (indisponível)')
      }
      filterOptions={(ids, { inputValue }) =>
        ids.filter((id) => {
          const eq = porId.get(id);
          return eq && corresponde(inputValue, eq.nome, porModelo.get(eq.modelo ?? ''));
        })
      }
      renderOption={({ key, ...props }, id) => {
        const eq = porId.get(id);
        if (!eq) return null;
        return (
          <Box component="li" key={key} {...props} sx={{ gap: 1.25 }}>
            <Box sx={{ width: 44, height: 44, flexShrink: 0, overflow: 'hidden', borderRadius: 1 }}>
              <FotoEquipamento
                modelo={eq.modelo}
                tipo={eq.tipo}
                imagem={eq.imagem}
                nome={eq.nome}
              />
            </Box>
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{eq.nome}</Typography>
              <Typography variant="caption" color="text.secondary">
                {eq.tipo}
              </Typography>
            </Box>
          </Box>
        );
      }}
      onChange={(_, v) => alterar('equipamento', v ?? '')}
      loading={equipamentos.isLoading}
      loadingText="Carregando equipamentos…"
      clearText="Desvincular equipamento"
      openText="Ver equipamentos"
      closeText="Fechar"
      noOptionsText="Nenhum equipamento encontrado"
      renderInput={(params) => (
        <TextField {...params} label="Equipamento da academia" placeholder="Opcional" />
      )}
    />
  );
}

export function ExercicioEditavel({
  item,
  numero,
  total,
  aberto,
  alternar,
  alterar,
  mover,
  remover,
  protegido,
  erro,
}: {
  item: ItemFormulario;
  numero: number;
  total: number;
  aberto: boolean;
  alternar: () => void;
  alterar: Alterar;
  mover: (direcao: -1 | 1) => void;
  remover: () => void;
  protegido: boolean;
  erro: boolean;
}) {
  const id = useId();
  const descricao = [
    item.series + ' × ' + item.repeticoes,
    Number(item.carga.replace(',', '.')) ? item.carga.replace('.', ',') + ' kg' : '',
    item.descanso === '0' ? 'Sem pausa' : 'Pausa ' + item.descanso + ' s',
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Box
      component="li"
      sx={{
        minWidth: 0,
        scrollMargin: 2,
        border: 1,
        borderColor: erro ? 'error.main' : aberto ? 'primary.light' : 'divider',
        borderRadius: 1.5,
        overflow: 'hidden',
      }}
    >
      <ButtonBase
        onClick={alternar}
        aria-expanded={aberto}
        aria-controls={aberto ? id : undefined}
        sx={{
          display: 'flex',
          textAlign: 'left',
          width: 1,
          px: { xs: 1.25, sm: 2 },
          py: 1.25,
          gap: 1.5,
          bgcolor: aberto ? 'action.hover' : 'transparent',
          '&:hover': { bgcolor: 'action.hover' },
          '&.Mui-focusVisible': {
            outline: '2px solid',
            outlineColor: 'primary.main',
            outlineOffset: -3,
          },
        }}
      >
        <NumeroExercicio numero={numero} movekit={item.movekit} />
        <Box
          component="span"
          sx={{
            flex: 1,
            display: 'flex',
            alignItems: { sm: 'center' },
            flexDirection: { xs: 'column', sm: 'row' },
            gap: { sm: 1 },
            minWidth: 0,
          }}
        >
          <Typography
            component="span"
            variant="subtitle2"
            sx={{ overflowWrap: 'anywhere', flex: 1 }}
          >
            {item.nome}
          </Typography>
          {!aberto && (
            <Typography
              component="span"
              variant="caption"
              sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
            >
              {descricao}
            </Typography>
          )}
        </Box>
        <Box
          component="span"
          sx={{
            display: 'flex',
            transform: aberto ? 'rotate(180deg)' : 'none',
            color: 'text.secondary',
          }}
        >
          <IconeTreino nome="abrir" />
        </Box>
      </ButtonBase>
      {aberto && (
        <Stack id={id} spacing={2} sx={{ px: { xs: 1.5, sm: 2 }, pt: 2.5, pb: 1 }}>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', sm: 'repeat(4,minmax(0,1fr))' },
              gap: { xs: 1.5, sm: 2 },
            }}
          >
            {(
              [
                ['series', 'Séries'],
                ['repeticoes', 'Repetições'],
                ['carga', 'Carga (kg)'],
                ['descanso', 'Descanso (s)'],
              ] as const
            ).map(([campo, label]) => (
              <TextField
                key={campo}
                label={label}
                value={item[campo]}
                onChange={(e) => alterar(campo, e.target.value)}
                slotProps={{
                  htmlInput: {
                    inputMode: campo === 'carga' ? 'decimal' : 'numeric',
                    onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
                  },
                }}
              />
            ))}
          </Box>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))' },
              gap: 2,
            }}
          >
            <Equipamento item={item} alterar={alterar} />
            <TextField
              multiline
              maxRows={4}
              label="Orientações do exercício"
              value={item.orientacoes}
              onChange={(e) => alterar('orientacoes', e.target.value)}
              slotProps={{ htmlInput: { maxLength: 4000 } }}
            />
          </Box>
          <Stack direction="row" sx={{ gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
            {total > 1 && (
              <>
                <Typography variant="caption" color="text.secondary" sx={{ mr: 0.25 }}>
                  Ordem
                </Typography>
                {([-1, 1] as const).map((direcao) => {
                  const titulo = direcao === -1 ? 'Mover para cima' : 'Mover para baixo';
                  return (
                    <Tooltip title={titulo} key={direcao}>
                      <span>
                        <IconButton
                          aria-label={titulo}
                          disabled={direcao === -1 ? numero === 1 : numero === total}
                          onClick={() => mover(direcao)}
                        >
                          <Iconify
                            icon="solar:arrow-up-linear"
                            sx={{ transform: direcao === 1 ? 'rotate(180deg)' : 'none' }}
                          />
                        </IconButton>
                      </span>
                    </Tooltip>
                  );
                })}
              </>
            )}
            {protegido ? (
              <Typography variant="caption" sx={{ ml: 'auto' }} color="text.secondary">
                Séries registradas
              </Typography>
            ) : (
              <Button
                color="inherit"
                size="small"
                startIcon={<Iconify icon="solar:trash-bin-trash-bold" width={16} />}
                onClick={remover}
                sx={{
                  ml: 'auto',
                  color: 'text.secondary',
                  '&:hover': { color: 'error.main' },
                  minHeight: 38,
                }}
              >
                Remover
              </Button>
            )}
          </Stack>
        </Stack>
      )}
    </Box>
  );
}
