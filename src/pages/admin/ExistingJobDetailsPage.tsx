import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import { companyConfig } from '../../config/company'

import { demoJobs } from '../../services/demoJobs'

import {
  getJobDetails
} from '../../services/jobDetailsService'

import type {
  JobDetails
} from '../../services/jobDetailsService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  demo?: boolean
}

type LoadResult = {
  key: string
  data: JobDetails | null
  error?: string
}

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-xl border border-app-border bg-white p-6'

const button =
  'inline-flex items-center justify-center rounded-lg border border-app-border bg-white px-4 py-2 text-sm font-medium text-brand-primary hover:bg-app-background'

// ==========================================
// FORMATTING
// ==========================================

function formatDate(value: string | null) {

  if (!value) {
    return 'Not recorded'
  }

  const date = new Date(value)

  if (!Number.isFinite(date.getTime())) {
    return 'Invalid date'
  }

  return date.toLocaleString('en-US', {

    timeZone: companyConfig.settings.timezone,

    month: 'short',
    day: 'numeric',
    year: 'numeric',

    hour: 'numeric',
    minute: '2-digit'

  })

}

function formatDuration(minutes: number | null) {

  if (
    minutes === null ||
    !Number.isFinite(minutes)
  ) {
    return 'Not estimated'
  }

  const hours = Math.floor(minutes / 60)

  const remainder = minutes % 60

  return `${hours} hr ${remainder} min`

}

function formatMoney(cents: number) {

  return new Intl.NumberFormat('en-US', {

    style: 'currency',

    currency: companyConfig.settings.currency

  }).format(cents / 100)

}

function formatStatus(status: string) {

  return status.replace(/_/g, ' ')

}

// ==========================================
// INFORMATION ROW
// ==========================================

function InformationRow({
  label,
  value
}: {
  label: string
  value: string
}) {

  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-app-border py-3 last:border-b-0">

      <p className="text-sm text-app-muted">

        {label}

      </p>

      <p className="max-w-full break-words text-sm font-medium text-app-text">

        {value}

      </p>

    </div>
  )

}

// ==========================================
// NOTE SECTION
// ==========================================

function Note({
  title,
  value
}: {
  title: string
  value: string | null
}) {

  return (
    <div className="rounded-lg bg-app-background p-4">

      <h3 className="text-sm font-semibold text-app-text">

        {title}

      </h3>

      <p className="mt-2 whitespace-pre-wrap break-words text-sm text-app-muted">

        {value || 'None recorded.'}

      </p>

    </div>
  )

}

// ==========================================
// FUTURE CONNECTED MODULES
// ==========================================

const connectedModules = [

  {
    title: 'Condition Surveys',
    description: 'Before and after vessel condition.'
  },

  {
    title: 'Photography & Video',
    description: 'Service documentation and walkthroughs.'
  },

  {
    title: 'Service Checklist',
    description: 'Completed tasks and approved procedures.'
  },

  {
    title: 'Quality Control',
    description: 'Management inspections and grading.'
  },

  {
    title: 'Timekeeping',
    description: 'Individual crew labor and vessel clocks.'
  },

  {
    title: 'Upsells',
    description: 'Recommendations and customer approvals.'
  },

  {
    title: 'Equipment',
    description: 'Required tools and equipment readiness.'
  },

  {
    title: 'Customer Feedback',
    description: 'Customer reviews, ratings and tips.'
  }

]

// ==========================================
// LOADED JOB DETAILS
// ==========================================

function JobContent({
  job,
  demo
}: {
  job: JobDetails
  demo: boolean
}) {

  const [showActivity, setShowActivity] =
    useState(false)

  const [showConnectedRecords, setShowConnectedRecords] =
    useState(false)

  return (
    <div className="space-y-6">

      {/* JOB HEADER */}

      <section className={panel}>

        <div className="flex flex-wrap items-start justify-between gap-4">

          <div>

            <p className="text-sm font-semibold text-brand-secondary">

              JOB #{job.jobNumber}

            </p>

            <h1 className="mt-2 text-3xl font-bold text-app-text">

              {job.assetName}

            </h1>

            <p className="mt-2 text-sm text-app-muted">

              {job.assetLength !== null
                ? `${job.assetLength} ft`
                : 'Length not recorded'}

              {' · '}

              {job.serviceName}

            </p>

          </div>

          <span className="rounded-lg bg-app-background px-4 py-2 text-sm font-semibold capitalize text-brand-primary">

            {formatStatus(job.status)}

          </span>

        </div>

      </section>

      {/* APPOINTMENT SUMMARY */}

      <section className={panel}>

        <h2 className="text-lg font-semibold text-app-text">

          Appointment Summary

        </h2>

        <div className="mt-4">

          <InformationRow

            label="Customer"

            value={job.customerName}

          />

          <InformationRow

            label="Vessel"

            value={job.assetName}

          />

          <InformationRow

            label="Service"

            value={job.serviceName}

          />

          <InformationRow

            label="Service Location"

            value={job.location || 'Not specified'}

          />

          <InformationRow

            label="Estimated Duration"

            value={formatDuration(job.estimatedDuration)}

          />

          <InformationRow

            label="Priority"

            value={job.priority}

          />

        </div>

        <div className="mt-5 rounded-lg bg-app-background p-4">

          <p className="text-sm text-app-muted">

            Service Value

          </p>

          <p className="mt-2 text-3xl font-bold text-brand-primary">

            {formatMoney(job.priceCents)}

          </p>

        </div>

      </section>

      {/* SCHEDULING INFORMATION */}

      <section className={panel}>

        <h2 className="text-lg font-semibold text-app-text">

          Scheduling Information

        </h2>

        <div className="mt-4">

          <InformationRow

            label="Scheduled Start"

            value={formatDate(job.scheduledStart)}

          />

          <InformationRow

            label="Scheduled End"

            value={formatDate(job.scheduledEnd)}

          />

          <InformationRow

            label="Actual Start"

            value={formatDate(job.actualStart)}

          />

          <InformationRow

            label="Actual End"

            value={formatDate(job.actualEnd)}

          />

        </div>

        <p className="mt-4 text-xs text-app-muted">

          Company timezone: {companyConfig.settings.timezone}

        </p>

      </section>

      {/* ASSIGNED CREW */}

      <section className={panel}>

        <h2 className="text-lg font-semibold text-app-text">

          Assigned Crew

        </h2>

        <div className="mt-4 space-y-3">

          {job.employees.length === 0 ? (

            <p className="text-sm text-app-muted">

              No crew assigned.

            </p>

          ) : (

            job.employees.map((employee, index) => (

              <div

                key={`${employee}-${index}`}

                className="rounded-lg bg-app-background p-4"

              >

                <p className="font-semibold text-app-text">

                  {employee}

                </p>

                <p className="mt-1 text-xs text-app-muted">

                  Assigned detailer

                </p>

              </div>

            ))

          )}

        </div>

      </section>

      {/* INSTRUCTIONS AND NOTES */}

      <section className={panel}>

        <h2 className="text-lg font-semibold text-app-text">

          Instructions & Notes

        </h2>

        <div className="mt-4 space-y-4">

          <Note

            title="Service Description"

            value={job.description}

          />

          <Note

            title="Access Instructions"

            value={job.accessInstructions}

          />

          <Note

            title="Customer Instructions"

            value={job.customerInstructions}

          />

          <Note

            title="Internal Notes"

            value={job.internalNotes}

          />

        </div>

      </section>

      {/* JOB ACTIVITY */}

      <section className={panel}>

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <h2 className="text-lg font-semibold text-app-text">

              Job Activity

            </h2>

            <p className="mt-1 text-xs text-app-muted">

              {job.events.length} recorded event(s)

            </p>

          </div>

          <button

            type="button"

            aria-expanded={showActivity}

            onClick={() =>

              setShowActivity(previous => !previous)

            }

            className={button}

          >

            {showActivity

              ? 'Hide Activity'

              : 'Show Activity'}

          </button>

        </div>

        {showActivity && (

          <div className="mt-5 space-y-3">

            {job.events.length === 0 ? (

              <p className="text-sm text-app-muted">

                {demo

                  ? 'Detailed event history is unavailable in demonstration mode.'

                  : 'No activity has been recorded yet.'}

              </p>

            ) : (

              job.events.map(event => (

                <div

                  key={event.id}

                  className="rounded-lg border border-app-border p-4"

                >

                  <p className="font-semibold text-app-text">

                    {event.title}

                  </p>

                  <p className="mt-1 text-xs text-app-muted">

                    {formatDate(event.createdAt)}

                  </p>

                  {event.description && (

                    <p className="mt-3 whitespace-pre-wrap text-sm text-app-muted">

                      {event.description}

                    </p>

                  )}

                  <p className="mt-3 text-xs text-app-muted">

                    {event.customerVisible

                      ? 'Customer-visible event'

                      : 'Internal event'}

                  </p>

                </div>

              ))

            )}

          </div>

        )}

      </section>

      {/* CONNECTED SERVICE RECORDS */}

      <section className={panel}>

        <div className="flex flex-wrap items-center justify-between gap-4">

          <h2 className="text-lg font-semibold text-app-text">

            Connected Service Records

          </h2>

          <button

            type="button"

            aria-expanded={showConnectedRecords}

            onClick={() =>

              setShowConnectedRecords(previous => !previous)

            }

            className={button}

          >

            {showConnectedRecords

              ? 'Hide Records'

              : 'Show Records'}

          </button>

        </div>

        {showConnectedRecords && (

          <div className="mt-5 space-y-3">

            {connectedModules.map(module => (

              <div

                key={module.title}

                className="rounded-lg border border-app-border p-4"

              >

                <h3 className="font-semibold text-app-text">

                  {module.title}

                </h3>

                <p className="mt-2 text-sm text-app-muted">

                  {module.description}

                </p>

                <p className="mt-3 text-xs text-app-muted">

                  Not yet connected

                </p>

              </div>

            ))}

          </div>

        )}

      </section>

    </div>
  )

}

// ==========================================
// MAIN JOB DETAILS PAGE
// ==========================================

export default function ExistingJobDetailsPage({
  companyId,
  demo = false
}: Props) {

  const { jobId } = useParams()

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const jobsPath = demo

    ? '/demo/admin/jobs'

    : '/admin/jobs'

  const requestKey =
    `${companyId ?? ''}:${jobId ?? ''}`

  // ==========================================
  // LOAD JOB
  // ==========================================

  useEffect(() => {

    if (demo || !companyId || !jobId) {

      return

    }

    let active = true

    async function loadJob() {

      try {

        const data = await getJobDetails(

          companyId as string,

          jobId as string

        )

        if (!active) return

        setResult({

          key: requestKey,

          data

        })

      } catch (error) {

        if (!active) return

        setResult({

          key: requestKey,

          data: null,

          error: error instanceof Error

            ? error.message

            : 'Unable to load job details.'

        })

      }

    }

    void loadJob()

    return () => {

      active = false

    }

  }, [

    companyId,

    jobId,

    demo,

    requestKey

  ])

  // ==========================================
  // DEMONSTRATION RECORD
  // ==========================================

  const demoJob = demo

    ? demoJobs.find(item => item.id === jobId)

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

  // ==========================================
  // LOAD STATUS
  // ==========================================

  const loading =

    !demo &&

    Boolean(companyId && jobId) &&

    result?.key !== requestKey

  const error =

    !demo && result?.key === requestKey

      ? result.error

      : undefined

  // ==========================================
  // PAGE RENDER
  // ==========================================

  return (
    <div className="space-y-6">

      <div className="flex flex-wrap items-center gap-3">

        <Link

          to={jobsPath}

          className={button}

        >

          Back to Jobs

        </Link>

        <Link

          to={demo

            ? '/demo/admin/schedule'

            : '/admin/schedule'}

          className={button}

        >

          Back to Schedule

        </Link>

      </div>

      {loading ? (

        <div className={panel}>

          <p className="text-sm text-app-muted">

            Loading job details...

          </p>

        </div>

      ) : error || !job ? (

        <div className={panel}>

          <h2 className="font-semibold text-app-text">

            {error

              ? 'Unable to load job'

              : 'Job not found'}

          </h2>

          <p className="mt-3 text-sm text-app-muted">

            {error ||

              'This job is unavailable or does not belong to your company.'}

          </p>

        </div>

      ) : (

        <JobContent

          key={job.id}

          job={job}

          demo={demo}

        />

      )}

    </div>
  )

}