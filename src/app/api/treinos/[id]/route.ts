import type {
  ITreino,
  IInstanceExercise,
  IExercise,
  IEquipment,
} from 'src/features/treinos/treino/types/treino';

import { Client, Databases, Query } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response as apiResponse } from 'src/utils/response';

// Transforma documento Appwrite em IExercise
function transformToIExercise(doc: any): IExercise {
  return {
    Id: doc.$id,
    Name: doc.name,
    TutorialUrl: doc.tutorialUrl,
    TenantId: doc.tenantId,
    EquipmentId: doc.equipmentId?.$id || doc.equipmentId,
    Equipment: doc.equipmentId ? transformToIEquipment(doc.equipmentId) : undefined,
  };
}

// Transforma documento Appwrite em IEquipment
function transformToIEquipment(doc: any): IEquipment {
  return {
    Id: doc.$id,
    Name: doc.name,
    Category: doc.category,
    MuscleGroup: doc.muscleGroup,
    ImageUrl: doc.imageUrl,
    TenantId: doc.tenantId,
  };
}

// Transforma documento Appwrite em IInstanceExercise
function transformToIInstanceExercise(doc: any): IInstanceExercise {
  return {
    Id: doc.$id,
    InstanceId: doc.instanceId?.$id || doc.instanceId,
    ExerciseId: doc.exerciseId?.$id || doc.exerciseId,
    Exercise: doc.exerciseId ? transformToIExercise(doc.exerciseId) : undefined,
    Series: doc.series,
    Reps: doc.reps,
    LoadKg: doc.loadKg,
    Rest: doc.rest,
    Order: doc.order,
  };
}

// Transforma documento Appwrite em ITreino (WorkoutInstance) com exercícios
async function transformToITreino(doc: any, databases: any): Promise<ITreino> {
  // Buscar exercícios do treino
  let exercises: IInstanceExercise[] = [];
  try {
    const instanceExercises = await databases.listDocuments('treinup', 'instance_exercises', [
      Query.equal('instanceId', doc.$id),
      Query.orderAsc('order'),
    ]);

    exercises = instanceExercises.documents.map(transformToIInstanceExercise);
  } catch (error) {
    console.error('Erro ao buscar exercícios do treino:', error);
  }

  return {
    Id: doc.$id,
    Title: doc.templateId?.title || doc.title || 'Treino',
    TenantId: doc.tenantId,
    Plan: doc.templateId?.description || doc.description || 'Plano',
    MemberProfileId: doc.memberProfileId?.$id || doc.memberProfileId,
    ImageUrl: doc.templateId?.imageUrl || doc.imageUrl,
    AssignedAt: doc.assignedAt,
    TemplateId: doc.templateId?.$id || doc.templateId,
    Exercises: exercises,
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

    const treino = await databases.getDocument('treinup', 'workout_instances', params.id);

    const responseTreino = await transformToITreino(treino, databases);

    return apiResponse({ treino: responseTreino }, STATUS.OK);
  } catch (error) {
    console.error('[Treino - get]: ', error);
    return apiResponse({ message: 'Erro ao buscar treino' }, STATUS.ERROR);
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
    if (!data.Title) {
      return apiResponse({ message: 'Título do treino é obrigatório' }, STATUS.BAD_REQUEST);
    }
    if (!data.Plan) {
      return apiResponse({ message: 'Plano é obrigatório' }, STATUS.BAD_REQUEST);
    }

    // Get the current treino to preserve tenantId and other fields
    const currentTreino = await databases.getDocument('treinup', 'workout_instances', params.id);

    // Update the workout template - only update title and description
    if (currentTreino.templateId) {
      const templateId = currentTreino.templateId.$id || currentTreino.templateId;

      // Get the current template to see its structure
      try {
        const currentTemplate = await databases.getDocument(
          'treinup',
          'workout_templates',
          templateId
        );
      } catch (error) {
        console.error('Error getting current template:', error);
      }

      // Try to update only the title and description fields
      // If this fails due to relationship issues, we'll create a new template
      try {
        const updateData: any = {
          title: data.Title,
          description: data.Plan,
        };

        await databases.updateDocument('treinup', 'workout_templates', templateId, updateData);
      } catch (updateError) {
        console.error('Error updating template, creating new one:', updateError);

        // Create a new template
        const newTemplate = await databases.createDocument(
          'treinup',
          'workout_templates',
          'unique()',
          {
            title: data.Title,
            description: data.Plan,
            tenantId: currentTreino.tenantId,
          }
        );

        // Update the instance to point to the new template
        await databases.updateDocument('treinup', 'workout_instances', params.id, {
          templateId: newTemplate.$id,
        });
      }
    }

    // Update exercises if provided
    if (data.Sets && data.Sets.length > 0) {
      // Delete existing exercises
      const existingExercises = await databases.listDocuments('treinup', 'instance_exercises', [
        Query.equal('instanceId', params.id),
      ]);

      for (const exercise of existingExercises.documents) {
        await databases.deleteDocument('treinup', 'instance_exercises', exercise.$id);
      }

      // Create new exercises
      for (const set of data.Sets) {
        await databases.createDocument('treinup', 'instance_exercises', 'unique()', {
          instanceId: params.id,
          exerciseId: set.ExerciseId,
          series: set.Series,
          reps: set.Reps,
          loadKg: set.LoadKg || 0,
          rest: set.Rest || 60,
          order: set.Order,
        });
      }
    }

    // Get updated treino
    const updatedTreino = await databases.getDocument('treinup', 'workout_instances', params.id);
    const responseTreino = await transformToITreino(updatedTreino, databases);

    return apiResponse(
      {
        message: 'Treino atualizado com sucesso',
        treino: responseTreino,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Treino - update]: ', error);
    return apiResponse({ message: 'Erro ao atualizar treino' }, STATUS.ERROR);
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

    // Get the treino to find the template
    const treino = await databases.getDocument('treinup', 'workout_instances', params.id);

    // Delete the workout instance (this will cascade delete instance_exercises)
    await databases.deleteDocument('treinup', 'workout_instances', params.id);

    // Delete the workout template if it exists
    if (treino.templateId) {
      try {
        await databases.deleteDocument(
          'treinup',
          'workout_templates',
          treino.templateId.$id || treino.templateId
        );
      } catch (error) {
        console.error('Erro ao deletar template:', error);
        // Continue even if template deletion fails
      }
    }

    return apiResponse({ message: 'Treino excluído com sucesso' }, STATUS.OK);
  } catch (error) {
    console.error('[Treino - delete]: ', error);
    return apiResponse({ message: 'Erro ao excluir treino' }, STATUS.ERROR);
  }
}
