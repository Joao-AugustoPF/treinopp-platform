import type { INotificacao } from 'src/features/notificacoes/types';

import { NextResponse, type NextRequest } from 'next/server';
import { ID, Query, Client, Account, Databases, Permission, Role, Teams } from 'node-appwrite';

import { validatePaginationParams } from 'src/utils/pagination';
import { STATUS, response as apiResponse } from 'src/utils/response';

import { NotificacaoTipo } from 'src/features/notificacoes/types/notificacao';

// Transform Appwrite document to INotificacao
function transformToINotificacao(doc: any): INotificacao {
  return {
    Id: doc.$id,
    TenantId: doc.tenantId,
    ReadBy: doc.readBy,
    DeletedBy: doc.deletedBy,
    Titulo: doc.title,
    Mensagem: doc.message,
    Tipo: doc.type || NotificacaoTipo.INFO,
    CreatedAt: new Date(doc.$createdAt).toISOString(),
    UpdatedAt: new Date(doc.$updatedAt).toISOString(),
  };
}

// ----------------------------------------------------------------------

export const runtime = 'edge';

export async function GET(req: NextRequest) {
  // 1) autenticação
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2) SDK Appwrite com JWT do usuário
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setJWT(token);
    const teams = new Teams(client);
    const databases = new Databases(client);

    // 3) valida teamId como academia ativa e membership
    const searchParams = new URL(req.url).searchParams;
    const tenantId = searchParams.get('tenantId');
    if (!tenantId) {
      return apiResponse({ message: 'tenantId is required' }, STATUS.BAD_REQUEST);
    }
    const { memberships } = await teams.listMemberships(tenantId || '');
    if (!memberships.some((m) => m.teamId === tenantId)) {
      return apiResponse({ message: 'Forbidden' }, STATUS.FORBIDDEN);
    }

    // 4) paginação e filtros
    const { page, limit, search } = (() => {
      const p = Number(searchParams.get('page')) || 0;
      const l = Number(searchParams.get('limit')) || 10;
      const s = searchParams.get('search') || '';
      return { page: p, limit: l, search: s };
    })();
    const tipo = searchParams.get('tipo') || '';

    // 5) monta queries usando academyId, sem filtro por owner no código
    const queries: string[] = [Query.equal('tenantId', tenantId)];
    if (search) queries.push(Query.search('title', search));
    if (tipo) queries.push(Query.equal('type', tipo));
    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));
    queries.push(Query.orderDesc('$createdAt'));

    // 6) busca notificações (as permissões de leitura já são aplicadas pelo Appwrite)
    const response = await databases.listDocuments(
      'treinup',
      '68281a17001502a83bd4', // Notifications collection
      queries
    );

    // 7) transforma e retorna
    const notificacoes = response.documents.map(transformToINotificacao);
    return apiResponse({ notificacoes, total: response.total, page, limit }, STATUS.OK);
  } catch (err) {
    console.error('[Notificacoes API]:', err);
    return apiResponse({ message: 'Internal server error' }, STATUS.ERROR);
  }
}

export async function POST(req: NextRequest) {
  // 1) Autenticação
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2) SDK Appwrite com JWT do usuário
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setJWT(token);

    const data = await req.json();

    if (!data.TenantId) {
      return apiResponse(
        { message: 'TenantId é obrigatório para criar notificações.' },
        STATUS.BAD_REQUEST
      );
    }

    const teams = new Teams(client);
    const databases = new Databases(client);

    // 3) Descobre todos os Teams onde o usuário é owner
    const { memberships } = await teams.listMemberships(data.TenantId || '');
    const ownerMembership = memberships.find((m) => m.roles.includes('owner'));
    if (!ownerMembership) {
      return NextResponse.json(
        { message: 'Forbidden: user is not owner of any team' },
        { status: 403 }
      );
    }
    const tenantId = ownerMembership.teamId || '';

    // 4) Valida payload
    if (!data.Titulo) {
      return apiResponse({ message: 'Título da notificação é obrigatório' }, STATUS.BAD_REQUEST);
    }
    if (!data.Mensagem) {
      return apiResponse({ message: 'Mensagem da notificação é obrigatória' }, STATUS.BAD_REQUEST);
    }

    // 5) Monta permissões: todos leem, só owner atualiza/deleta
    const perms = [
      Permission.read(Role.team(tenantId)),
      Permission.update(Role.team(tenantId, 'owner')),
      Permission.update(Role.team(tenantId, 'trainer')),
      Permission.update(Role.team(tenantId, 'member')),
      Permission.delete(Role.team(tenantId, 'owner')),
      Permission.delete(Role.team(tenantId, 'trainer')),
      Permission.delete(Role.team(tenantId, 'member')),
    ];

    // 6) Cria o documento com academyId = teamId
    const newNotificacao = await databases.createDocument(
      'treinup',
      '68281a17001502a83bd4', // sua Collection de Notifications
      ID.unique(),
      {
        title: data.Titulo,
        message: data.Mensagem,
        type: data.Tipo || NotificacaoTipo.INFO,
        tenantId: tenantId,
        readBy: [],
        deletedBy: [],
      },
      perms
    );

    return apiResponse(
      {
        message: 'Notificação criada com sucesso',
        notificacao: newNotificacao, // transforme se precisar
      },
      STATUS.CREATED
    );
  } catch (err: any) {
    console.error('[Notificacoes - create]:', err);
    return apiResponse({ message: 'Erro ao criar notificação' }, STATUS.ERROR);
  }
}
