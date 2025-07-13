import { Client, Teams, ID, Databases, Permission, Role } from 'node-appwrite';

export default async ({ req, res, log }) => {
  // Inicializa o client Appwrite com as variáveis de ambiente
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT || '')
    .setKey(req.headers['x-appwrite-key'] || '');

  const databases = new Databases(client);

  try {
    // { "name": "Lidiane Moretto - Estúdio Personal", "permissions": ["OWNER"], "ownerId": "68290d987241d023ba6a", "tenantId": "6821988e0022060185a9" }
    // body esperado: { "teamId": "string", "name": "string", "permissions": "string[]", "ownerId": "string", "tenantId": "string" }
    const { teamId, name, permissions, tenantId } = JSON.parse(req.body || '{}');

    if (!teamId) {
      const perms = [
        Permission.read(Role.team(tenantId)),
        Permission.update(Role.team(tenantId, 'owner')),
        Permission.delete(Role.team(tenantId, 'owner')),
      ];

      await databases.createDocument(
        'treinup',
        'academies',
        ID.unique(),
        {
          name,
          permissions,
          tenantId,
        },
        perms
      );

      return res.json({ ok: true, message: 'Time criado com sucesso' });
    }

    const academy = await databases.getDocument('treinup', 'academies', teamId);

    await databases.updateDocument('treinup', 'academies', teamId, {
      name,
      permissions,
      tenantId,
    });

    log(`Time atualizado: ${academy.$id} (${academy.name})`);
    return res.json({ ok: true, teamId: academy.$id, name: academy.name, roles: academy.roles });
  } catch (err) {
    log('Erro em updateTeam:', err);
    return res.json({
      ok: false,
      message: err.message || 'Erro ao atualizar time',
    });
  }
};
