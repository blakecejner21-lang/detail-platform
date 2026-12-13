
import { useRef, useState } from 'react'

import {
  Sparkles,
  CalendarDays,
  CloudSun,
  MapPin,
  Award,
  Users,
  Wrench,
  Clock,
  Target,
  AlertTriangle,
  CircleCheck,
  LoaderCircle,
  Search,
  Plus,
  Ship,
  Wallet
} from 'lucide-react'

import { companyConfig } from '../../config/company'

import {
  getPlanningConflicts
} from '../../services/jobPlanningService'

import type {
  PlanningConflict
} from '../../services/jobPlanningService'

import type {
  EmployeeOption
} from '../../services/jobManagementService'

type JobPlanningPanelProps = {
  companyId?: string
  jobId?: string
  assetId: string
  scheduledStart: string
  durationMinutes: number
  employees: EmployeeOption[]
  selectedEmployeeIds: string[]
  onAddEmployee: (employeeId: string) => void
  demo?: boolean
  disabled?: boolean
}

type ReviewState =
  | {
      key: string
      status: 'loading'
    }
  | {
      key: string
      status: 'error'
      message: string
    }
  | {
      key: string
      status: 'ready'
      conflicts: PlanningConflict[]
      checkedAt: string
    }

const futureModules = [
  {
    title: 'Weather',
    description: 'Hourly forecasts and service-specific weather risks.',
    icon: CloudSun
  },
  {
    title: 'Geographic Efficiency',
    description: 'Detailer starting areas, previous jobs and travel time.',
    icon: MapPin
  },
  {
    title: 'Employee Qualifications',
    description: 'Required certifications and service-specific skills.',
    icon: Award
  },
  {
    title: 'Crew Compatibility',
    description: 'Historical quality, teamwork and labor efficiency.',
    icon: Users
  },
  {
    title: 'Equipment Readiness',
    description: 'Required tools, possession and serviceable condition.',
    icon: Wrench
  },
  {
    title: 'Estimated Duration',
    description: 'Historical service times, vessel size and crew size.',
    icon: Clock
  },
  {
    title: 'Customer Flexibility',
    description: 'Requested time windows, deadlines and subscriptions.',
    icon: Target
  },
  {
    title: 'Estimated Profitability',
    description: 'Expected labor, mileage and material costs.',
    icon: Wallet
  }
]

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-US', {
    timeZone: companyConfig.settings.timezone,
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  })
}

function ConflictCard({
  conflict
}: {
  conflict: PlanningConflict
}) {
  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">

      <p className="text-xs font-semibold text-amber-900">
        JOB #{conflict.jobNumber} · {conflict.assetName}
      </p>

      <p className="mt-1 text-xs text-amber-800">
        {conflict.serviceName}
      </p>

      <p className="mt-2 text-xs text-amber-800">
        {formatDate(conflict.scheduledStart)}
        {' – '}
        {conflict.scheduledEnd
          ? formatDate(conflict.scheduledEnd)
          : 'End time unknown'}
      </p>

    </div>
  )
}

export default function JobPlanningPanel({
  companyId,
  jobId,
  assetId,
  scheduledStart,
  durationMinutes,
  employees,
  selectedEmployeeIds,
  onAddEmployee,
  demo = false,
  disabled = false
}: JobPlanningPanelProps) {

  const [review, setReview] =
    useState<ReviewState | null>(null)

  const requestId = useRef(0)

  const reviewKey = JSON.stringify([
    demo,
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

  const currentReview =
    review?.key === reviewKey ? review : null

  const loading =
    currentReview?.status === 'loading'

  const results =
    currentReview?.status === 'ready'
      ? currentReview
      : null

  const conflicts = results?.conflicts ?? []

  const employeeResults = employees.map(employee => ({
    employee,
    selected: selectedEmployeeIds.includes(employee.id),
    conflicts: conflicts.filter(conflict =>
      conflict.employeeIds.includes(employee.id)
    )
  }))

  const selectedConflicts = employeeResults.filter(
    result => result.selected && result.conflicts.length > 0
  )

  const vesselConflicts = conflicts.filter(
    conflict => assetId && conflict.assetId === assetId
  )

  const alternatives = employeeResults.filter(
    result => !result.selected && result.conflicts.length === 0
  )

  const hasWarnings =
    selectedConflicts.length > 0 ||
    vesselConflicts.length > 0

  async function reviewSchedule() {

    if (!validSchedule || loading || disabled) return

    const id = ++requestId.current

    setReview({
      key: reviewKey,
      status: 'loading'
    })

    try {

      const data = await getPlanningConflicts({
        companyId,
        jobId,
        scheduledStart,
        durationMinutes,
        demo
      })

      if (id !== requestId.current) return

      setReview({
        key: reviewKey,
        status: 'ready',
        conflicts: data,
        checkedAt: new Date().toISOString()
      })

    } catch (error) {

      if (id !== requestId.current) return

      setReview({
        key: reviewKey,
        status: 'error',
        message: error instanceof Error
          ? error.message
          : 'Unable to review scheduling conflicts.'
      })
    }
  }

  return (
    <aside className="space-y-4">

      {/* Planning Header */}

      <section className="overflow-hidden rounded-xl border border-app-border bg-white">

        <div className="bg-brand-primary p-5 text-white">

          <div className="flex items-center gap-2">
            <Sparkles size={22} />

            <h2 className="text-lg font-semibold">
              Job Planning
            </h2>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-white/75">
            Review scheduling conditions and crew assignments
            before confirming this appointment.
          </p>

        </div>

        <div className="space-y-4 p-5">

          <div className="flex items-center gap-2">

            <CalendarDays
              size={20}
              className="text-brand-secondary"
            />

            <h3 className="font-semibold text-app-text">
              Schedule Review
            </h3>

          </div>

          <p className="text-sm text-app-muted">
            {demo
              ? 'Uses demonstration appointments only.'
              : 'Checks existing company appointments and crew assignments.'}
          </p>

          <button
            type="button"
            onClick={reviewSchedule}
            disabled={!validSchedule || loading || disabled}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-secondary px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-primary disabled:cursor-not-allowed disabled:opacity-50"
          >

            {loading
              ? <LoaderCircle size={17} className="animate-spin" />
              : <Search size={17} />}

            {loading
              ? 'Checking Schedule...'
              : results
                ? 'Refresh Schedule Review'
                : 'Review Schedule'}

          </button>

          {!validSchedule && (
            <p className="text-xs text-app-muted">
              Enter an appointment date, start time and duration first.
            </p>
          )}

          {validSchedule && !currentReview && (
            <p className="text-xs text-app-muted">
              Run a review to check this appointment.
              Changing its time or duration requires a new review.
            </p>
          )}

          {currentReview?.status === 'error' && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {currentReview.message}
            </div>
          )}

          {results && (

            <div
              className={`rounded-lg border p-3 ${
                hasWarnings
                  ? 'border-amber-200 bg-amber-50'
                  : 'border-green-200 bg-green-50'
              }`}
            >

              <div
                className={`flex items-center gap-2 text-sm font-semibold ${
                  hasWarnings
                    ? 'text-amber-800'
                    : 'text-green-800'
                }`}
              >

                {hasWarnings
                  ? <AlertTriangle size={18} />
                  : <CircleCheck size={18} />}

                {hasWarnings
                  ? 'Scheduling conflicts found'
                  : 'No recorded overlap found'}

              </div>

              <p className="mt-2 text-xs leading-relaxed text-app-muted">
                This checks recorded appointment windows.
                It does not confirm availability, travel time,
                qualifications or equipment readiness.
              </p>

              <p className="mt-2 text-xs text-app-muted">
                Last checked: {formatDate(results.checkedAt)}
              </p>

            </div>
          )}

        </div>

      </section>

      {/* Selected Vessel Conflicts */}

      {results && vesselConflicts.length > 0 && (

        <section className="space-y-3 rounded-xl border border-amber-200 bg-white p-5">

          <h3 className="flex items-center gap-2 font-semibold text-amber-800">
            <Ship size={19} />
            Vessel Scheduling Conflict
          </h3>

          <p className="text-xs text-app-muted">
            This vessel has another appointment during the requested window,
            or an appointment with an unknown end time.
          </p>

          {vesselConflicts.map(conflict => (
            <ConflictCard
              key={conflict.jobId}
              conflict={conflict}
            />
          ))}

        </section>

      )}

      {/* Crew Review */}

      {results && (

        <section className="space-y-4 rounded-xl border border-app-border bg-white p-5">

          <h3 className="flex items-center gap-2 font-semibold text-app-text">

            <Users
              size={20}
              className="text-brand-secondary"
            />

            Crew Availability Review

          </h3>

          {selectedEmployeeIds.length === 0 && (
            <p className="text-sm text-app-muted">
              No crew members selected yet.
            </p>
          )}

          {employeeResults
            .filter(result => result.selected)
            .map(result => (

              <div
                key={result.employee.id}
                className="space-y-2 rounded-lg border border-app-border p-3"
              >

                <p className="text-sm font-semibold text-app-text">
                  #{result.employee.employeeNumber}{' '}
                  {result.employee.name}
                </p>

                {result.conflicts.length === 0 ? (

                  <p className="flex items-center gap-1.5 text-xs font-medium text-green-700">
                    <CircleCheck size={15} />
                    No recorded overlap
                  </p>

                ) : (

                  <>

                    <p className="flex items-center gap-1.5 text-xs font-medium text-amber-700">
                      <AlertTriangle size={15} />
                      Possible scheduling conflict
                    </p>

                    {result.conflicts.map(conflict => (
                      <ConflictCard
                        key={conflict.jobId}
                        conflict={conflict}
                      />
                    ))}

                  </>

                )}

              </div>

            ))}

          {/* Alternative Candidates */}

          <div className="border-t border-app-border pt-4">

            <h4 className="text-sm font-semibold text-app-text">
              Alternative Crew Candidates
            </h4>

            <p className="mt-1 text-xs text-app-muted">
              Active employees without a recorded appointment overlap.
              Skills and suitability have not yet been evaluated.
            </p>

            <div className="mt-3 space-y-2">

              {alternatives.length === 0 && (
                <p className="text-xs text-app-muted">
                  No additional candidates found.
                </p>
              )}

              {alternatives.map(result => (

                <div
                  key={result.employee.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-app-border p-3"
                >

                  <div>

                    <p className="text-sm font-medium text-app-text">
                      {result.employee.name}
                    </p>

                    <p className="mt-1 text-xs text-app-muted">
                      #{result.employee.employeeNumber}
                    </p>

                  </div>

                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onAddEmployee(result.employee.id)
                    }
                    className="inline-flex shrink-0 items-center gap-1 rounded-md bg-app-background px-3 py-2 text-xs font-semibold text-brand-secondary hover:bg-blue-50 disabled:opacity-50"
                  >
                    <Plus size={14} />
                    Add
                  </button>

                </div>

              ))}

            </div>

          </div>

        </section>

      )}

      {/* Future Intelligence Modules */}

      <section className="rounded-xl border border-app-border bg-white p-5">

        <h3 className="flex items-center gap-2 font-semibold text-app-text">

          <Sparkles
            size={19}
            className="text-brand-secondary"
          />

          Additional Intelligence

        </h3>

        <div className="mt-4 divide-y divide-app-border">

          {futureModules.map(module => (

            <div
              key={module.title}
              className="flex items-start gap-3 py-4 first:pt-0 last:pb-0"
            >

              <div className="rounded-lg bg-app-background p-2">

                <module.icon
                  size={19}
                  className="text-brand-secondary"
                />

              </div>

              <div className="min-w-0">

                <h4 className="text-sm font-semibold text-app-text">
                  {module.title}
                </h4>

                <p className="mt-1 text-xs leading-relaxed text-app-muted">
                  {module.description}
                </p>

                <span className="mt-2 inline-block rounded-md bg-app-background px-2 py-1 text-[11px] text-app-muted">
                  Awaiting data integration
                </span>

              </div>

            </div>

          ))}

        </div>

      </section>

      {/* Management Control */}

      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">

        <p className="text-xs font-semibold text-blue-900">
          Management Approval Required
        </p>

        <p className="mt-2 text-xs leading-relaxed text-blue-800">
          Planning suggestions do not automatically change
          appointments or crew assignments. Adding a detailer
          updates the form only. Management must review
          and save the appointment.
        </p>

      </div>

    </aside>
  )
}
