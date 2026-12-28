import {
  useEffect,
  useMemo,
  useState,
  useRef
} from 'react'

import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Clock,
  LoaderCircle,
  Package,
  Plus,
  RefreshCw,
  Users,
  Wrench
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import { companyConfig } from '../../config/company'

import { buildPlan } from './DailyPreparation'
import { buildDraft } from './SupplyPickup'

import {
  getPlanningConflicts
} from '../../services/jobPlanningService'

import type {
  PlanningConflict
} from '../../services/jobPlanningService'

import type {
  EmployeeOption
} from '../../services/jobManagementService'

// ==================================================
// TYPES
// ==================================================

type Snapshot = Parameters<typeof buildPlan>[0]

type PickupLine = {
  action: 'pickup' | 'return' | 'refill'
  asset: string | null
  item: string
  employee: string
  quantity: number
}

export type JobPreparation = {

  lead?: string | null

  pickup?: {

    context: string

    date: string

    serviceId: string

    templateId: string | null

    scheduledStart: string

    durationMinutes: number

    employees: string[]

    lead: string

    location: string

    start: string

    end: string

    jobs: string[]

    lines: PickupLine[]

    replaceTrip?: string

  }

}

type Trip = {
  id: string
  lead: string
  leadName: string
  location: string
  locationName: string
  date: string
  start: string
  end: string
  status: 'scheduled' | 'in_progress'
  jobs: string[]
}

type Preview = {
  draftId: string
  date: string
  templateId: string | null
  savedLead: string | null
  snapshot: Snapshot
  locations: {
    id: string
    name: string
  }[]
  trips: Trip[]
}

type Props = {
  companyId?: string
  jobId?: string
  assetId: string
  serviceId: string
  scheduledStart: string
  durationMinutes: number
  employees: EmployeeOption[]
  selectedEmployeeIds: string[]
  onAddEmployee: (employeeId: string) => void
  preparation: JobPreparation
  onPreparationChange: (value: JobPreparation) => void
  demo?: boolean
  disabled?: boolean
}

// ==================================================
// STYLING
// ==================================================

const panel =
  'min-w-0 space-y-4 rounded-xl border border-app-border bg-white p-4 sm:p-5'

const button =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-4 py-2 text-sm font-semibold disabled:opacity-50'

const primary =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-brand-primary px-4 py-3 text-sm font-semibold text-white disabled:opacity-50'

const field =
  'mt-1 w-full rounded-lg border border-app-border bg-white px-3 py-3 text-sm'

const muted = 'text-sm text-app-muted'

const timezone =
  companyConfig.settings.timezone

// ==================================================
// FORMATTING
// ==================================================

function quantity(value: number) {

  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: 3
  })

}

function time(value: string) {

  return new Date(value).toLocaleTimeString('en-US', {
    timeZone: timezone,
    hour: 'numeric',
    minute: '2-digit'
  })

}

function date(value: string) {

  return new Date(value).toLocaleString('en-US', {
    timeZone: timezone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })

}

function describeAction(value: string) {

  if (value === 'pickup') return 'Collect equipment'

  if (value === 'return') return 'Return equipment'

  return 'Refill material'

}

// ==================================================
// SCHEDULING CONFLICT DISPLAY
// ==================================================

function ConflictCard({
  conflict
}: {
  conflict: PlanningConflict
}) {

  return (

    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">

      <p className="text-sm font-semibold text-amber-900">

        JOB #{conflict.jobNumber}
        {' · '}
        {conflict.assetName}

      </p>

      <p className="mt-1 text-sm text-amber-800">

        {conflict.serviceName}

      </p>

      <p className="mt-1 text-xs text-amber-800">

        {date(conflict.scheduledStart)}

        {' – '}

        {conflict.scheduledEnd

          ? date(conflict.scheduledEnd)

          : 'End time unknown'}

      </p>

    </div>

  )

}

// ==================================================
// MAIN JOB PLANNING PANEL
// ==================================================

export default function JobPlanningPanel({
  companyId,
  jobId,
  assetId,
  serviceId,
  scheduledStart,
  durationMinutes,
  employees,
  selectedEmployeeIds,
  onAddEmployee,
  preparation,
  onPreparationChange,
  demo = false,
  disabled = false
}: Props) {

  const [preview, setPreview] =
    useState<{
      key: string
      data: Preview
    } | null>(null)

  const [previewError, setPreviewError] =
    useState('')

  const [revision, setRevision] =
    useState(0)

  const [loading, setLoading] =
    useState(false)

  const [busy, setBusy] =
    useState(false)

  const [locationId, setLocationId] =
    useState('')

  const [pickupEmployee, setPickupEmployee] =
    useState('')

  const [start, setStart] =
    useState('07:00')

  const [end, setEnd] =
    useState('07:30')

  const [excluded, setExcluded] =
    useState<string[]>([])

  const [amounts, setAmounts] =
    useState<Record<string, number>>({})

  const [conflicts, setConflicts] =
    useState<{
      key: string
      data: PlanningConflict[]
    } | null>(null)

  const [scheduleError, setScheduleError] =
    useState('')

  const [checking, setChecking] =
    useState(false)

  const scheduleRequest = useRef(0)

  // ================================================
  // REVIEW CONTEXT
  // ================================================

  const employeeKey =
    [...selectedEmployeeIds].sort().join(',')

  const context = JSON.stringify([

    companyId,

    jobId ?? null,

    serviceId,

    scheduledStart,

    durationMinutes,

    employeeKey

  ])

  const scheduleKey = JSON.stringify([

    companyId,

    jobId,

    scheduledStart,

    durationMinutes

  ])

  const validSchedule =

    Boolean(scheduledStart) &&

    Number.isFinite(Date.parse(scheduledStart)) &&

    Number.isInteger(durationMinutes) &&

    durationMinutes > 0

  const canPreview = Boolean(

    companyId &&

    serviceId &&

    validSchedule &&

    !demo

  )

  const current =

    preview?.key === context

      ? preview.data

      : null

  // ================================================
  // LOAD ACTUAL PREPARATION DATA
  // ================================================

  useEffect(() => {

    if (

      !companyId ||

      !serviceId ||

      !validSchedule ||

      demo

    ) return

    let active = true

    async function load() {

      setLoading(true)

      setPreviewError('')

      try {

        const { data, error } =
          await supabase.rpc(

            'job_preparation_061',

            {

              c: companyId,

              a: 'preview',

              p: {

                jobId: jobId ?? null,

                serviceId,

                scheduledStart,

                durationMinutes,

                employees: employeeKey

                  ? employeeKey.split(',')

                  : [],

                timezone

              }

            }

          )

        if (error) {

          throw new Error(error.message)

        }

        const result = data as Preview

        if (

          !result?.snapshot ||

          !Array.isArray(result.snapshot.jobs) ||

          !Array.isArray(result.snapshot.assets) ||

          !Array.isArray(result.snapshot.materials) ||

          !Array.isArray(result.locations) ||

          !Array.isArray(result.trips)

        ) {

          throw new Error(
            'Invalid job preparation response.'
          )

        }

        if (active) {

          setPreview({

            key: context,

            data: result

          })

        }

      } catch (err) {

        if (active) {

          setPreview(null)

          setPreviewError(

            err instanceof Error

              ? err.message

              : 'Unable to load job preparation.'

          )

        }

      } finally {

        if (active) setLoading(false)

      }

    }

    void load()

    return () => {

      active = false

    }

  }, [

    companyId,

    jobId,

    serviceId,

    scheduledStart,

    durationMinutes,

    employeeKey,

    context,

    validSchedule,

    demo,

    revision

  ])

  // ================================================
  // ASSIGNED CREW AND LEAD
  // ================================================

  const selectedEmployees = employees.filter(
    employee =>
      selectedEmployeeIds.includes(employee.id)
  )

  const lead =

    preparation.lead &&

    selectedEmployeeIds.includes(preparation.lead)

      ? preparation.lead

      : current?.savedLead &&

        selectedEmployeeIds.includes(current.savedLead)

        ? current.savedLead

        : selectedEmployeeIds.length === 1

          ? selectedEmployeeIds[0]

          : ''

  const responsibleEmployee =

    pickupEmployee || lead

  const selectedLocation =

    current?.locations.some(
      location => location.id === locationId
    )

      ? locationId

      : current?.locations.length === 1

        ? current.locations[0].id

        : ''

  const pickupAlreadyApproved =

    preparation.pickup?.context === context

  const stalePickup = Boolean(

    preparation.pickup &&

    preparation.pickup.context !== context

  )

  function clearPickup() {

    if (preparation.pickup) {

      onPreparationChange({

        lead: preparation.lead

      })

    }

  }

  function refreshPreparation() {

    clearPickup()

    setExcluded([])

    setAmounts({})

    setRevision(previous => previous + 1)

  }

  // ================================================
  // REUSE EXISTING DAILY PREPARATION CALCULATIONS
  // ================================================

  const plan = useMemo(() => {

    if (!current) return null

    return buildPlan(current.snapshot)

  }, [current])

  const plannedCrew = plan?.crews.find(

    crew => crew.jobs.some(

      entry =>
        entry.job.id === current?.draftId

    )

  )

  const appointment = plannedCrew?.jobs.find(

    entry =>
      entry.job.id === current?.draftId

  )

  // ================================================
  // SAME CREW / SAME LEAD DAILY PICKUP
  // ================================================

  const pickupPlan = useMemo(() => {

    if (!plan || !plannedCrew || !current) {

      return null

    }

    const groups = plan.crews.filter(crew => {

      const belongsToCurrentCrew =
        crew.id === plannedCrew.id

      const sameLead = Boolean(

        lead &&

        crew.jobs.length &&

        crew.jobs.every(entry =>

          entry.job.crew.some(employee =>

            employee.id === lead &&

            employee.role === 'lead'

          )

        )

      )

      return belongsToCurrentCrew || sameLead

    })

    return {

      ...plan,

      crews: groups.map(crew => ({

        ...crew,

        employees: [...crew.employees].sort(

          (first, second) =>

            Number(second.id === lead) -

            Number(first.id === lead)

        )

      }))

    }

  }, [plan, plannedCrew, current, lead])

  // ================================================
  // EXISTING PICKUP CHECKLIST BUILDER
  // ================================================

  const draft = useMemo(() => {

    if (

      !pickupPlan ||

      !current ||

      !selectedLocation

    ) return null

    return buildDraft(

      pickupPlan,

      current.snapshot.materials,

      selectedLocation,

      'all'

    )

  }, [pickupPlan, current, selectedLocation])

  const selectedLines =

    draft?.lines.filter(

      line => !excluded.includes(line.key)

    ) ?? []

  // ================================================
  // EXISTING TRIPS
  // ================================================

  const associatedTrips =

    current?.trips.filter(trip =>

      trip.jobs.includes(current.draftId) ||

      (

        trip.date === current.date &&

        trip.lead === responsibleEmployee

      ) ||

      trip.jobs.some(job =>

        draft?.jobs.includes(job)

      )

    ) ?? []

  const replaceableTrip =

    associatedTrips.length === 1 &&

    associatedTrips[0].status === 'scheduled' &&

    associatedTrips[0].lead === responsibleEmployee &&

    associatedTrips[0].date === current?.date &&

    associatedTrips[0].jobs.every(

      job => draft?.jobs.includes(job)

    )

      ? associatedTrips[0]

      : null

  const existingTripConflict =

    associatedTrips.length > 0 &&

    !replaceableTrip

  // ================================================
  // APPROVE PREPARATION IN THE JOB DRAFT
  // ================================================

  function approvePickup() {

    if (

      !current ||

      !draft ||

      !responsibleEmployee ||

      !selectedLocation ||

      !selectedLines.length ||

      !lead ||

      start >= end ||

      existingTripConflict

    ) return

    if (replaceableTrip && !window.confirm(

      'Replace the existing unstarted pickup with this updated checklist? No completed transactions will be changed.'

    )) return

    const lines: PickupLine[] = selectedLines.map(

      line => ({

        action: line.action,

        asset: line.asset ?? null,

        item: line.item,

        employee: line.employee,

        quantity:

          line.action === 'refill'

            ? amounts[line.key] ?? line.quantity

            : 1

      })

    )

    if (lines.some(line =>

      !Number.isFinite(line.quantity) ||

      line.quantity <= 0

    )) return

    onPreparationChange({

      lead,

      pickup: {

        context,

        date: current.date,

        serviceId,

        templateId: current.templateId,

        scheduledStart,

        durationMinutes,

        employees: [...selectedEmployeeIds],

        lead: responsibleEmployee,

        location: selectedLocation,

        start,

        end,

        jobs: draft.jobs,

        lines,

        replaceTrip: replaceableTrip?.id

      }

    })

  }

  // ================================================
  // MANAGEMENT CANCELS AN UNSTARTED PICKUP
  // ================================================

  async function cancelPickup(trip: Trip) {

    if (

      !companyId ||

      busy ||

      trip.status !== 'scheduled'

    ) return

    if (!window.confirm(

      `Cancel the entire scheduled pickup for ${trip.leadName}? This affects ${trip.jobs.length} appointment(s). Inventory will not be changed.`

    )) return

    setBusy(true)

    setPreviewError('')

    try {

      const { data, error } =
        await supabase.rpc(

          'supply_pickup_058',

          {

            c: companyId,

            a: 'cancel',

            p: {

              trip: trip.id,

              date: trip.date,

              timezone

            }

          }

        )

      if (error) {

        throw new Error(error.message)

      }

      if (data?.saved !== true) {

        throw new Error(
          'Cancellation could not be verified.'
        )

      }

      refreshPreparation()

    } catch (err) {

      setPreviewError(

        err instanceof Error

          ? err.message

          : 'Unable to cancel pickup.'

      )

    } finally {

      setBusy(false)

    }

  }

  // ================================================
  // EXISTING SCHEDULE CONFLICT FUNCTIONALITY
  // ================================================

  async function reviewSchedule() {

    if (!validSchedule || checking || disabled) return

    const request = ++scheduleRequest.current

    setChecking(true)

    setScheduleError('')

    try {

      const result = await getPlanningConflicts({

        companyId,

        jobId,

        scheduledStart,

        durationMinutes,

        demo

      })

      if (request !== scheduleRequest.current) return

      setConflicts({

        key: scheduleKey,

        data: result

      })

    } catch (err) {

      if (request !== scheduleRequest.current) return

      setScheduleError(

        err instanceof Error

          ? err.message

          : 'Unable to review the schedule.'

      )

    } finally {

      if (request === scheduleRequest.current) {

        setChecking(false)

      }

    }

  }

  const currentConflicts =

    conflicts?.key === scheduleKey

      ? conflicts.data

      : null

  const vesselConflicts =

    currentConflicts?.filter(

      conflict =>
        assetId && conflict.assetId === assetId

    ) ?? []

  const crewConflicts =

    currentConflicts?.filter(conflict =>

      conflict.employeeIds.some(id =>

        selectedEmployeeIds.includes(id)

      )

    ) ?? []

  const availableCandidates = employees.filter(

    employee =>

      !selectedEmployeeIds.includes(employee.id) &&

      Boolean(currentConflicts) &&

      !currentConflicts?.some(conflict =>

        conflict.employeeIds.includes(employee.id)

      )

  )

  // ================================================
  // PAGE
  // ================================================

  return (

    <aside className="min-w-0 space-y-4">

      {/* JOB PLANNING HEADER */}

      <section className={panel}>

        <h2 className="text-lg font-bold">

          Job Planning

        </h2>

        <p className={muted}>

          Review your crew, service requirements
          and storage preparation before saving.

        </p>

      </section>

      {/* CREW LEAD */}

      <section className={panel}>

        <h3 className="flex items-center gap-2 font-semibold">

          <Users
            size={20}
            className="text-brand-secondary"
          />

          Crew Lead

        </h3>

        {!selectedEmployees.length ? (

          <p className={muted}>

            Assign employees to this job first.

          </p>

        ) : (

          <>

            <select
              aria-label="Crew lead"
              className={field}
              value={lead}
              disabled={disabled}
              onChange={event => {

                onPreparationChange({

                  lead: event.target.value || null

                })

                setPickupEmployee('')

                setExcluded([])

                setAmounts({})

              }}
            >

              <option value="">

                Select crew lead

              </option>

              {selectedEmployees.map(employee => (

                <option
                  key={employee.id}
                  value={employee.id}
                >

                  #{employee.employeeNumber}
                  {' '}
                  {employee.name}

                </option>

              ))}

            </select>

            {selectedEmployees.length > 1 &&
              !lead && (

                <p className="text-sm text-amber-700">

                  A crew lead is required when multiple
                  employees are assigned.

                </p>

              )}

            {lead && (

              <p className="flex items-center gap-2 text-sm text-emerald-700">

                <CheckCircle2 size={17} />

                Crew lead selected

              </p>

            )}

          </>

        )}

      </section>

      {/* EXISTING SCHEDULE REVIEW */}

      <section className={panel}>

        <h3 className="flex items-center gap-2 font-semibold">

          <CalendarDays
            size={20}
            className="text-brand-secondary"
          />

          Schedule Review

        </h3>

        <button
          type="button"
          className={button}
          disabled={
            disabled ||
            !validSchedule ||
            checking
          }
          onClick={() => void reviewSchedule()}
        >

          <RefreshCw
            size={17}
            className={checking ? 'animate-spin' : ''}
          />

          {checking
            ? 'Checking Schedule...'
            : 'Review Schedule'}

        </button>

        {scheduleError && (

          <p className="text-sm text-red-700">

            {scheduleError}

          </p>

        )}

        {currentConflicts && (

          <>

            {!vesselConflicts.length &&
              !crewConflicts.length ? (

                <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700">

                  No recorded appointment overlap.

                </p>

              ) : (

                <div className="space-y-2">

                  <p className="flex items-center gap-2 text-sm font-semibold text-amber-700">

                    <AlertTriangle size={17} />

                    Scheduling conflicts found

                  </p>

                  {Array.from(new Map(

                    [...vesselConflicts, ...crewConflicts]

                      .map(conflict => [

                        conflict.jobId,

                        conflict

                      ] as const)

                  ).values()).map(conflict => (

                    <ConflictCard
                      key={conflict.jobId}
                      conflict={conflict}
                    />

                  ))}

                </div>

              )}

            {availableCandidates.length > 0 && (

              <details className="border-t border-app-border pt-3">

                <summary className="cursor-pointer text-sm font-semibold">

                  Available crew alternatives

                </summary>

                <div className="mt-3 space-y-2">

                  {availableCandidates.map(employee => (

                    <div
                      key={employee.id}
                      className="flex items-center justify-between gap-2"
                    >

                      <span className="text-sm">

                        #{employee.employeeNumber}
                        {' '}
                        {employee.name}

                      </span>

                      <button
                        type="button"
                        className={button}
                        disabled={disabled}
                        onClick={() =>

                          onAddEmployee(employee.id)

                        }
                      >

                        <Plus size={15} />

                        Add

                      </button>

                    </div>

                  ))}

                </div>

              </details>

            )}

            <p className="text-xs text-app-muted">

              Checks recorded appointments, not confirmed
              availability or travel time.

            </p>

          </>

        )}

      </section>

      {/* REAL EQUIPMENT AND MATERIAL REQUIREMENTS */}

      <section className={panel}>

        <div className="flex items-center justify-between gap-2">

          <h3 className="flex items-center gap-2 font-semibold">

            <Wrench
              size={20}
              className="text-brand-secondary"
            />

            Equipment & Materials

          </h3>

          <button
            type="button"
            aria-label="Refresh preparation"
            className={button}
            disabled={
              disabled ||
              loading ||
              !canPreview
            }
            onClick={refreshPreparation}
          >

            <RefreshCw
              size={16}
              className={loading ? 'animate-spin' : ''}
            />

          </button>

        </div>

        {!canPreview && (

          <p className={muted}>

            Select a service and appointment time to
            calculate preparation requirements.

          </p>

        )}

        {previewError && (

          <p
            role="alert"
            className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
          >

            {previewError}

          </p>

        )}

        {loading && !current && (

          <div className="flex items-center gap-2 text-sm text-app-muted">

            <LoaderCircle
              size={18}
              className="animate-spin"
            />

            Checking service requirements...

          </div>

        )}

        {appointment && (

          <>

            {!appointment.job.configured && (

              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

                No published service workflow is assigned.

                Review Services & Pricing.

              </p>

            )}

            {appointment.job.configured &&
              appointment.lines.length === 0 && (

                <p className={muted}>

                  No equipment or materials configured
                  for this service.

                </p>

              )}

            {appointment.lines.map(line => (

              <article
                key={line.id}
                className="space-y-2 rounded-lg bg-app-background p-3"
              >

                <div className="flex flex-wrap items-center justify-between gap-2">

                  <strong className="text-sm">

                    {line.name}

                  </strong>

                  <span className={

                    'text-xs font-semibold ' +

                    (

                      line.review || line.missing > 0

                        ? 'text-red-700'

                        : line.pickup > 0

                          ? 'text-amber-700'

                          : 'text-emerald-700'

                    )

                  }>

                    {line.review

                      ? 'Review'

                      : line.optional

                        ? 'Optional'

                        : line.missing > 0

                          ? 'Shortage'

                          : line.pickup > 0

                            ? 'Pickup required'

                            : 'Covered'}

                  </span>

                </div>

                <p className={muted}>

                  {quantity(line.required)}
                  {' '}
                  {line.unit}
                  {' required'}

                </p>

                {!line.review && (

                  <div className="grid grid-cols-3 gap-2 text-sm">

                    <div>

                      <p className="text-xs text-app-muted">

                        Crew held

                      </p>

                      <strong>

                        {quantity(line.held)}

                      </strong>

                    </div>

                    <div>

                      <p className="text-xs text-app-muted">

                        Collect

                      </p>

                      <strong>

                        {quantity(line.pickup)}

                      </strong>

                    </div>

                    <div>

                      <p className="text-xs text-app-muted">

                        Missing

                      </p>

                      <strong>

                        {quantity(line.missing)}

                      </strong>

                    </div>

                  </div>

                )}

                {line.review && (

                  <p className="text-xs text-amber-800">

                    {line.review}

                  </p>

                )}

                {line.assets.map(asset => (

                  <p
                    key={asset.id}
                    className="text-xs text-app-muted"
                  >

                    {asset.name}
                    {' · '}
                    {asset.code}
                    {' · '}
                    {asset.employeeName ||
                      asset.locationName ||
                      'Location unknown'}

                  </p>

                ))}

              </article>

            ))}

            {appointment.unused.length > 0 && (

              <details className="rounded-lg border border-app-border p-3">

                <summary className="cursor-pointer text-sm font-semibold">

                  Not required for this job

                </summary>

                <div className="mt-2 space-y-1">

                  {appointment.unused.map((name, index) => (

                    <p
                      key={`${name}-${index}`}
                      className={muted}
                    >

                      {name}

                    </p>

                  ))}

                </div>

                <p className="mt-2 text-xs text-app-muted">

                  These items may still be needed
                  for another appointment today.

                </p>

              </details>

            )}

          </>

        )}

      </section>

      {/* STORAGE VISIT */}

      {current && selectedEmployees.length > 0 && (

        <section className={panel}>

          <h3 className="flex items-center gap-2 font-semibold">

            <Package
              size={20}
              className="text-brand-secondary"
            />

            Storage Preparation

          </h3>

          {associatedTrips.map(trip => (

            <div
              key={trip.id}
              className="space-y-2 rounded-lg border border-app-border p-3"
            >

              <p className="text-sm font-semibold">

                {trip.leadName}
                {' · '}
                {trip.locationName}

              </p>

              <p className={muted}>

                {trip.date}
                {' · '}
                {time(trip.start)}
                {' – '}
                {time(trip.end)}

              </p>

              <p className="text-xs capitalize text-app-muted">

                {trip.status.replace(/_/g, ' ')}
                {' · '}
                {trip.jobs.length} appointment(s)

              </p>

              {trip.status === 'scheduled' && (

                <button
                  type="button"
                  className={button}
                  disabled={disabled || busy}
                  onClick={() => void cancelPickup(trip)}
                >

                  Cancel Existing Pickup

                </button>

              )}

            </div>

          ))}

          <label className="block text-sm font-semibold">

            Pickup Employee

            <select
              className={field}
              value={responsibleEmployee}
              disabled={disabled || busy}
              onChange={event => {

                clearPickup()

                setPickupEmployee(event.target.value)

              }}
            >

              <option value="">

                Select responsible employee

              </option>

              {employees.map(employee => (

                <option
                  key={employee.id}
                  value={employee.id}
                >

                  #{employee.employeeNumber}
                  {' '}
                  {employee.name}

                  {employee.id === lead
                    ? ' (Crew lead)'
                    : ''}

                </option>

              ))}

            </select>

          </label>

          <label className="block text-sm font-semibold">

            Storage Location

            <select
              className={field}
              value={selectedLocation}
              disabled={disabled || busy}
              onChange={event => {

                clearPickup()

                setLocationId(event.target.value)

                setExcluded([])

                setAmounts({})

              }}
            >

              <option value="">

                Select location

              </option>

              {current.locations.map(location => (

                <option
                  key={location.id}
                  value={location.id}
                >

                  {location.name}

                </option>

              ))}

            </select>

          </label>

          <div className="grid grid-cols-2 gap-3">

            <label className="block text-sm font-semibold">

              Start

              <input
                type="time"
                className={field}
                value={start}
                disabled={disabled || busy}
                onChange={event => {

                  clearPickup()

                  setStart(event.target.value)

                }}
              />

            </label>

            <label className="block text-sm font-semibold">

              End

              <input
                type="time"
                className={field}
                value={end}
                disabled={disabled || busy}
                onChange={event => {

                  clearPickup()

                  setEnd(event.target.value)

                }}
              />

            </label>

          </div>

          {draft && (

            <>

              <p className={muted}>

                Preparation covers {draft.jobs.length}
                {' '}
                appointment(s) for the selected crew or lead.

              </p>

              {!draft.lines.length && (

                <p className="rounded-lg bg-app-background p-3 text-sm">

                  No pickup tasks identified at
                  this location.

                </p>

              )}

              {draft.lines.map(line => {

                const checked =
                  !excluded.includes(line.key)

                return (

                  <div
                    key={line.key}
                    className="space-y-2 rounded-lg border border-app-border p-3"
                  >

                    <label className="flex cursor-pointer items-start gap-3">

                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={disabled || busy}
                        className="mt-1 h-5 w-5 shrink-0 accent-[#087C8C]"
                        onChange={event => {

                          clearPickup()

                          setExcluded(previous =>

                            event.target.checked

                              ? previous.filter(
                                  key => key !== line.key
                                )

                              : [...previous, line.key]

                          )

                        }}
                      />

                      <span>

                        <strong className="block text-sm">

                          {line.name}

                        </strong>

                        <span className="text-xs text-app-muted">

                          {describeAction(line.action)}

                          {' · '}

                          {employees.find(

                            employee =>
                              employee.id === line.employee

                          )?.name || 'Crew member'}

                        </span>

                      </span>

                    </label>

                    {line.action === 'refill' && checked && (

                      <label className="block text-xs font-semibold">

                        Quantity ({line.unit})

                        <input
                          type="number"
                          min={0.001}
                          max={line.maximum}
                          step={0.001}
                          className={field}
                          value={
                            amounts[line.key] ??
                            line.quantity
                          }
                          disabled={disabled || busy}
                          onChange={event => {

                            clearPickup()

                            setAmounts(previous => ({

                              ...previous,

                              [line.key]: Number(
                                event.target.value
                              )

                            }))

                          }}
                        />

                      </label>

                    )}

                  </div>

                )

              })}

              {draft.warnings.map((warning, index) => (

                <p
                  key={index}
                  className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800"
                >

                  {warning}

                </p>

              ))}

            </>

          )}

          {existingTripConflict && (

            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

              An existing pickup overlaps this preparation.

              Review it before approving another trip.

            </p>

          )}

          {stalePickup && (

            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">

              The appointment changed after preparation
              was approved. Review the revised checklist.

            </p>

          )}

          {pickupAlreadyApproved ? (

            <div className="space-y-3 rounded-lg bg-emerald-50 p-4">

              <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800">

                <CheckCircle2 size={19} />

                Preparation Approved

              </p>

              <p className="text-sm text-emerald-800">

                {preparation.pickup?.lines.length}
                {' '}
                tasks will be saved with this appointment.

              </p>

              <button
                type="button"
                className={button}
                disabled={disabled}
                onClick={clearPickup}
              >

                Remove Planned Pickup

              </button>

            </div>

          ) : (

            <>

              <button
                type="button"
                className={primary}
                disabled={

                  disabled ||

                  busy ||

                  loading ||

                  !lead ||

                  !responsibleEmployee ||

                  !selectedLocation ||

                  !selectedLines.length ||

                  start >= end ||

                  existingTripConflict ||

                  selectedLines.some(line =>

                    line.action === 'refill' &&

                    (

                      (amounts[line.key] ?? line.quantity) <= 0 ||

                      (amounts[line.key] ?? line.quantity) >
                        line.maximum

                    )

                  )

                }
                onClick={approvePickup}
              >

                <Clock size={18} />

                {replaceableTrip

                  ? 'Approve Updated Pickup'

                  : 'Include Pickup in Job'}

              </button>

              <p className="text-xs text-app-muted">

                The storage visit and checklist are saved
                when you save the appointment.

              </p>

            </>

          )}

        </section>

      )}

    </aside>

  )

}