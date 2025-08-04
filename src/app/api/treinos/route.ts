import type {
  ITreino,
  IInstanceExercise,
  IExercise,
  IEquipment,
} from 'src/features/treinos/treino/types/treino';

import { ID, Query } from 'appwrite';
import { Client, Databases, Permission, Role, Teams, Account } from 'node-appwrite';
import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response as apiResponse } from 'src/utils/response';
import { validatePaginationParams } from 'src/utils/pagination';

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

function transformToITemplate(doc: any): any {
  return {
    Id: doc.$id,
    Title: doc.title,
    Description: doc.description,
    TenantId: doc.tenantId,
    CreatedBy: doc.createdBy,
    CreatedAt: doc.$createdAt,
    UpdatedAt: doc.$updatedAt,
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

  // Buscar dados do aluno
  let memberProfile = null;
  if (doc.memberProfileId) {
    // Se memberProfileId já é um objeto completo, usar diretamente
    if (typeof doc.memberProfileId === 'object' && doc.memberProfileId.name) {
      memberProfile = {
        Id: doc.memberProfileId.$id || doc.memberProfileId.Id,
        name: doc.memberProfileId.name,
        avatarUrl: doc.memberProfileId.avatarUrl,
      };
    } else {
      // Fallback: se for apenas um ID, tentar buscar (mas não deveria acontecer)
      console.log(
        '[Treino Transform] memberProfileId is not a complete object:',
        doc.memberProfileId
      );
      memberProfile = doc.memberProfileId;
    }
  }

  const templateId = transformToITemplate(doc.templateId);

  return {
    Id: doc.$id,
    Title: doc.templateId?.title || doc.title || 'Treino',
    TenantId: doc.tenantId,
    Plan: doc.templateId?.description || doc.description || 'Plano',
    MemberProfileId: memberProfile,
    ImageUrl: doc.templateId?.imageUrl || doc.imageUrl,
    AssignedAt: doc.assignedAt,
    TemplateId: templateId,
    Exercises: exercises,
  };
}

export const runtime = 'edge';

export async function GET(req: NextRequest) {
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
    const searchParams = new URL(req.url).searchParams;

    const validatedParams = validatePaginationParams({
      page: Number(searchParams.get('page')) || 0,
      limit: Number(searchParams.get('limit')) || 10,
      search: searchParams.get('search') || '',
    });

    const { page = 0, limit = 10, search = '' } = validatedParams;
    const tenantId = searchParams.get('tenantId');
    if (!tenantId) {
      return apiResponse(
        { message: 'tenantId é obrigatório para buscar treinos.' },
        STATUS.BAD_REQUEST
      );
    }

    const plan = searchParams.get('plan');
    const aluno = searchParams.get('aluno');
    const memberProfileId = searchParams.get('memberProfileId');

    const databases = new Databases(client);

    // Build queries based on filters
    const queries: string[] = [];

    if (tenantId) {
      queries.push(Query.equal('tenantId', tenantId));
    }

    console.log('[Treinos API] Member Profile ID:', memberProfileId);

    if (memberProfileId) {
      console.log('[Treinos API] Adding memberProfileId query:', memberProfileId);
      // For relationship queries, we need to use the relationship ID
      // Try querying the relationship directly
      queries.push(Query.equal('memberProfileId', memberProfileId));
    }

    if (plan) {
      // Se plan contém vírgulas, é um array
      if (plan.includes(',')) {
        const plans = plan.split(',').filter((p) => p && p !== 'null');
        console.log('[Treinos API] Plans array:', plans);
        if (plans.length > 0) {
          // Para múltiplos planos, buscar templates que tenham qualquer uma dessas descriptions
          // Vamos buscar cada plano separadamente e combinar os resultados
          let allTemplateIds: string[] = [];

          for (const planName of plans) {
            const templates = await databases.listDocuments('treinup', 'workout_templates', [
              Query.equal('description', planName),
            ]);
            const templateIds = templates.documents.map((t) => t.$id);
            allTemplateIds = [...allTemplateIds, ...templateIds];
          }

          console.log('[Treinos API] All template IDs for multiple plans:', allTemplateIds);

          if (allTemplateIds.length > 0) {
            // Remover duplicatas
            const uniqueTemplateIds = [...new Set(allTemplateIds)];
            console.log('[Treinos API] Unique template IDs:', uniqueTemplateIds);
            queries.push(Query.equal('templateId', uniqueTemplateIds));
          }
        }
      } else {
        // Para um único plano, buscar o template correspondente
        console.log('[Treinos API] Searching for template with description:', plan);
        const templates = await databases.listDocuments('treinup', 'workout_templates', [
          Query.equal('description', plan),
        ]);
        console.log('[Treinos API] Found templates:', templates.documents.length);
        console.log(
          '[Treinos API] Template descriptions:',
          templates.documents.map((t) => t.description)
        );

        if (templates.documents.length > 0) {
          // Usar TODOS os templates com essa descrição, não apenas o primeiro
          const templateIds = templates.documents.map((t) => t.$id);
          console.log('[Treinos API] Using template IDs:', templateIds);
          queries.push(Query.equal('templateId', templateIds));
        } else {
          console.log('[Treinos API] No templates found for plan:', plan);

          // Vamos verificar se há templates com descrições similares
          const allTemplates = await databases.listDocuments('treinup', 'workout_templates', [
            Query.limit(50),
          ]);
          console.log(
            '[Treinos API] All available template descriptions:',
            allTemplates.documents.map((t) => t.description)
          );
        }
      }
    }

    if (aluno) {
      // Se aluno contém vírgulas, é um array
      if (aluno.includes(',')) {
        const alunos = aluno.split(',').filter((a) => a && a !== 'null');
        if (alunos.length > 0) {
          queries.push(Query.equal('memberProfileId', alunos));
        }
      } else {
        queries.push(Query.equal('memberProfileId', aluno));
      }
    }

    if (search) {
      // Buscar templates que contenham o termo de busca no título
      console.log('[Treinos API] Searching for templates with title containing:', search);
      const searchTemplates = await databases.listDocuments('treinup', 'workout_templates', [
        Query.search('title', search),
      ]);

      if (searchTemplates.documents.length > 0) {
        const searchTemplateIds = searchTemplates.documents.map((t) => t.$id);
        console.log('[Treinos API] Found templates for search:', searchTemplateIds);
        queries.push(Query.equal('templateId', searchTemplateIds));
      } else {
        console.log('[Treinos API] No templates found for search term:', search);
        // Se não encontrar templates, retornar resultado vazio
        return apiResponse(
          {
            treinos: [],
            total: 0,
            page,
            limit,
          },
          STATUS.OK
        );
      }
    }

    if (limit > 0) queries.push(Query.limit(limit), Query.offset(page * limit));

    // Get all workout instances first (without pagination for search)
    console.log('[Treinos API] Final queries:', queries);
    const allWorkoutInstances = await databases.listDocuments(
      'treinup',
      'workout_instances',
      queries
    );
    console.log('[Treinos API] Found workout instances:', allWorkoutInstances.documents.length);
    console.log(
      '[Treinos API] Instance template IDs:',
      allWorkoutInstances.documents.map((doc) => doc.templateId?.$id || doc.templateId)
    );

    // Vamos verificar quais planos têm instâncias (para debug)
    if (allWorkoutInstances.documents.length === 0) {
      console.log('[Treinos API] No instances found. Checking all available instances...');
      const allInstances = await databases.listDocuments('treinup', 'workout_instances', [
        Query.equal('tenantId', tenantId),
        Query.limit(50),
      ]);
      console.log('[Treinos API] Total instances for tenant:', allInstances.documents.length);

      // Debug: Check memberProfileId values in existing instances
      console.log('[Treinos API] Member Profile IDs in existing instances:');
      allInstances.documents.forEach((doc, index) => {
        const memberId = doc.memberProfileId?.$id || doc.memberProfileId;
        console.log(`[Treinos API] Instance ${index + 1}: memberProfileId = ${memberId}`);
      });

      // Buscar os templates usados pelas instâncias existentes
      const usedTemplateIds = [
        ...new Set(allInstances.documents.map((doc) => doc.templateId?.$id || doc.templateId)),
      ];
      console.log('[Treinos API] Used template IDs:', usedTemplateIds);

      // Buscar as descrições dos templates usados
      if (usedTemplateIds.length > 0) {
        const usedTemplates = await databases.listDocuments('treinup', 'workout_templates', [
          Query.equal('$id', usedTemplateIds),
        ]);
        console.log(
          '[Treinos API] Available plan descriptions:',
          usedTemplates.documents.map((t) => t.description)
        );
      }

      // Vamos também verificar se há templates com "Musculação" e "Cardio"
      console.log('[Treinos API] Checking for Musculação and Cardio templates...');
      const musculacaoTemplates = await databases.listDocuments('treinup', 'workout_templates', [
        Query.equal('description', 'Musculação'),
      ]);
      const cardioTemplates = await databases.listDocuments('treinup', 'workout_templates', [
        Query.equal('description', 'Cardio'),
      ]);

      console.log('[Treinos API] Musculação templates:', musculacaoTemplates.documents.length);
      console.log('[Treinos API] Cardio templates:', cardioTemplates.documents.length);

      // Verificar se há instâncias que usam esses templates
      if (musculacaoTemplates.documents.length > 0) {
        const musculacaoTemplateIds = musculacaoTemplates.documents.map((t) => t.$id);
        const musculacaoInstances = await databases.listDocuments('treinup', 'workout_instances', [
          Query.equal('templateId', musculacaoTemplateIds),
        ]);
        console.log('[Treinos API] Musculação instances:', musculacaoInstances.documents.length);
      }

      if (cardioTemplates.documents.length > 0) {
        const cardioTemplateIds = cardioTemplates.documents.map((t) => t.$id);
        const cardioInstances = await databases.listDocuments('treinup', 'workout_instances', [
          Query.equal('templateId', cardioTemplateIds),
        ]);
        console.log('[Treinos API] Cardio instances:', cardioInstances.documents.length);
      }
    }

    // Transform all Appwrite documents to ITreino with exercises
    const treinosPromises = allWorkoutInstances.documents.map((doc) =>
      transformToITreino(doc, databases)
    );
    let treinos = await Promise.all(treinosPromises);

    console.log('treinos: ', allWorkoutInstances);

    return apiResponse(
      {
        treinos: treinos,
        total: allWorkoutInstances.total,
        page,
        limit,
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Treinos API]: ', error);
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
      .setJWT(token);
    const databases = new Databases(client);
    const account = new Account(client);

    const currentUser = await account.get();
    const data = await request.json();

    if (!data.TenantId) {
      return apiResponse({ message: 'Tenant ID é obrigatório' }, STATUS.BAD_REQUEST);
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
    if (!data.Title) {
      return apiResponse({ message: 'Título do treino é obrigatório' }, STATUS.BAD_REQUEST);
    }
    if (!data.Plan) {
      return apiResponse({ message: 'Plano é obrigatório' }, STATUS.BAD_REQUEST);
    }
    if (!data.MemberProfileId) {
      return apiResponse({ message: 'ID do aluno é obrigatório' }, STATUS.BAD_REQUEST);
    }

    const perms = [
      Permission.read(Role.team(tenantId)),
      Permission.update(Role.team(tenantId, 'owner')),
      Permission.write(Role.team(tenantId, 'owner')),
      Permission.delete(Role.team(tenantId, 'owner')),
    ];

    // 1. Criar WorkoutTemplate
    const templateData = {
      title: data.Title,
      description: data.Plan,
      tenantId: tenantId,
      createdBy: currentUser.$id,
    };

    const newTemplate = await databases.createDocument(
      'treinup',
      'workout_templates',
      ID.unique(),
      templateData,
      perms
    );

    // 2. Criar WorkoutInstance
    const instanceData = {
      templateId: newTemplate.$id,
      memberProfileId: data.MemberProfileId,
      assignedAt: new Date().toISOString(),
      tenantId: tenantId,
    };

    const newInstance = await databases.createDocument(
      'treinup',
      'workout_instances',
      ID.unique(),
      instanceData,
      perms
    );

    // 3. Criar InstanceExercises se houver Sets
    if (data.Sets && data.Sets.length > 0) {
      for (const set of data.Sets) {
        const exerciseData = {
          instanceId: newInstance.$id,
          exerciseId: set.ExerciseId,
          series: set.Series,
          reps: set.Reps,
          loadKg: set.LoadKg || 0,
          rest: set.Rest || 60,
          order: set.Order,
        };

        await databases.createDocument(
          'treinup',
          'instance_exercises',
          ID.unique(),
          exerciseData,
          perms
        );
      }
    }

    return apiResponse(
      {
        message: 'Treino criado com sucesso',
        treino: transformToITreino(newInstance, databases),
      },
      STATUS.CREATED
    );
  } catch (error) {
    console.error('[Treinos - create]: ', error);
    return apiResponse({ message: 'Erro ao criar treino' }, STATUS.ERROR);
  }
}
