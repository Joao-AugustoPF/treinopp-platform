import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';
import { TreinoListView } from 'src/features/treinos/treinos-lista';

export const metadata: Metadata = { title: `Lista de treinos - ${CONFIG.appName}` };

export default function Page() {
  return <TreinoListView />;
}
