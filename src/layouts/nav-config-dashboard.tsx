'use client';

import { CONFIG } from 'src/global-config';

import { Iconify } from 'src/components/iconify';
import { SvgColor } from 'src/components/svg-color';

import { dashboardRoutes, dashboardNavigation } from 'src/sections/overview/app/dashboard-data';

import { useAuthContext } from 'src/auth/hooks';

export function useNavData() {
  const { selection, membership } = useAuthContext();
  return dashboardNavigation(selection?.role, membership?.treinadorId, membership?.tipo).map(
    (group) => ({
      ...group,
      items: group.items.map((item) => ({
        ...item,
        icon:
          item.path === dashboardRoutes.ai ? (
            <Iconify icon="solar:stars-bold-duotone" />
          ) : item.path === dashboardRoutes.channels ? (
            <Iconify icon="mingcute:whatsapp-fill" />
          ) : item.path === dashboardRoutes.automations ? (
            <Iconify icon="solar:clock-circle-bold-duotone" />
          ) : (
            <SvgColor src={CONFIG.assetsDir + '/assets/icons/navbar/ic-' + item.icon + '.svg'} />
          ),
      })),
    })
  );
}
