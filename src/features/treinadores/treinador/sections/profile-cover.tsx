import type { BoxProps } from '@mui/material/Box';
import type { IUserProfileCover } from 'src/types/user';

import { varAlpha } from 'minimal-shared/utils';

import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import ListItemText from '@mui/material/ListItemText';

export function ProfileCover({
  sx,
  name,
  role,
  coverUrl,
  avatarUrl,
  ...other
}: BoxProps & IUserProfileCover) {
  return (
    <Box
      sx={[
        (theme) => ({
          ...theme.mixins.bgGradient({
            images: [
              `linear-gradient(0deg, ${varAlpha(theme.vars.palette.primary.darkerChannel, 0.8)}, ${varAlpha(theme.vars.palette.primary.darkerChannel, 0.8)})`,
              `url(${coverUrl})`,
            ],
          }),
          height: 1,
          color: 'common.white',
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: { xs: 'center', md: 'flex-start' },
          p: { xs: 2, md: 3 },
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...other}
    >
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: { xs: 1, md: 3 },
          minWidth: 0,
          width: { xs: 1, md: 'auto' },
          flexDirection: { xs: 'column', md: 'row' },
        }}
      >
        <Avatar
          alt={name}
          src={avatarUrl}
          sx={[
            (theme) => ({
              mx: 'auto',
              width: { xs: 64, md: 128 },
              height: { xs: 64, md: 128 },
              border: `solid 2px ${theme.vars.palette.common.white}`,
              bgcolor: theme.palette.primary.main,
              color: theme.palette.common.white,
              flexShrink: 0,
            }),
          ]}
        >
          {name?.charAt(0).toUpperCase()}
        </Avatar>

        <ListItemText
          primary={name}
          secondary={role}
          slotProps={{
            primary: { sx: { typography: { xs: 'h5', md: 'h4' }, overflowWrap: 'anywhere' } },
            secondary: {
              sx: { mt: 0.5, opacity: 1, color: 'common.white' },
            },
          }}
          sx={{ m: 0, minWidth: 0, flex: '0 1 auto', textAlign: { xs: 'center', md: 'left' } }}
        />
      </Box>
    </Box>
  );
}
