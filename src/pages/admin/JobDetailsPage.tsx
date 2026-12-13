
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowLeft,
  CalendarDays,
  Camera,
  ClipboardList,
  Clock,
  MapPin,
  UserRound,
  Users,
  Wallet,
  ShieldCheck,
  Wrench,
  TrendingUp,
  Star,
  LoaderCircle,
  Activity
} from 'lucide-react'

import JobStatus from '../../components/ui/JobStatus'
import { companyConfig } from '../../config/company'
import { demoJobs } from '../../services/demoJobs'
import { getJobDetails } from '../../services/jobDetailsService'
import type { JobDetails } from '../../services/jobDetailsService'

type JobDetailsPageProps = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  data: JobDetails | null
  error?: string
}

function formatDate(value: string | null) {
  if (!value) return 'Not recorded'

  return new Date(value).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return 'Not estimated'

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  return `${hours ? `${hours} hr ` : ''}${remainder || !hours ? `${remainder} min` : ''}`.trim()
}

function formatMoney(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)
}

const futureModules = [
  {
    title: 'Condition Surveys',
    description: 'Before and after vessel condition.',
    icon: ClipboardList
  },
  {
    title: 'Photography & Video',
    description: 'Service documentation and walkthroughs.',
    icon: Camera
  },
  {
    title: 'Service Checklist',
    description: 'Completed tasks and approved procedures.',
    icon: ClipboardList
  },
  {
    title: 'Quality Control',
    description: 'Management inspections and grading.',
    icon: ShieldCheck
  },
  {
    title: 'Timekeeping',
    description: 'Individual crew labor and vessel clocks.',
    icon: Clock
  },
  {
    title: 'Upsells',
    description: 'Recommendations and customer approvals.',
    icon: TrendingUp
  },
  {
    title: 'Equipment',
    description: 'Required tools and equipment readiness.',
    icon: Wrench
  },
  {
    title: 'Customer Feedback',
    description: 'Customer reviews, ratings and tips.',
    icon: Star
  }
]

export default function JobDetailsPage({
  companyId,
  demo = false
}: JobDetailsPageProps) {
  const { jobId } = useParams()
  const [result, setResult] = useState<LoadResult | null>(null)

  const jobsPath = demo ? '/demo/admin/jobs' : '/admin/jobs'
  const requestKey = `${companyId ?? ''}:${jobId ?? ''}`

  useEffect(() => {
    if (demo || !companyId || !jobId) return

    let active = true

    getJobDetails(companyId, jobId)
      .then(data => {
        if (active) {
          setResult({ key: requestKey, data })
        }
      })
      .catch(error => {
        if (active) {
          setResult({
            key: requestKey,
            data: null,
            error: error instanceof Error
              ? error.message
              : 'Unable to load job details.'
          })
        }
      })

    return () => {
      active = false
    }
  }, [companyId, jobId, demo, requestKey])

  const demoJob = demo
    ? demoJobs.find(job => job.id === jobId)
    : undefined

  const job: JobDetails | null = demo
    ? demoJob
      ? {
          ...demoJob,
          description: null,
          priority: 'normal',
          scheduledEnd: null,
          actualStart: null,
          actualEnd: null,
          accessInstructions: null,
          customerInstructions: null,
          internalNotes: null,
          events: []
        }
      : null
    : result?.key === requestKey
      ? result.data
      : null

  const loading =
    !demo &&
    Boolean(companyId && jobId) &&
    result?.key !== requestKey

  const error = !demo && result?.key === requestKey
    ? result.error
    : undefined

  return (
    <div className="space-y-6">

      <Link
        to={jobsPath}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >
        <ArrowLeft size={17} />
        Back to Jobs
      </Link>

      {loading ? (
        <div className="flex items-center justify-center gap-3 rounded-xl border border-app-border bg-white p-16 text-app-muted">
          <LoaderCircle className="animate-spin" size={22} />
          Loading job details...
        </div>
      ) : error || !job ? (
        <div className="rounded-xl border border-app-border bg-white p-8">
          <h2 className="font-semibold text-app-text">
            {error ? 'Unable to load job' : 'Job not found'}
          </h2>
          <p className="mt-2 text-sm text-app-muted">
            {error ?? 'This job is unavailable or does not belong to your company.'}
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-brand-secondary">
                JOB #{job.jobNumber}
              </p>

              <h1 className="mt-1 text-3xl font-bold text-app-text">
                {job.assetName}
              </h1>

              <p className="mt-1 text-app-muted">
                {job.assetLength !== null
                  ? `${job.assetLength} ft · `
                  : ''}
                {job.serviceName}
              </p>
            </div>

            <JobStatus status={job.status} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                title: 'Customer',
                value: job.customerName,
                icon: UserRound
              },
              {
                title: 'Service Location',
                value: job.location || 'Not specified',
                icon: MapPin
              },
              {
                title: 'Service Value',
                value: formatMoney(job.priceCents),
                icon: Wallet
              },
              {
                title: 'Estimated Duration',
                value: formatDuration(job.estimatedDuration),
                icon: Clock
              }
            ].map(item => (
              <div
                key={item.title}
                className="rounded-xl border border-app-border bg-white p-5"
              >
                <item.icon
                  size={22}
                  className="mb-3 text-brand-secondary"
                />

                <p className="text-sm text-app-muted">
                  {item.title}
                </p>

                <p className="mt-1 font-semibold text-app-text">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-6 xl:grid-cols-3">

            <section className="rounded-xl border border-app-border bg-white p-5 xl:col-span-2">
              <h2 className="flex items-center gap-2 font-semibold text-app-text">
                <CalendarDays size={20} className="text-brand-secondary" />
                Service Information
              </h2>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {[
                  ['Service', job.serviceName],
                  ['Priority', job.priority],
                  ['Scheduled Start', formatDate(job.scheduledStart)],
                  ['Scheduled End', formatDate(job.scheduledEnd)],
                  ['Actual Start', formatDate(job.actualStart)],
                  ['Actual End', formatDate(job.actualEnd)]
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-sm text-app-muted">
                      {label}
                    </p>
                    <p className="mt-1 font-medium capitalize text-app-text">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            <section className="rounded-xl border border-app-border bg-white p-5">
              <h2 className="flex items-center gap-2 font-semibold text-app-text">
                <Users size={20} className="text-brand-secondary" />
                Assigned Crew
              </h2>

              <div className="mt-5 space-y-3">
                {job.employees.length === 0 ? (
                  <p className="text-sm text-app-muted">
                    No crew assigned.
                  </p>
                ) : (
                  job.employees.map((employee, index) => (
                    <div
                      key={`${employee}-${index}`}
                      className="flex items-center gap-3 rounded-lg bg-app-background p-3"
                    >
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-brand-secondary">
                        <UserRound size={21} />
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-app-text">
                          {employee}
                        </p>
                        <p className="text-xs text-app-muted">
                          Assigned detailer
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section className="rounded-xl border border-app-border bg-white p-5">
            <h2 className="font-semibold text-app-text">
              Instructions & Notes
            </h2>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              {[
                ['Service Description', job.description],
                ['Access Instructions', job.accessInstructions],
                ['Customer Instructions', job.customerInstructions],
                ['Internal Notes', job.internalNotes]
              ].map(([title, value]) => (
                <div
                  key={title}
                  className="rounded-lg bg-app-background p-4"
                >
                  <p className="text-sm font-semibold text-app-text">
                    {title}
                  </p>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-app-muted">
                    {value || 'None recorded.'}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-app-border bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-app-text">
              <Activity size={20} className="text-brand-secondary" />
              Job Activity
            </h2>

            <div className="mt-6">
              {job.events.length === 0 ? (
                <p className="text-sm text-app-muted">
                  {demo
                    ? 'Detailed event history is not available in this preview.'
                    : 'No activity has been recorded yet.'}
                </p>
              ) : (
                job.events.map(event => (
                  <div
                    key={event.id}
                    className="relative ml-2 border-l-2 border-app-border pb-6 pl-6 last:pb-0"
                  >
                    <div className="absolute -left-[6px] top-1.5 h-2.5 w-2.5 rounded-full bg-brand-secondary" />

                    <p className="text-sm font-semibold text-app-text">
                      {event.title}
                    </p>

                    <p className="mt-1 text-xs text-app-muted">
                      {formatDate(event.createdAt)}
                    </p>

                    {event.description && (
                      <p className="mt-2 text-sm text-app-muted">
                        {event.description}
                      </p>
                    )}

                    <span className="mt-2 inline-block rounded-md bg-app-background px-2 py-1 text-xs text-app-muted">
                      {event.customerVisible
                        ? 'Customer-visible event'
                        : 'Internal event'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section>
            <h2 className="mb-4 text-lg font-semibold text-app-text">
              Connected Service Records
            </h2>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {futureModules.map(module => (
                <div
                  key={module.title}
                  className="rounded-xl border border-app-border bg-white p-5"
                >
                  <module.icon
                    size={24}
                    className="mb-3 text-brand-secondary"
                  />

                  <h3 className="font-semibold text-app-text">
                    {module.title}
                  </h3>

                  <p className="mt-2 text-sm text-app-muted">
                    {module.description}
                  </p>

                  <span className="mt-4 inline-block rounded-md bg-app-background px-2 py-1 text-xs text-app-muted">
                    Not yet connected
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
