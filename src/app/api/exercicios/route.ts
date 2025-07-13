import {
  transformEquipamento,
  type IExercise,
} from 'src/features/treinos/exercicio/types/exercicio';

import { ID, Query } from 'appwrite';
import { Account, Client, Databases, Permission, Role } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response } from 'src/utils/response';
import { validatePaginationParams } from 'src/utils/pagination';

// Transform Appwrite document to IExercise
function transformToIExercise(doc: any): IExercise {
  return {
    Id: doc.$id,
    Name: doc.name,
    TutorialUrl: doc.tutorialUrl,
    TenantId: doc.tenantId,
    EquipmentId: transformEquipamento(doc.equipmentId),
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

    const equipment = searchParams.get('equipment');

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

    if (equipment) {
      // Se equipment contém vírgulas, é um array
      if (equipment.includes(',')) {
        const equipments = equipment.split(',').filter((e) => e && e !== 'null');
        if (equipments.length > 0) {
          queries.push(Query.equal('equipmentId', equipments));
        }
      } else {
        queries.push(Query.equal('equipmentId', equipment));
      }
    }

    if (search) {
      queries.push(Query.search('name', search));
    }
    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // Get all exercicios first (without pagination for search)
    const allExercicios = await databases.listDocuments(
      'treinup',
      'exercises', // Exercises collection
      queries
    );

    // Transform all Appwrite documents to IExercise
    let exercicios = allExercicios.documents.map(transformToIExercise);

    return response(
      {
        exercicios,
        total: allExercicios.total,
        page,
        limit,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Exercicios - list]: ', error);
    return response({ message: 'Erro ao buscar exercícios' }, STATUS.ERROR);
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
      return response({ message: 'Nome do exercício é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.EquipmentId) {
      return response({ message: 'Equipamento é obrigatório' }, STATUS.BAD_REQUEST);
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

    // Criar o exercício
    const exercicio = await databases.createDocument(
      'treinup',
      'exercises', // Exercises collection
      ID.unique(),
      {
        name: data.Name,
        tutorialUrl: data.TutorialUrl || null,
        equipmentId: data.EquipmentId,
        tenantId: data.TenantId,
      },
      perms
    );

    return response(
      {
        message: 'Exercício criado com sucesso',
        exercicio: transformToIExercise(exercicio),
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Exercicios - create]: ', error);
    return response({ message: 'Erro ao criar exercício' }, STATUS.ERROR);
  }
}
