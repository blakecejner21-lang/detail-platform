
import { useEffect, useState } from 'react'
import { Link } from 'react-router'

import {
  Search,
  RefreshCw,
  ClipboardList,
  Activity,
  CircleCheck,
  Wallet,
  MapPin,
  CalendarDays,
  Users,
  ChevronRight,
  LoaderCircle,
  AlertCircle,
  Plus,
  Pencil
} from 'lucide-react'

import JobStatus from '../../components/ui/JobStatus'
import StatCard from '../../components/ui/StatCard'

import { companyConfig } from '../../config/company'
import { getJobs } from '../../services/jobsService'
import type { Job } from '../../services/jobsService'
import { demoJobs } from '../../services/demoJobs'

type JobsPageProps = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  jobs: Job[]
  error?: string
}

const statusOptions = [
  { value: 'all', label: 'All Statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'dispatched', label: 'Dispatched' },
  { value: 'en_route', label: 'En Route' },
  { value: 'arrived', label: 'Arrived' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'paused', label: 'Paused' },
  { value: 'quality_control', label: 'Quality Control' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' }
]

const activeStatuses = [
  'dispatched',
  'en_route',
  'arrived',
  'in_progress',
  'paused',
  'quality_control'
]

function formatMoney(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function formatTime(value: string) {
  return new Date(value).toLocaleTimeString('en-US', {
    timeZone: companyConfig.settings.timezone,
    hour: 'numeric',
    minute: '2-digit'
  })
}

function formatDuration(minutes: number | null) {
  if (minutes === null) return 'Not estimated'

  const hours = Math.floor(minutes / 60)
  const remainder = minutes % 60

  if (!hours) return `${remainder} min`
  if (!remainder) return `${hours} hr`

  return `${hours} hr ${remainder} min`
}

function canEdit(job: Job) {
  return ['scheduled', 'assigned'].includes(job.status)
}

export default function JobsPage({
  companyId,
  demo = false
}: JobsPageProps) {

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const requestKey = `${companyId ?? ''}:${revision}`

  const jobsPath = demo
    ? '/demo/admin/jobs'
    : '/admin/jobs'

  useEffect(() => {
    if (demo || !companyId) return

    let active = true

    getJobs(companyId)
      .then(jobs => {
        if (active) {
          setResult({
            key: requestKey,
            jobs
          })
        }
      })
      .catch(error => {
        if (active) {
          setResult({
            key: requestKey,
            jobs: [],
            error: error instanceof Error
              ? error.message
              : 'Unable to load jobs.'
          })
        }
      })

    return () => {
      active = false
    }

  }, [companyId, demo, requestKey])

  const jobs = demo
    ? demoJobs
    : result?.key === requestKey
      ? result.jobs
      : []

  const loading =
    !demo &&
    Boolean(companyId) &&
    result?.key !== requestKey

  const error = demo
    ? undefined
    : !companyId
      ? 'No company account is available.'
      : result?.key === requestKey
        ? result.error
        : undefined

  const normalizedSearch = search.trim().toLowerCase()

  const filteredJobs = jobs.filter(job => {
    const matchesStatus =
      statusFilter === 'all' ||
      job.status === statusFilter

    const searchableText = [
      job.jobNumber,
      `${companyConfig.abbreviation}-${job.jobNumber}`,
      job.assetName,
      job.customerName,
      job.serviceName,
      job.location,
      ...job.employees
    ].join(' ').toLowerCase()

    return matchesStatus &&
      searchableText.includes(normalizedSearch)
  })

  const activeJobs = jobs.filter(job =>
    activeStatuses.includes(job.status)
  ).length

  const completedJobs = jobs.filter(job =>
    job.status === 'completed'
  ).length

  const totalValue = jobs
    .filter(job => job.status !== 'cancelled')
    .reduce((total, job) => total + job.priceCents, 0)

  function refreshJobs() {
    setRevision(previous => previous + 1)
  }

  function clearFilters() {
    setSearch('')
    setStatusFilter('all')
  }

  return (
    <div className="space-y-6">

      {/* Page Header */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-3xl font-bold text-app-text">
            Jobs
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Manage scheduled services and individual job records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">

          {!demo && (
            <button
              type="button"
              onClick={refreshJobs}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg border border-app-border bg-white px-4 py-2.5 text-sm font-medium text-app-text transition hover:bg-app-background disabled:opacity-50"
            >
              <RefreshCw
                size={17}
                className={loading ? 'animate-spin' : ''}
              />

              Refresh
            </button>
          )}

          <Link
            to={`${jobsPath}/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-secondary"
          >
            <Plus size={19} />
            New Job
          </Link>

        </div>

      </div>

      {/* Data Source */}

      <div className="flex items-center gap-2 text-xs text-app-muted">

        <span
          className={`h-2 w-2 rounded-full ${
            demo
              ? 'bg-blue-500'
              : error
                ? 'bg-red-500'
                : loading
                  ? 'bg-amber-500'
                  : 'bg-green-500'
          }`}
        />

        {demo
          ? 'Demonstration records'
          : error
            ? 'Database connection needs attention'
            : loading
              ? 'Loading database records'
              : 'Connected to company database'}

      </div>

      {/* Statistics */}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">

        <StatCard
          title="Total Jobs"
          value={loading || error ? '—' : String(jobs.length)}
          description="Loaded service records"
          icon={ClipboardList}
        />

        <StatCard
          title="Active Jobs"
          value={loading || error ? '—' : String(activeJobs)}
          description="Currently being handled"
          icon={Activity}
        />

        <StatCard
          title="Completed"
          value={loading || error ? '—' : String(completedJobs)}
          description="Completed service records"
          icon={CircleCheck}
        />

        <StatCard
          title="Service Value"
          value={loading || error ? '—' : formatMoney(totalValue)}
          description="Excludes cancelled jobs"
          icon={Wallet}
        />

      </div>

      {/* Search and Filters */}

      <section className="rounded-xl border border-app-border bg-white">

        <div className="flex flex-col gap-3 border-b border-app-border p-5 lg:flex-row lg:items-center lg:justify-between">

          <div className="relative w-full lg:max-w-md">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-app-muted"
            />

            <input
              type="search"
              aria-label="Search jobs"
              value={search}
              onChange={event =>
                setSearch(event.target.value)
              }
              placeholder="Search boats, customers or jobs..."
              className="w-full rounded-lg border border-app-border bg-app-background py-2.5 pl-10 pr-4 text-sm text-app-text outline-none transition focus:border-brand-secondary"
            />

          </div>

          <div className="flex flex-wrap items-center gap-3">

            <select
              aria-label="Filter by job status"
              value={statusFilter}
              onChange={event =>
                setStatusFilter(event.target.value)
              }
              className="rounded-lg border border-app-border bg-white px-4 py-2.5 text-sm text-app-text outline-none focus:border-brand-secondary"
            >

              {statusOptions.map(option => (
                <option
                  key={option.value}
                  value={option.value}
                >
                  {option.label}
                </option>
              ))}

            </select>

            {(search || statusFilter !== 'all') && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-sm font-medium text-brand-secondary hover:underline"
              >
                Clear Filters
              </button>
            )}

          </div>

        </div>

        {/* Loading State */}

        {loading ? (

          <div className="flex items-center justify-center gap-3 p-16 text-app-muted">

            <LoaderCircle
              size={24}
              className="animate-spin text-brand-secondary"
            />

            Loading jobs...

          </div>

        ) : error ? (

          <div className="flex flex-col items-center gap-3 p-12 text-center">

            <AlertCircle
              size={32}
              className="text-red-500"
            />

            <h2 className="font-semibold text-app-text">
              Unable to Load Jobs
            </h2>

            <p className="max-w-md text-sm text-app-muted">
              {error}
            </p>

            <button
              type="button"
              onClick={refreshJobs}
              className="rounded-lg bg-brand-secondary px-4 py-2 text-sm font-medium text-white"
            >
              Try Again
            </button>

          </div>

        ) : filteredJobs.length === 0 ? (

          <div className="flex flex-col items-center gap-3 p-16 text-center">

            <ClipboardList
              size={36}
              className="text-app-muted"
            />

            <h2 className="font-semibold text-app-text">
              No Jobs Found
            </h2>

            <p className="text-sm text-app-muted">
              {jobs.length
                ? 'Try changing your search or filters.'
                : 'No service records are available yet.'}
            </p>

            {jobs.length === 0 && (
              <Link
                to={`${jobsPath}/new`}
                className="mt-2 inline-flex items-center gap-2 rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-semibold text-white"
              >
                <Plus size={17} />
                Create First Job
              </Link>
            )}

          </div>

        ) : (

          <>

            {/* Desktop Job Table */}

            <div className="hidden overflow-x-auto lg:block">

              <table className="w-full text-left text-sm">

                <thead className="bg-app-background text-xs text-app-muted">

                  <tr>
                    <th className="px-5 py-4 font-semibold">
                      Job / Vessel
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Customer
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Service
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Schedule
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Assigned Crew
                    </th>

                    <th className="px-5 py-4 font-semibold">
                      Status
                    </th>

                    <th className="px-5 py-4 text-right font-semibold">
                      Value
                    </th>

                    <th className="px-5 py-4 text-right font-semibold">
                      Actions
                    </th>
                  </tr>

                </thead>

                <tbody className="divide-y divide-app-border">

                  {filteredJobs.map(job => (

                    <tr
                      key={job.id}
                      className="transition hover:bg-app-background"
                    >

                      <td className="px-5 py-5">

                        <Link
                          to={`${jobsPath}/${job.id}`}
                          className="font-semibold text-brand-primary hover:text-brand-secondary hover:underline"
                        >
                          {job.assetName}
                        </Link>

                        <p className="mt-1 text-xs text-app-muted">
                          #{job.jobNumber}
                          {job.assetLength !== null
                            ? ` · ${job.assetLength} ft`
                            : ''}
                        </p>

                        {job.location && (
                          <p className="mt-1 flex items-center gap-1 text-xs text-app-muted">
                            <MapPin size={12} />
                            {job.location}
                          </p>
                        )}

                      </td>

                      <td className="px-5 py-5 text-app-text">
                        {job.customerName}
                      </td>

                      <td className="px-5 py-5">

                        <p className="font-medium text-app-text">
                          {job.serviceName}
                        </p>

                        <p className="mt-1 text-xs text-app-muted">
                          {formatDuration(job.estimatedDuration)}
                        </p>

                      </td>

                      <td className="whitespace-nowrap px-5 py-5">

                        <p className="font-medium text-app-text">
                          {formatDate(job.scheduledStart)}
                        </p>

                        <p className="mt-1 text-xs text-app-muted">
                          {formatTime(job.scheduledStart)}
                        </p>

                      </td>

                      <td className="px-5 py-5">

                        {job.employees.length ? (
                          <div className="space-y-1">

                            {job.employees.map(employee => (
                              <p
                                key={employee}
                                className="text-xs text-app-text"
                              >
                                {employee}
                              </p>
                            ))}

                          </div>
                        ) : (
                          <span className="text-xs text-app-muted">
                            Unassigned
                          </span>
                        )}

                      </td>

                      <td className="px-5 py-5">
                        <JobStatus status={job.status} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-5 text-right font-semibold text-app-text">
                        {formatMoney(job.priceCents)}
                      </td>

                      <td className="px-4 py-5">

                        <div className="flex items-center justify-end gap-1">

                          {canEdit(job) && (
                            <Link
                              to={`${jobsPath}/${job.id}/edit`}
                              title="Edit Job"
                              aria-label={`Edit ${job.assetName} job`}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-app-muted transition hover:bg-white hover:text-brand-secondary"
                            >
                              <Pencil size={17} />
                            </Link>
                          )}

                          <Link
                            to={`${jobsPath}/${job.id}`}
                            title="View Job"
                            aria-label={`View ${job.assetName} job details`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-app-muted transition hover:bg-white hover:text-brand-secondary"
                          >
                            <ChevronRight size={20} />
                          </Link>

                        </div>

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

            {/* Mobile Job Cards */}

            <div className="divide-y divide-app-border lg:hidden">

              {filteredJobs.map(job => (

                <article
                  key={job.id}
                  className="p-5"
                >

                  <div className="flex items-start justify-between gap-3">

                    <div>

                      <p className="text-xs font-semibold text-brand-secondary">
                        JOB #{job.jobNumber}
                      </p>

                      <Link
                        to={`${jobsPath}/${job.id}`}
                        className="mt-1 block text-lg font-semibold text-app-text hover:text-brand-secondary"
                      >
                        {job.assetName}
                      </Link>

                      <p className="mt-1 text-sm text-app-muted">
                        {job.customerName}
                      </p>

                    </div>

                    <JobStatus status={job.status} />

                  </div>

                  <div className="mt-4 space-y-3 text-sm">

                    <p className="font-medium text-app-text">
                      {job.serviceName}
                      {job.assetLength !== null
                        ? ` · ${job.assetLength} ft`
                        : ''}
                    </p>

                    <div className="flex items-center gap-2 text-app-muted">

                      <CalendarDays size={16} />

                      {formatDate(job.scheduledStart)}
                      {' · '}
                      {formatTime(job.scheduledStart)}

                    </div>

                    {job.location && (

                      <div className="flex items-center gap-2 text-app-muted">
                        <MapPin size={16} />
                        {job.location}
                      </div>

                    )}

                    <div className="flex items-start gap-2 text-app-muted">

                      <Users
                        size={16}
                        className="mt-0.5 shrink-0"
                      />

                      {job.employees.length
                        ? job.employees.join(', ')
                        : 'No crew assigned'}

                    </div>

                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-app-border pt-4">

                    <p className="font-semibold text-app-text">
                      {formatMoney(job.priceCents)}
                    </p>

                    <div className="flex items-center gap-3">

                      {canEdit(job) && (
                        <Link
                          to={`${jobsPath}/${job.id}/edit`}
                          className="flex items-center gap-1.5 rounded-lg border border-app-border px-3 py-2 text-sm font-medium text-app-text hover:bg-app-background"
                        >
                          <Pencil size={15} />
                          Edit
                        </Link>
                      )}

                      <Link
                        to={`${jobsPath}/${job.id}`}
                        className="flex items-center gap-1 text-sm font-medium text-brand-secondary"
                      >
                        View Job
                        <ChevronRight size={17} />
                      </Link>

                    </div>

                  </div>

                </article>

              ))}

            </div>

            {/* Table Footer */}

            <div className="border-t border-app-border px-5 py-4 text-xs text-app-muted">

              Showing {filteredJobs.length} of {jobs.length} loaded jobs

            </div>

          </>

        )}

      </section>

    </div>
  )
}
