import type { Metadata } from 'next';

import { ComunidadeView } from 'src/features/comunidade/comunidade-view';

export const metadata: Metadata = { title: 'Comunidade | TreinOPP' };

export default function ComunidadePage() {
  return <ComunidadeView />;
}
