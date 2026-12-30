import { Suspense } from 'react';

import { AutomacoesView } from 'src/features/automacoes/automacoes-view';

export default function Page() {
  return (
    <Suspense fallback="Carregando automações...">
      <AutomacoesView />
    </Suspense>
  );
}
