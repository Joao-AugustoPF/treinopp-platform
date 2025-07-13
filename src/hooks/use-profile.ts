import { Query } from 'appwrite';
import { useState, useEffect, useCallback } from 'react';

import { databases } from 'src/lib/client/appwrite';
import { useTeams } from './use-teams';
import { useAuthContext } from 'src/auth/hooks';

export type UserRole = 'OWNER' | 'TRAINER' | 'SUPPORT' | 'MEMBER';

export interface UserProfile {
  $id: string;
  userId: string;
  name: string;
  email: string;
  tenantId: string;
  avatarUrl?: string;
}

export function useProfile() {
  const { user } = useAuthContext();
  const { permissions } = useTeams(user?.$id);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchProfile = useCallback(async () => {
    if (!user?.$id) return;

    try {
      setLoading(true);
      const response = await databases.listDocuments(
        'treinup',
        '682161970028be4664f2', // Profiles collection ID
        [Query.equal('userId', user.$id)]
      );

      if (response.documents.length > 0) {
        setProfile(response.documents[0] as unknown as UserProfile);
      }
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch profile'));
    } finally {
      setLoading(false);
    }
  }, [user?.$id]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const hasRole = useCallback(
    (roles: UserRole | UserRole[], teamId?: string) => {
      const roleArray = Array.isArray(roles) ? roles : [roles];
      return permissions.hasAnyRole(roleArray, teamId);
    },
    [permissions]
  );

  const isOwner = useCallback((teamId?: string) => permissions.isOwner(teamId), [permissions]);
  const isSupport = useCallback((teamId?: string) => permissions.isSupport(teamId), [permissions]);
  const isTrainer = useCallback((teamId?: string) => permissions.isTrainer(teamId), [permissions]);
  const isStudent = useCallback((teamId?: string) => permissions.isMember(teamId), [permissions]);

  return {
    profile,
    loading,
    error,
    hasRole,
    isOwner,
    isSupport,
    isTrainer,
    isStudent,
    refetch: fetchProfile,
  };
}
