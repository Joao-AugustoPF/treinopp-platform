import { TeamBasedGuard } from 'src/auth/guard';
import { AccountAcademia } from 'src/features/account/sections/view/account-academia';

export default function AccountAcademiaPage() {
  return (
    <TeamBasedGuard hasContent acceptRoles={['OWNER', 'SUPPORT', 'TRAINER']} sx={{ py: 10 }}>
      <AccountAcademia />
    </TeamBasedGuard>
  );
}
