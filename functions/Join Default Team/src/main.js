import { Client, Teams, Users, Query } from 'node-appwrite';

// This Appwrite function will be executed every time it's triggered

export default async ({ req, res, log, error }) => {
  // Initialize Appwrite client with Function environment variables
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT_ID || '')
    .setKey(req.headers['x-appwrite-key'] || ''); // admin key

  const users = new Users(client);
  const teams = new Teams(client);

  try {
    // expected payload: { "teamId": "string", "email": "string", "role": "string" }
    const { teamId, email, role } = JSON.parse(req.body || '{}');

    // 1) Tenta achar usuário existente
    const { users: found } = await users.list([Query.equal('email', email)]);

    let userId;
    if (found.length) {
      userId = found[0].$id;
    } else {
      // 1b) Cria novo usuário com senha aleatória (você pode enviar senha ou gerar flow de reset)
      const senhaTemp = Math.random().toString(36).slice(-8);
      const novo = await users.create(ID.unique(), email, senhaTemp, /* opcional */ undefined);
      userId = novo.$id;
      // —> envie senhaTemp por e-mail, ou force reset na primeira vez
    }

    // 2) Define array de roles
    const roles = [
      'member',
      ...(role === 'trainer' ? ['trainer'] : []),
      ...(role === 'owner' ? ['owner'] : []),
    ];

    // 3) Cria membership por userId (vínculo direto, sem convite)
    await teams.createMembership(
      teamId,
      /* roles */ roles,
      /* email */ undefined,
      /* userId */ userId,
      /* url */ undefined
    );

    return res.json({
      ok: false,
      message: error.message || 'Erro ao vincular usuário ao time',
    });
  } catch (error) {
    log('Error in joinDefaultTeam:', error);
    return res.json({
      ok: false,
      message: error.message || 'Erro ao vincular usuário ao time',
    });
  }
};
