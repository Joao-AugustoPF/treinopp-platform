import { Client, Teams, ID } from 'node-appwrite';

export default async ({ req, res, log }) => {
  // Inicializa o client Appwrite com as variáveis de ambiente
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT || '')
    .setKey(req.headers['x-appwrite-key'] || '');

  const teams = new Teams(client);

  try {
    // body esperado: { teamId?: string, name: string, roles?: string[] }
    const { teamId, name, roles } = JSON.parse(req.body || '{}');

    if (!name) {
      throw new Error('O nome do time é obrigatório.');
    }

    // Usa o teamId fornecido ou gera um novo ID único
    const newTeamId = teamId || ID.unique();
    // Usa roles fornecidas ou padrão
    const teamRoles = roles || ['owner', 'trainer', 'support', 'member'];

    // Cria o time
    const team = await teams.create(newTeamId, name, teamRoles);

    log(`Time criado: ${team.$id} (${name})`);
    return res.json({ ok: true, teamId: team.$id, name: team.name, roles: team.roles });
  } catch (err) {
    log('Erro em createTeam:', err);
    return res.json({
      ok: false,
      message: err.message || 'Erro ao criar time',
    });
  }
};
