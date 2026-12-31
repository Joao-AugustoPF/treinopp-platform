import type { Api } from '../lib/treinopp';

export type UserRole = 'OWNER' | 'SUPPORT' | 'TRAINER' | 'USER';
export const roleLabels: Record<UserRole, string> = {
  OWNER: 'Administrador',
  SUPPORT: 'Recepção',
  TRAINER: 'Treinador',
  USER: 'Aluno',
};
export type Membership = Api['Vinculo'];
export type Account = Api['Conta'];
export type Selection = { accountId: number; academyId: number; role: UserRole };

export type SessionState = {
  account: Account | null;
  selection: Selection | null;
  loading: boolean;
  expired: boolean;
  error: Error | null;
};

export function beginSessionCheck(state: SessionState): SessionState {
  return { ...state, loading: !state.account, error: null };
}

export function failedSessionCheck(
  state: SessionState,
  error: Error,
  unauthorized: boolean
): SessionState {
  return {
    account: unauthorized ? null : state.account,
    selection: unauthorized ? null : state.selection,
    loading: false,
    expired: state.expired || (unauthorized && !!state.account),
    error: unauthorized ? null : error,
  };
}

export function refreshedSelection(
  account: Account,
  previousAccount: Account | null,
  previousSelection: Selection | null,
  saved: Selection | null
): Selection | null {
  if (!previousAccount) return resolveSelection(account, saved);
  if (previousAccount.id !== account.id || !previousSelection) return null;
  return resolveSelection(account, previousSelection);
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  profile: {
    id: string;
    tenantId: string;
    role: UserRole | '';
    avatarUrl: string;
  };
};

export function accountInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}

const roles: Record<Membership['papeis'][number], UserRole> = {
  admin: 'OWNER',
  recepcao: 'SUPPORT',
  treinador: 'TRAINER',
  aluno: 'USER',
};

const priority: UserRole[] = ['OWNER', 'SUPPORT', 'TRAINER', 'USER'];

export function isAccount(value: unknown): value is Account {
  if (!value || typeof value !== 'object') return false;
  const account = value as Partial<Account>;
  return (
    Number.isSafeInteger(account.id) &&
    Number(account.id) > 0 &&
    (account.liberacoes === undefined ||
      (Array.isArray(account.liberacoes) &&
        account.liberacoes.every((type) => type === 'academia' || type === 'personal'))) &&
    Array.isArray(account.vinculos) &&
    account.vinculos.every(
      (membership) =>
        membership &&
        Number.isSafeInteger(membership.academiaId) &&
        membership.academiaId > 0 &&
        typeof membership.nome === 'string' &&
        Array.isArray(membership.papeis) &&
        membership.papeis.every((role) => Object.hasOwn(roles, role))
    ) &&
    (account.nome === undefined || typeof account.nome === 'string') &&
    (account.email === undefined || typeof account.email === 'string')
  );
}

export function membershipRoles(membership: Membership): UserRole[] {
  const available = membership.papeis.map((role) => roles[role]).filter(Boolean);
  return priority.filter((role) => available.includes(role));
}

export function resolveSelection(account: Account, saved: Selection | null): Selection | null {
  if (saved?.accountId === account.id) {
    const membership = account.vinculos.find((item) => item.academiaId === saved.academyId);
    if (membership && membershipRoles(membership).includes(saved.role)) return saved;
    return null;
  }
  for (const membership of account.vinculos) {
    const role = membershipRoles(membership)[0];
    if (role) return { accountId: account.id, academyId: membership.academiaId, role };
  }
  return null;
}

export function hasMembershipRole(membership: Membership | null, role: UserRole) {
  return !!membership && membershipRoles(membership).includes(role);
}

export function invitationRequest(kind: 'aluno' | 'equipe', code: string) {
  const token = code.trim();
  if (!token) throw new Error('Informe o código do convite.');
  return {
    path: kind === 'aluno' ? '/convites/aceitar' : '/equipe/aceitar',
    body: { token },
  };
}

export function sessionUser(
  account: Account,
  selection: Selection | null,
  profile?: Api['Perfil'],
  avatarUrl?: string
): {
  user: SessionUser;
  membership: Membership | null;
  selection: Selection | null;
} {
  const valid = selection ? resolveSelection(account, selection) : null;
  const membership = account.vinculos.find((item) => item.academiaId === valid?.academyId) ?? null;
  const currentProfile = valid && profile?.usuarioId === account.id ? profile : undefined;
  const name = currentProfile?.nome?.trim() || account.nome?.trim() || account.email || '';
  const id = String(account.id);
  const role = valid?.role ?? '';
  const profileId =
    role === 'TRAINER' && membership?.treinadorId ? String(membership.treinadorId) : id;
  return {
    user: {
      id,
      name,
      email: account.email || '',
      profile: {
        id: profileId,
        tenantId: valid ? String(valid.academyId) : '',
        role,
        avatarUrl: currentProfile?.fotoId ? avatarUrl || '' : '',
      },
    },
    membership,
    selection: valid,
  };
}

export function safeReturnTo(value: string | null | undefined): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    Array.from(value).some((character) => {
      const code = character.charCodeAt(0);
      return character === '\\' || code < 32 || code === 127;
    })
  )
    return '/';
  try {
    const url = new URL(value, 'https://treinopp.local');
    if (
      url.origin !== 'https://treinopp.local' ||
      /^\/auth(?:\/|$)/.test(url.pathname) ||
      /%2f|%5c/i.test(url.pathname)
    )
      return '/';
    return url.pathname + url.search + url.hash;
  } catch {
    return '/';
  }
}

export function authUrl(action: 'login' | 'register' | 'reset', returnTo?: string | null) {
  const params = new URLSearchParams();
  if (action !== 'login') params.set('action', action);
  const destination = safeReturnTo(returnTo);
  if (destination !== '/') params.set('returnTo', destination);
  const query = params.toString();
  return '/api/auth/login/' + (query ? '?' + query : '');
}
