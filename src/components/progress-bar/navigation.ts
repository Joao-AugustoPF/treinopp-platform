type NavigationClick = {
  href: string;
  currentUrl: string;
  target?: string | null;
  download?: boolean;
  defaultPrevented?: boolean;
  button: number;
  altKey?: boolean;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
};

export function isPageNavigation({
  href,
  currentUrl,
  target,
  download,
  defaultPrevented,
  button,
  altKey,
  ctrlKey,
  metaKey,
  shiftKey,
}: NavigationClick): boolean {
  if (
    !href.trim() ||
    download ||
    defaultPrevented ||
    button !== 0 ||
    altKey ||
    ctrlKey ||
    metaKey ||
    shiftKey
  ) {
    return false;
  }
  if (target && target.toLowerCase() !== '_self') return false;

  try {
    const current = new URL(currentUrl);
    const destination = new URL(href, current);
    return (
      (destination.protocol === 'https:' || destination.protocol === 'http:') &&
      destination.origin === current.origin &&
      (destination.pathname !== current.pathname || destination.search !== current.search)
    );
  } catch {
    return false;
  }
}

type ProgressCallbacks = {
  start: () => void;
  done: () => void;
  schedule: (callback: () => void) => () => void;
};

export function createNavigationProgress({ start, done, schedule }: ProgressCallbacks) {
  let active = false;
  let cancelTimeout: (() => void) | undefined;

  function finish() {
    if (!active) return;
    active = false;
    cancelTimeout?.();
    cancelTimeout = undefined;
    done();
  }

  return {
    start() {
      if (active) return;
      active = true;
      start();
      cancelTimeout = schedule(finish);
    },
    finish,
  };
}
