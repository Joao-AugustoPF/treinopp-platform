import {
  Box,
  Card,
  Stack,
  Alert,
  Avatar,
  Button,
  Divider,
  Typography,
  IconButton,
} from '@mui/material';

import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { capaAcademia } from 'src/features/academias/academia/academia-capa';

import { Label } from 'src/components/label';
import { Image } from 'src/components/image';
import { Iconify } from 'src/components/iconify';
import { useFotoCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useAuthContext } from 'src/auth/hooks';
import { roleLabels, accountInitials } from 'src/auth/session';

import type { useImagemConta } from './use-imagem-conta';

export function IdentidadeConta({
  nome,
  foto,
  temFoto,
  ocupado,
}: {
  nome: string;
  foto: ReturnType<typeof useImagemConta>;
  temFoto: boolean;
  ocupado: boolean;
}) {
  const { selection, user, membership, account } = useAuthContext();
  const espaco = useEspacoAtual();
  const capa = useFotoCadastro(espaco.data?.capaId);
  const mostrarFoto = foto.arquivo === undefined ? temFoto : !!foto.arquivo;
  const avatar = foto.previa || (mostrarFoto ? user?.profile.avatarUrl : undefined);
  const pessoa = nome.trim() || account?.nome?.trim() || 'Seu perfil';
  return (
    <Card>
      <Box sx={{ height: { xs: 92, sm: 116 }, position: 'relative', bgcolor: '#173866' }}>
        <Image
          alt=""
          key={capa.url}
          src={capa.url || capaAcademia}
          sx={{ height: 1, width: 1, opacity: 0.66 }}
        />
      </Box>
      <Stack sx={{ px: { xs: 2, sm: 3 }, pb: 3, alignItems: 'center', textAlign: 'center' }}>
        <Box sx={{ position: 'relative', mt: '-52px', mb: 1.75 }}>
          <Avatar
            src={avatar || undefined}
            alt={nome.trim() ? 'Foto de ' + nome.trim() : 'Foto do perfil'}
            sx={{
              height: 108,
              width: 108,
              border: 4,
              borderColor: 'background.paper',
              bgcolor: 'primary.main',
              color: 'common.white',
              typography: 'h4',
            }}
          >
            {nome.trim() ? (
              accountInitials(nome)
            ) : (
              <Iconify icon="solar:user-bold-duotone" width={52} />
            )}
          </Avatar>
          <IconButton
            aria-label="Escolher foto do perfil"
            disabled={ocupado}
            onClick={foto.escolher}
            sx={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              bgcolor: 'background.paper',
              color: 'text.primary',
              boxShadow: 2,
              '&:hover': { bgcolor: 'background.neutral' },
            }}
          >
            <Iconify icon="solar:camera-bold" width={20} />
          </IconButton>
          <input {...foto.entrada} aria-label="Arquivo da foto do perfil" />
        </Box>
        <Typography variant="h6" component="h2" sx={{ overflowWrap: 'anywhere', maxWidth: 1 }}>
          {pessoa}
        </Typography>
        <Typography
          variant="body2"
          sx={{
            mt: 0.25,
            mb: 1.25,
            overflowWrap: 'anywhere',
            maxWidth: 1,
            color: 'text.secondary',
          }}
        >
          {membership?.nome}
        </Typography>
        {selection && <Label color="info">{roleLabels[selection.role]}</Label>}
        <Divider flexItem sx={{ my: 2.5 }} />
        <Stack
          direction="row"
          useFlexGap
          sx={{ alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 1 }}
        >
          <Button
            disabled={ocupado}
            variant="soft"
            color="primary"
            startIcon={<Iconify icon="solar:upload-bold" />}
            onClick={foto.escolher}
          >
            {temFoto || foto.arquivo ? 'Alterar foto' : 'Enviar foto'}
          </Button>
          {mostrarFoto && (
            <Button color="error" disabled={ocupado} onClick={() => foto.limpar(temFoto)}>
              Remover foto
            </Button>
          )}
          {foto.arquivo !== undefined && (
            <Button disabled={ocupado} onClick={() => foto.limpar()}>
              Desfazer foto
            </Button>
          )}
        </Stack>
        <Typography variant="caption" sx={{ mt: 1, color: 'text.secondary' }} role="status">
          {foto.lendo
            ? 'Conferindo a imagem…'
            : foto.arquivo === null
              ? 'A foto será removida ao salvar.'
              : foto.arquivo
                ? 'Prévia da nova foto. Salve para aplicar.'
                : 'JPG, PNG ou WebP de até 10 MB'}
        </Typography>
        {foto.erro && (
          <Alert severity="error" sx={{ mt: 1.5 }}>
            {foto.erro}
          </Alert>
        )}
      </Stack>
    </Card>
  );
}
