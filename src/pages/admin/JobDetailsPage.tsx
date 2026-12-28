import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'

import {
  RefreshCw,
  Pencil,
  CheckCircle2,
  Circle,
  Wrench,
  Package,
  Users,
  ClipboardCheck,
  KeyRound,
  Clock,
  AlertCircle
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'
import { demoJobs } from '../../services/demoJobs'

import {
  getJobDetails
} from '../../services/jobDetailsService'

import type {
  JobDetails
} from '../../services/jobDetailsService'

import JobQualityControl from '../../components/admin/JobQualityControl'
import JobCustomerFeedback from '../../components/admin/JobCustomerFeedback'

// ============================================================
// TYPES
// ============================================================

type Props = {
  companyId?: string
  demo?: boolean
}

type Crew = {
  id: string
  name: string
  number: string | number
  role: string
}

type Requirement = {
  id: string
  equipmentId: string | null
  name: string
  type: 'tool' | 'consumable'
  quantity: number | null
  unit: string | null
  required: boolean
  instructions: string | null
  inventoryUnit: string | null
  rate: number | null
}

type Asset = {
  id: string
  equipmentId: string
  code: string
  name: string
  condition: string
  employeeId: string
  employeeName: string
}

type Confirmation = {
  employeeId: string
  employeeName: string
  requirementId: string
  state: string
  updatedAt: string
}

type Material = {
  id: string
  itemId: string
  name: string
  unit: string
  quantity: number
  capacity: number | null
  employeeId: string
  employeeName: string
}

type Request = {
  id: string
  equipmentId: string
  name: string
  employeeName: string
  quantity: number
  pickedUp: number
  status: string
  message: string | null
}

type Usage = {
  id: string
  name: string
  unit: string
  quantity: number
  rate: number | null
  cost: number | null
  recordedAt: string
  employeeName: string | null
}

type ConnectedRecords = {
  jobId: string
  templateId: string | null
  crew: Crew[]
  checks: {
    key: string
    checkedAt: string
  }[]
  requirements: Requirement[]
  confirmations: Confirmation[]
  assets: Asset[]
  materials: Material[]
  requests: Request[]
  usage: Usage[]
}

type Access = {
  gate_code: string | null
  dock_access_code: string | null
  restricted_instructions: string | null
}

type Snapshot = {
  key: string
  job: JobDetails | null
  records: ConnectedRecords | null
  access: Access | null
  jobError: string
  recordsError: string
  accessError: string
}

// ============================================================
// EXISTING EMPLOYEE CHECKLIST
// ============================================================

const tasks = [
  {
    key: 'site_safety',
    label: 'Arrival and site safety'
  },
  {
    key: 'confirm_scope',
    label: 'Confirm service requirements'
  },
  {
    key: 'before_inspection',
    label: 'Inspect vessel before service'
  },
  {
    key: 'service_work',
    label: 'Complete scheduled service'
  },
  {
    key: 'final_inspection',
    label: 'Inspect completed work'
  },
  {
    key: 'secure_vessel',
    label: 'Secure vessel and service location'
  }
]

// ============================================================
// STYLING
// ============================================================

const panel =
  'space-y-4 rounded-xl border border-app-border bg-white p-5 sm:p-6'

const button =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background'

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white'

const muted =
  'text-sm text-app-muted'

// ============================================================
// FORMATTING
// ============================================================

function label(value: string) {
  return value.replace(/_/g, ' ')
}

function date(value?: string | null) {

  if (!value || !Number.isFinite(Date.parse(value))) {
    return 'Not recorded'
  }

  return new Date(value).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function money(value: number) {

  return value.toLocaleString('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  })
}

function quantity(value: number) {

  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: 3
  })
}

function duration(minutes: number | null) {

  if (minutes === null || !Number.isFinite(minutes)) {
    return 'Not recorded'
  }

  const rounded = Math.round(Math.max(0, minutes))

  return `${Math.floor(rounded / 60)} hr ${rounded % 60} min`
}

function elapsed(start: string | null, end: string | null) {

  if (!start || !end) {
    return null
  }

  const minutes =
    (Date.parse(end) - Date.parse(start)) / 60000

  return Number.isFinite(minutes) && minutes >= 0
    ? minutes
    : null
}

function errorMessage(value: unknown) {

  if (
    typeof value === 'object' &&
    value !== null &&
    'message' in value
  ) {
    return String(value.message)
  }

  return 'Unable to load records.'
}

// ============================================================
// SHARED UI
// ============================================================

function Info({
  title,
  value
}: {
  title: string
  value: string
}) {

  return (
    <div className="border-b border-app-border py-3 last:border-b-0">
      <p className="text-xs text-app-muted">
        {title}
      </p>

      <p className="mt-1 break-words text-sm font-semibold text-app-text">
        {value}
      </p>
    </div>
  )
}

function ErrorMessage({
  message
}: {
  message: string
}) {

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-lg bg-red-50 p-4 text-sm text-red-700"
    >
      <AlertCircle size={20} className="shrink-0" />
      {message}
    </div>
  )
}

function Badge({
  value
}: {
  value: string
}) {

  return (
    <span className="rounded-full bg-app-background px-3 py-1 text-xs font-semibold capitalize text-app-text">
      {label(value)}
    </span>
  )
}

// ============================================================
// MAIN PAGE
// ============================================================

export default function JobDetailsPage({
  companyId,
  demo = false
}: Props) {

  const { jobId } = useParams()

  const [snapshot, setSnapshot] =
    useState<Snapshot | null>(null)

  const [revision, setRevision] =
    useState(0)

  const [revealedKey, setRevealedKey] =
    useState<string | null>(null)

  const [showActivity, setShowActivity] =
    useState(false)

  const key =
    `${companyId ?? ''}:${jobId ?? ''}:${revision}`

  const basePath = demo
    ? '/demo/admin'
    : '/admin'

  function refresh() {

    setRevealedKey(null)

    setRevision(previous => previous + 1)
  }

  // ==========================================================
  // LOAD EXISTING JOB AND ASSOCIATED RECORDS
  // ==========================================================

  useEffect(() => {

    if (demo || !companyId || !jobId) {
      return
    }

    let active = true

    const c = companyId
    const id = jobId

    async function load() {

      const [jobResult, recordsResult, accessResult] =
        await Promise.allSettled([

          getJobDetails(c, id),

          supabase.rpc(
            'job_connected_records_059',
            {
              p_company_id: c,
              p_job_id: id
            }
          ),

          supabase
            .from('job_visit_details')
            .select(
              'gate_code,dock_access_code,restricted_instructions'
            )
            .eq('company_id', c)
            .eq('job_id', id)
            .maybeSingle()

        ])

      if (!active) return

      const job =
        jobResult.status === 'fulfilled'
          ? jobResult.value
          : null

      const recordsResponse =
        recordsResult.status === 'fulfilled'
          ? recordsResult.value
          : null

      const accessResponse =
        accessResult.status === 'fulfilled'
          ? accessResult.value
          : null

      const records =
        recordsResponse?.data as ConnectedRecords | null

      const validRecords = Boolean(
        records &&
        records.jobId === id &&
        Array.isArray(records.crew) &&
        Array.isArray(records.checks) &&
        Array.isArray(records.requirements) &&
        Array.isArray(records.confirmations) &&
        Array.isArray(records.assets) &&
        Array.isArray(records.requests) &&
        Array.isArray(records.materials) &&
        Array.isArray(records.usage)
      )

      setSnapshot({

        key,

        job,

        records: validRecords ? records : null,

        access:
          accessResponse?.data as Access | null ?? null,

        jobError:
          jobResult.status === 'rejected'
            ? errorMessage(jobResult.reason)
            : '',

        recordsError:
          recordsResult.status === 'rejected'
            ? errorMessage(recordsResult.reason)
            : recordsResponse?.error?.message ??
              (validRecords ? '' : 'Invalid job record response.'),

        accessError:
          accessResult.status === 'rejected'
            ? errorMessage(accessResult.reason)
            : accessResponse?.error?.message ?? ''

      })

    }

    void load()

    return () => {
      active = false
    }

  }, [companyId, jobId, demo, key])

  // ==========================================================
  // DEMO AND LOADED DATA
  // ==========================================================

  const current =
    snapshot?.key === key
      ? snapshot
      : null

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

    : current?.job ?? null

  const records = current?.records

  const loading =
    !demo &&
    Boolean(companyId && jobId) &&
    !current

  const checkedKeys = new Set(
    records?.checks.map(item => item.key) ?? []
  )

  const completedTasks =
    tasks.filter(task => checkedKeys.has(task.key)).length

  const progress =
    Math.round(completedTasks / tasks.length * 100)

  const tools =
    records?.requirements.filter(
      item => item.type === 'tool'
    ) ?? []

  const materials =
    records?.requirements.filter(
      item => item.type === 'consumable'
    ) ?? []

  const usage = records?.usage ?? []

  const unpricedUsage =
    usage.filter(item => item.cost === null).length

  const actualMaterialCost =
    usage.reduce(
      (total, item) => total + Number(item.cost ?? 0),
      0
    )

  const hasAccess = Boolean(
    current?.access?.gate_code ||
    current?.access?.dock_access_code ||
    current?.access?.restricted_instructions
  )

  const showAccess = revealedKey === key

  // ==========================================================
  // PAGE
  // ==========================================================

  return (

    <div className="space-y-5">

      {/* NAVIGATION */}

      <div className="flex flex-wrap gap-2">

        <Link to={`${basePath}/jobs`} className={button}>
          Back to Jobs
        </Link>

        <Link to={`${basePath}/schedule`} className={button}>
          Back to Schedule
        </Link>

        {!demo && job && (

          <Link
            to={`${basePath}/jobs/${job.id}/edit`}
            className={primary}
          >
            <Pencil size={17} />
            Edit Job
          </Link>

        )}

        {!demo && (

          <button
            type="button"
            onClick={refresh}
            disabled={loading}
            className={button}
          >
            <RefreshCw
              size={17}
              className={loading ? 'animate-spin' : ''}
            />
            Refresh
          </button>

        )}

      </div>

      {loading ? (

        <div className={panel}>
          Loading job details...
        </div>

      ) : !job ? (

        <ErrorMessage
          message={
            current?.jobError ||
            'Job not found or unavailable.'
          }
        />

      ) : (

        <>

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

                <p className="mt-2 text-app-muted">
                  {job.assetLength === null
                    ? 'Length not recorded'
                    : `${job.assetLength} ft`}
                  {' · '}
                  {job.serviceName}
                </p>

              </div>

              <Badge value={job.status} />

            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">

              <div className="rounded-lg bg-app-background p-4">

                <p className={muted}>
                  Service Value
                </p>

                <p className="mt-2 text-2xl font-bold text-brand-primary">
                  {money(job.priceCents / 100)}
                </p>

              </div>

              {records && (

                <>

                  <div className="rounded-lg bg-app-background p-4">

                    <p className={muted}>
                      Assigned Crew
                    </p>

                    <p className="mt-2 text-2xl font-bold">
                      {records.crew.length}
                    </p>

                  </div>

                  <div className="rounded-lg bg-app-background p-4">

                    <p className={muted}>
                      Checklist
                    </p>

                    <p className="mt-2 text-2xl font-bold">
                      {completedTasks}/{tasks.length}
                    </p>

                  </div>

                  <div className="rounded-lg bg-app-background p-4">

                    <p className={muted}>
                      Recorded Material Cost
                    </p>

                    <p className="mt-2 text-xl font-bold">
                      {!usage.length
                        ? 'Not recorded'
                        : money(actualMaterialCost)}
                    </p>

                    {unpricedUsage > 0 && (
                      <p className="mt-1 text-xs text-amber-700">
                        Some usage is unpriced
                      </p>
                    )}

                  </div>

                </>

              )}

            </div>

          </section>

          {/* EXISTING QUALITY CONTROL ACTIONS */}

          {!demo &&
            companyId &&
            jobId &&
            job.status === 'quality_control' && (

              <JobQualityControl
                key={key}
                companyId={companyId}
                jobId={jobId}
                status={job.status}
                onUpdated={refresh}
              />

            )}

          {/* APPOINTMENT AND SCHEDULING */}

          <div className="grid gap-5 xl:grid-cols-2">

            <section className={panel}>

              <h2 className="text-lg font-semibold">
                Appointment Summary
              </h2>

              <Info title="Customer" value={job.customerName} />
              <Info title="Vessel" value={job.assetName} />
              <Info title="Service" value={job.serviceName} />
              <Info title="Location" value={job.location || 'Not recorded'} />
              <Info title="Priority" value={label(job.priority)} />

            </section>

            <section className={panel}>

              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <Clock size={20} />
                Scheduling & Time
              </h2>

              <Info
                title="Scheduled Start"
                value={date(job.scheduledStart)}
              />

              <Info
                title="Scheduled End"
                value={date(job.scheduledEnd)}
              />

              <Info
                title="Scheduled Duration"
                value={duration(
                  elapsed(job.scheduledStart, job.scheduledEnd)
                )}
              />

              <Info
                title="Stored Estimated Duration"
                value={duration(job.estimatedDuration)}
              />

              <Info
                title="Actual Start"
                value={date(job.actualStart)}
              />

              <Info
                title="Actual End"
                value={date(job.actualEnd)}
              />

              <Info
                title="Elapsed Appointment Time"
                value={duration(
                  elapsed(job.actualStart, job.actualEnd)
                )}
              />

              <p className="text-xs text-app-muted">
                Appointment time is not the same as individual
                employee labor hours.
              </p>

            </section>

          </div>

          {/* ASSIGNED CREW */}

          <section className={panel}>

            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Users size={20} />
              Assigned Crew
            </h2>

            {records ? (

              records.crew.length ? (

                records.crew.map(employee => (

                  <div
                    key={employee.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-app-background p-4"
                  >

                    <div>

                      <p className="font-semibold">
                        #{employee.number} {employee.name}
                      </p>

                      <p className="mt-1 text-sm capitalize text-app-muted">
                        {label(employee.role || 'Assigned detailer')}
                      </p>

                    </div>

                  </div>

                ))

              ) : (

                <p className={muted}>
                  No crew assigned.
                </p>

              )

            ) : job.employees.length ? (

              job.employees.map((name, index) => (
                <p key={`${name}-${index}`} className="font-medium">
                  {name}
                </p>
              ))

            ) : (

              <p className={muted}>
                No crew assigned.
              </p>

            )}

          </section>

          {/* INSTRUCTIONS */}

          <section className={panel}>

            <h2 className="text-lg font-semibold">
              Instructions & Notes
            </h2>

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

                <h3 className="text-sm font-semibold">
                  {title}
                </h3>

                <p className="mt-2 whitespace-pre-wrap break-words text-sm text-app-muted">
                  {value || 'None recorded.'}
                </p>

              </div>

            ))}

          </section>

          {/* CONNECTED RECORDS ERROR */}

          {!demo && current?.recordsError && (

            <ErrorMessage
              message={current.recordsError}
            />

          )}

          {records && (

            <>

              {/* SERVICE CHECKLIST */}

              <section className={panel}>

                <div className="flex items-center justify-between gap-3">

                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <ClipboardCheck size={21} />
                    Service Checklist
                  </h2>

                  <span className="text-sm font-semibold">
                    {progress}%
                  </span>

                </div>

                <div
                  role="progressbar"
                  aria-label="Checklist completion"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3 overflow-hidden rounded-full bg-slate-100"
                >

                  <div
                    className="h-full rounded-full bg-emerald-600 transition-all"
                    style={{ width: `${progress}%` }}
                  />

                </div>

                {tasks.map(task => {

                  const check = records.checks.find(
                    item => item.key === task.key
                  )

                  return (

                    <div
                      key={task.key}
                      className="flex items-start gap-3 rounded-lg border border-app-border p-4"
                    >

                      {check ? (

                        <CheckCircle2
                          size={21}
                          className="shrink-0 text-emerald-600"
                        />

                      ) : (

                        <Circle
                          size={21}
                          className="shrink-0 text-app-muted"
                        />

                      )}

                      <div>

                        <p className="font-medium">
                          {task.label}
                        </p>

                        <p className="mt-1 text-xs text-app-muted">
                          {check
                            ? date(check.checkedAt)
                            : 'Awaiting completion'}
                        </p>

                      </div>

                    </div>

                  )

                })}

              </section>

              {/* EQUIPMENT REQUIREMENTS */}

              <section className={panel}>

                <div className="flex flex-wrap items-center justify-between gap-3">

                  <h2 className="flex items-center gap-2 text-lg font-semibold">
                    <Wrench size={21} />
                    Equipment
                  </h2>

                  <Link to="/admin/equipment" className={button}>
                    Equipment Management
                  </Link>

                </div>

                {!records.templateId ? (

                  <p className={muted}>
                    No published service workflow is assigned
                    to this job.
                  </p>

                ) : !tools.length ? (

                  <p className={muted}>
                    No tool requirements are configured
                    for this job.
                  </p>

                ) : (

                  tools.map(item => {

                    const held = records.assets.filter(
                      asset =>
                        item.equipmentId !== null &&
                        asset.equipmentId === item.equipmentId
                    )

                    const confirmations =
                      records.confirmations.filter(
                        row => row.requirementId === item.id
                      )

                    return (

                      <article
                        key={item.id}
                        className="space-y-3 rounded-xl border border-app-border p-4"
                      >

                        <div className="flex flex-wrap items-center justify-between gap-3">

                          <div>

                            <h3 className="font-semibold">
                              {item.name}
                            </h3>

                            <p className={muted}>
                              {item.quantity === null
                                ? 'Quantity not configured'
                                : `Required quantity: ${quantity(item.quantity)}`}
                            </p>

                          </div>

                          <Badge
                            value={
                              item.required
                                ? 'required'
                                : 'optional'
                            }
                          />

                        </div>

                        {!item.equipmentId && (

                          <p className="text-sm text-amber-700">
                            This requirement is not linked to
                            the equipment catalog.
                          </p>

                        )}

                        <p className="text-xs font-semibold text-app-muted">
                          Currently held by crew
                        </p>

                        {held.length ? (

                          held.map(asset => (

                            <div
                              key={asset.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-app-background p-3"
                            >

                              <div>

                                <p className="font-medium">
                                  {asset.code}
                                </p>

                                <p className="text-xs text-app-muted">
                                  {asset.employeeName}
                                </p>

                              </div>

                              <Badge value={asset.condition} />

                            </div>

                          ))

                        ) : (

                          <p className="text-sm text-amber-700">
                            No matching physical equipment
                            currently held by the assigned crew.
                          </p>

                        )}

                        {confirmations.map(check => (

                          <div
                            key={check.employeeId}
                            className="flex items-center justify-between gap-2 text-sm"
                          >

                            <span>{check.employeeName}</span>

                            <Badge value={check.state} />

                          </div>

                        ))}

                        {item.instructions && (

                          <p className={muted}>
                            {item.instructions}
                          </p>

                        )}

                      </article>

                    )

                  })

                )}

                {/* EXISTING REQUESTS */}

                <h3 className="border-t border-app-border pt-4 font-semibold">
                  Job Equipment Requests
                </h3>

                {!records.requests.length ? (

                  <p className={muted}>
                    No equipment requests recorded.
                  </p>

                ) : (

                  records.requests.map(request => (

                    <div
                      key={request.id}
                      className="rounded-lg bg-app-background p-4"
                    >

                      <div className="flex flex-wrap items-center justify-between gap-3">

                        <div>

                          <p className="font-semibold">
                            {request.name}
                          </p>

                          <p className={muted}>
                            {request.employeeName}
                            {' · '}
                            {request.pickedUp} of {request.quantity} collected
                          </p>

                        </div>

                        <Badge value={request.status} />

                      </div>

                      {request.message && (

                        <p className="mt-2 text-sm">
                          {request.message}
                        </p>

                      )}

                    </div>

                  ))

                )}

              </section>

              {/* MATERIALS */}

              <section className={panel}>

                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <Package size={21} />
                  Materials
                </h2>

                {!materials.length ? (

                  <p className={muted}>
                    No material requirements are configured
                    for this job.
                  </p>

                ) : (

                  materials.map(item => {

                    const stock = records.materials.filter(
                      row =>
                        item.equipmentId !== null &&
                        row.itemId === item.equipmentId
                    )

                    const comparable = Boolean(
                      item.inventoryUnit &&
                      item.unit &&
                      item.unit.trim().toLowerCase() ===
                        item.inventoryUnit.trim().toLowerCase()
                    )

                    const stockComparable =
                      comparable &&
                      stock.every(row =>
                        row.unit.trim().toLowerCase() ===
                        item.inventoryUnit?.trim().toLowerCase()
                      )

                    const held = stock.reduce(
                      (total, row) => total + Number(row.quantity),
                      0
                    )

                    const estimate =
                      comparable &&
                      item.quantity !== null &&
                      item.rate !== null
                        ? Number(item.quantity) * Number(item.rate)
                        : null

                    return (

                      <article
                        key={item.id}
                        className="space-y-3 rounded-xl border border-app-border p-4"
                      >

                        <div className="flex flex-wrap items-start justify-between gap-3">

                          <div>

                            <h3 className="font-semibold">
                              {item.name}
                            </h3>

                            <p className={muted}>
                              Required: {item.quantity === null
                                ? 'Not configured'
                                : `${quantity(item.quantity)} ${item.unit ?? ''}`}
                            </p>

                          </div>

                          <div className="text-right">

                            <p className="text-xs text-app-muted">
                              Estimated Cost
                            </p>

                            <p className="font-semibold">
                              {estimate === null
                                ? 'Not calculated'
                                : money(estimate)}
                            </p>

                          </div>

                        </div>

                        {!item.equipmentId && (

                          <p className="text-sm text-amber-700">
                            Material is not linked to the catalog.
                          </p>

                        )}

                        {item.equipmentId && !comparable && (

                          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                            Service quantity unit and inventory
                            unit need to match before cost and
                            shortage calculations can be made.
                          </p>

                        )}

                        {stockComparable &&
                          item.quantity !== null && (

                            <div className="rounded-lg bg-app-background p-3">

                              <p className="text-sm">
                                Crew inventory: {quantity(held)}
                                {' '}
                                {item.inventoryUnit}
                              </p>

                              {held < Number(item.quantity) && (

                                <p className="mt-1 text-sm font-medium text-amber-700">
                                  Current quantity short by
                                  {' '}
                                  {quantity(Number(item.quantity) - held)}
                                  {' '}
                                  {item.inventoryUnit}
                                </p>

                              )}

                            </div>

                          )}

                        {stock.map(row => {

                          const percent =
                            row.capacity !== null &&
                            Number(row.capacity) > 0

                              ? Math.min(
                                  100,
                                  Math.max(
                                    0,
                                    Number(row.quantity) /
                                      Number(row.capacity) * 100
                                  )
                                )

                              : null

                          return (

                            <div
                              key={row.id}
                              className="rounded-lg bg-app-background p-4"
                            >

                              <div className="flex justify-between gap-3 text-sm">

                                <span className="font-medium">
                                  {row.employeeName}
                                </span>

                                <span>
                                  {quantity(row.quantity)} {row.unit}

                                  {row.capacity !== null &&
                                    ` / ${quantity(row.capacity)} ${row.unit}`}
                                </span>

                              </div>

                              {percent !== null && (

                                <div className="mt-3 h-3 overflow-hidden rounded-full bg-white">

                                  <div
                                    className="h-full rounded-full bg-brand-secondary"
                                    style={{ width: `${percent}%` }}
                                  />

                                </div>

                              )}

                              {row.capacity !== null &&
                                Number(row.quantity) > Number(row.capacity) && (

                                  <p className="mt-2 text-xs text-amber-700">
                                    Recorded inventory exceeds container capacity.
                                  </p>

                                )}

                            </div>

                          )

                        })}

                        {!stock.length && (

                          <p className={muted}>
                            No recorded employee stock for
                            this material.
                          </p>

                        )}

                        {item.instructions && (

                          <p className={muted}>
                            {item.instructions}
                          </p>

                        )}

                      </article>

                    )

                  })

                )}

                {/* ACTUAL MATERIAL USAGE */}

                <div className="space-y-3 border-t border-app-border pt-4">

                  <h3 className="font-semibold">
                    Actual Material Consumption
                  </h3>

                  {!usage.length ? (

                    <p className={muted}>
                      No material consumption has been recorded
                      against this job.
                    </p>

                  ) : (

                    usage.map(item => (

                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-app-background p-4"
                      >

                        <div>

                          <p className="font-semibold">
                            {item.name}
                          </p>

                          <p className={muted}>
                            {quantity(item.quantity)} {item.unit}
                            {' · '}
                            {item.employeeName || 'Employee not recorded'}
                          </p>

                          <p className="mt-1 text-xs text-app-muted">
                            {date(item.recordedAt)}
                          </p>

                        </div>

                        <p className="font-semibold">
                          {item.cost === null
                            ? 'Cost not recorded'
                            : money(Number(item.cost))}
                        </p>

                      </div>

                    ))

                  )}

                  {usage.length > 0 && (

                    <div className="flex justify-between gap-3 rounded-lg bg-app-background p-4">

                      <span className="font-semibold">
                        {unpricedUsage
                          ? 'Recorded cost subtotal'
                          : 'Actual Material Cost'}
                      </span>

                      <strong>
                        {money(actualMaterialCost)}
                      </strong>

                    </div>

                  )}

                </div>

              </section>

            </>

          )}

          {/* EXISTING CUSTOMER FEEDBACK */}

          {!demo &&
            companyId &&
            jobId &&
            job.status === 'completed' && (

              <JobCustomerFeedback
                key={key}
                companyId={companyId}
                jobId={jobId}
              />

            )}

          {/* JOB ACTIVITY */}

          <section className={panel}>

            <div className="flex flex-wrap items-center justify-between gap-3">

              <div>

                <h2 className="text-lg font-semibold">
                  Job Activity
                </h2>

                <p className={muted}>
                  {job.events.length} recorded events
                </p>

              </div>

              <button
                type="button"
                className={button}
                aria-expanded={showActivity}
                onClick={() => setShowActivity(previous => !previous)}
              >

                {showActivity
                  ? 'Hide Activity'
                  : 'Show Activity'}

              </button>

            </div>

            {showActivity && (

              job.events.length ? (

                [...job.events].reverse().map(event => (

                  <article
                    key={event.id}
                    className="rounded-lg border border-app-border p-4"
                  >

                    <p className="font-semibold">
                      {event.title}
                    </p>

                    <p className="mt-1 text-xs text-app-muted">
                      {date(event.createdAt)}
                    </p>

                    {event.description && (

                      <p className="mt-2 whitespace-pre-wrap text-sm">
                        {event.description}
                      </p>

                    )}

                    <p className="mt-2 text-xs text-app-muted">
                      {event.customerVisible
                        ? 'Customer-visible event'
                        : 'Internal event'}
                    </p>

                  </article>

                ))

              ) : (

                <p className={muted}>
                  No activity has been recorded.
                </p>

              )

            )}

          </section>

          {/* RESTRICTED ACCESS */}

          {!demo && (

            <section className={panel}>

              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <KeyRound size={21} />
                Restricted Appointment Access
              </h2>

              {current?.accessError ? (

                <ErrorMessage
                  message={current.accessError}
                />

              ) : hasAccess ? (

                <>

                  <button
                    type="button"
                    className={button}
                    aria-expanded={showAccess}
                    onClick={() =>
                      setRevealedKey(showAccess ? null : key)
                    }
                  >

                    {showAccess
                      ? 'Hide Access Information'
                      : 'Show Access Information'}

                  </button>

                  {showAccess && (

                    <div className="rounded-lg bg-app-background p-4">

                      <Info
                        title="Gate Code"
                        value={current?.access?.gate_code || 'Not recorded'}
                      />

                      <Info
                        title="Dock Access Code"
                        value={current?.access?.dock_access_code || 'Not recorded'}
                      />

                      <Info
                        title="Restricted Instructions"
                        value={current?.access?.restricted_instructions || 'Not recorded'}
                      />

                    </div>

                  )}

                </>

              ) : (

                <p className={muted}>
                  No restricted appointment access
                  information has been recorded.
                </p>

              )}

            </section>

          )}

        </>

      )}

    </div>

  )

}