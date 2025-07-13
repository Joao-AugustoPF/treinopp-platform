import { useTeams } from './use-teams';
import { useAuthContext } from 'src/auth/hooks';
import { useSettingsContext } from 'src/components/settings';

export const useTeamPermissions = () => {
  const { user } = useAuthContext();
  const { workspace } = useSettingsContext();
  const { teams, permissions, isLoading } = useTeams(user?.$id);

  const currentWorkspaceId = workspace?.id || workspace?.tenantId;

  const hasPermissionInCurrentWorkspace = (roles: string[]): boolean => {
    if (!currentWorkspaceId) return false;
    return permissions.hasAnyRole(roles, currentWorkspaceId);
  };

  const hasPermissionInAnyTeam = (roles: string[]): boolean => {
    return permissions.hasAnyRole(roles);
  };

  const getCurrentWorkspaceRoles = (): string[] => {
    if (!currentWorkspaceId) return [];
    return permissions.getTeamRoles(currentWorkspaceId);
  };

  const isOwnerInCurrentWorkspace = (): boolean => {
    return permissions.isOwner(currentWorkspaceId);
  };

  const isTrainerInCurrentWorkspace = (): boolean => {
    return permissions.isTrainer(currentWorkspaceId);
  };

  const isSupportInCurrentWorkspace = (): boolean => {
    return permissions.isSupport(currentWorkspaceId);
  };

  const isMemberInCurrentWorkspace = (): boolean => {
    return permissions.isMember(currentWorkspaceId);
  };

  const canAccessWorkspace = (requiredRoles: string[]): boolean => {
    if (!currentWorkspaceId) return false;
    return permissions.hasAnyRole(requiredRoles, currentWorkspaceId);
  };

  return {
    // Teams data
    teams,
    currentWorkspaceId,

    // Permission checks
    hasPermissionInCurrentWorkspace,
    hasPermissionInAnyTeam,
    canAccessWorkspace,

    // Role checks for current workspace
    getCurrentWorkspaceRoles,
    isOwnerInCurrentWorkspace,
    isTrainerInCurrentWorkspace,
    isSupportInCurrentWorkspace,
    isMemberInCurrentWorkspace,

    // Loading state
    isLoading,

    // Full permissions object
    permissions,
  };
};
