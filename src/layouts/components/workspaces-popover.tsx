'use client';

import type { ButtonBaseProps } from '@mui/material/ButtonBase';

import { useState } from 'react';
import { usePopover } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Avatar from '@mui/material/Avatar';
import Divider from '@mui/material/Divider';
import MenuList from '@mui/material/MenuList';
import MenuItem from '@mui/material/MenuItem';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';

import { Iconify } from 'src/components/iconify';
import { CustomPopover } from 'src/components/custom-popover';

import { useAuthContext } from 'src/auth/hooks';
import { roleLabels, membershipRoles } from 'src/auth/session';

import { MembershipDialog } from './membership-dialog';

import type { MembershipAction } from './membership-dialog';

export function WorkspacesPopover({ sx, ...props }: ButtonBaseProps) {
  const { account, selection, selectMembership, membership } = useAuthContext();
  const { open, anchorEl, onClose, onOpen } = usePopover();
  const [action, setAction] = useState<MembershipAction | null>(null);
  const [error, setError] = useState('');

  function openAction(next: MembershipAction) {
    onClose();
    setAction(next);
  }

  return (
    <>
      <ButtonBase
        onClick={onOpen}
        aria-label="Selecionar academia"
        aria-description={
          selection && membership ? `${membership.nome} · ${roleLabels[selection.role]}` : undefined
        }
        aria-haspopup="menu"
        aria-expanded={open}
        sx={[
          { gap: 1, borderRadius: 1, px: 1, py: 0.5, '&:hover': { bgcolor: 'action.hover' } },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
        {...props}
      >
        <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: 14 }}>
          {membership?.nome.charAt(0).toUpperCase()}
        </Avatar>
        <Box
          component="span"
          sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'left', maxWidth: 160 }}
        >
          <Typography component="span" variant="subtitle2" noWrap sx={{ display: 'block' }}>
            {membership?.nome}
          </Typography>
          <Typography component="span" variant="caption" color="text.secondary">
            {selection && roleLabels[selection.role]}
          </Typography>
        </Box>
        <Iconify icon="carbon:chevron-sort" width={16} />
      </ButtonBase>
      <CustomPopover
        open={open}
        anchorEl={anchorEl}
        onClose={onClose}
        slotProps={{
          arrow: { placement: 'top-left' },
          paper: { sx: { width: 320, maxWidth: 'calc(100vw - 32px)', maxHeight: '80vh' } },
        }}
      >
        <MenuList sx={{ p: 1 }}>
          <Typography variant="subtitle2" sx={{ px: 1, py: 1 }}>
            Seus espaços
          </Typography>
          {error && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {error}
            </Alert>
          )}
          {account?.vinculos.flatMap((item) =>
            membershipRoles(item).map((role) => (
              <MenuItem
                key={item.academiaId + ':' + role}
                selected={selection?.academyId === item.academiaId && selection.role === role}
                onClick={() => {
                  if (!selectMembership(item.academiaId, role))
                    setError('Não foi possível selecionar a academia. Tente novamente.');
                }}
                sx={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
              >
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2">{item.nome}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {item.tipo === 'personal' ? 'Personal trainer' : 'Academia'} ·{' '}
                    {roleLabels[role]}
                    {selection?.academyId === item.academiaId &&
                      selection.role === role &&
                      ' · Atual'}
                  </Typography>
                </Box>
              </MenuItem>
            ))
          )}
          <Divider sx={{ my: 1 }} />
          <MenuItem onClick={() => openAction('create')}>
            {account?.liberacoes?.length ? 'Criar espaço' : 'Liberar novo espaço'}
          </MenuItem>
          <MenuItem onClick={() => openAction('invite')}>Aceitar convite</MenuItem>
        </MenuList>
      </CustomPopover>
      <MembershipDialog action={action} onClose={() => setAction(null)} />
    </>
  );
}
