import type { Metadata } from 'next';

import { CONFIG } from 'src/global-config';

import { SuporteAlunoView } from 'src/sections/suporte/aluno';

export const metadata: Metadata = {
  title: `Suporte ao aluno - ${CONFIG.appName}`,
  description: 'Ajuda com sua conta, seus treinos e suas aulas no aplicativo TreinOPP.',
};

export default function Page() {
  return <SuporteAlunoView />;
}
