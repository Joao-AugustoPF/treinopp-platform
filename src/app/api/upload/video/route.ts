import { Client, Storage, ID } from 'node-appwrite';

import { NextResponse, type NextRequest } from 'next/server';

import { STATUS, response as apiResponse } from 'src/utils/response';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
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

    const storage = new Storage(client);
    console.log('[Upload Video] - Client Appwrite configurado');

    // 3) Extrai o arquivo do FormData
    console.log('[Upload Video] - Processando FormData...');
    const formData = await req.formData();


    const file = formData.get('file') as File;
    const exerciseId = formData.get('exerciseId') as string;

    console.log(
      '[Upload Video] - File:',
      file
        ? {
            name: file.name,
            size: file.size,
            type: file.type,
          }
        : 'null'
    );
    console.log('[Upload Video] - ExerciseId:', exerciseId);

    if (!file) {
      console.error('[Upload Video] - Arquivo não encontrado no FormData');
      return apiResponse('Arquivo não fornecido', STATUS.BAD_REQUEST);
    }

    if (!exerciseId) {
      console.error('[Upload Video] - ExerciseId não encontrado no FormData');
      return apiResponse('ID do exercício não fornecido', STATUS.BAD_REQUEST);
    }

    // 4) Valida o tipo de arquivo
    const allowedTypes = ['video/mp4'];
    if (!allowedTypes.includes(file.type)) {
      console.error('[Upload Video] - Tipo de arquivo não permitido:', file.type);
      return apiResponse('Tipo de arquivo não permitido. Use apenas MP4', STATUS.BAD_REQUEST);
    }

    // 5) Valida o tamanho do arquivo (30MB máximo conforme bucket)
    const maxSize = 30 * 1024 * 1024; // 30MB
    if (file.size > maxSize) {
      console.error('[Upload Video] - Arquivo muito grande:', file.size);
      return apiResponse('Arquivo muito grande. Tamanho máximo: 30MB', STATUS.BAD_REQUEST);
    }

    console.log('[Upload Video] - Uploading file:', file.size);

    // 6) Faz upload seguindo o padrão do exemplo Appwrite
    const result = await storage.createFile(
      '6873293b001941ec5075', // bucketId - exercise-videos
      ID.unique(), // fileId - usando ID único gerado pelo Appwrite
      file, // file
      ['read("any")'] // permissions - permitindo leitura para qualquer usuário
    );

    // 7) Retorna a URL do arquivo
    const fileId = await storage.getFileView('6873293b001941ec5075', result.$id);
    console.log('[Upload Video] - File uploaded successfully:', result.$id);
    const fileUrl = `${process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT}/storage/buckets/6873293b001941ec5075/files/${result.$id}/view?project=${process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID}`;
    return apiResponse(
      {
        fileId: result.$id,
        fileName: result.name,
        fileUrl,
        message: 'Vídeo enviado com sucesso',
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Upload Video] - Erro:', error);
    return apiResponse('Erro interno do servidor', STATUS.ERROR);
  }
}

export async function DELETE(req: NextRequest) {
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

    const storage = new Storage(client);

    // 3) Extrai o fileId da query string
    const { searchParams } = new URL(req.url);
    const fileId = searchParams.get('fileId');

    if (!fileId) {
      return apiResponse('ID do arquivo não fornecido', STATUS.BAD_REQUEST);
    }

    // 4) Deleta o arquivo do bucket
    await storage.deleteFile('6873293b001941ec5075', fileId);

    return apiResponse({ message: 'Vídeo excluído com sucesso' }, STATUS.OK);
  } catch (error) {
    console.error('[Delete Video]: ', error);
    return apiResponse('Erro interno do servidor', STATUS.ERROR);
  }
}
