import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode } from 'react'

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  icon?: ReactNode
}

export default function Input({
  label,
  error,
  icon,
  className = '',
  id,
  ...props
}: InputProps) {
  const generatedId = useId()
  const inputId = id ?? generatedId

  return (
    <div className="w-full">
      {label && (
        <label
          htmlFor={inputId}
          className="mb-2 block text-sm font-medium text-app-text"
        >
          {label}
        </label>
      )}

      <div className="relative">
        {icon && (
          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-app-muted">
            {icon}
          </div>
        )}

        <input
          {...props}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : props['aria-describedby']}
          className={`
            w-full rounded-lg border bg-white
            px-4 py-3 text-base text-app-text
            placeholder:text-slate-400
            outline-none transition-colors
            focus:border-brand-secondary
            focus:ring-2 focus:ring-brand-secondary/20
            disabled:bg-slate-100
            ${icon ? 'pl-11' : ''}
            ${error ? 'border-status-error' : 'border-app-border'}
            ${className}
          `}
        />
      </div>

      {error && (
        <p
          id={`${inputId}-error`}
          className="mt-1.5 text-sm text-status-error"
        >
          {error}
        </p>
      )}
    </div>
  )
}