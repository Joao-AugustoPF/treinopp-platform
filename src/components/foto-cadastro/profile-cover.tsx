import type { IUserProfileCover } from 'src/types/user';

import { Box, Avatar, Typography } from '@mui/material';

export function ProfileCover({ name, role, coverUrl, avatarUrl }: IUserProfileCover) {
  return (
    <Box
      sx={{
        minHeight: { xs: 190, md: 220 },
        display: 'flex',
        alignItems: 'flex-end',
        bgcolor: '#10263d',
        backgroundImage: {
          xs: `linear-gradient(0deg, #07182df5, #081c34a8 44%, #061b300d 95%), url("${coverUrl}")`,
          md: `linear-gradient(90deg, #071a30f5, #092341b8 32%, #05142712 74%), url("${coverUrl}")`,
        },
        backgroundSize: 'cover',
        backgroundPosition: { xs: '65% center', md: 'center' },
        color: 'common.white',
        p: { xs: 2.5, md: 3.5 },
      }}
    >
      <Box
        sx={{
          display: 'flex',
          gap: { xs: 1.75, md: 2.5 },
          minWidth: 0,
          alignItems: 'center',
          maxWidth: { md: '65%' },
        }}
      >
        <Avatar
          alt={name}
          src={avatarUrl}
          sx={{
            flexShrink: 0,
            width: { xs: 76, md: 116 },
            height: { xs: 76, md: 116 },
            border: '3px solid white',
            boxShadow: '0 4px 16px #00122e4d',
            bgcolor: 'primary.main',
            color: 'common.white',
          }}
        >
          {name?.charAt(0).toUpperCase()}
        </Avatar>
        <Box sx={{ minWidth: 0, textShadow: '0 1px 4px #05152699' }}>
          <Typography
            component="h2"
            sx={{ typography: { xs: 'h5', md: 'h4' }, overflowWrap: 'anywhere' }}
          >
            {name}
          </Typography>
          <Typography variant="body2" sx={{ mt: 0.5, fontWeight: 500 }}>
            {role}
          </Typography>
        </Box>
      </Box>
    </Box>
  );
}
