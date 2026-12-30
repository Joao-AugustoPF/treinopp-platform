import type { Account, UserRole, Selection, Membership, SessionUser } from './session';

export type { UserRole };
export type UserType = SessionUser | null;

export type AuthContextValue = {
  user: UserType;
  account: Account | null;
  membership: Membership | null;
  selection: Selection | null;
  loading: boolean;
  authenticated: boolean;
  unauthenticated: boolean;
  expired: boolean;
  error: Error | null;
  checkUserSession: () => Promise<void>;
  selectMembership: (academyId: number, role: UserRole) => boolean;
  finishMembershipChange: (createdAcademyId?: number) => void;
};
