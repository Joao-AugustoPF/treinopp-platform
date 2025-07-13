import { Client, Users, ID } from 'node-appwrite';

export default async ({ req, res, log }) => {
  // Inicializa o client Appwrite com as variáveis de ambiente
  const client = new Client()
    .setEndpoint(process.env.APPWRITE_ENDPOINT || '')
    .setProject(process.env.APPWRITE_PROJECT || '')
    .setKey(req.headers['x-appwrite-key'] || '');

  const users = new Users(client);

  try {
    // body esperado: { "name": "string", "email": "string", "phone": "string", "password": "string" }
    const { name, email, phone, password } = JSON.parse(req.body || '{}');

    if (!name || !email) {
      throw new Error('Payload inválido: name e email são obrigatórios.');
    }

    const phoneNumber = phone || null;

    // Gera um userId único
    const userId = ID.unique();

    // Cria o usuário no Appwrite
    const user = await users.create(userId, email, phoneNumber, password, name);

    log(`Usuário criado: ${user.$id}`);

    return res.json({
      ok: true,
      userId: user.$id,
      user: {
        id: user.$id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        createdAt: user.$createdAt,
      },
    });
  } catch (err) {
    log('Erro em createUser:', err);
    return res.json({
      ok: false,
      message: err.message || 'Erro ao criar usuário',
    });
  }
};
