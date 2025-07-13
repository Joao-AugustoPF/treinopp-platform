// src/app/api/academias/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { Client, Account, Teams, Query, Databases, Name } from 'node-appwrite';
import { STATUS, response as apiResponse } from 'src/utils/response';

// Academia item with roles for the current user
type AcademiaListItem = {
  Id: string;
  Name: string;
  Email: string;
  TenantId: string;
  LogoUrl: string;
  Permissions: string[];
  Phone: string;
  AddressStreet: string;
  AddressNumber: string;
  AddressCity: string;
  AddressState: string;
  AddressZip: string;
  PaymentGateway: string;
  GatewayKey: string;
};

function transformToIAcademia(doc: any): AcademiaListItem {
  return {
    Id: doc.$id,
    Name: doc.name,
    Email: doc.email,
    TenantId: doc.tenantId,
    LogoUrl: doc.logoUrl,
    Permissions: doc.permissions,
    Phone: doc.phone,
    AddressStreet: doc.addressStreet,
    AddressNumber: doc.addressNumber,
    AddressCity: doc.addressCity,
    AddressState: doc.addressState,
    AddressZip: doc.addressZip,
    PaymentGateway: doc.paymentGateway,
    GatewayKey: doc.gatewayKey,
  };
}
export async function GET(req: NextRequest) {
  // 1. Simple authentication
  const authHeader = req.headers.get('authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return NextResponse.json(
      { message: 'Authorization token missing or invalid' },
      { status: 401 }
    );
  }
  const token = authHeader.split(' ')[1];

  try {
    // 2. Appwrite SDK with user JWT
    const client = new Client()
      .setEndpoint(process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!)
      .setProject(process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!)
      .setJWT(token);

    const account = new Account(client);
    const databases = new Databases(client);
    const teams = new Teams(client);

    const searchParams = new URL(req.url).searchParams;
    const user = await account.get();

    // Verify if user has a owner on that tenant
    const tenantId = searchParams.get('TenantId');

    if (!tenantId) {
      return apiResponse({ message: 'TenantId is required' }, STATUS.ERROR);
    }

    const query = Query.equal('userId', user.$id);
    const { memberships } = await teams.listMemberships(tenantId, [query]);

    const team = memberships.find((m) => m.userId === user.$id && m.roles.includes('owner'));

    if (!team) {
      return apiResponse({ message: 'User is not a member of this tenant' }, STATUS.ERROR);
    }

    const academias = await databases.listDocuments('treinup', 'academies', [
      Query.equal('tenantId', tenantId),
    ]);

    return apiResponse({ academias: academias.documents.map(transformToIAcademia) }, STATUS.OK);
  } catch (err) {
    console.error('[Academias API]: ', err);
    return apiResponse({ message: 'Internal server error' }, STATUS.ERROR);
  }
}
