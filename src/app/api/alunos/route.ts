import type { IAluno } from 'src/features/alunos/types';

import { NextResponse, type NextRequest } from 'next/server';
import { ID, Query, Client, Account, Databases, Teams, Functions, Users } from 'node-appwrite';

import { validatePaginationParams } from 'src/utils/pagination';
import { STATUS, response as apiResponse } from 'src/utils/response';

import { Status } from 'src/features/alunos/types/aluno';

// Transform Appwrite document to IAluno
function transformToIAluno(
  doc: any,
  activeSubscriptions: Map<string, any>,
  plans: Map<string, any>
): IAluno {
  const activeSubscription = activeSubscriptions.get(doc.$id);
  const planDetails = activeSubscription ? plans.get(activeSubscription.planId.$id) : null;
  return {
    Id: doc.$id,
    Nome: doc.name || '',
    Email: doc.email || '',
    Telefone: doc.phoneNumber || '',
    DataNascimento: doc.birthDate || '',
    CPF: doc.cpf || '',
    Status: doc.status || Status.PENDING,
    Foto: doc.avatarUrl || null,
    Endereco: {
      Logradouro: doc.addressStreet || '',
      Bairro: doc.addressNeighborhood || '',
      Numero: doc.addressNumber || '',
      Complemento: doc.addressComplement || '',
      Cidade: doc.addressCity || '',
      Estado: doc.addressState || '',
      CEP: doc.addressZip || '',
    },
    Plano: {
      Id: activeSubscription?.planId.$id || '',
      Nome: planDetails?.name || 'Sem Plano',
      Valor: planDetails?.price || 0,
      DataInicio: activeSubscription?.startDate
        ? new Date(activeSubscription.startDate).toISOString()
        : undefined,
      DataFim: activeSubscription?.endDate
        ? new Date(activeSubscription.endDate).toISOString()
        : undefined,
    },
    TreinadorId: doc.trainerId || '',
    Treinador: doc.trainer
      ? {
          Id: doc.trainer.$id || '',
          Nome: doc.trainer.name || '',
        }
      : undefined,
    MaxBookings: doc.maxBookings || 0,
    CreatedAt: new Date(doc.$createdAt).toISOString(),
    UpdatedAt: new Date(doc.$updatedAt).toISOString(),
  };
}

// ----------------------------------------------------------------------

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  // 1) Verifica header de autenticação
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2) Inicializa Appwrite com JWT do usuário
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setJWT(token);
    // const account = new Account(client);
    const databases = new Databases(client);

    // 4) Lê query param "teamId" e valida permissão
    const searchParams = new URL(req.url).searchParams;
    const tenantId = searchParams.get('tenantId');
    const teams = new Teams(client);

    // 3) Descobre todos os Teams (academias) do usuário
    const { memberships } = await teams.listMemberships(tenantId || '');
    // Filtra para remover quem tem 'owner' no roles
    const filteredMemberships = memberships.filter((m) => !m.roles.includes('owner'));

    if (!filteredMemberships.length) {
      return apiResponse({ alunos: [], total: 0, page: 0, limit: 0 }, STATUS.OK);
    }

    const userIds = filteredMemberships.map((m) => m.userId);

    // 5) Parâmetros de paginação e filtros
    const {
      page = 0,
      limit = 10,
      search = '',
    } = validatePaginationParams({
      page: Number(searchParams.get('page')) || 0,
      limit: Number(searchParams.get('limit')) || 10,
      search: searchParams.get('search') || '',
    });
    const status = searchParams.get('status') || '';
    const plano = searchParams.get('Plano');
    const treinador = searchParams.get('Treinador');
    const cidade = searchParams.get('Cidade');
    const estado = searchParams.get('Estado');

    // 6) Monta queries para todos os teams do usuário
    const queries: string[] = [Query.contains('userId', userIds)];
    if (search) queries.push(Query.search('name', search));
    if (status) queries.push(Query.equal('status', status));
    if (treinador) queries.push(Query.equal('trainerId', treinador));
    if (cidade) queries.push(Query.equal('addressCity', cidade));
    if (estado) queries.push(Query.equal('addressState', estado));
    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // 7) Lista perfis filtrados
    const profilesRes = await databases.listDocuments(
      'treinup',
      '682161970028be4664f2', // Profiles collection
      queries
    );

    // 8) Busca assinaturas ativas e planos como antes
    const profileIds = profilesRes.documents.map((d) => d.$id);
    const subsRes = await databases.listDocuments('treinup', 'subscriptions', [
      Query.equal('profileId', profileIds.length ? profileIds : ['none']),
      Query.equal('isActive', true),
    ]);
    const activeSubscriptions = new Map(subsRes.documents.map((s) => [s.profileId.$id, s]));

    const planIds = subsRes.documents.map((s) => s.planId.$id).filter(Boolean);
    const planQueries = planIds.map((id) => Query.equal('$id', id));
    const plansRes = planIds.length
      ? await databases.listDocuments('treinup', 'plans', planQueries)
      : { documents: [] };
    const plans = new Map(plansRes.documents.map((p) => [p.$id, p]));

    // 9) Transforma e retorna
    const alunos = profilesRes.documents.map((doc) =>
      transformToIAluno(doc, activeSubscriptions, plans)
    );
    const alunosFiltrados = plano ? alunos.filter((a) => a.Plano.Nome === plano) : alunos;

    return apiResponse(
      { alunos: alunosFiltrados, total: profilesRes.total, page, limit },
      STATUS.OK
    );
  } catch (err) {
    console.error('[Alunos API]:', err);
    return apiResponse({ message: 'Internal server error' }, STATUS.ERROR);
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
      return apiResponse({ message: 'Academia não encontrada' }, STATUS.BAD_REQUEST);
    }

    // Validações
    if (!data.Nome) {
      return apiResponse({ message: 'Nome do aluno é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Email) {
      return apiResponse({ message: 'Email do aluno é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Telefone) {
      return apiResponse({ message: 'Telefone do aluno é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.DataNascimento) {
      return apiResponse(
        { message: 'Data de nascimento do aluno é obrigatória' },
        STATUS.BAD_REQUEST
      );
    }

    if (!data.Endereco?.Logradouro) {
      return apiResponse({ message: 'Endereço do aluno é obrigatório' }, STATUS.BAD_REQUEST);
    }

    // 3) Verificar se já existe um usuário com este email
    const { users: existingUsers } = await users.list([Query.equal('email', data.Email)]);
    let userId: string;

    if (existingUsers.length > 0) {
      // Usuário já existe
      userId = existingUsers[0].$id;

      // Verificar se o usuário já tem role de member no time
      const { memberships } = await new Teams(client).listMemberships(tenantId);
      const userMembership = memberships.find((m) => m.userId === userId);

      if (userMembership && userMembership.roles.includes('member')) {
        return apiResponse({ message: 'Usuário já é aluno nesta academia' }, STATUS.CONFLICT);
      }

      // Se não tem role de member, atualizar para incluir
      if (userMembership) {
        const updateRoleResponse = await functions.createExecution(
          'updateRole', // ID da função Update Role
          JSON.stringify({
            userId: userId,
            teamId: tenantId,
            roles: ['member'],
          }),
          false,
          '/',
          undefined
        );

        if (!updateRoleResponse.responseBody) {
          return apiResponse({ message: 'Erro ao atualizar role do usuário' }, STATUS.ERROR);
        }
      } else {
        // Se não tem membership, criar
        await new Teams(client).createMembership(tenantId, ['member'], undefined, userId);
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
        return apiResponse({ message: 'Erro ao criar usuário' }, STATUS.ERROR);
      }

      const createUserResult = JSON.parse(createUserResponse.responseBody);
      if (!createUserResult.ok) {
        return apiResponse(
          { message: createUserResult.message || 'Erro ao criar usuário' },
          STATUS.ERROR
        );
      }

      userId = createUserResult.userId;

      // Adicionar usuário ao time com role de member
      await new Teams(client).createMembership(tenantId, ['member'], undefined, userId);
    }

    // 4) Verificar se já existe um perfil com este email
    const existingProfile = await databases.listDocuments('treinup', '682161970028be4664f2', [
      Query.equal('email', data.Email),
    ]);

    if (existingProfile.documents.length > 0) {
      return apiResponse({ message: 'Já existe um perfil com este email' }, STATUS.CONFLICT);
    }

    const createProfileResponse = await functions.createExecution(
      'createProfile', // ID da função Create User
      JSON.stringify({
        name: data.Nome,
        email: data.Email,
        phoneNumber: data.Telefone,
        birthDate: data.DataNascimento,
        cpf: data.CPF || null,
        status: data.Status || 'ACTIVE',
        avatarUrl: data.Foto || null,
        addressStreet: data.Endereco.Logradouro,
        addressNumber: data.Endereco.Numero,
        addressComplement: data.Endereco.Complemento || null,
        addressNeighborhood: data.Endereco.Bairro,
        addressCity: data.Endereco.Cidade,
        addressState: data.Endereco.Estado,
        addressZip: data.Endereco.Cep,
        role: 'USER',
        userId: userId,
        tenantId: [tenantId],
      }),
      false,
      '/',
      undefined
    );

    if (!createProfileResponse.responseBody) {
      return apiResponse({ message: 'Erro ao criar perfil' }, STATUS.ERROR);
    }

    const createProfileResult = JSON.parse(createProfileResponse.responseBody);

    if (!createProfileResult.ok) {
      return apiResponse(
        { message: createProfileResult.message || 'Erro ao criar perfil' },
        STATUS.ERROR
      );
    }

    const newAluno = createProfileResult.profileId;

    // Se tiver um plano selecionado, criar a assinatura
    if (data.Plano?.Id) {
      await databases.createDocument('treinup', 'subscriptions', ID.unique(), {
        profileId: newAluno.profileId,
        planId: data.Plano.Id,
        startDate: data.Plano.DataInicio,
        endDate: data.Plano.DataFim,
        isActive: true,
        tenantId,
      });
    }

    return apiResponse(
      {
        message: 'Aluno criado com sucesso',
        userId: userId,
        isNewUser: existingUsers.length === 0,
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Alunos - create]: ', error);
    return apiResponse({ message: 'Erro ao criar aluno' }, STATUS.ERROR);
  }
}
