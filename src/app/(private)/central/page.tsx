import { Suspense } from 'react';

import { CentralView } from 'src/features/central/central-view';

export default function Page() {
  return (
    <Suspense fallback="Carregando central…">
      <CentralView />
    </Suspense>
  );
}
