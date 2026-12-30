import type { Metadata } from 'next';

import { InteligenciaView } from 'src/features/inteligencia/inteligencia-view';

export const metadata: Metadata = { title: 'Inteligência | TreinOPP' };

export default function InteligenciaPage() {
  return <InteligenciaView />;
}
