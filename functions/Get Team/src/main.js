import { Client, Teams, ID } from 'node-appwrite';

export default async ({ req, res, log }) => {
  // Inicializa o client Appwrite com as variáveis de ambiente
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT || '')
    .setKey(req.headers['x-appwrite-key'] || '');

  const teams = new Teams(client);

  try {
    // body esperado: { "teamId": "6821988e0022060185a9" }
    const { teamId } = JSON.parse(req.body || '{}');

    if (!teamId) {
      throw new Error('O teamId é obrigatório.');
    }

    // Cria o time
    const team = await teams.getMembership(teamId);

    log(`Time encontrado: ${team.$id}\nRoles: ${team.roles}`);
    return res.json({ ok: true, teamId: team.$id, name: team.name, roles: team.roles });
  } catch (err) {
    log('Erro em createTeam:', err);
    return res.json({
      ok: false,
      message: err.message || 'Erro ao criar time',
    });
  }
};
