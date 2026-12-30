import type { Account, Selection, Membership } from '../auth/session';

const papelApi: Record<Selection['role'], Membership['papeis'][number]> = {
  OWNER: 'admin',
  SUPPORT: 'recepcao',
  TRAINER: 'treinador',
  USER: 'aluno',
};

export function academiaDoVinculo(
  selection: Selection | null,
  account: Account | null,
  membership: Membership | null
): string | undefined {
  if (
    !selection ||
    !account ||
    !membership ||
    selection.accountId !== account.id ||
    selection.academyId !== membership.academiaId ||
    !Number.isSafeInteger(selection.academyId) ||
    selection.academyId < 1 ||
    !membership.papeis.includes(papelApi[selection.role]) ||
    !account.vinculos.some(
      (vinculo) =>
        vinculo.academiaId === selection.academyId &&
        vinculo.papeis.includes(papelApi[selection.role])
    )
  )
    return undefined;
  return String(selection.academyId);
}
