'use client';

import type { Theme, SxProps } from '@mui/material/styles';

import { m } from 'framer-motion';
import { useEffect, useState } from 'react';

import Container from '@mui/material/Container';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';
import Box from '@mui/material/Box';

import { ForbiddenIllustration } from 'src/assets/illustrations';

import { varBounce, MotionContainer } from 'src/components/animate';

import { useTeamPermissions } from 'src/hooks/use-team-permissions';

// ----------------------------------------------------------------------

export type TeamBasedGuardProp = {
  sx?: SxProps<Theme>;
  hasContent?: boolean;
  acceptRoles: string[];
  requiredTeamId?: string; // ID específico do team/academia
  children: React.ReactNode;
};

export function TeamBasedGuard({
  sx,
  children,
  hasContent,
  acceptRoles,
  requiredTeamId,
}: TeamBasedGuardProp) {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const {
    teams,
    currentWorkspaceId,
    hasPermissionInCurrentWorkspace,
    hasPermissionInAnyTeam,
    isLoading: isLoadingPermissions,
  } = useTeamPermissions();

  useEffect(() => {
    const checkPermissions = async () => {
      if (isLoadingPermissions) {
        return;
      }

      if (!teams.length) {
        setHasPermission(false);
        setIsLoading(false);
        return;
      }

      // Se um teamId específico foi fornecido, verificar se o usuário tem acesso a ele
      if (requiredTeamId) {
        const hasAccessToTeam = teams.some(
          (team) =>
            team.$id === requiredTeamId && team.userRole.some((role) => acceptRoles.includes(role))
        );
        setHasPermission(hasAccessToTeam);
        setIsLoading(false);
        return;
      }

      // Se workspace está definido, verificar se o usuário tem acesso ao workspace atual
      if (currentWorkspaceId) {
        const hasAccess = hasPermissionInCurrentWorkspace(acceptRoles);
        setHasPermission(hasAccess);
        setIsLoading(false);
        return;
      }

      // Verificar se o usuário tem pelo menos uma das roles aceitas em qualquer team
      const hasAnyRole = hasPermissionInAnyTeam(acceptRoles);
      setHasPermission(hasAnyRole);
      setIsLoading(false);
    };

    checkPermissions();
  }, [
    teams,
    isLoadingPermissions,
    acceptRoles,
    requiredTeamId,
    currentWorkspaceId,
    hasPermissionInCurrentWorkspace,
    hasPermissionInAnyTeam,
  ]);

  if (isLoading || isLoadingPermissions) {
    return (
      <Container
        component={MotionContainer}
        sx={[{ textAlign: 'center' }, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        <Box
          sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}
        >
          <CircularProgress />
        </Box>
      </Container>
    );
  }

  if (!hasPermission) {
    return hasContent ? (
      <Container
        component={MotionContainer}
        sx={[{ textAlign: 'center' }, ...(Array.isArray(sx) ? sx : [sx])]}
      >
        <m.div variants={varBounce('in')}>
          <Typography variant="h3" sx={{ mb: 2 }}>
            Acesso Negado
          </Typography>
        </m.div>

        <m.div variants={varBounce('in')}>
          <Typography sx={{ color: 'text.secondary' }}>
            Você não tem permissão para acessar esta página ou academia.
          </Typography>
        </m.div>

        <m.div variants={varBounce('in')}>
          <ForbiddenIllustration sx={{ my: { xs: 5, sm: 10 } }} />
        </m.div>
      </Container>
    ) : null;
  }

  return <>{children}</>;
}
