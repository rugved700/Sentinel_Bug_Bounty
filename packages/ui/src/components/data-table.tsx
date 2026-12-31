import React from 'react';
import { cn } from '../lib/cn';

export interface DataTableWrapperProps {
  caption: string;
  captionId: string;
  responsiveCards?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function DataTableWrapper({
  caption,
  captionId,
  responsiveCards = true,
  className,
  children,
}: DataTableWrapperProps) {
  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={cn(
        'max-h-[560px] w-full overflow-auto rounded-[18px] border border-border/75 bg-white shadow-card focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
    >
      <table
        className={cn(
          'w-full border-separate border-spacing-0 text-left text-sm',
          responsiveCards && 'sentinel-responsive-table',
        )}
      >
        <caption id={captionId} className="sr-only">
          {caption}
        </caption>
        {children}
      </table>
    </div>
  );
}
