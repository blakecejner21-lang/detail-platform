import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import {
  Link,
  useNavigate,
  useParams
} from 'react-router'

import {
  ArrowLeft,
  Ship,
  UserRound,
  CalendarDays,
  ClipboardList,
  Users,
  MapPin,
  Wallet,
  Save,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  LockKeyhole
} from 'lucide-react'

import JobPlanningPanel from '../../components/admin/JobPlanningPanel'

import type {
  JobPreparation
} from '../../components/admin/JobPlanningPanel'

import { companyConfig } from '../../config/company'

import {
  getJobEditorData,
  getDemoJobEditorData,
  getServiceQuote,
  saveJob
} from '../../services/jobManagementService'

import type {
  JobDraft,
  JobEditorData,
  ServiceQuote
} from '../../services/jobManagementService'

// ==================================================
// TYPES
// ==================================================

type Props = {
  companyId?: string
  demo?: boolean
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; data: JobEditorData }
  | { status: 'error'; message: string }

type QuoteResult =
  | { key: string; quote: ServiceQuote }
  | { key: string; error: string }

// ==================================================
// STYLING
// ==================================================

const timezone =
  companyConfig.settings.timezone

const cardClass =
  'rounded-xl border border-app-border bg-white p-5 sm:p-6'

const fieldClass =
  'mt-2 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm text-app-text outline-none focus:border-brand-secondary disabled:bg-app-background'

const labelClass =
  'block text-sm font-medium text-app-text'

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-3 text-sm font-medium text-app-text hover:bg-app-background disabled:opacity-50'

// ==================================================
// FORMATTING
// ==================================================

function formatMoney(cents: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: companyConfig.settings.currency
  }).format(cents / 100)
}

function toCompanyLocal(value: string): string {
  if (!value) return ''

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return ''

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find(part => part.type === type)?.value ?? ''

  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}`
}

function toUtcDate(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return null
  }

  const naive = Date.parse(`${value}:00Z`)

  if (!Number.isFinite(naive)) return null

  const offsets = new Set<number>()

  for (const hours of [-24, 0, 24]) {
    const sample = naive + hours * 60 * 60 * 1000

    const local = toCompanyLocal(
      new Date(sample).toISOString()
    )

    const interpreted = Date.parse(`${local}:00Z`)

    if (Number.isFinite(interpreted)) {
      offsets.add(interpreted - sample)
    }
  }

  const matches = Array.from(offsets)
    .map(offset => new Date(naive - offset))
    .filter(date =>
      toCompanyLocal(date.toISOString()) === value
    )

  return matches.length === 1
    ? matches[0].toISOString()
    : null
}

function formatAppointment(value: string) {
  return new Date(value).toLocaleString('en-US', {
    timeZone: timezone,
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function facilityLabel(value: boolean | null) {
  return value === null
    ? 'Not recorded'
    : value
      ? 'Yes'
      : 'No'
}

// ==================================================
// REUSABLE COMPONENTS
// ==================================================

function Section({
  title,
  icon,
  children
}: {
  title: string
  icon: ReactNode
  children: ReactNode
}) {
  return (
    <section className={cardClass}>

      <h2 className="flex items-center gap-3 text-lg font-semibold text-app-text">
        <span className="text-brand-secondary">
          {icon}
        </span>

        {title}
      </h2>

      <div className="mt-5 space-y-5">
        {children}
      </div>

    </section>
  )
}

function ErrorNotice({
  message
}: {
  message: string
}) {
  if (!message) return null

  return (
    <div
      role="alert"
      className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
    >
      <AlertCircle size={19} className="shrink-0" />
      <span>{message}</span>
    </div>
  )
}

function NotesField({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <label className={labelClass}>

      {label}

      <textarea
        rows={4}
        value={value}
        onChange={event =>
          onChange(event.target.value)
        }
        placeholder={placeholder}
        className={fieldClass}
      />

    </label>
  )
}

function SummaryField({
  label,
  value
}: {
  label: string
  value: ReactNode
}) {
  return (
    <div>

      <p className="text-xs text-app-muted">
        {label}
      </p>

      <p className="mt-1 whitespace-pre-wrap break-words text-sm font-medium text-app-text">
        {value}
      </p>

    </div>
  )
}

// ==================================================
// JOB FORM
// ==================================================

function JobForm({
  companyId,
  demo = false,
  jobId,
  data
}: Props & {
  jobId?: string
  data: JobEditorData
}) {

  const navigate = useNavigate()

  const basePath =
    demo ? '/demo/admin' : '/admin'

  const jobsPath =
    `${basePath}/jobs`

  // ==================================================
  // FORM STATE
  // ==================================================

  const [draft, setDraft] =
    useState<JobDraft>(data.draft)

  const [startTime, setStartTime] =
    useState(
      toCompanyLocal(data.draft.scheduledStart)
    )

  const [duration, setDuration] =
    useState(
      data.draft.durationMinutes !== null
        ? String(data.draft.durationMinutes)
        : ''
    )

  const [quoteRevision, setQuoteRevision] =
    useState(0)

  const [quoteResult, setQuoteResult] =
    useState<QuoteResult | null>(null)

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState('')

  const submissionLock =
    useRef(false)

  // ==================================================
  // 49.8P.3 - CONNECTED CREW PREPARATION
  // ==================================================

  const [preparation, setPreparation] =
    useState<JobPreparation>({})

  // ==================================================
  // EXISTING APPOINTMENT STATE
  // ==================================================

  const editing = Boolean(jobId)

  const locked =
    editing &&
    !['scheduled', 'assigned'].includes(data.status)

  const selectedVessel = data.vessels.find(
    vessel => vessel.id === draft.assetId
  )

  const selectedService = data.services.find(
    service => service.id === draft.serviceId
  )

  const vesselOptions = data.vessels.filter(
    vessel =>
      (
        vessel.isActive &&
        vessel.customerActive
      ) ||
      vessel.id === data.draft.assetId
  )

  const serviceOptions = data.services.filter(
    service =>
      service.isActive ||
      service.id === data.draft.serviceId
  )

  const unavailableEmployees =
    draft.employeeIds.filter(
      id => !data.employees.some(
        employee => employee.id === id
      )
    )

  const durationNumber = Number(duration)

  const validDuration =
    /^\d+$/.test(duration) &&
    Number.isInteger(durationNumber) &&
    durationNumber > 0 &&
    durationNumber <= 2147483647

  const scheduledStartUtc =
    toUtcDate(startTime)

  const estimatedEnd =
    scheduledStartUtc && validDuration
      ? new Date(
          Date.parse(scheduledStartUtc) +
          durationNumber * 60 * 1000
        ).toISOString()
      : null

  const legacyJob =
    editing && !data.draft.serviceId

  // ==================================================
  // SERVICE PRICING
  // ==================================================

  const quoteKey = JSON.stringify([
    companyId,
    jobId,
    draft.assetId,
    draft.serviceId,
    quoteRevision
  ])

  const shouldQuote =
    !demo &&
    !locked &&
    Boolean(
      companyId &&
      draft.assetId &&
      draft.serviceId
    )

  const quote =
    shouldQuote &&
    quoteResult?.key === quoteKey &&
    'quote' in quoteResult
      ? quoteResult.quote
      : null

  const quoteError =
    shouldQuote &&
    quoteResult?.key === quoteKey &&
    'error' in quoteResult
      ? quoteResult.error
      : ''

  const quoteLoading =
    shouldQuote &&
    quoteResult?.key !== quoteKey

  useEffect(() => {
    if (
      !shouldQuote ||
      !companyId ||
      !draft.assetId ||
      !draft.serviceId
    ) return

    let active = true

    getServiceQuote(
      companyId,
      draft.assetId,
      draft.serviceId,
      jobId ?? null
    )
      .then(result => {
        if (active) {
          setQuoteResult({
            key: quoteKey,
            quote: result
          })
        }
      })
      .catch(err => {
        if (active) {
          setQuoteResult({
            key: quoteKey,
            error: err instanceof Error
              ? err.message
              : 'Unable to calculate service pricing.'
          })
        }
      })

    return () => {
      active = false
    }
  }, [
    shouldQuote,
    companyId,
    draft.assetId,
    draft.serviceId,
    jobId,
    quoteKey
  ])

  // ==================================================
  // UPDATE APPOINTMENT
  // ==================================================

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

    setError('')

    setDraft(previous => ({
      ...previous,

      assetId: id,

      serviceLocation:
        vessel?.location ?? '',

      accessInstructions:
        vessel?.accessInstructions ?? '',

      customerInstructions: ''
    }))
  }

  function selectService(id: string) {
    const service = data.services.find(
      item => item.id === id
    )

    setError('')

    setDraft(previous => ({
      ...previous,

      serviceId: id,
      serviceName: service?.name ?? ''
    }))
  }

  // ==================================================
  // CREW MANAGEMENT
  // ==================================================

  function addEmployee(id: string) {
    if (locked || saving || submissionLock.current) return

    setDraft(previous => ({
      ...previous,

      employeeIds: Array.from(
        new Set([...previous.employeeIds, id])
      )
    }))
  }

  function toggleEmployee(id: string) {
    if (locked || saving) return

    setDraft(previous => ({
      ...previous,

      employeeIds: previous.employeeIds.includes(id)
        ? previous.employeeIds.filter(
            employeeId => employeeId !== id
          )
        : [...previous.employeeIds, id]
    }))
  }

  function refreshQuote() {
    setError('')
    setQuoteRevision(previous => previous + 1)
  }

  // ==================================================
  // SAVE THE APPOINTMENT AND PREPARATION
  // ==================================================

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (
      demo ||
      locked ||
      saving ||
      submissionLock.current
    ) return

    setError('')

    if (!companyId) {
      setError('No company account is available.')
      return
    }

    if (
      !selectedVessel ||
      !selectedVessel.isActive ||
      !selectedVessel.customerActive
    ) {
      setError(
        'Select an active vessel belonging to an active customer.'
      )
      return
    }

    if (!selectedService) {
      setError('Select a service from the catalog.')
      return
    }

    if (!quote) {
      setError(
        'A valid service quote is required before saving.'
      )
      return
    }

    if (
      !selectedService.isActive &&
      !quote.preservedPrice
    ) {
      setError('Select an active service.')
      return
    }

    if (!scheduledStartUtc) {
      setError(
        'Enter a valid, unambiguous appointment date and time.'
      )
      return
    }

    if (!validDuration) {
      setError(
        'Enter an estimated duration in whole minutes.'
      )
      return
    }

    if (!draft.serviceLocation.trim()) {
      setError(
        'Enter the appointment service location.'
      )
      return
    }

    if (unavailableEmployees.length) {
      setError(
        'Remove unavailable employees before saving.'
      )
      return
    }

    if (
      preparation.lead &&
      !draft.employeeIds.includes(preparation.lead)
    ) {
      setError(
        'The selected crew lead must be assigned to this appointment.'
      )
      return
    }

    submissionLock.current = true
    setSaving(true)

    try {

      const id = await saveJob(
        companyId,

        jobId ?? null,

        {
          ...draft,

          serviceName: quote.serviceName,
          priceCents: quote.priceCents,
          scheduledStart: scheduledStartUtc,
          durationMinutes: durationNumber
        },

        quote,

        // Existing lead and collection changes
        preparation
      )

      navigate(`${jobsPath}/${id}`, {
        replace: true
      })

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save appointment.'
      )

      submissionLock.current = false

    } finally {

      setSaving(false)

    }
  }

  // ==================================================
  // PAGE
  // ==================================================

  return (
    <div className="space-y-6">

      <Link
        to={
          jobId
            ? `${jobsPath}/${jobId}`
            : jobsPath
        }
        className="inline-flex items-center gap-2 text-sm font-medium text-app-muted hover:text-brand-secondary"
      >
        <ArrowLeft size={17} />
        {editing ? 'Back to Job' : 'Back to Jobs'}
      </Link>

      {/* HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-3xl font-bold text-app-text">
            {editing
              ? `Edit Job #${data.jobNumber ?? ''}`
              : 'Create Job'}
          </h1>

          <p className="mt-1 text-sm text-app-muted">
            Configure the appointment, service, pricing and crew.
          </p>

        </div>

        {editing && (
          <span className="rounded-full bg-white px-4 py-2 text-xs font-semibold capitalize text-brand-primary">
            {data.status.replace(/_/g, ' ')}
          </span>
        )}

      </div>

      {/* DEMONSTRATION MODE */}

      {demo && (
        <p className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800">
          Demonstration mode. The catalog has no approved
          demonstration rates and changes cannot be saved.
        </p>
      )}

      {/* LOCKED APPOINTMENTS */}

      {locked && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

          <LockKeyhole size={19} className="shrink-0" />

          This job is no longer in a scheduled or assigned state.
          Appointment editing is disabled.

        </div>
      )}

      {/* LEGACY PRICING */}

      {legacyJob && !locked && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

          <p className="font-semibold">
            Existing job without catalog pricing
          </p>

          <p className="mt-1">
            Original service: {data.draft.serviceName}
          </p>

          <p className="mt-1">
            Original price: {formatMoney(data.draft.priceCents)}
          </p>

          <p className="mt-2">
            Select a catalog service and review its calculated price before
            saving. This will migrate the job to catalog pricing and may
            change its original price.
          </p>

        </div>
      )}

      <ErrorNotice message={error} />

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">

        {/* ========================================== */}
        {/* MAIN APPOINTMENT FORM */}
        {/* ========================================== */}

        <form
          id="job-editor-form"
          onSubmit={handleSubmit}
          className="min-w-0 space-y-6"
        >

          <fieldset
            disabled={saving || locked}
            className="min-w-0 space-y-6"
          >

            {/* ========================================== */}
            {/* CUSTOMER AND VESSEL */}
            {/* ========================================== */}

            <Section
              title="Customer & Vessel"
              icon={<Ship size={22} />}
            >

              <label className={labelClass}>

                Select Vessel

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

                  {vesselOptions.map(vessel => (
                    <option
                      key={vessel.id}
                      value={vessel.id}
                    >

                      {vessel.name}

                      {vessel.length !== null
                        ? ` · ${vessel.length} ft`
                        : ''}

                      {` · ${vessel.customerName}`}

                      {!vessel.isActive || !vessel.customerActive
                        ? ' (Inactive)'
                        : ''}

                    </option>
                  ))}

                </select>

              </label>

              {selectedVessel && (

                <div className="space-y-4 rounded-xl bg-app-background p-4">

                  <div className="flex items-center gap-3">

                    <UserRound
                      size={20}
                      className="text-brand-secondary"
                    />

                    <div>

                      <p className="text-xs text-app-muted">
                        Customer
                      </p>

                      <p className="font-semibold text-app-text">
                        {selectedVessel.customerName}
                      </p>

                    </div>

                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">

                    <SummaryField
                      label="Vessel Length"
                      value={
                        selectedVessel.length !== null
                          ? `${selectedVessel.length} ft`
                          : 'Not recorded'
                      }
                    />

                    <SummaryField
                      label="Manufacturer & Model"
                      value={
                        [
                          selectedVessel.profile.manufacturer,
                          selectedVessel.profile.model
                        ]
                          .filter(Boolean)
                          .join(' ') || 'Not recorded'
                      }
                    />

                    <SummaryField
                      label="Water Available"
                      value={
                        facilityLabel(
                          selectedVessel.profile.waterAvailable
                        )
                      }
                    />

                    <SummaryField
                      label="Electrical Power"
                      value={
                        facilityLabel(
                          selectedVessel.profile.powerAvailable
                        )
                      }
                    />

                  </div>

                </div>

              )}

              <label className={labelClass}>

                Appointment Service Location

                <textarea
                  required
                  rows={3}
                  value={draft.serviceLocation}
                  onChange={event =>
                    updateDraft(
                      'serviceLocation',
                      event.target.value
                    )
                  }
                  className={fieldClass}
                  placeholder="Service address, marina or slip..."
                />

                <span className="mt-2 block text-xs text-app-muted">
                  Appointment changes do not alter the permanent vessel profile.
                </span>

              </label>

            </Section>

            {/* ========================================== */}
            {/* SERVICE AND PRICING */}
            {/* ========================================== */}

            <Section
              title="Service & Automatic Pricing"
              icon={<Wallet size={22} />}
            >

              <label className={labelClass}>

                Service Package

                <select
                  required
                  value={draft.serviceId}
                  onChange={event =>
                    selectService(event.target.value)
                  }
                  className={fieldClass}
                >

                  <option value="">
                    Select a catalog service
                  </option>

                  {serviceOptions.map(service => (
                    <option
                      key={service.id}
                      value={service.id}
                    >
                      {service.name}
                      {!service.isActive ? ' (Inactive)' : ''}
                    </option>
                  ))}

                </select>

              </label>

              {selectedService?.description && (
                <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">
                  {selectedService.description}
                </p>
              )}

              <div className="rounded-xl border border-app-border bg-app-background p-5">

                <div className="flex items-center justify-between gap-3">

                  <p className="text-xs font-semibold uppercase text-app-muted">
                    Service Price
                  </p>

                  {!demo &&
                  !locked &&
                  draft.assetId &&
                  draft.serviceId && (

                    <button
                      type="button"
                      disabled={quoteLoading || saving}
                      onClick={refreshQuote}
                      className="flex items-center gap-2 text-xs font-semibold text-brand-secondary disabled:opacity-50"
                    >

                      <RefreshCw
                        size={15}
                        className={
                          quoteLoading
                            ? 'animate-spin'
                            : ''
                        }
                      />

                      Refresh Quote

                    </button>

                  )}

                </div>

                {locked ? (

                  <p className="mt-3 text-3xl font-bold text-brand-primary">
                    {formatMoney(data.draft.priceCents)}
                  </p>

                ) : demo ? (

                  <p className="mt-3 text-sm text-app-muted">
                    Pricing unavailable in this demonstration catalog.
                  </p>

                ) : quoteLoading ? (

                  <p className="mt-3 flex items-center gap-2 text-sm text-app-muted">

                    <LoaderCircle
                      size={19}
                      className="animate-spin text-brand-secondary"
                    />

                    Calculating service price...

                  </p>

                ) : quote ? (

                  <>

                    <p className="mt-3 text-3xl font-bold text-brand-primary">
                      {formatMoney(quote.priceCents)}
                    </p>

                    <p className="mt-2 text-sm text-app-muted">
                      {quote.preservedPrice
                        ? 'Previously agreed appointment price'
                        : quote.pricingMethod === 'per_foot'
                          ? `Calculated for a ${quote.vesselLength} ft vessel`
                          : 'Configured flat-rate service'}
                    </p>

                    <p className="mt-3 flex items-center gap-2 text-xs font-medium text-green-700">

                      <CheckCircle2 size={17} />

                      {quote.preservedPrice
                        ? 'Historical pricing preserved'
                        : 'Catalog pricing verified'}

                    </p>

                  </>

                ) : quoteError ? (

                  <p
                    role="alert"
                    className="mt-3 text-sm text-amber-800"
                  >
                    {quoteError}
                  </p>

                ) : (

                  <p className="mt-3 text-sm text-app-muted">
                    Select a vessel and service to calculate pricing.
                  </p>

                )}

              </div>

              {quoteError && (
                <Link
                  to={`${basePath}/services`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex text-sm font-medium text-brand-secondary hover:underline"
                >
                  Review Services & Pricing
                </Link>
              )}

              <p className="text-xs leading-relaxed text-app-muted">
                Service pricing is calculated and validated by the database.
              </p>

            </Section>

            {/* ========================================== */}
            {/* APPOINTMENT SCHEDULING */}
            {/* ========================================== */}

            <Section
              title="Appointment Scheduling"
              icon={<CalendarDays size={22} />}
            >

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

                <span className="mt-2 block text-xs text-app-muted">
                  Company timezone: {timezone}
                </span>

              </label>

              <div className="grid gap-5 sm:grid-cols-2">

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

                    <option value="low">
                      Low
                    </option>

                    <option value="normal">
                      Normal
                    </option>

                    <option value="high">
                      High
                    </option>

                    <option value="urgent">
                      Urgent
                    </option>

                  </select>

                </label>

              </div>

              <div className="rounded-lg bg-app-background p-4">

                <p className="text-xs text-app-muted">
                  Estimated Completion
                </p>

                <p className="mt-1 font-semibold text-app-text">
                  {estimatedEnd
                    ? formatAppointment(estimatedEnd)
                    : 'Awaiting schedule and duration'}
                </p>

              </div>

              {startTime && !scheduledStartUtc && (
                <p className="text-sm text-amber-800">
                  This appointment time is invalid or ambiguous
                  in the company timezone. Select another time.
                </p>
              )}

            </Section>

            {/* ========================================== */}
            {/* CREW ASSIGNMENTS */}
            {/* ========================================== */}

            <Section
              title="Crew Assignments"
              icon={<Users size={22} />}
            >

              <p className="text-sm text-app-muted">
                Select the employees assigned to this appointment.
              </p>

              <div className="grid gap-3 sm:grid-cols-2">

                {data.employees.map(employee => {

                  const selected =
                    draft.employeeIds.includes(employee.id)

                  const isLead =
                    selected &&
                    preparation.lead === employee.id

                  return (

                    <label
                      key={employee.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border p-4 ${
                        selected
                          ? 'border-brand-secondary bg-blue-50'
                          : 'border-app-border'
                      }`}
                    >

                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          toggleEmployee(employee.id)
                        }
                        className="h-4 w-4 accent-brand-secondary"
                      />

                      <div>

                        <p className="text-sm font-semibold text-app-text">
                          {employee.name}
                        </p>

                        {employee.employeeNumber && (
                          <p className="mt-1 text-xs text-app-muted">
                            Employee #{employee.employeeNumber}
                          </p>
                        )}

                        {isLead && (
                          <p className="mt-1 text-xs font-semibold text-brand-secondary">
                            Crew Lead
                          </p>
                        )}

                      </div>

                    </label>

                  )

                })}

              </div>

              {data.employees.length === 0 && (
                <p className="text-sm text-app-muted">
                  No active employees are available.
                </p>
              )}

              {unavailableEmployees.length > 0 && (

                <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4">

                  <p className="text-sm font-medium text-amber-800">
                    Some previously assigned employees are no longer active.
                  </p>

                  {unavailableEmployees.map(id => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleEmployee(id)}
                      className="block text-sm font-semibold text-amber-900 underline"
                    >
                      Remove unavailable employee ({id.slice(0, 8)})
                    </button>
                  ))}

                </div>

              )}

              <p className="text-xs text-app-muted">
                {draft.employeeIds.length} employee(s) selected.
                Review scheduling conflicts, crew leadership and collection
                requirements in Job Planning.
              </p>

            </Section>

            {/* ========================================== */}
            {/* SERVICE INSTRUCTIONS */}
            {/* ========================================== */}

            <Section
              title="Service Instructions"
              icon={<ClipboardList size={22} />}
            >

              <NotesField
                label="Additional Job Description"
                value={draft.description}
                onChange={value =>
                  updateDraft('description', value)
                }
                placeholder="Additional details for this appointment..."
              />

              <NotesField
                label="Arrival & Operational Instructions"
                value={draft.accessInstructions}
                onChange={value =>
                  updateDraft('accessInstructions', value)
                }
              />

              <div className="flex items-start gap-2 rounded-lg bg-app-background p-3 text-xs text-app-muted">

                <LockKeyhole size={17} className="shrink-0" />

                Restricted gate and dock codes are not copied into
                ordinary appointment records.

              </div>

              <NotesField
                label="Customer Instructions"
                value={draft.customerInstructions}
                onChange={value =>
                  updateDraft('customerInstructions', value)
                }
                placeholder="Appointment-specific customer requests..."
              />

              <NotesField
                label="Internal Management Notes"
                value={draft.internalNotes}
                onChange={value =>
                  updateDraft('internalNotes', value)
                }
                placeholder="Private operational notes..."
              />

            </Section>

          </fieldset>

        </form>

        {/* ========================================== */}
        {/* APPOINTMENT SUMMARY */}
        {/* ========================================== */}

        <aside className="min-w-0 space-y-5">

          <div className={cardClass}>

            <h2 className="flex items-center gap-2 font-semibold text-app-text">

              <MapPin
                size={19}
                className="text-brand-secondary"
              />

              Appointment Summary

            </h2>

            <div className="mt-4 space-y-4">

              <SummaryField
                label="Customer"
                value={
                  selectedVessel?.customerName ||
                  'Not selected'
                }
              />

              <SummaryField
                label="Vessel"
                value={
                  selectedVessel?.name ||
                  'Not selected'
                }
              />

              <SummaryField
                label="Service"
                value={
                  selectedService?.name ||
                  (
                    locked
                      ? data.draft.serviceName
                      : 'Not selected'
                  )
                }
              />

              <SummaryField
                label="Location"
                value={
                  draft.serviceLocation ||
                  'Not recorded'
                }
              />

              <SummaryField
                label="Scheduled Start"
                value={
                  scheduledStartUtc
                    ? formatAppointment(scheduledStartUtc)
                    : 'Not scheduled'
                }
              />

              <SummaryField
                label="Estimated Completion"
                value={
                  estimatedEnd
                    ? formatAppointment(estimatedEnd)
                    : 'Not scheduled'
                }
              />

              <SummaryField
                label="Assigned Crew"
                value={
                  data.employees
                    .filter(employee =>
                      draft.employeeIds.includes(employee.id)
                    )
                    .map(employee => employee.name)
                    .join(', ') ||
                  'Not assigned'
                }
              />

              <div className="border-t border-app-border pt-4">

                <p className="text-xs text-app-muted">
                  Service Total
                </p>

                <p className="mt-1 text-2xl font-bold text-brand-primary">
                  {locked
                    ? formatMoney(data.draft.priceCents)
                    : quote
                      ? formatMoney(quote.priceCents)
                      : 'Awaiting quote'}
                </p>

              </div>

            </div>

          </div>

          {/* ========================================== */}
          {/* 49.8P.3 - CONNECTED JOB PLANNING */}
          {/* ========================================== */}

          <JobPlanningPanel
            companyId={companyId}
            jobId={jobId}
            assetId={draft.assetId}
            serviceId={draft.serviceId}
            scheduledStart={scheduledStartUtc ?? ''}
            durationMinutes={validDuration ? durationNumber : 0}
            employees={data.employees}
            selectedEmployeeIds={draft.employeeIds}
            onAddEmployee={addEmployee}
            preparation={preparation}
            onPreparationChange={setPreparation}
            demo={demo}
            disabled={locked || saving}
          />

        </aside>

      </div>

      {/* ========================================== */}
      {/* SAVE CONTROLS */}
      {/* ========================================== */}

      <div className={`${cardClass} space-y-4`}>

        <ErrorNotice message={error} />

        {saving && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800"
          >

            <LoaderCircle
              size={22}
              className="animate-spin"
            />

            Saving appointment and crew preparation...

          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4">

          <div>

            <p className="text-sm font-medium text-app-text">

              {quote
                ? `Service total: ${formatMoney(quote.priceCents)}`
                : 'Appointment Configuration'}

            </p>

            <p className="mt-1 text-xs text-app-muted">
              Review pricing, scheduling, crew and preparation before saving.
            </p>

          </div>

          <div className="flex flex-wrap gap-3">

            {saving ? (

              <button
                type="button"
                disabled
                className={secondaryButton}
              >
                Cancel
              </button>

            ) : (

              <Link
                to={
                  jobId
                    ? `${jobsPath}/${jobId}`
                    : jobsPath
                }
                className={secondaryButton}
              >
                Cancel
              </Link>

            )}

            <button
              type="submit"
              form="job-editor-form"
              disabled={
                demo ||
                locked ||
                saving ||
                !quote ||
                quoteLoading
              }
              className={primaryButton}
            >

              {saving
                ? <LoaderCircle size={18} className="animate-spin" />
                : <Save size={18} />}

              {demo
                ? 'Preview Only'
                : locked
                  ? 'Editing Locked'
                  : saving
                    ? 'Saving...'
                    : editing
                      ? 'Save Changes'
                      : 'Create Job'}

            </button>

          </div>

        </div>

      </div>

    </div>
  )
}

// ==================================================
// JOB EDITOR DATA LOADER
// ==================================================

function JobEditorLoader({
  companyId,
  demo = false,
  jobId
}: Props & {
  jobId?: string
}) {

  const basePath =
    demo ? '/demo/admin' : '/admin'

  const [revision, setRevision] =
    useState(0)

  const [state, setState] =
    useState<LoadState>(() => {

      if (demo) {
        try {

          return {
            status: 'ready',
            data: getDemoJobEditorData(jobId)
          }

        } catch (err) {

          return {
            status: 'error',
            message: err instanceof Error
              ? err.message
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

      return {
        status: 'loading'
      }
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
      .catch(err => {

        if (active) {
          setState({
            status: 'error',
            message: err instanceof Error
              ? err.message
              : 'Unable to load job configuration.'
          })
        }

      })

    return () => {
      active = false
    }

  }, [
    companyId,
    demo,
    jobId,
    revision
  ])

  // LOADING

  if (state.status === 'loading') {
    return (
      <div className={`${cardClass} flex items-center justify-center gap-3 py-16 text-app-muted`}>

        <LoaderCircle
          size={24}
          className="animate-spin text-brand-secondary"
        />

        Loading job configuration...

      </div>
    )
  }

  // ERROR

  if (state.status === 'error') {
    return (
      <div className={`${cardClass} space-y-4`}>

        <h1 className="text-xl font-semibold text-app-text">
          Unable to Load Job
        </h1>

        <ErrorNotice message={state.message} />

        <div className="flex flex-wrap gap-3">

          {!demo && companyId && (
            <button
              type="button"
              onClick={() => {
                setState({
                  status: 'loading'
                })

                setRevision(value => value + 1)
              }}
              className={secondaryButton}
            >

              <RefreshCw size={17} />

              Try Again

            </button>
          )}

          <Link
            to={`${basePath}/jobs`}
            className={secondaryButton}
          >

            <ArrowLeft size={17} />

            Back to Jobs

          </Link>

        </div>

      </div>
    )
  }

  // READY

  return (
    <JobForm
      companyId={companyId}
      demo={demo}
      jobId={jobId}
      data={state.data}
    />
  )
}

// ==================================================
// PAGE ENTRY
// ==================================================

export default function JobEditorPage({
  companyId,
  demo = false
}: Props) {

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