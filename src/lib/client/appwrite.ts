'use client';

import { Client, Account, Databases, Teams } from 'appwrite';

const client = new Client()
  .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
  .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!);

const account = new Account(client);
export const databases = new Databases(client);

export const teamsL = new Teams(client);

export async function getTeams(userId: string) {
  try {
    // First, get all teams
    const { teams } = await teamsL.list();

    // Get user roles for each team
    const teamsWithRoles = await Promise.all(
      teams.map(async (team) => {
        try {
          // Get memberships for this specific team
          const { memberships } = await teamsL.listMemberships(team.$id);

          // Find the membership for the current user
          const userMembership = memberships.find((membership) => membership.userId === userId);

          // Map Appwrite roles to our system roles (convert to uppercase)
          const mapAppwriteRole = (appwriteRole: string): string => {
            const role = appwriteRole.toLowerCase();
            switch (role) {
              case 'owner':
                return 'OWNER';
              case 'admin':
                return 'OWNER';
              case 'member':
                return 'MEMBER';
              case 'trainer':
                return 'TRAINER';
              case 'support':
                return 'SUPPORT';
              default:
                return appwriteRole.toUpperCase();
            }
          };

          const userRoles = userMembership?.roles?.map(mapAppwriteRole) || [];

          return {
            ...team,
            userRole: userRoles,
          };
        } catch (error) {
          console.log(`Error getting memberships for team ${team.$id}:`, error);
          // If user is not a member of this team, return team without roles
          return {
            ...team,
            userRole: [],
          };
        }
      })
    );

    // Filter out teams where user has no roles (not a member)
    const userTeams = teamsWithRoles.filter((team) => team.userRole.length > 0);

    return userTeams;
  } catch (error) {
    console.error('Error fetching teams:', error);
    return [];
  }
}

export async function getCurrentUser() {
  try {
    // First check if we have a session
    const session = await account.getSession('current');
    if (!session) {
      return null;
    }

    // If we have a session, get the user
    const user = await account.get();
    return {
      id: user.$id,
      email: user.email,
      name: user.name,
      role: 'user', // You can set this based on your user roles
    };
  } catch (error) {
    console.error('Error getting current user:', error);
    return null;
  }
}

export async function signOut() {
  try {
    await account.deleteSession('current');
    return true;
  } catch (error) {
    console.error('Error signing out:', error);
    return false;
  }
}
