
import type { LucideIcon } from 'lucide-react'

type StatCardProps = {
  title: string
  value: string | number
  description: string
  icon: LucideIcon
}

export default function StatCard({
  title,
  value,
  description,
  icon: Icon,
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-app-border bg-white p-5 shadow-sm">

      <div className="flex items-center justify-between gap-3">

        <p className="text-sm font-medium text-app-muted">
          {title}
        </p>

        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-secondary/10 text-brand-secondary">
          <Icon size={20} strokeWidth={1.8} />
        </div>

      </div>

      <p className="mt-3 text-3xl font-bold tracking-tight text-brand-primary tabular-nums">
        {value}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-app-muted">
        {description}
      </p>

    </div>
  )
}
