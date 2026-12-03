import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '../../lib/cn'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'h-11 w-full rounded-[16px] border border-[var(--color-border)] bg-white px-4 text-[var(--color-text-primary)] placeholder:text-[var(--color-text-muted)] shadow-sm outline-none transition focus:border-[#DCCFFB] focus:ring-4 focus:ring-[#E9E1FF]/70',
          className,
        )}
        {...props}
      />
    )
  },
)

Input.displayName = 'Input'
