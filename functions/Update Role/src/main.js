import { Client, Teams } from 'node-appwrite';

// This Appwrite function will be executed every time it's triggered

export default async ({ req, res, log, error }) => {
  // Initialize Appwrite client with Function environment variables
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT || '')
    .setKey(req.headers['x-appwrite-key'] || '');

  const teams = new Teams(client);

  try {
    // Parse the incoming payload
    // expected payload: { "userId": "string", "teamId": "string", "roles": ["string"] }
    const { userId, teamId, roles } = JSON.parse(req.body || '{}');

    if (!userId) {
      throw new Error('userId é obrigatório');
    }

    if (!teamId) {
      throw new Error('teamId é obrigatório');
    }

    if (!roles) {
      throw new Error('roles é obrigatório');
    }

    const membershipId = await teams.listMemberships(teamId).then((memberships) => memberships.memberships.find((membership) => membership.userId === userId)?.$id);

    // Create membership directly by userId (server SDK)
    await teams.updateMembership(teamId, membershipId, roles);

    log(`User ${userId} updated roles to team ${teamId} with roles: ${roles.join(', ')}`);
    return res.json({
      ok: true,
      teamId: teamId,
      roles,
      message: `Usuário ${userId} atualizado com roles: ${roles.join(', ')}`,
    });
  } catch (err) {
    log('Error in updateRole:', err);
    return res.json({
      ok: false,
      message: err.message || 'Erro ao atualizar roles do usuário',
    });
  }
};
