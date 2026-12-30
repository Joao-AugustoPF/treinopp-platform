import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { DashboardLayout } from 'src/layouts/dashboard';
import { AcademyAccess } from 'src/layouts/components/academy-onboarding';

import { AuthGuard } from 'src/auth/guard';

export const metadata: Metadata = {
  title: {
    template: `%s | ${CONFIG.appName}`,
    default: CONFIG.appName,
  },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <AcademyAccess>
        <DashboardLayout>{children}</DashboardLayout>
      </AcademyAccess>
    </AuthGuard>
  );
}
