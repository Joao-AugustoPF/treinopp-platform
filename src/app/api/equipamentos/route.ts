import type { IEquipamento } from 'src/features/treinos/equipamento/types/equipamento';

import { ID, Query } from 'appwrite';
import { Account, Client, Databases, Permission, Role, Teams } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response } from 'src/utils/response';
import { validatePaginationParams } from 'src/utils/pagination';

// Transform Appwrite document to IEquipamento
function transformToIEquipamento(doc: any): IEquipamento {
  return {
    Id: doc.$id,
    Name: doc.name,
    Category: doc.category,
    MuscleGroup: doc.muscleGroup,
    ImageUrl: doc.imageUrl,
    TenantId: doc.tenantId,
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

    const category = searchParams.get('category');
    const muscleGroup = searchParams.get('muscleGroup');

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

    if (category) {
      // Se category contém vírgulas, é um array
      if (category.includes(',')) {
        const categories = category.split(',').filter((c) => c && c !== 'null');
        if (categories.length > 0) {
          queries.push(Query.equal('category', categories));
        }
      } else {
        queries.push(Query.equal('category', category));
      }
    }

    if (muscleGroup) {
      // Se muscleGroup contém vírgulas, é um array
      if (muscleGroup.includes(',')) {
        const muscleGroups = muscleGroup.split(',').filter((m) => m && m !== 'null');
        if (muscleGroups.length > 0) {
          queries.push(Query.equal('muscleGroup', muscleGroups));
        }
      } else {
        queries.push(Query.equal('muscleGroup', muscleGroup));
      }
    }

    if (search) {
      queries.push(Query.search('name', search));
    }

    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // Get all equipamentos first (without pagination for search)
    const allEquipamentos = await databases.listDocuments(
      'treinup',
      '68215f1e000d725a61f1',
      queries
    );

    // Transform all Appwrite documents to IEquipamento
    const equipamentos = allEquipamentos.documents.map(transformToIEquipamento);

    return response(
      {
        equipamentos: equipamentos,
        total: allEquipamentos.total,
        page,
        limit,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Equipamentos - list]: ', error);
    return response({ message: 'Erro ao buscar equipamentos' }, STATUS.ERROR);
  }
}

export async function POST(request: NextRequest) {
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
    const account = new Account(client);

    const currentUser = await account.get();
    const data = await request.json();

    // Validações
    if (!data.Name) {
      return response({ message: 'Nome do equipamento é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.TenantId) {
      return response({ message: 'Tenant ID é obrigatório' }, STATUS.BAD_REQUEST);
    }

    const perms = [
      // Read permissions - everyone in the team can read
      Permission.read(Role.team(data.TenantId)),

      // Update/Delete permissions - owners and members can update/delete
      Permission.update(Role.team(data.TenantId, 'owner')),
      Permission.update(Role.team(data.TenantId, 'trainer')),
      Permission.update(Role.team(data.TenantId, 'member')),
      Permission.delete(Role.team(data.TenantId, 'owner')),
      Permission.delete(Role.team(data.TenantId, 'member')),
      Permission.delete(Role.team(data.TenantId, 'trainer')),
    ];

    // Criar o equipamento
    const equipamento = await databases.createDocument(
      'treinup',
      '68215f1e000d725a61f1', // Equipments collection
      ID.unique(),
      {
        name: data.Name,
        category: data.Category || null,
        muscleGroup: data.MuscleGroup || null,
        imageUrl: data.ImageUrl || null,
        tenantId: data.TenantId,
      },
      perms
    );

    return response(
      {
        message: 'Equipamento criado com sucesso',
        equipamento: transformToIEquipamento(equipamento),
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Equipamentos - create]: ', error);
    return response({ message: 'Erro ao criar equipamento' }, STATUS.ERROR);
  }
}
