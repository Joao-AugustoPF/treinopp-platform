'use client';

import { useRef, useEffect } from 'react';

import { usePathname, useSearchParams } from 'src/routes/hooks';

export function RouteChange({ onChange }: { onChange: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const route = `${pathname}?${search}`;
  const previousRoute = useRef(route);

  useEffect(() => {
    if (previousRoute.current !== route) {
      previousRoute.current = route;
      onChange();
    }
  }, [route, onChange]);

  return null;
}
