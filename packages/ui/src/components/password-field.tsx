'use client';

import React, { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Button } from './button';
import { Input } from './form-controls';
import { FormField, getFieldDescribedBy } from './form-field';

export interface PasswordFieldProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'autoComplete'> {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  autoComplete: 'current-password' | 'new-password';
}

export const PasswordField = React.forwardRef<HTMLInputElement, PasswordFieldProps>(
  ({ id, label, hint, error, required, autoComplete, className, ...props }, ref) => {
    const [visible, setVisible] = useState(false);
    const describedBy = getFieldDescribedBy(id, Boolean(hint), Boolean(error));

    return (
      <FormField id={id} label={label} hint={hint} error={error} required={required}>
        <div className="flex gap-2">
          <Input
            ref={ref}
            id={id}
            type={visible ? 'text' : 'password'}
            autoComplete={autoComplete}
            required={required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={className}
            {...props}
          />
          <Button
            variant="outline"
            aria-pressed={visible}
            aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
            onClick={() => setVisible((prev) => !prev)}
            className="shrink-0"
          >
            {visible ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{visible ? 'Hide' : 'Show'}</span>
          </Button>
        </div>
      </FormField>
    );
  },
);
PasswordField.displayName = 'PasswordField';
