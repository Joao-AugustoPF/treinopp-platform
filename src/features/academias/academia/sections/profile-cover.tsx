import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Avatar from '@mui/material/Avatar';
import { alpha, useTheme } from '@mui/material/styles';

import { Image } from 'src/components/image';

import { capaAcademia } from '../academia-capa';

type AcademiaProfileCoverProps = {
  nome: string;
  sigla: string;
  avatarUrl: string;
  imagem?: string;
  acao?: React.ReactNode;
  falhou?: () => void;
};

export function AcademiaProfileCover({
  nome,
  sigla,
  avatarUrl,
  imagem,
  acao,
  falhou,
}: AcademiaProfileCoverProps) {
  const theme = useTheme();

  return (
    <Box
      sx={{
        top: 0,
        left: 0,
        right: 0,
        position: 'relative',
        height: { xs: 240, md: 280 },
      }}
    >
      <Image
        key={imagem}
        alt=""
        src={imagem || capaAcademia}
        slotProps={{ img: { onError: falhou } }}
        sx={{
          height: 1,
        }}
      />
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          bgcolor: () => alpha(theme.palette.grey[900], 0.48),
          zIndex: 1,
          pointerEvents: 'none',
        }}
      />

      {acao && (
        <Box
          sx={{
            position: 'absolute',
            top: { xs: 14, md: 20 },
            right: { xs: 14, md: 20 },
            zIndex: 10,
          }}
        >
          {acao}
        </Box>
      )}
      <Stack
        spacing={2}
        direction="row"
        sx={{
          alignItems: 'center',
          width: 1,
          zIndex: 9,
          position: 'absolute',
          color: 'common.white',
          bottom: { xs: 24, md: 40 },
          px: { xs: 2, md: 3 },
        }}
      >
        <Avatar
          src={avatarUrl}
          alt={nome}
          sx={{
            width: { xs: 64, md: 80 },
            height: { xs: 64, md: 80 },
            border: `solid 2px ${theme.palette.common.white}`,
          }}
        >
          {sigla}
        </Avatar>

        <Box sx={{ flexGrow: 1, minWidth: 0 }}>
          <Stack spacing={0.5} direction="row" sx={{ alignItems: 'center' }}>
            <Box
              sx={{
                typography: 'h4',
                overflowWrap: 'anywhere',
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
              title={nome}
            >
              {nome}
            </Box>
          </Stack>
        </Box>
      </Stack>
    </Box>
  );
}
