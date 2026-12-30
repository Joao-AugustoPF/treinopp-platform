import type { BoxProps } from '@mui/material/Box';

import { varAlpha } from 'minimal-shared/utils';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

type Props = BoxProps & {
  title?: string;
  description?: string;
  subtitle?: string;
  img?: React.ReactNode;
  action?: React.ReactNode;
};

export function AppWelcome({ title, description, subtitle, action, img, sx, ...other }: Props) {
  return (
    <Box
      sx={[
        (theme) => ({
          bgcolor: 'background.paper',
          backgroundImage: `linear-gradient(115deg, ${varAlpha(theme.vars.palette.primary.mainChannel, 0.08)}, transparent 75%)`,
          pt: 5,
          pb: 5,
          pr: 3,
          gap: 5,
          borderRadius: 2,
          display: 'flex',
          height: { md: 1 },
          position: 'relative',
          pl: { xs: 3, md: 5 },
          alignItems: 'center',
          color: 'text.primary',
          textAlign: 'left',
          flexDirection: 'row',
          border: `solid 1px ${theme.vars.palette.divider}`,
        }),
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
      {...other}
    >
      <Box
        sx={{
          display: 'flex',
          flex: '1 1 auto',
          minWidth: 0,
          overflowWrap: 'anywhere',
          flexDirection: 'column',
          alignItems: 'flex-start',
        }}
      >
        <Typography variant="h4" sx={{ whiteSpace: 'pre-line', mb: 1 }}>
          {title}
        </Typography>

        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ maxWidth: 360, ...(action && { mb: 3 }) }}
        >
          {description}
        </Typography>

        {subtitle && (
          <Typography variant="caption" sx={{ mt: 1, maxWidth: 360 }}>
            {subtitle}
          </Typography>
        )}

        {action && action}
      </Box>

      {img && <Box sx={{ maxWidth: 260 }}>{img}</Box>}
    </Box>
  );
}
