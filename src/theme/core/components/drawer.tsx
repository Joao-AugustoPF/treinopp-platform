import type { Theme, Components } from '@mui/material/styles';

import { varAlpha } from 'minimal-shared/utils';

const MuiDrawer: Components<Theme>['MuiDrawer'] = {
  /** **************************************
   * STYLE
   *************************************** */
  styleOverrides: {
    root: ({ ownerState, theme }) =>
      ownerState.variant === 'temporary'
        ? {
            zIndex: theme.zIndex.modal,
            '& .MuiBackdrop-root': {
              backdropFilter: 'blur(4px)',
            },
          }
        : {},
    paper: ({ ownerState, theme }) => {
      if (ownerState.variant !== 'temporary') return {};
      const x = ownerState.anchor === 'left' ? '40px' : '-40px';
      return {
        ...theme.mixins.paperStyles(theme),
        boxShadow: x + ' 40px 80px -8px ' + varAlpha(theme.vars.palette.grey['500Channel'], 0.24),
        ...theme.applyStyles('dark', {
          boxShadow:
            x + ' 40px 80px -8px ' + varAlpha(theme.vars.palette.common.blackChannel, 0.24),
        }),
      };
    },
  },
};

export const drawer = { MuiDrawer };
