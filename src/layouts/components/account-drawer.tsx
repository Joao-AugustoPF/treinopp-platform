'use client';

import type { IconButtonProps } from '@mui/material/IconButton';

import { useBoolean } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import Drawer from '@mui/material/Drawer';
import MenuList from '@mui/material/MenuList';
import MenuItem from '@mui/material/MenuItem';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';

import { RouterLink } from 'src/routes/components';

import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { AnimateBorder } from 'src/components/animate';

import { useAuthContext } from 'src/auth/hooks';
import { accountInitials } from 'src/auth/session';

import { AccountButton } from './account-button';
import { SignOutButton } from './sign-out-button';

export type AccountDrawerProps = IconButtonProps & {
  data?: { label: string; href: string; icon?: React.ReactNode; info?: React.ReactNode }[];
};

export function AccountDrawer({ data = [], sx, ...other }: AccountDrawerProps) {
  const { user } = useAuthContext();
  const { value: open, onFalse: onClose, onTrue: onOpen } = useBoolean();

  return (
    <>
      <AccountButton
        onClick={onOpen}
        photoURL={user?.profile.avatarUrl ?? ''}
        displayName={user?.name ?? ''}
        sx={sx}
        {...other}
      />
      <Drawer
        open={open}
        onClose={onClose}
        anchor="right"
        slotProps={{
          paper: {
            role: 'dialog',
            'aria-modal': true,
            'aria-label': 'Conta',
            sx: { width: 320, maxWidth: '100vw' },
          },
        }}
      >
        <IconButton
          aria-label="Fechar conta"
          onClick={onClose}
          sx={{ top: 12, left: 12, zIndex: 1, position: 'absolute' }}
        >
          <Iconify icon="mingcute:close-line" />
        </IconButton>
        <Scrollbar>
          <Box
            sx={{
              pt: 8,
              pb: 3,
              display: 'flex',
              alignItems: 'center',
              flexDirection: 'column',
              px: 2,
            }}
          >
            <AnimateBorder
              sx={{ mb: 2, p: '6px', width: 96, height: 96, borderRadius: '50%' }}
              slotProps={{ primaryBorder: { size: 120, sx: { color: 'primary.main' } } }}
            >
              <Avatar src={user?.profile.avatarUrl} alt={user?.name} sx={{ width: 1, height: 1 }}>
                {accountInitials(user?.name ?? '')}
              </Avatar>
            </AnimateBorder>
            <Typography variant="subtitle1" sx={{ overflowWrap: 'anywhere', textAlign: 'center' }}>
              {user?.name}
            </Typography>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ overflowWrap: 'anywhere', textAlign: 'center' }}
            >
              {user?.email}
            </Typography>
          </Box>
          <MenuList
            sx={(theme) => ({
              px: 2.5,
              py: 2,
              borderTop: 'dashed 1px ' + theme.vars.palette.divider,
              borderBottom: 'dashed 1px ' + theme.vars.palette.divider,
            })}
          >
            {data.map((option) => (
              <MenuItem
                key={option.href}
                component={RouterLink}
                href={option.href}
                onClick={onClose}
                sx={{ gap: 2, color: 'text.secondary' }}
              >
                {option.icon}
                {option.label}
              </MenuItem>
            ))}
            <MenuItem
              component="a"
              href="/creditos.txt"
              target="_blank"
              rel="noopener noreferrer"
              onClick={onClose}
              sx={{ gap: 2, color: 'text.secondary' }}
            >
              <Iconify icon="eva:info-outline" />
              Créditos e licenças
            </MenuItem>
          </MenuList>
        </Scrollbar>
        <Box sx={{ p: 2.5 }}>
          <SignOutButton onClose={onClose} />
        </Box>
      </Drawer>
    </>
  );
}
