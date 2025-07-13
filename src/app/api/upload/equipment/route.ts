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
    console.log('[Upload Equipment] - Client Appwrite configurado');

    // 2) Extrai o arquivo do FormData
    console.log('[Upload Equipment] - Processando FormData...');
    const formData = await req.formData();
    const file = formData.get('file') as File;
    const equipmentId = formData.get('equipmentId') as string;

    console.log(
      '[Upload Equipment] - File:',
      file
        ? {
            name: file.name,
            size: file.size,
            type: file.type,
          }
        : 'null'
    );
    console.log('[Upload Equipment] - EquipmentId:', equipmentId);

    if (!file) {
      console.error('[Upload Equipment] - Arquivo não encontrado no FormData');
      return apiResponse('Arquivo não fornecido', STATUS.BAD_REQUEST);
    }

    if (!equipmentId) {
      console.error('[Upload Equipment] - EquipmentId não encontrado no FormData');
      return apiResponse('ID do equipamento não fornecido', STATUS.BAD_REQUEST);
    }

    // 3) Valida o tipo de arquivo
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      console.error('[Upload Equipment] - Tipo de arquivo não permitido:', file.type);
      return apiResponse(
        'Tipo de arquivo não permitido. Use apenas JPEG, JPG ou PNG',
        STATUS.BAD_REQUEST
      );
    }

    // 4) Valida o tamanho do arquivo (30MB máximo)
    const maxSize = 30 * 1024 * 1024; // 30MB
    if (file.size > maxSize) {
      console.error('[Upload Equipment] - Arquivo muito grande:', file.size);
      return apiResponse('Arquivo muito grande. Tamanho máximo: 30MB', STATUS.BAD_REQUEST);
    }

    console.log('[Upload Equipment] - Uploading file:', file.size);

    // 5) Faz upload seguindo o padrão do exemplo Appwrite
    const result = await storage.createFile(
      '687336f5002694b4d1b6', // bucketId - equipments bucket
      ID.unique(), // fileId - usando ID único gerado pelo Appwrite
      file, // file
      ['read("any")'] // permissions - permitindo leitura para qualquer usuário
    );

    // 6) Retorna a URL do arquivo
    const fileId = await storage.getFileView('687336f5002694b4d1b6', result.$id);
    console.log('[Upload Equipment] - File uploaded successfully:', result.$id);
    const fileUrl = `${process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT}/storage/buckets/687336f5002694b4d1b6/files/${result.$id}/view?project=${process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID}`;
    return apiResponse(
      {
        fileId: result.$id,
        fileName: result.name,
        fileUrl,
        message: 'Imagem do equipamento enviada com sucesso',
      },
      STATUS.OK
    );
  } catch (error) {
    console.error('[Upload Equipment] - Erro:', error);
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
    await storage.deleteFile('687336f5002694b4d1b6', fileId);

    return apiResponse({ message: 'Imagem do equipamento excluída com sucesso' }, STATUS.OK);
  } catch (error) {
    console.error('[Delete Equipment]: ', error);
    return apiResponse('Erro interno do servidor', STATUS.ERROR);
  }
}
