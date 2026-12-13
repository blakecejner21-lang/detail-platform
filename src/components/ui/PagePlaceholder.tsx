
import { Construction } from 'lucide-react'

type PagePlaceholderProps = {
  title: string
  description?: string
}

export default function PagePlaceholder({
  title,
  description = 'This module is currently under development.',
}: PagePlaceholderProps) {
  return (
    <section>

      {/* Page heading */}

      <div className="mb-6">

        <h2 className="text-2xl font-bold tracking-tight text-brand-primary">
          {title}
        </h2>

        <p className="mt-1 text-sm text-app-muted">
          Florida Boat Detailing Business Operations
        </p>

      </div>

      {/* Temporary content */}

      <div className="flex min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">

        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-secondary/10 text-brand-secondary">

          <Construction
            size={30}
            strokeWidth={1.7}
          />

        </div>

        <h3 className="text-xl font-semibold text-brand-primary">
          {title}
        </h3>

        <p className="mt-2 max-w-md text-sm leading-relaxed text-app-muted">
          {description}
        </p>

        <span className="mt-5 rounded-full bg-slate-100 px-4 py-2 text-xs font-medium text-slate-600">
          Development in progress
        </span>

      </div>

    </section>
  )
}
