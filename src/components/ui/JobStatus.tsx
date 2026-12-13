
const statuses: Record<
  string,
  { label: string; style: string }
> = {
  scheduled: {
    label: 'Scheduled',
    style: 'bg-slate-100 text-slate-700',
  },
  assigned: {
    label: 'Assigned',
    style: 'bg-indigo-50 text-indigo-700',
  },
  dispatched: {
    label: 'Dispatched',
    style: 'bg-amber-50 text-amber-700',
  },
  en_route: {
    label: 'En route',
    style: 'bg-amber-50 text-amber-700',
  },
  arrived: {
    label: 'Arrived',
    style: 'bg-cyan-50 text-cyan-700',
  },
  in_progress: {
    label: 'In progress',
    style: 'bg-blue-50 text-blue-700',
  },
  paused: {
    label: 'Paused',
    style: 'bg-orange-50 text-orange-700',
  },
  quality_control: {
    label: 'Quality control',
    style: 'bg-purple-50 text-purple-700',
  },
  completed: {
    label: 'Completed',
    style: 'bg-green-50 text-green-700',
  },
  cancelled: {
    label: 'Cancelled',
    style: 'bg-red-50 text-red-700',
  },
}

export default function JobStatus({
  status,
}: {
  status: string
}) {
  const configuration = statuses[status] ?? {
    label: status,
    style: 'bg-slate-100 text-slate-600',
  }

  return (
    <span
      className={`
        inline-flex items-center gap-1.5
        whitespace-nowrap rounded-full px-3 py-1
        text-xs font-semibold
        ${configuration.style}
      `}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />

      {configuration.label}
    </span>
  )
}
