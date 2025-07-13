import type { IPlan } from 'src/features/gym-plans/types/plan';

import { ID, Query } from 'appwrite';
import { Client, Databases, Permission, Role, Teams } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response } from 'src/utils/response';
import { validatePaginationParams } from 'src/utils/pagination';

// Transform Appwrite document to IPlan
function transformToIPlan(doc: any): IPlan {
  return {
    Id: doc.$id,
    Nome: doc.name,
    Valor: doc.price,
    Duracao: doc.durationDays,
    CreatedAt: doc.$createdAt,
    UpdatedAt: doc.$updatedAt,
  };
}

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

    // Pega os filtros da query string
    const url = new URL(request.url);
    const searchParams = url.searchParams;

    const tenantId = searchParams.get('tenantId');
    if (!tenantId) {
      return response({ message: 'Tenant ID is required' }, STATUS.BAD_REQUEST);
    }

    const duracao = searchParams.get('duracao');

    const {
      page = 0,
      limit = 10,
      search = '',
    } = validatePaginationParams({
      page: Number(searchParams.get('page')) || 0,
      limit: Number(searchParams.get('limit')) || 10,
      search: searchParams.get('search') || '',
    });

    // Build queries
    const queries = [Query.equal('tenantId', tenantId), Query.orderDesc('$createdAt')];

    if (duracao) {
      // Se duracao contém vírgulas, é um array
      if (duracao.includes(',')) {
        const duracoes = duracao
          .split(',')
          .filter((d) => d && d !== 'null')
          .map((d) => parseInt(d, 10));
        if (duracoes.length > 0) {
          queries.push(Query.equal('durationDays', duracoes));
        }
      } else {
        const duracaoInt = parseInt(duracao, 10);
        queries.push(Query.equal('durationDays', duracaoInt));
      }
    }

    if (search) {
      queries.push(Query.search('name', search));
    }

    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // Get all plans
    const appwriteResponse = await databases.listDocuments('treinup', 'plans', queries);

    // Transform Appwrite documents to IPlan
    const plans = appwriteResponse.documents.map(transformToIPlan);

    return response(
      {
        plans,
        total: appwriteResponse.total,
        page,
        limit,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Plans API]: ', error);
    return response({ message: 'Internal server error' }, STATUS.ERROR);
  }
}

export async function POST(request: Request) {
  // 1) Extrai o header Authorization
  const authHeader = request.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    console.log('Authorization token missing or invalid');
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];
  try {
    // 2) Instancia o client Appwrite já com o JWT
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!) // e.g. 'https://<REGION>.appwrite.io/v1'
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!) // seu Project ID
      .setJWT(token); // injeta o JWT
    const databases = new Databases(client);

    const data = await request.json();

    if (!data.TenantId) {
      return response({ message: 'Tenant ID é obrigatório' }, STATUS.BAD_REQUEST);
    }

    const teams = new Teams(client);

    // 3) Descobre todos os Teams onde o usuário é owner
    const { memberships } = await teams.listMemberships(data.TenantId || '');
    const ownerMembership = memberships.find((m) => m.roles.includes('owner'));
    if (!ownerMembership) {
      return NextResponse.json(
        { message: 'Forbidden: user is not owner of any team' },
        { status: 403 }
      );
    }
    const tenantId = data.TenantId || '';

    // Validações
    if (!data.Nome) {
      return response({ message: 'Nome do plano é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Valor) {
      return response({ message: 'Valor do plano é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.Duracao || data.Duracao < 30) {
      return response(
        { message: 'Duração do plano é obrigatória e deve ser maior ou igual a 30 dias' },
        STATUS.BAD_REQUEST
      );
    }

    const perms = [
      Permission.read(Role.team(tenantId)),
      Permission.update(Role.team(tenantId, 'owner')),
      Permission.write(Role.team(tenantId, 'owner')),
      Permission.delete(Role.team(tenantId, 'owner')),
    ];

    // Transform to Appwrite document format
    const appwriteData = {
      name: data.Nome,
      price: data.Valor,
      durationDays: data.Duracao,
      tenantId: tenantId,
    };

    const newPlan = await databases.createDocument(
      'treinup',
      'plans',
      ID.unique(),
      appwriteData,
      perms
    );

    return response(
      {
        message: 'Plano criado com sucesso',
        plan: transformToIPlan(newPlan),
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Plans - create]: ', error);
    return response({ message: 'Erro ao criar plano' }, STATUS.ERROR);
  }
}
