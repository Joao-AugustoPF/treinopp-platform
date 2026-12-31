'use client';

import { useId, useState } from 'react';

import { Menu, Button, Tooltip, SvgIcon, MenuItem, IconButton } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';

type Opcao = {
  rotulo: string;
  icone: string;
  perigo?: boolean;
  desabilitada?: boolean;
} & ({ executar: () => void; href?: never } | { href: string; executar?: never });

type Props = {
  nome: string;
  texto?: string;
  opcoes: (Opcao | false | null | undefined)[];
  desabilitado?: boolean;
};

export function MenuAcoes({ nome, texto, opcoes, desabilitado }: Props) {
  const id = useId();
  const [ancora, posicionar] = useState<HTMLElement | null>(null);
  const itens = opcoes.filter((o): o is Opcao => !!o);
  if (!itens.length) return null;
  const inicial = itens.find((o) => !o.desabilitada && !o.perigo);
  const controle = {
    'aria-haspopup': 'menu' as const,
    'aria-expanded': !!ancora,
    'aria-label': nome,
    'aria-controls': ancora ? id : undefined,
    disabled: desabilitado,
    onClick: (e: React.MouseEvent<HTMLElement>) => posicionar(e.currentTarget),
  };
  return (
    <>
      {texto ? (
        <Button
          {...controle}
          variant="outlined"
          color="inherit"
          endIcon={<Iconify icon="solar:alt-arrow-down-linear" />}
        >
          {texto}
        </Button>
      ) : (
        <Tooltip title={nome}>
          <span>
            <IconButton {...controle} sx={{ width: 40, height: 40 }}>
              <SvgIcon aria-hidden="true" fontSize="small">
                <circle cx="4" cy="12" r="2" />
                <circle cx="12" cy="12" r="2" />
                <circle cx="20" cy="12" r="2" />
              </SvgIcon>
            </IconButton>
          </span>
        </Tooltip>
      )}
      {ancora && (
        <Menu
          open
          disableAutoFocusItem={!inicial}
          anchorEl={ancora}
          onClose={() => posicionar(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
          transformOrigin={{ vertical: 'top', horizontal: 'right' }}
          slotProps={{
            list: { id, 'aria-label': nome },
            paper: {
              sx: { minWidth: 200, mt: 0.5, backgroundImage: 'none', bgcolor: 'background.paper' },
            },
          }}
        >
          {itens.map((opcao, i) => (
            <MenuItem
              key={opcao.rotulo}
              autoFocus={opcao === inicial}
              disabled={opcao.desabilitada}
              {...(opcao.href ? { component: RouterLink, href: opcao.href } : {})}
              onClick={() => {
                posicionar(null);
                opcao.executar?.();
              }}
              sx={{
                minHeight: 44,
                gap: 1.25,
                whiteSpace: 'normal',
                overflowWrap: 'anywhere',
                ...(opcao.perigo && { color: 'error.main' }),
                ...(opcao.perigo &&
                  i > 0 &&
                  !itens[i - 1].perigo && {
                    mt: 0.75,
                    '&::before': {
                      content: '""',
                      position: 'absolute',
                      top: -4,
                      left: 8,
                      right: 8,
                      borderTop: 1,
                      borderColor: 'divider',
                    },
                  }),
              }}
            >
              <Iconify
                icon={opcao.icone}
                width={20}
                sx={{ color: opcao.perigo ? 'inherit' : 'text.secondary' }}
              />
              {opcao.rotulo}
            </MenuItem>
          ))}
        </Menu>
      )}
    </>
  );
}
