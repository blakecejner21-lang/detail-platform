import { useRef, useState } from 'react'

import {
  Navigation,
  MapPin,
  Play,
  Pause,
  CheckCircle2,
  ClipboardCheck,
  LoaderCircle,
  AlertCircle,
  RefreshCw
} from 'lucide-react'

import { supabase } from '../../lib/supabase'
import JobStatus from '../ui/JobStatus'

import type {
  EmployeeJob
} from '../../services/employeePortalService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  job: EmployeeJob
  demo?: boolean
  onUpdated: () => void
}

type JobAction = {
  status: string
  label: string
  description: string
}

// ==========================================
// STYLING
// ==========================================

const primary =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-4 text-sm font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl border border-app-border bg-white px-4 py-4 text-sm font-semibold text-app-text hover:bg-app-background disabled:cursor-not-allowed disabled:opacity-50'

// ==========================================
// WORKFLOW RULES
// ==========================================

function getActions(status: string): JobAction[] {

  switch (status) {

    case 'scheduled':
    case 'assigned':
    case 'dispatched':

      return [
        {
          status: 'en_route',
          label: 'Begin Travel',
          description:
            'Let management know you are traveling to the appointment.'
        }
      ]

    case 'en_route':

      return [
        {
          status: 'arrived',
          label: 'Confirm Arrival',
          description:
            'Confirm that you have safely arrived at the service location.'
        }
      ]

    case 'arrived':

      return [
        {
          status: 'in_progress',
          label: 'Begin Service',
          description:
            'Record the start of the overall service appointment.'
        }
      ]

    case 'in_progress':

      return [
        {
          status: 'quality_control',
          label: 'Submit for Quality Control',
          description:
            'Confirm that service work is finished and ready for management review.'
        },
        {
          status: 'paused',
          label: 'Pause Service',
          description:
            'Record a temporary interruption to the service.'
        }
      ]

    case 'paused':

      return [
        {
          status: 'in_progress',
          label: 'Resume Service',
          description:
            'Continue working on this appointment.'
        }
      ]

    default:

      return []

  }

}

// ==========================================
// ACTION ICONS
// ==========================================

function ActionIcon({
  status
}: {
  status: string
}) {

  switch (status) {

    case 'en_route':
      return <Navigation size={21} />

    case 'arrived':
      return <MapPin size={21} />

    case 'in_progress':
      return <Play size={21} />

    case 'paused':
      return <Pause size={21} />

    case 'quality_control':
      return <ClipboardCheck size={21} />

    default:
      return <CheckCircle2 size={21} />

  }

}

// ==========================================
// EMPLOYEE JOB WORKFLOW
// ==========================================

export default function EmployeeJobWorkflow({
  companyId,
  job,
  demo = false,
  onUpdated
}: Props) {

  const [pendingAction, setPendingAction] =
    useState<string | null>(null)

  const [confirming, setConfirming] =
    useState<JobAction | null>(null)

  const [error, setError] =
    useState('')

  const submissionLock = useRef(false)

  const actions = getActions(job.status)

  const saving = pendingAction !== null

  // ========================================
  // APPOINTMENT DIRECTIONS
  // ========================================

  const details = job.locationDetails ?? {}

  const address = [
    details.addressLine1,
    details.addressLine2,
    details.city,
    details.state,
    details.postalCode,
    details.country
  ].filter(Boolean).join(', ')

  const destination = (
    details.addressLine1?.trim()
      ? address
      : job.location || ''
  ).trim()

  const directionsUrl =
    destination
      ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving&dir_action=navigate`
      : null

  const showDirections = [
    'scheduled',
    'assigned',
    'dispatched',
    'en_route'
  ].includes(job.status)

  // ========================================
  // SUBMIT STATUS CHANGE
  // ========================================

  async function updateStatus(action: JobAction) {

    if (
      demo ||
      !companyId ||
      submissionLock.current ||
      error
    ) return

    submissionLock.current = true

    setPendingAction(action.status)
    setConfirming(null)
    setError('')

    try {

      const { data, error: requestError } =
        await supabase.rpc(
          'update_employee_job_status',
          {
            p_company_id: companyId,
            p_job_id: job.id,
            p_expected_status: job.status,
            p_new_status: action.status
          }
        )

      if (requestError) {

        throw new Error(requestError.message)

      }

      if (
        !data ||
        data.jobId !== job.id ||
        data.status !== action.status
      ) {

        throw new Error(
          'Unable to verify the job status update.'
        )

      }

      onUpdated()

    } catch (err) {

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update the job status.'
      )

      submissionLock.current = false

      setPendingAction(null)

    }

  }

  function requestAction(action: JobAction) {

    if (saving || error || demo) return

    if (action.status === 'quality_control') {

      setConfirming(action)

      return

    }

    void updateStatus(action)

  }

  // ========================================
  // RENDER
  // ========================================

  return (

    <section className="space-y-5 rounded-xl border border-app-border bg-white p-5">

      {/* WORKFLOW HEADER */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <h2 className="text-lg font-semibold text-app-text">

          Job Workflow

        </h2>

        <JobStatus status={job.status} />

      </div>

      {/* DEMONSTRATION NOTICE */}

      {demo && (

        <div className="rounded-lg bg-blue-50 p-4 text-sm text-blue-800">

          Preview only. Job status changes are disabled
          in demonstration mode.

        </div>

      )}

      {/* UPDATE ERROR */}

      {error && (

        <div
          role="alert"
          className="space-y-3 rounded-lg border border-red-200 bg-red-50 p-4"
        >

          <div className="flex items-start gap-2 text-sm text-red-700">

            <AlertCircle
              size={20}
              className="shrink-0"
            />

            {error}

          </div>

          <p className="text-xs text-red-700">

            Refresh the appointment before attempting
            another status change.

          </p>

          <button
            type="button"
            onClick={onUpdated}
            className={secondary}
          >

            <RefreshCw size={18} />

            Refresh Appointment

          </button>

        </div>

      )}

      {/* PENDING UPDATE */}

      {saving && (

        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-800"
        >

          <LoaderCircle
            size={21}
            className="animate-spin"
          />

          Updating appointment...

        </div>

      )}

      {/* WORKFLOW ACTIONS */}

      {actions.length > 0 && !confirming && (

        <div className="space-y-4">

          {actions.map(action => (

            <div
              key={action.status}
              className="space-y-2"
            >

              <button
                type="button"
                disabled={
                  demo ||
                  !companyId ||
                  saving ||
                  Boolean(error)
                }
                onClick={() => requestAction(action)}
                className={
                  action.status === 'paused'
                    ? secondary
                    : primary
                }
              >

                {pendingAction === action.status

                  ? <LoaderCircle
                      size={21}
                      className="animate-spin"
                    />

                  : <ActionIcon
                      status={action.status}
                    />}

                {action.label}

              </button>

              <p className="px-1 text-xs leading-relaxed text-app-muted">

                {action.description}

              </p>

            </div>

          ))}

        </div>

      )}

      {/* GET DIRECTIONS */}

      {showDirections && !demo && (

        <div className="space-y-3">

          {directionsUrl ? (

            <>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-brand-secondary bg-white px-4 py-4 text-sm font-semibold text-brand-secondary transition hover:bg-blue-50"
              >

                <Navigation size={21} />

                Get Directions

              </a>

              <div className="flex items-start gap-2 rounded-lg bg-app-background p-3">

                <MapPin
                  size={18}
                  className="mt-0.5 shrink-0 text-brand-secondary"
                />

                <div className="min-w-0">

                  <p className="text-xs font-semibold text-app-text">

                    {details.temporaryLocation
                      ? 'Temporary Service Location'
                      : 'Service Destination'}

                  </p>

                  <p className="mt-1 break-words text-xs leading-relaxed text-app-muted">

                    {destination}

                  </p>

                </div>

              </div>

              <p className="px-1 text-xs text-app-muted">

                Opens Google Maps for driving directions.
                Verify the destination before departure.

              </p>

            </>

          ) : (

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">

              <AlertCircle
                size={18}
                className="shrink-0"
              />

              No service address is available.
              Contact management before traveling.

            </div>

          )}

        </div>

      )}

      {/* CONFIRM QUALITY CONTROL SUBMISSION */}

      {confirming && (

        <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-4">

          <p className="font-semibold text-amber-900">

            Submit this service for review?

          </p>

          <p className="text-sm leading-relaxed text-amber-800">

            Confirm that the service work is finished.
            Management will review the appointment
            before it is officially completed.

          </p>

          <button
            type="button"
            disabled={saving}
            onClick={() => void updateStatus(confirming)}
            className={primary}
          >

            <ClipboardCheck size={20} />

            Confirm Submission

          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => setConfirming(null)}
            className={secondary}
          >

            Continue Working

          </button>

        </div>

      )}

      {/* QUALITY CONTROL STATUS */}

      {job.status === 'quality_control' && (

        <div className="space-y-2 rounded-lg bg-blue-50 p-4">

          <p className="flex items-center gap-2 font-semibold text-blue-900">

            <ClipboardCheck size={21} />

            Awaiting Management Review

          </p>

          <p className="text-sm text-blue-800">

            Service work has been submitted.
            Management approval is required to close the appointment.

          </p>

        </div>

      )}

      {/* COMPLETED JOB */}

      {job.status === 'completed' && (

        <div className="flex items-center gap-3 rounded-lg bg-green-50 p-4 text-sm font-medium text-green-800">

          <CheckCircle2 size={22} />

          This appointment has been completed.

        </div>

      )}

      {/* CANCELLED JOB */}

      {job.status === 'cancelled' && (

        <p className="rounded-lg bg-app-background p-4 text-sm text-app-muted">

          This appointment has been cancelled.

        </p>

      )}

      {!actions.length &&
        ![
          'quality_control',
          'completed',
          'cancelled'
        ].includes(job.status) && (

          <p className="text-sm text-app-muted">

            No employee actions are available for this status.

          </p>

        )}

      <p className="text-xs leading-relaxed text-app-muted">

        Status changes are recorded in the company appointment
        history. These controls do not replace individual employee
        timekeeping.

      </p>

    </section>

  )

}