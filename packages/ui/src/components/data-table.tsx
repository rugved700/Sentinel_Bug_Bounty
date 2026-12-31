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
        'max-h-[560px] w-full overflow-auto rounded-[18px] border border-white/90 bg-white/85 shadow-[inset_0_1px_0_#fff,0_12px_32px_rgba(31,45,75,0.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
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
