let activeScrollToken = 0;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function waitForScrollFinish(result: unknown): Promise<void> {
  if (result instanceof Promise) {
    return result.then(() => undefined);
  }
  return new Promise<void>((resolve) => {
    let timeoutId: ReturnType<typeof setTimeout>;

    const finish = () => {
      clearTimeout(timeoutId);
      window.removeEventListener('scrollend', finish);
      window.removeEventListener('scroll', onScroll);
      resolve();
    };

    const onScroll = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(finish, 120);
    };

    window.addEventListener('scrollend', finish, { once: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    timeoutId = setTimeout(finish, 120);
  });
}

export async function smoothScrollToElementId(id: string): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }
  const target = document.getElementById(id);
  if (!target) {
    return false;
  }

  const token = ++activeScrollToken;
  const nextHash = `#${id}`;
  if (window.location.hash !== nextHash) {
    window.history.pushState(null, '', nextHash);
  }

  const raw = target.scrollIntoView({
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    block: 'start',
  });
  await waitForScrollFinish(raw);

  if (token !== activeScrollToken) {
    return true;
  }

  const focusTarget =
    target.querySelector<HTMLElement>('h1, h2, [data-scroll-focus]') ?? target;
  if (!focusTarget.hasAttribute('tabindex')) {
    focusTarget.setAttribute('tabindex', '-1');
  }
  focusTarget.focus({ preventScroll: true });
  return true;
}

export async function smoothScrollToTop(): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }
  ++activeScrollToken;
  if (window.location.hash) {
    window.history.pushState(null, '', `${window.location.pathname}${window.location.search}`);
  }
  window.scrollTo({
    top: 0,
    behavior: prefersReducedMotion() ? 'auto' : 'smooth',
  });
}
