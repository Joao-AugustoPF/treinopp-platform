import type { IExercise } from 'src/features/treinos/exercicio/types/exercicio';

import { Client, Databases } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response as apiResponse } from 'src/utils/response';

// Transform Appwrite document to IExercise
function transformToIExercise(doc: any): IExercise {
  return {
    Id: doc.$id,
    Name: doc.name,
    TutorialUrl: doc.tutorialUrl,
    TenantId: doc.tenantId,
    EquipmentId: doc.equipmentId,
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

    const exercicio = await databases.getDocument(
      'treinup',
      'exercises', // Exercises collection
      params.id
    );

    const responseExercicio = transformToIExercise(exercicio);

    return apiResponse({ exercicio: responseExercicio }, STATUS.OK);
  } catch (error) {
    console.error('[Exercicio - get]: ', error);
    return apiResponse({ message: 'Erro ao buscar exercício' }, STATUS.ERROR);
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
      return apiResponse({ message: 'Nome do exercício é obrigatório' }, STATUS.BAD_REQUEST);
    }

    if (!data.EquipmentId) {
      return apiResponse({ message: 'Equipamento é obrigatório' }, STATUS.BAD_REQUEST);
    }

    // Get the current exercicio to preserve tenantId
    const currentExercicio = await databases.getDocument('treinup', 'exercises', params.id);

    // Transform IExercise to Appwrite document format
    const appwriteData = {
      name: data.Name,
      tutorialUrl: data.TutorialUrl || null,
      equipmentId: data.EquipmentId,
      tenantId: currentExercicio.tenantId, // Preserve the tenantId
    };

    const updatedExercicio = await databases.updateDocument(
      'treinup',
      'exercises', // Exercises collection
      params.id,
      appwriteData
    );

    const responseExercicio = transformToIExercise(updatedExercicio);

    return apiResponse(
      {
        message: 'Exercício atualizado com sucesso',
        exercicio: responseExercicio,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Exercicio - update]: ', error);
    return apiResponse({ message: 'Erro ao atualizar exercício' }, STATUS.ERROR);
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
      'exercises', // Exercises collection
      params.id
    );

    return apiResponse({ message: 'Exercício excluído com sucesso' }, STATUS.OK);
  } catch (error) {
    console.error('[Exercicio - delete]: ', error);
    return apiResponse({ message: 'Erro ao excluir exercício' }, STATUS.ERROR);
  }
}
