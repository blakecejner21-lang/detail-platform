
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'

import {
  ArrowLeft,
  Ship,
  CalendarDays,
  Users,
  ClipboardList,
  Save,
  LoaderCircle,
  AlertCircle,
  UserRound
} from 'lucide-react'

import JobPlanningPanel from '../../components/admin/JobPlanningPanel'

import { companyConfig } from '../../config/company'
import { demoJobs } from '../../services/demoJobs'

import {
  createEmptyJobDraft,
  getJobEditorData,
  saveJob
} from '../../services/jobManagementService'

import type {
  JobDraft,
  JobEditorData
} from '../../services/jobManagementService'

type JobEditorPageProps = {
  companyId?: string
  demo?: boolean
}

type JobFormProps = JobEditorPageProps & {
  data: JobEditorData
  jobId?: string
}

type EditorState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: JobEditorData }

const fieldClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-2.5 text-sm text-app-text outline-none focus:border-brand-secondary'

const labelClass =
  'block text-sm font-medium text-app-text'

const sectionClass =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const timezone = companyConfig.settings.timezone

const localDateFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: timezone,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
})

function toCompanyLocal(value: string) {
  if (!value) return ''

  const parts = Object.fromEntries(
    localDateFormatter
      .formatToParts(new Date(value))
      .map(part => [part.type, part.value])
  )

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`
}

function toUtcDate(value: string): string {

  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    throw new Error('Please select a valid appointment date and time.')
  }

  const wallTime = Date.parse(`${value}:00Z`)

  if (!Number.isFinite(wallTime)) {
    throw new Error('Invalid appointment date.')
  }

  if (new Date(wallTime).toISOString().slice(0, 16) !== value) {
    throw new Error('Invalid appointment date.')
  }

  const matches = new Set<number>()

  for (const hours of [-24, 0, 24]) {

    const probe = wallTime + hours * 3600000

    const local = toCompanyLocal(
      new Date(probe).toISOString()
    )

    const offset =
      Date.parse(`${local}:00Z`) - probe

    const candidate = wallTime - offset

    if (
      toCompanyLocal(new Date(candidate).toISOString()) === value
    ) {
      matches.add(candidate)
    }
  }

  if (matches.size !== 1) {
    throw new Error(
      'This appointment time is invalid or ambiguous because of a daylight saving time change.'
    )
  }

  return new Date([...matches][0]).toISOString()
}

function formatMoney(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)
}

function getDemoEditorData(jobId?: string): JobEditorData {

  const vessels = demoJobs.map(job => ({
    id: job.id,
    name: job.assetName,
    customerName: job.customerName,
    length: job.assetLength,
    location: job.location,
    accessInstructions: ''
  }))

  const names = [
    ...new Set(demoJobs.flatMap(job => job.employees))
  ]

  const employees = names.map(employee => ({
    id: employee,
    name: employee.replace(/^#\S+\s+/, ''),
    employeeNumber: employee.match(/^#(\S+)/)?.[1] ?? ''
  }))

  const existingJob = demoJobs.find(
    job => job.id === jobId
  )

  if (jobId && !existingJob) {
    throw new Error('Demonstration job not found.')
  }

  return {
    vessels,
    employees,
    status: existingJob?.status ?? 'scheduled',
    jobNumber: existingJob?.jobNumber ?? null,

    draft: existingJob
      ? {
          ...createEmptyJobDraft(),
          assetId: existingJob.id,
          serviceName: existingJob.serviceName,
          scheduledStart: existingJob.scheduledStart,
          durationMinutes: existingJob.estimatedDuration,
          serviceLocation: existingJob.location,
          priceCents: existingJob.priceCents,
          employeeIds: existingJob.employees
        }
      : createEmptyJobDraft()
  }
}

function JobForm({
  companyId,
  demo = false,
  data,
  jobId
}: JobFormProps) {

  const navigate = useNavigate()

  const [draft, setDraft] =
    useState<JobDraft>(data.draft)

  const [startTime, setStartTime] = useState(
    toCompanyLocal(data.draft.scheduledStart)
  )

  const [duration, setDuration] = useState(
    data.draft.durationMinutes?.toString() ?? ''
  )

  const [price, setPrice] = useState(
    (data.draft.priceCents / 100).toFixed(2)
  )

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const jobsPath = demo
    ? '/demo/admin/jobs'
    : '/admin/jobs'

  const backPath = jobId
    ? `${jobsPath}/${jobId}`
    : jobsPath

  const editing = Boolean(jobId)

  const locked = editing &&
    !['scheduled', 'assigned'].includes(data.status)

  const selectedVessel = data.vessels.find(
    vessel => vessel.id === draft.assetId
  )

  const unavailableEmployees = draft.employeeIds.filter(
    id => !data.employees.some(employee => employee.id === id)
  )

  const durationMinutes = Number(duration)

  const validDuration =
    Number.isInteger(durationMinutes) &&
    durationMinutes > 0 &&
    durationMinutes <= 2147483647

  let scheduledStartUtc = ''
  let estimatedEnd = ''

  if (startTime) {
    try {

      scheduledStartUtc = toUtcDate(startTime)

      if (validDuration) {

        const end = new Date(
          Date.parse(scheduledStartUtc) +
          durationMinutes * 60000
        )

        estimatedEnd = end.toLocaleString('en-US', {
          timeZone: timezone,
          month: 'short',
          day: 'numeric',
          hour: 'numeric',
          minute: '2-digit'
        })
      }

    } catch {
      scheduledStartUtc = ''
      estimatedEnd = ''
    }
  }

  function updateDraft<K extends keyof JobDraft>(
    key: K,
    value: JobDraft[K]
  ) {
    setDraft(previous => ({
      ...previous,
      [key]: value
    }))
  }

  function selectVessel(id: string) {

    const vessel = data.vessels.find(
      item => item.id === id
    )

    setDraft(previous => ({
      ...previous,
      assetId: id,
      serviceLocation: vessel?.location ?? '',
      accessInstructions: vessel?.accessInstructions ?? ''
    }))
  }

  function toggleEmployee(id: string) {

    setDraft(previous => ({
      ...previous,
      employeeIds: previous.employeeIds.includes(id)
        ? previous.employeeIds.filter(item => item !== id)
        : [...previous.employeeIds, id]
    }))
  }

  function addEmployee(id: string) {

    if (locked || saving) return

    if (!data.employees.some(employee => employee.id === id)) {
      return
    }

    setDraft(previous => ({
      ...previous,
      employeeIds: previous.employeeIds.includes(id)
        ? previous.employeeIds
        : [...previous.employeeIds, id]
    }))
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {

    event.preventDefault()

    if (demo || locked || saving) return

    setError('')
    setSaving(true)

    try {

      if (!companyId) {
        throw new Error('No company account is available.')
      }

      if (!selectedVessel) {
        throw new Error('Please select an active vessel.')
      }

      if (!draft.serviceName.trim()) {
        throw new Error('Service name is required.')
      }

      if (!validDuration) {
        throw new Error('Enter a valid duration in whole minutes.')
      }

      if (!/^\d+(\.\d{1,2})?$/.test(price.trim())) {
        throw new Error('Enter a valid service price.')
      }

      const priceCents = Math.round(Number(price) * 100)

      if (!Number.isSafeInteger(priceCents) || priceCents < 0) {
        throw new Error('Invalid service price.')
      }

      if (unavailableEmployees.length > 0) {
        throw new Error(
          'Remove unavailable employees before saving.'
        )
      }

      const savedId = await saveJob(
        companyId,
        jobId ?? null,
        {
          ...draft,
          scheduledStart: toUtcDate(startTime),
          durationMinutes,
          priceCents
        }
      )

      navigate(`${jobsPath}/${savedId}`, {
        replace: true
      })

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save job.'
      )

    } finally {

      setSaving(false)

    }
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-6">

      {/* Page Header */}

      <Link
        to={backPath}
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >
        <ArrowLeft size={17} />
        {editing ? 'Back to Job' : 'Back to Jobs'}
      </Link>

      <div>

        <h1 className="text-3xl font-bold text-app-text">
          {editing ? 'Edit Job' : 'Create New Job'}
        </h1>

        <p className="mt-1 text-sm text-app-muted">
          {editing
            ? `Update appointment #${data.jobNumber}`
            : 'Schedule a new vessel service and review crew assignments.'}
        </p>

      </div>

      {demo && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration mode. Explore the editor and planning tools
          without changing any database records.
        </div>
      )}

      {locked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Only scheduled or assigned jobs can be edited.
          This service record is currently read-only.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={20} className="shrink-0" />
          {error}
        </div>
      )}

      {/* Main Two-Column Layout */}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_380px]">

        {/* Appointment Form */}

        <form
          id="job-editor-form"
          onSubmit={handleSubmit}
          className="min-w-0 space-y-6"
        >

          <fieldset
            disabled={locked || saving}
            className="min-w-0 space-y-6 disabled:opacity-70"
          >

            {/* Customer and Vessel */}

            <section className={sectionClass}>

              <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">

                <Ship
                  size={22}
                  className="text-brand-secondary"
                />

                Customer & Vessel

              </h2>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">

                <label className={labelClass}>
                  Vessel

                  <select
                    required
                    value={draft.assetId}
                    onChange={event =>
                      selectVessel(event.target.value)
                    }
                    className={fieldClass}
                  >

                    <option value="">
                      Select a vessel
                    </option>

                    {draft.assetId && !selectedVessel && (
                      <option value={draft.assetId}>
                        Unavailable vessel
                      </option>
                    )}

                    {data.vessels.map(vessel => (
                      <option
                        key={vessel.id}
                        value={vessel.id}
                      >
                        {vessel.name}
                        {vessel.length
                          ? ` (${vessel.length} ft)`
                          : ''}
                        {' - '}
                        {vessel.customerName}
                      </option>
                    ))}

                  </select>

                </label>

                <div>

                  <p className={labelClass}>
                    Customer
                  </p>

                  <div className="mt-2 rounded-lg border border-app-border bg-app-background px-3 py-2.5 text-sm text-app-muted">
                    {selectedVessel?.customerName ??
                      'Select a vessel first'}
                  </div>

                </div>

                <label className={labelClass}>
                  Service Name

                  <input
                    required
                    value={draft.serviceName}
                    onChange={event =>
                      updateDraft(
                        'serviceName',
                        event.target.value
                      )
                    }
                    placeholder="Maintenance Wash"
                    className={fieldClass}
                  />

                </label>

                <label className={labelClass}>
                  Service Location

                  <input
                    value={draft.serviceLocation}
                    onChange={event =>
                      updateDraft(
                        'serviceLocation',
                        event.target.value
                      )
                    }
                    placeholder="Marina or service address"
                    className={fieldClass}
                  />

                </label>

              </div>

            </section>

            {/* Scheduling */}

            <section className={sectionClass}>

              <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">

                <CalendarDays
                  size={22}
                  className="text-brand-secondary"
                />

                Scheduling

              </h2>

              <div className="mt-5 grid gap-5 sm:grid-cols-2">

                <label className={labelClass}>
                  Scheduled Start

                  <input
                    required
                    type="datetime-local"
                    value={startTime}
                    onChange={event =>
                      setStartTime(event.target.value)
                    }
                    className={fieldClass}
                  />

                  <span className="mt-1 block text-xs text-app-muted">
                    Eastern Time ({timezone})
                  </span>

                </label>

                <label className={labelClass}>
                  Estimated Duration (minutes)

                  <input
                    required
                    type="number"
                    min="1"
                    step="1"
                    value={duration}
                    onChange={event =>
                      setDuration(event.target.value)
                    }
                    placeholder="120"
                    className={fieldClass}
                  />

                </label>

                <label className={labelClass}>
                  Priority

                  <select
                    value={draft.priority}
                    onChange={event =>
                      updateDraft(
                        'priority',
                        event.target.value
                      )
                    }
                    className={fieldClass}
                  >

                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>

                  </select>

                </label>

                <div>

                  <p className={labelClass}>
                    Estimated Completion
                  </p>

                  <div className="mt-2 rounded-lg border border-app-border bg-app-background px-3 py-2.5 text-sm text-app-muted">
                    {estimatedEnd ||
                      'Select start time and duration'}
                  </div>

                </div>

              </div>

              {startTime && !scheduledStartUtc && (
                <p className="mt-3 text-xs text-red-700">
                  Select a valid, unambiguous appointment time.
                </p>
              )}

            </section>

            {/* Crew Assignments */}

            <section className={sectionClass}>

              <div className="flex flex-wrap items-center justify-between gap-2">

                <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">

                  <Users
                    size={22}
                    className="text-brand-secondary"
                  />

                  Assign Crew

                </h2>

                <span className="rounded-lg bg-app-background px-3 py-1.5 text-xs font-medium text-app-muted">
                  {draft.employeeIds.length} selected
                </span>

              </div>

              <p className="mt-2 text-sm text-app-muted">
                Select one or more detailers. Use Job Planning
                to review appointment conflicts and additional candidates.
              </p>

              {unavailableEmployees.length > 0 && (

                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

                  {unavailableEmployees.length} assigned employee(s)
                  are no longer available for selection.

                  <button
                    type="button"
                    onClick={() =>
                      updateDraft(
                        'employeeIds',
                        draft.employeeIds.filter(id =>
                          !unavailableEmployees.includes(id)
                        )
                      )
                    }
                    className="mt-2 block font-semibold underline"
                  >
                    Remove unavailable assignments
                  </button>

                </div>

              )}

              <div className="mt-5 grid gap-3 sm:grid-cols-2">

                {data.employees.map(employee => {

                  const selected = draft.employeeIds.includes(
                    employee.id
                  )

                  return (
                    <label
                      key={employee.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 transition ${
                        selected
                          ? 'border-brand-secondary bg-blue-50'
                          : 'border-app-border hover:bg-app-background'
                      }`}
                    >

                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          toggleEmployee(employee.id)
                        }
                        className="h-4 w-4 shrink-0 accent-brand-secondary"
                      />

                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-app-background text-brand-secondary">

                        <UserRound size={20} />

                      </div>

                      <div className="min-w-0">

                        <p className="text-sm font-semibold text-app-text">
                          {employee.name}
                        </p>

                        <p className="mt-1 text-xs text-app-muted">
                          Employee #{employee.employeeNumber}
                        </p>

                      </div>

                    </label>
                  )
                })}

                {data.employees.length === 0 && (
                  <p className="text-sm text-app-muted">
                    No active employees are available.
                  </p>
                )}

              </div>

            </section>

            {/* Service Information */}

            <section className={sectionClass}>

              <h2 className="flex items-center gap-2 text-lg font-semibold text-app-text">

                <ClipboardList
                  size={22}
                  className="text-brand-secondary"
                />

                Service Information

              </h2>

              <div className="mt-5 space-y-5">

                <label className={labelClass}>
                  Service Price ($)

                  <input
                    required
                    type="text"
                    inputMode="decimal"
                    value={price}
                    onChange={event =>
                      setPrice(event.target.value)
                    }
                    className={`${fieldClass} sm:max-w-xs`}
                    placeholder="0.00"
                  />

                </label>

                {[
                  {
                    key: 'description',
                    title: 'Service Description',
                    placeholder: 'Describe the work to be completed...'
                  },
                  {
                    key: 'accessInstructions',
                    title: 'Access Instructions',
                    placeholder: 'Gate access, slip number, lift instructions...'
                  },
                  {
                    key: 'customerInstructions',
                    title: 'Customer Instructions',
                    placeholder: 'Special customer requests...'
                  },
                  {
                    key: 'internalNotes',
                    title: 'Internal Notes',
                    placeholder: 'Private management notes...'
                  }
                ].map(field => {

                  const key = field.key as
                    | 'description'
                    | 'accessInstructions'
                    | 'customerInstructions'
                    | 'internalNotes'

                  return (
                    <label
                      key={key}
                      className={labelClass}
                    >

                      {field.title}

                      <textarea
                        rows={3}
                        value={draft[key]}
                        onChange={event =>
                          updateDraft(
                            key,
                            event.target.value
                          )
                        }
                        placeholder={field.placeholder}
                        className={`${fieldClass} resize-y`}
                      />

                    </label>
                  )
                })}

              </div>

            </section>

          </fieldset>

        </form>

        {/* Scheduling Intelligence Panel */}

        <JobPlanningPanel
          companyId={companyId}
          jobId={jobId}
          assetId={draft.assetId}
          scheduledStart={scheduledStartUtc}
          durationMinutes={
            validDuration ? durationMinutes : 0
          }
          employees={data.employees}
          selectedEmployeeIds={draft.employeeIds}
          onAddEmployee={addEmployee}
          demo={demo}
          disabled={locked || saving}
        />

      </div>

      {/* Final Review and Save Controls */}

      <section className="rounded-xl border border-app-border bg-white p-5">

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="text-xs font-medium text-app-muted">
              Estimated Service Value
            </p>

            <p className="mt-1 text-xl font-bold text-app-text">
              {price.trim() && Number.isFinite(Number(price))
                ? formatMoney(
                    Math.round(Number(price) * 100)
                  )
                : 'Not entered'}
            </p>

            <p className="mt-1 text-xs text-app-muted">
              {draft.employeeIds.length} detailer(s) selected
            </p>

          </div>

          <div className="flex flex-wrap items-center gap-3">

            <Link
              to={backPath}
              className="rounded-lg border border-app-border px-4 py-2.5 text-sm font-medium text-app-muted hover:bg-app-background"
            >
              Cancel
            </Link>

            <button
              type="submit"
              form="job-editor-form"
              disabled={demo || saving || locked}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-primary px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50"
            >

              {saving
                ? <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                : <Save size={18} />}

              {saving
                ? 'Saving...'
                : demo
                  ? 'Preview Only'
                  : editing
                    ? 'Save Changes'
                    : 'Create Job'}

            </button>

          </div>

        </div>

        <p className="mt-4 border-t border-app-border pt-3 text-xs text-app-muted">
          Review scheduling warnings before saving.
          Conflict detection is advisory and does not prevent
          overlapping appointments at this stage.
        </p>

      </section>

    </div>
  )
}

function JobEditorLoader({
  companyId,
  demo = false,
  jobId
}: JobEditorPageProps & { jobId?: string }) {

  const [state, setState] = useState<EditorState>(() => {

    if (demo) {
      try {

        return {
          status: 'ready',
          data: getDemoEditorData(jobId)
        }

      } catch (error) {

        return {
          status: 'error',
          message: error instanceof Error
            ? error.message
            : 'Unable to load demonstration job.'
        }
      }
    }

    if (!companyId) {
      return {
        status: 'error',
        message: 'No company account is available.'
      }
    }

    return { status: 'loading' }
  })

  useEffect(() => {

    if (demo || !companyId) return

    let active = true

    getJobEditorData(companyId, jobId)
      .then(data => {

        if (active) {
          setState({
            status: 'ready',
            data
          })
        }

      })
      .catch(error => {

        if (active) {
          setState({
            status: 'error',
            message: error instanceof Error
              ? error.message
              : 'Unable to load job editor.'
          })
        }

      })

    return () => {
      active = false
    }

  }, [companyId, demo, jobId])

  if (state.status === 'loading') {
    return (
      <div className="flex items-center justify-center gap-3 rounded-xl border border-app-border bg-white p-16 text-app-muted">

        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />

        Loading job editor...

      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="space-y-4 rounded-xl border border-app-border bg-white p-8">

        <h1 className="text-xl font-semibold text-app-text">
          Unable to Load Job Editor
        </h1>

        <p className="text-sm text-app-muted">
          {state.message}
        </p>

        <Link
          to={demo ? '/demo/admin/jobs' : '/admin/jobs'}
          className="inline-flex items-center gap-2 text-sm font-medium text-brand-secondary"
        >
          <ArrowLeft size={17} />
          Back to Jobs
        </Link>

      </div>
    )
  }

  return (
    <JobForm
      companyId={companyId}
      demo={demo}
      jobId={jobId}
      data={state.data}
    />
  )
}

export default function JobEditorPage({
  companyId,
  demo = false
}: JobEditorPageProps) {

  const { jobId } = useParams()

  return (
    <JobEditorLoader
      key={`${demo ? 'demo' : companyId}:${jobId ?? 'new'}`}
      companyId={companyId}
      demo={demo}
      jobId={jobId}
    />
  )
}
