import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'success' | 'danger' | 'warning' | 'accent' | 'secondary' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  icon?: React.ReactNode;
  loading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  ...props
}) => {
  const baseStyles =
    'inline-flex items-center justify-center font-medium rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]';

  const variantStyles = {
    primary: 'bg-[#1E3A8A] hover:bg-[#2563EB] text-white focus:ring-[#1E3A8A] shadow-xs',
    success: 'bg-[#10B981] hover:bg-[#059669] text-white focus:ring-[#10B981] shadow-xs',
    accent: 'bg-[#F97316] hover:bg-[#EA580C] text-white focus:ring-[#F97316] shadow-xs',
    danger: 'bg-[#EF4444] hover:bg-[#DC2626] text-white focus:ring-[#EF4444] shadow-xs',
    warning: 'bg-[#F59E0B] hover:bg-[#D97706] text-white focus:ring-[#F59E0B] shadow-xs',
    secondary: 'bg-slate-700 hover:bg-slate-800 text-white focus:ring-slate-500 shadow-xs',
    outline: 'border border-[#E2E8F0] bg-white hover:bg-slate-50 text-[#0F172A] focus:ring-[#1E3A8A] shadow-2xs',
    ghost: 'bg-transparent hover:bg-slate-100 text-[#0F172A] focus:ring-slate-300',
  };

  const sizeStyles = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5',
    md: 'px-4 py-2 text-sm gap-2',
    lg: 'px-5 py-2.5 text-base gap-2.5 font-semibold',
    xl: 'px-6 py-3.5 text-lg gap-3 font-bold',
  };

  return (
    <button
      className={twMerge(clsx(baseStyles, variantStyles[variant], sizeStyles[size], className))}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        icon
      )}
      <span>{children}</span>
    </button>
  );
};
