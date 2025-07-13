import useSWR from 'swr';

import { getTeams } from 'src/lib/client/appwrite';

// Type for team with user roles
export interface TeamWithRoles {
  $id: string;
  $createdAt: string;
  $updatedAt: string;
  name: string;
  total: number;
  prefs: any;
  userRole: string[];
  logo?: string;
}

export interface UserPermissions {
  teams: TeamWithRoles[];
  hasRole: (role: string, teamId?: string) => boolean;
  hasAnyRole: (roles: string[], teamId?: string) => boolean;
  getTeamRoles: (teamId: string) => string[];
  isOwner: (teamId?: string) => boolean;
  isTrainer: (teamId?: string) => boolean;
  isSupport: (teamId?: string) => boolean;
  isMember: (teamId?: string) => boolean;
}

export const useTeams = (userId?: string) => {
  const { data, isLoading, error, mutate, ...rest } = useSWR<TeamWithRoles[]>(
    userId ? ['teams', userId] : null,
    () => getTeams(userId!)
  );

  const teams = data ?? [];

  const hasRole = (role: string, teamId?: string): boolean => {
    if (!teams.length) return false;

    if (teamId) {
      const team = teams.find((t) => t.$id === teamId);
      return team ? team.userRole.includes(role) : false;
    }

    return teams.some((team) => team.userRole.includes(role));
  };

  const hasAnyRole = (roles: string[], teamId?: string): boolean => {
    if (!teams.length) return false;

    if (teamId) {
      const team = teams.find((t) => t.$id === teamId);
      return team ? team.userRole.some((role) => roles.includes(role)) : false;
    }

    return teams.some((team) => team.userRole.some((role) => roles.includes(role)));
  };

  const getTeamRoles = (teamId: string): string[] => {
    const team = teams.find((t) => t.$id === teamId);
    return team ? team.userRole : [];
  };

  const isOwner = (teamId?: string): boolean => hasRole('OWNER', teamId);
  const isTrainer = (teamId?: string): boolean => hasRole('TRAINER', teamId);
  const isSupport = (teamId?: string): boolean => hasRole('SUPPORT', teamId);
  const isMember = (teamId?: string): boolean => hasRole('MEMBER', teamId);

  const permissions: UserPermissions = {
    teams,
    hasRole,
    hasAnyRole,
    getTeamRoles,
    isOwner,
    isTrainer,
    isSupport,
    isMember,
  };

  return {
    teams,
    permissions,
    isLoading,
    error,
    mutate,
    ...rest,
    isOwner,
    isTrainer,
    isSupport,
    isMember,
  };
};
