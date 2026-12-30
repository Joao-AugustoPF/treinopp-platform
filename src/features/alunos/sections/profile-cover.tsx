import type { BoxProps } from '@mui/material/Box';
import type { IUserProfileCover } from 'src/types/user';

import { Box, Avatar, Typography } from '@mui/material';

export function ProfileCover({
  name,
  role,
  coverUrl,
  avatarUrl,
  sx,
  ...other
}: BoxProps & IUserProfileCover) {
  return (
    <Box
      {...other}
      sx={[
        {
          minHeight: { xs: 200, md: 220 },
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: { xs: 'center', md: 'flex-start' },
          backgroundColor: '#26374d',
          backgroundImage:
            'linear-gradient(0deg, rgba(16,30,49,.92), rgba(16,30,49,.36)), url("' +
            coverUrl +
            '")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          color: '#fff',
          px: { xs: 2, md: 3 },
          pb: 2,
          pt: 2,
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          minWidth: 0,
          alignItems: 'center',
          flexDirection: { xs: 'column', md: 'row' },
          textAlign: { xs: 'center', md: 'left' },
        }}
      >
        <Avatar
          alt={name}
          src={avatarUrl}
          sx={{
            flexShrink: 0,
            width: { xs: 64, md: 128 },
            height: { xs: 64, md: 128 },
            border: '2px solid white',
          }}
        >
          {name?.charAt(0).toUpperCase()}
        </Avatar>
        <Box>
          <Typography variant="h4" sx={{ color: 'inherit', overflowWrap: 'anywhere' }}>
            {name}
          </Typography>
          <Typography variant="body2" sx={{ color: 'inherit' }}>
            {role}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
