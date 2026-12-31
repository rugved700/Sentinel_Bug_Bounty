import React from 'react';
import { Check } from 'lucide-react';
import { cn } from '../lib/cn';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentIndex: number;
  ariaLabel?: string;
  className?: string;
}

export function Stepper({ steps, currentIndex, ariaLabel = 'Progress steps', className }: StepperProps) {
  return (
    <nav aria-label={ariaLabel} className={className}>
      <ol className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        {steps.map((step, index) => {
          const isComplete = index < currentIndex;
          const isCurrent = index === currentIndex;
          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex flex-1 items-start gap-3"
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition-colors duration-150',
                  isComplete
                    ? 'border-accent bg-accent text-white'
                    : isCurrent
                      ? 'border-accent bg-accent text-white ring-4 ring-accent-soft'
                      : 'border-slate-300 bg-white/85 text-muted',
                )}
                aria-hidden="true"
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-sm font-semibold',
                    isCurrent || isComplete ? 'text-foreground' : 'text-muted',
                  )}
                >
                  {step.label}
                </p>
                {step.description ? <p className="text-xs text-muted">{step.description}</p> : null}
              </div>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
