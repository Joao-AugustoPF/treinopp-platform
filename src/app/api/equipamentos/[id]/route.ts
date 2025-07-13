import type { IEquipamento } from 'src/features/treinos/equipamento/types/equipamento';

import { Client, Databases } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response as apiResponse } from 'src/utils/response';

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

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  // 1) Extrai o header Authorization
  const authHeader = req.headers.get('authorization');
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

    const equipamento = await databases.getDocument(
      'treinup',
      '68215f1e000d725a61f1', // Equipments collection
      params.id
    );

    const responseEquipamento = transformToIEquipamento(equipamento);

    return apiResponse({ equipamento: responseEquipamento }, STATUS.OK);
  } catch (error) {
    console.error('[Equipamento - get]: ', error);
    return apiResponse({ message: 'Erro ao buscar equipamento' }, STATUS.ERROR);
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  // 1) Extrai o header Authorization
  const authHeader = req.headers.get('authorization');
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
    const data = await req.json();

    // Validações
    if (!data.Name) {
      return apiResponse({ message: 'Nome do equipamento é obrigatório' }, STATUS.BAD_REQUEST);
    }

    // Get the current equipamento to preserve tenantId
    const currentEquipamento = await databases.getDocument(
      'treinup',
      '68215f1e000d725a61f1',
      params.id
    );

    // Transform IEquipamento to Appwrite document format
    const appwriteData = {
      name: data.Name,
      category: data.Category || null,
      muscleGroup: data.MuscleGroup || null,
      imageUrl: data.ImageUrl || null,
      tenantId: currentEquipamento.tenantId, // Preserve the tenantId
    };

    const updatedEquipamento = await databases.updateDocument(
      'treinup',
      '68215f1e000d725a61f1', // Equipments collection
      params.id,
      appwriteData
    );

    const responseEquipamento = transformToIEquipamento(updatedEquipamento);

    return apiResponse(
      {
        message: 'Equipamento atualizado com sucesso',
        equipamento: responseEquipamento,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Equipamento - update]: ', error);
    return apiResponse({ message: 'Erro ao atualizar equipamento' }, STATUS.ERROR);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  // 1) Extrai o header Authorization
  const authHeader = req.headers.get('authorization');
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

    await databases.deleteDocument(
      'treinup',
      '68215f1e000d725a61f1', // Equipments collection
      params.id
    );

    return apiResponse({ message: 'Equipamento excluído com sucesso' }, STATUS.OK);
  } catch (error) {
    console.error('[Equipamento - delete]: ', error);
    return apiResponse({ message: 'Erro ao excluir equipamento' }, STATUS.ERROR);
  }
}
