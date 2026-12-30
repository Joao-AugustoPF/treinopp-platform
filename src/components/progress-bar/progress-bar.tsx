'use client';

import './styles.css';

import NProgress from 'nprogress';
import { useRef, Suspense, useEffect, useCallback } from 'react';

import { usePathname, useSearchParams } from 'src/routes/hooks';

import { isPageNavigation, createNavigationProgress } from './navigation';

export function ProgressBar() {
  const progressRef = useRef<ReturnType<typeof createNavigationProgress> | null>(null);

  const finish = useCallback(() => progressRef.current?.finish(), []);

  useEffect(() => {
    NProgress.configure({ showSpinner: false });

    const progress = createNavigationProgress({
      start: () => NProgress.start(),
      done: () => NProgress.done(),
      schedule: (callback) => {
        const timeout = window.setTimeout(callback, 8000);
        return () => window.clearTimeout(timeout);
      },
    });
    progressRef.current = progress;

    function handleClick(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;

      if (
        isPageNavigation({
          href: anchor.getAttribute('href') ?? '',
          currentUrl: window.location.href,
          target: anchor.target,
          download: anchor.hasAttribute('download'),
          defaultPrevented: event.defaultPrevented,
          button: event.button,
          altKey: event.altKey,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          shiftKey: event.shiftKey,
        })
      ) {
        progress.start();
      }
    }

    // Capture também os links do Next, que cancelam a navegação nativa ao usar o roteador.
    document.addEventListener('click', handleClick, true);
    return () => {
      document.removeEventListener('click', handleClick, true);
      progress.finish();
      progressRef.current = null;
    };
  }, []);

  return (
    <Suspense fallback={null}>
      <NProgressDone onComplete={finish} />
    </Suspense>
  );
}

function NProgressDone({ onComplete }: { onComplete: () => void }) {
  const pathname = usePathname();
  const search = useSearchParams().toString();

  useEffect(() => {
    onComplete();
  }, [pathname, search, onComplete]);

  return null;
}
