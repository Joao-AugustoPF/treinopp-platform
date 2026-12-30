import type { NavSectionProps } from 'src/components/nav-section';

import { Suspense } from 'react';
import { mergeClasses } from 'minimal-shared/utils';

import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';

import { Logo } from 'src/components/logo';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { RouteChange, NavSectionVertical } from 'src/components/nav-section';

import { layoutClasses } from '../core/classes';

type NavMobileProps = NavSectionProps & {
  open: boolean;
  onClose: () => void;
  slots?: {
    topArea?: React.ReactNode;
    bottomArea?: React.ReactNode;
  };
};

export function NavMobile({
  data,
  open,
  onClose,
  slots,
  sx,
  className,
  slotProps,
  ...other
}: NavMobileProps) {
  return (
    <>
      {open && (
        <Suspense fallback={null}>
          <RouteChange onChange={onClose} />
        </Suspense>
      )}
      <Drawer
        open={open}
        onClose={onClose}
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': 'Navegação',
            className: mergeClasses([
              layoutClasses.nav.root,
              layoutClasses.nav.vertical,
              className,
            ]),
            sx: [
              {
                overflow: 'unset',
                bgcolor: 'var(--layout-nav-bg)',
                width: 'var(--layout-nav-mobile-width)',
              },
              ...(Array.isArray(sx) ? sx : [sx]),
            ],
          },
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            py: 1,
          }}
        >
          <Box sx={{ minWidth: 0, flex: 1 }}>{slots?.topArea ?? <Logo isSingle={false} />}</Box>
          <IconButton aria-label="Fechar navegação" onClick={onClose}>
            <Iconify icon="mingcute:close-line" />
          </IconButton>
        </Box>

        <Scrollbar fillContent>
          <NavSectionVertical
            data={data}
            sx={{ px: 2, flex: '1 1 auto', '--nav-item-gap': '4px' }}
            {...other}
            slotProps={{
              ...slotProps,
              rootItem: {
                ...slotProps?.rootItem,
                sx: [
                  {
                    minHeight: 44,
                    '&:focus-visible': {
                      outline: '2px solid',
                      outlineColor: 'primary.main',
                      outlineOffset: -2,
                    },
                  },
                  ...(Array.isArray(slotProps?.rootItem?.sx)
                    ? slotProps.rootItem.sx
                    : [slotProps?.rootItem?.sx]),
                ],
              },
            }}
          />
        </Scrollbar>

        {slots?.bottomArea}
      </Drawer>
    </>
  );
}
