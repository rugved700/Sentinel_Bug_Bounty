'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { smoothScrollToElementId, smoothScrollToTop } from '../lib/smooth-scroll';

export type HashNavLinkProps = React.ComponentProps<typeof Link>;

export function HashNavLink({ href, onClick, children, ...rest }: HashNavLinkProps) {
  const pathname = usePathname();

  function handleClick(event: React.MouseEvent<HTMLAnchorElement>) {
    onClick?.(event);

    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      typeof href !== 'string'
    ) {
      return;
    }

    if (pathname === '/' && (href.startsWith('/#') || href.startsWith('#'))) {
      const hashId = href.slice(href.indexOf('#') + 1);
      if (hashId && document.getElementById(hashId)) {
        event.preventDefault();
        void smoothScrollToElementId(hashId);
      }
      return;
    }

    if (pathname === '/' && href === '/' && (window.scrollY > 0 || window.location.hash)) {
      event.preventDefault();
      void smoothScrollToTop();
    }
  }

  return (
    <Link href={href} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
