import { useId, useState } from 'react';

import {
  Box,
  Menu,
  Button,
  Divider,
  MenuItem,
  ListItemText,
  ListSubheader,
  useMediaQuery,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { acoes } from './regras';

import type { AcaoMatricula } from './regras';

const efeitos = {
  trocar: 'Alterar o plano e o valor mensal',
  transferir: 'Mover o período restante',
  congelar: 'Retorno automático com prorrogação',
  trancar: 'Retorno manual sem prorrogação',
};

const grupos = [
  { titulo: 'Alterações', itens: ['trocar', 'transferir'] },
  { titulo: 'Pausas', itens: ['congelar', 'trancar'] },
] as const;

type Props = {
  opcoes: AcaoMatricula[];
  abrir: (acao: AcaoMatricula) => void;
  nova: () => void;
  encerrar: () => void;
};

export function MenuMatricula({ opcoes, abrir, nova, encerrar }: Props) {
  const id = useId();
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [ancora, posicionar] = useState<HTMLElement | null>(null);
  const escolher = (fn: () => void) => {
    posicionar(null);
    fn();
  };
  return (
    <>
      <Button
        variant="contained"
        aria-haspopup="menu"
        aria-controls={ancora ? id : undefined}
        aria-expanded={!!ancora}
        endIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
        onClick={(e) => posicionar(e.currentTarget)}
        sx={{
          bgcolor: 'common.white',
          color: '#143567',
          minHeight: 42,
          px: 2,
          '&:hover': { bgcolor: 'grey.200' },
        }}
      >
        Gerenciar matrícula
      </Button>
      <Menu
        anchorEl={ancora}
        anchorReference={celular ? 'none' : 'anchorEl'}
        sx={
          celular
            ? { display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }
            : undefined
        }
        open={!!ancora}
        onClose={() => posicionar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={
          celular
            ? { vertical: 'bottom', horizontal: 'center' }
            : { vertical: 'top', horizontal: 'left' }
        }
        slotProps={{
          backdrop: { invisible: !celular },
          list: { id, 'aria-label': 'Gerenciar matrícula' },
          paper: {
            // O Popover conserva as coordenadas inline ao mudar para o modo sem âncora.
            style: celular ? { top: 0, left: 0 } : undefined,
            sx: {
              mt: celular ? 0 : 0.75,
              ...(celular
                ? {
                    position: 'relative',
                    width: 1,
                    maxWidth: 1,
                    p: 1,
                    pb: 'max(12px, env(safe-area-inset-bottom))',
                    borderRadius: '20px 20px 0 0',
                  }
                : { width: 332 }),
              bgcolor: 'background.paper',
              backgroundImage: 'none',
              '& .MuiMenuItem-root': { gap: 1.5, py: 1, px: 1.5, whiteSpace: 'normal' },
              '& .MuiListSubheader-root': {
                typography: 'overline',
                lineHeight: '30px',
                color: 'text.secondary',
                px: 1.5,
              },
            },
          },
        }}
      >
        {grupos.flatMap(({ titulo, itens }) => {
          const disponiveis = itens.filter((k) => opcoes.includes(k));
          return disponiveis.length
            ? [
                <ListSubheader key={titulo} disableSticky>
                  {titulo}
                </ListSubheader>,
                ...disponiveis.map((k) => (
                  <MenuItem
                    key={k}
                    aria-label={acoes[k].nome}
                    aria-describedby={id + k}
                    onClick={() => escolher(() => abrir(k))}
                  >
                    <Box
                      sx={{
                        height: 36,
                        width: 36,
                        display: 'grid',
                        placeItems: 'center',
                        borderRadius: 1.25,
                        flexShrink: 0,
                        bgcolor: 'background.neutral',
                        color: k === 'trancar' ? 'warning.dark' : 'primary.main',
                      }}
                    >
                      <Iconify icon={acoes[k].icone} width={21} />
                    </Box>
                    <ListItemText
                      primary={acoes[k].nome}
                      secondary={efeitos[k]}
                      slotProps={{
                        primary: { variant: 'subtitle2' },
                        secondary: { id: id + k, variant: 'caption' },
                      }}
                    />
                  </MenuItem>
                )),
              ]
            : [];
        })}
        {!!opcoes.length && <Divider />}
        <MenuItem onClick={() => escolher(nova)}>
          <Iconify icon="mingcute:add-line" width={19} /> Nova matrícula
        </MenuItem>
        <Divider />
        <MenuItem sx={{ color: 'error.main' }} onClick={() => escolher(encerrar)}>
          <Iconify icon="solar:close-circle-bold-duotone" width={20} /> Encerrar matrícula
        </MenuItem>
      </Menu>
    </>
  );
}
