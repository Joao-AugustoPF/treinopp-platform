import type { ITreinador } from 'src/features/treinadores/treinador/types';

import { NextResponse, type NextRequest } from 'next/server';
import {
  ID,
  Query,
  Client,
  Account,
  Databases,
  Teams,
  Users,
  Functions,
  Role,
  Permission,
} from 'node-appwrite';

import { validatePaginationParams } from 'src/utils/pagination';
import { STATUS, response } from 'src/utils/response';

// Transform Appwrite document to ITreinador
function transformToITreinador(doc: any): ITreinador {
  // Mapeia valores do Appwrite para valores do frontend
  const statusMapping: Record<string, string> = {
    ACTIVE: 'Ativo',
    INACTIVE: 'Inativo',
    PENDING: 'Férias',
    BLOCKED: 'Afastado',
  };

  return {
    Id: doc.$id,
    Nome: doc.name,
    Email: doc.email,
    Telefone: doc.phoneNumber,
    DataNascimento: doc.birthDate,
    Especialidades: [],
    Status: statusMapping[doc.status] || doc.status || 'Ativo',
    Foto: doc.avatarUrl,
    Biografia: '',
    Certificacoes: [],
    HorariosDisponiveis: '',
    CreatedAt: doc.$createdAt,
    CreatedBy: doc.$createdBy,
    UpdatedAt: doc.$updatedAt,
    UpdatedBy: doc.$updatedBy,
    IsDeleted: false,
    CPF: doc.cpf,
    Endereco: {
      Cep: doc.addressZip,
      Logradouro: doc.addressStreet,
      Numero: doc.addressNumber,
      Complemento: doc.addressComplement,
      Bairro: doc.addressNeighborhood,
      Cidade: doc.addressCity,
      Estado: doc.addressState,
    },
  };
}

// ----------------------------------------------------------------------

export const runtime = 'edge';

export async function GET(request: NextRequest) {
  // 1) Extrai o header Authorization
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2) Instancia o client Appwrite já com o JWT
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setJWT(token);

    const databases = new Databases(client);
    const teams = new Teams(client);

    // Pega os filtros da query string
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const tenantId = searchParams.get('tenantId');
    if (!tenantId) {
      return response({ message: 'Tenant ID is required' }, STATUS.BAD_REQUEST);
    }

    const status = searchParams.get('status');

    const {
      page = 0,
      limit = 10,
      search = '',
    } = validatePaginationParams({
      page: Number(searchParams.get('page')) || 0,
      limit: Number(searchParams.get('limit')) || 10,
      search: searchParams.get('search') || '',
    });

    // 3) Descobre todos os Teams (academias) do usuário
    const { memberships } = await teams.listMemberships(tenantId);
    // Filtra para manter apenas quem tem 'OWNER' ou 'TRAINER' no roles
    const filteredMemberships = memberships.filter(
      (m) => m.roles.includes('owner') || m.roles.includes('trainer')
    );

    if (!filteredMemberships.length) {
      return response({ treinadores: [], total: 0, page: 0, limit: 0 }, STATUS.OK);
    }

    const userIds = filteredMemberships.map((m) => m.userId);

    // Build queries
    const queries = [Query.contains('userId', userIds), Query.orderDesc('$createdAt')];

    if (status) {
      // Mapeia valores do frontend para valores do Appwrite
      const statusMapping: Record<string, string> = {
        Ativo: 'ACTIVE',
        Inativo: 'INACTIVE',
        Férias: 'PENDING',
        Afastado: 'BLOCKED',
        Demitido: 'INACTIVE',
      };

      // Se status contém vírgulas, é um array
      if (status.includes(',')) {
        const statuses = status.split(',').filter((s) => s && s !== 'null');
        if (statuses.length > 0) {
          // Mapeia cada status para o valor correto do Appwrite
          const mappedStatuses = statuses.map((s) => statusMapping[s.trim()] || s.trim());
          queries.push(Query.equal('status', mappedStatuses));
        }
      } else {
        const mappedStatus = statusMapping[status.trim()] || status.trim();
        queries.push(Query.equal('status', mappedStatus));
      }
    }

    if (search) {
      queries.push(Query.search('name', search));
    }

    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // Get all treinadores
    const profilesRes = await databases.listDocuments(
      'treinup',
      '682161970028be4664f2', // Profiles collection
      queries
    );

    // Transform Appwrite documents to ITreinador
    const treinadores = profilesRes.documents.map(transformToITreinador);

    return response(
      {
        treinadores,
        total: profilesRes.total,
        page,
        limit,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Treinadores API]: ', error);
    return response({ message: 'Internal server error' }, STATUS.ERROR);
  }
}

export async function POST(request: Request) {
  // 1) Extrai o header Authorization
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2) Instancia o client Appwrite já com o JWT
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setKey(process.env.NEXT_PUBLIC_APPWRITE_API_KEY!);

    const databases = new Databases(client);
    const account = new Account(client);
    const users = new Users(client);
    const functions = new Functions(client);
    const data = await request.json();

    const tenantId = data.TenantId;

    if (!tenantId) {
      return response({ message: 'Academia não encontrada' }, STATUS.BAD_REQUEST);
    }

    // Validações
    if (!data.Nome) {
      return response({ message: 'Nome do treinador é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Email) {
      return response({ message: 'Email do treinador é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Telefone) {
      return response({ message: 'Telefone do treinador é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.DataNascimento) {
      return response(
        { message: 'Data de nascimento do treinador é obrigatória' },
        STATUS.BAD_REQUEST
      );
    }

    if (!data.Endereco?.Logradouro) {
      return response({ message: 'Endereço do treinador é obrigatório' }, STATUS.BAD_REQUEST);
    }

    // 3) Verificar se já existe um usuário com este email
    const { users: existingUsers } = await users.list([Query.equal('email', data.Email)]);
    let userId: string;

    if (existingUsers.length > 0) {
      // Usuário já existe
      userId = existingUsers[0].$id;

      // Verificar se o usuário já tem role de trainer no time
      const { memberships } = await new Teams(client).listMemberships(tenantId);
      const userMembership = memberships.find((m) => m.userId === userId);

      if (userMembership && userMembership.roles.includes('trainer')) {
        return response({ message: 'Usuário já é treinador nesta academia' }, STATUS.CONFLICT);
      }

      // Se não tem role de trainer, atualizar para incluir
      if (userMembership) {
        const updateRoleResponse = await functions.createExecution(
          'updateRole', // ID da função Update Role
          JSON.stringify({
            userId: userId,
            teamId: tenantId,
            roles: ['member', 'trainer'],
          }),
          false,
          '/',
          undefined
        );

        if (!updateRoleResponse.responseBody) {
          return response({ message: 'Erro ao atualizar role do usuário' }, STATUS.ERROR);
        }
      } else {
        // Se não tem membership, criar
        await new Teams(client).createMembership(
          tenantId,
          ['member', 'trainer'],
          undefined,
          userId
        );
      }
    } else {
      // Usuário não existe, criar novo usuário
      const createUserResponse = await functions.createExecution(
        'createUser', // ID da função Create User
        JSON.stringify({
          name: data.Nome,
          email: data.Email,
          phone: data.Telefone,
        }),
        false,
        '/',
        undefined
      );

      if (!createUserResponse.responseBody) {
        return response({ message: 'Erro ao criar usuário' }, STATUS.ERROR);
      }

      const createUserResult = JSON.parse(createUserResponse.responseBody);
      if (!createUserResult.ok) {
        return response(
          { message: createUserResult.message || 'Erro ao criar usuário' },
          STATUS.ERROR
        );
      }

      userId = createUserResult.userId;

      // Adicionar usuário ao time com role de trainer
      await new Teams(client).createMembership(tenantId, ['member', 'trainer'], undefined, userId);
    }

    // 4) Verificar se já existe um perfil com este email
    const existingProfile = await databases.listDocuments('treinup', '682161970028be4664f2', [
      Query.equal('email', data.Email),
    ]);

    if (existingProfile.documents.length > 0) {
      return response({ message: 'Já existe um perfil com este email' }, STATUS.CONFLICT);
    }

    const createProfileResponse = await functions.createExecution(
      'createProfile', // ID da função Create User
      JSON.stringify({
        name: data.Nome,
        email: data.Email,
        phoneNumber: data.Telefone,
        birthDate: data.DataNascimento,
        cpf: data.CPF || null,
        status: data.Status || 'Ativo',
        avatarUrl: data.Foto || null,
        addressStreet: data.Endereco.Logradouro,
        addressNumber: data.Endereco.Numero,
        addressComplement: data.Endereco.Complemento || null,
        addressNeighborhood: data.Endereco.Bairro,
        addressCity: data.Endereco.Cidade,
        addressState: data.Endereco.Estado,
        addressZip: data.Endereco.Cep,
        role: 'TRAINER',
        userId: userId,
        tenantId: [tenantId],
      }),
      false,
      '/',
      undefined
    );

    return response(
      {
        message: 'Treinador criado com sucesso',
        treinador: transformToITreinador(createProfileResponse.responseBody),
        userId: userId,
        isNewUser: existingUsers.length === 0,
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Treinadores - create]: ', error);
    return response({ message: 'Erro ao criar treinador' }, STATUS.ERROR);
  }
}
