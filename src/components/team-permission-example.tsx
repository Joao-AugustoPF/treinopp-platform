'use client';

import { Box, Typography, Card, CardContent, Chip, Stack } from '@mui/material';
import { useTeamPermissions } from 'src/hooks/use-team-permissions';

export default function TeamPermissionExample() {
  const {
    teams,
    currentWorkspaceId,
    hasPermissionInCurrentWorkspace,
    hasPermissionInAnyTeam,
    getCurrentWorkspaceRoles,
    isOwnerInCurrentWorkspace,
    isTrainerInCurrentWorkspace,
    isSupportInCurrentWorkspace,
    isMemberInCurrentWorkspace,
    isLoading,
  } = useTeamPermissions();

  if (isLoading) {
    return <Typography>Carregando permissões...</Typography>;
  }

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        Exemplo de Verificação de Permissões
      </Typography>

      <Stack spacing={3}>
        {/* Informações do Workspace Atual */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Workspace Atual
            </Typography>
            <Typography variant="body2" color="text.secondary">
              ID: {currentWorkspaceId || 'Nenhum workspace selecionado'}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Roles: {getCurrentWorkspaceRoles().join(', ') || 'Nenhuma role'}
            </Typography>
          </CardContent>
        </Card>

        {/* Verificações de Roles no Workspace Atual */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Roles no Workspace Atual
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip
                label="OWNER"
                color={isOwnerInCurrentWorkspace() ? 'success' : 'default'}
                variant={isOwnerInCurrentWorkspace() ? 'filled' : 'outlined'}
              />
              <Chip
                label="TRAINER"
                color={isTrainerInCurrentWorkspace() ? 'success' : 'default'}
                variant={isTrainerInCurrentWorkspace() ? 'filled' : 'outlined'}
              />
              <Chip
                label="SUPPORT"
                color={isSupportInCurrentWorkspace() ? 'success' : 'default'}
                variant={isSupportInCurrentWorkspace() ? 'filled' : 'outlined'}
              />
              <Chip
                label="MEMBER"
                color={isMemberInCurrentWorkspace() ? 'success' : 'default'}
                variant={isMemberInCurrentWorkspace() ? 'filled' : 'outlined'}
              />
            </Stack>
          </CardContent>
        </Card>

        {/* Verificações de Permissões */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Verificações de Permissões
            </Typography>
            <Stack spacing={1}>
              <Typography variant="body2">
                Pode acessar como OWNER/SUPPORT:{' '}
                {hasPermissionInCurrentWorkspace(['OWNER', 'SUPPORT']) ? '✅ Sim' : '❌ Não'}
              </Typography>
              <Typography variant="body2">
                Pode acessar como TRAINER:{' '}
                {hasPermissionInCurrentWorkspace(['TRAINER']) ? '✅ Sim' : '❌ Não'}
              </Typography>
              <Typography variant="body2">
                Tem qualquer role em qualquer team:{' '}
                {hasPermissionInAnyTeam(['OWNER', 'TRAINER', 'SUPPORT', 'MEMBER'])
                  ? '✅ Sim'
                  : '❌ Não'}
              </Typography>
            </Stack>
          </CardContent>
        </Card>

        {/* Lista de Teams */}
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              Teams ({teams.length})
            </Typography>
            {teams.map((team) => (
              <Box
                key={team.$id}
                sx={{ mb: 2, p: 2, border: '1px solid #e0e0e0', borderRadius: 1 }}
              >
                <Typography variant="subtitle1">{team.name}</Typography>
                <Typography variant="body2" color="text.secondary">
                  ID: {team.$id}
                </Typography>
                <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
                  {team.userRole.map((role) => (
                    <Chip key={role} label={role} size="small" />
                  ))}
                </Stack>
              </Box>
            ))}
          </CardContent>
        </Card>
      </Stack>
    </Box>
  );
}
