import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { PerfilGestao } from 'src/features/account/perfil-gestao';

export const metadata: Metadata = { title: `Notificações | ${CONFIG.appName}` };

export default function Page() {
  return <PerfilGestao notifications />;
}
