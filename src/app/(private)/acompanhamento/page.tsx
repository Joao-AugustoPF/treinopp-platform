import { Suspense } from 'react';

import { AcompanhamentoView } from 'src/features/acompanhamento/acompanhamento-view';

export default function Page() {
  return (
    <Suspense fallback="Carregando acompanhamento...">
      <AcompanhamentoView />
    </Suspense>
  );
}
