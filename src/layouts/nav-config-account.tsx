import { Iconify } from 'src/components/iconify';

import { dashboardRoutes } from 'src/sections/overview/app/dashboard-data';

import type { AccountDrawerProps } from './components/account-drawer';

export const _account: AccountDrawerProps['data'] = [
  {
    label: 'Início',
    href: dashboardRoutes.home,
    icon: <Iconify icon="solar:home-angle-bold-duotone" />,
  },
  {
    label: 'Meu perfil',
    href: dashboardRoutes.account,
    icon: <Iconify icon="solar:user-circle-bold-duotone" />,
  },
  {
    label: 'Preferências de avisos',
    href: dashboardRoutes.preferences,
    icon: <Iconify icon="solar:settings-bold-duotone" />,
  },
];
