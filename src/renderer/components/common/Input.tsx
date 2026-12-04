import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, icon, hint, className, ...props }, ref) => {
    return (
      <div className="w-full flex flex-col gap-1 text-right">
        {label && <label className="text-xs font-semibold text-[#0F172A]">{label}</label>}
        <div className="relative flex items-center">
          {icon && (
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none">
              {icon}
            </div>
          )}
          <input
            ref={ref}
            className={twMerge(
              clsx(
                'w-full bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 text-sm text-[#0F172A] placeholder:text-[#64748B]/70 focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:border-[#1E3A8A] transition-all shadow-2xs',
                icon && 'pr-11',
                error && 'border-[#EF4444] focus:ring-[#EF4444] focus:border-[#EF4444]',
                className
              )
            )}
            {...props}
          />
        </div>
        {hint && !error && <span className="text-xs text-[#64748B]">{hint}</span>}
        {error && <span className="text-xs text-[#EF4444] font-medium">{error}</span>}
      </div>
    );
  }
);

Input.displayName = 'Input';
