import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'
type Size = 'sm' | 'md' | 'lg'

const variants: Record<Variant, string> = {
  primary:
    'bg-[linear-gradient(135deg,#DCCFFB,#CFE8FF)] text-[var(--color-text-heading)] shadow-[var(--shadow-card)] hover:brightness-[1.03]',
  secondary:
    'bg-white text-[var(--color-text-primary)] border border-[var(--color-border)] hover:bg-[var(--color-cream)]',
  ghost: 'bg-transparent text-[var(--color-text-secondary)] hover:bg-white/70',
  danger: 'bg-[var(--color-error-bg)] text-[#8B3A3A] border border-[#F3C1C1]',
  success: 'bg-[var(--color-success-bg)] text-[#216B45] border border-[#B7E6C8]',
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3 text-sm rounded-[14px]',
  md: 'h-11 px-4 text-sm rounded-[16px]',
  lg: 'h-13 px-6 text-base rounded-[18px] min-h-[52px]',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8062B9]',
          variants[variant],
          sizes[size],
          className,
        )}
        data-variant={variant}
        {...props}
      />
    )
  },
)

Button.displayName = 'Button'
