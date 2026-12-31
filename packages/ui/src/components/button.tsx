import React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../lib/cn';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[14px] text-sm font-semibold transition-[transform,box-shadow,background-color,color,border-color] duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:pointer-events-none disabled:opacity-55 motion-reduce:transform-none motion-reduce:transition-none',
  {
    variants: {
      variant: {
        primary:
          'bg-accent text-white shadow-sm hover:-translate-y-0.5 hover:bg-accent-hover hover:shadow-[0_14px_28px_rgba(36,59,94,0.28)]',
        secondary:
          'border border-white/85 bg-white/70 text-foreground shadow-sm backdrop-blur-md hover:bg-white/90',
        outline:
          'border border-slate-300/80 bg-white/80 text-foreground shadow-sm backdrop-blur-sm hover:border-slate-400 hover:bg-white',
        ghost: 'text-muted hover:bg-white/60 hover:text-foreground',
        danger:
          'border border-rose-700 bg-rose-700 text-white shadow-sm hover:-translate-y-0.5 hover:bg-rose-800',
        dangerOutline: 'border border-rose-300 bg-rose-50/90 text-rose-950 hover:bg-rose-100',
        success: 'border border-emerald-400/80 bg-emerald-50/90 text-emerald-950 hover:bg-emerald-100',
        warning: 'border border-amber-400/80 bg-amber-50/90 text-amber-950 hover:bg-amber-100',
      },
      size: {
        sm: 'min-h-[44px] sm:min-h-[36px] rounded-[11px] px-3 py-1 text-xs',
        md: 'min-h-[44px] px-4 py-2 text-sm',
        lg: 'min-h-[52px] px-[26px] py-3 text-[15px]',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, loading = false, disabled, children, type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(buttonVariants({ variant, size }), className)}
        {...props}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {children}
      </button>
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
