import { useRef, useState } from 'react'

import {
  ClipboardCheck,
  CheckCircle2,
  RotateCcw,
  AlertCircle,
  LoaderCircle
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

// ==========================================
// TYPES
// ==========================================

type Props = {

  companyId: string

  jobId: string

  status: string

  onUpdated: () => void

}

type Decision =
  | 'approve'
  | 'rework'

// ==========================================
// STYLING
// ==========================================

const primary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-brand-primary px-5 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

const secondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-app-border bg-white px-5 py-3 text-sm font-medium text-app-text disabled:cursor-not-allowed disabled:opacity-50'

// ==========================================
// QUALITY CONTROL PANEL
// ==========================================

export default function JobQualityControl({
  companyId,
  jobId,
  status,
  onUpdated
}: Props) {

  const [reviewed, setReviewed] =
    useState(false)

  const [notes, setNotes] =
    useState('')

  const [decision, setDecision] =
    useState<Decision | null>(null)

  const [saving, setSaving] =
    useState(false)

  const [error, setError] =
    useState('')

  const submissionLock = useRef(false)

  // Only jobs submitted by employees
  // are eligible for management review.

  if (status !== 'quality_control') {

    return null

  }

  // ==========================================
  // SAVE MANAGEMENT DECISION
  // ==========================================

  async function submitReview(
    selectedDecision: Decision
  ) {

    if (
      submissionLock.current ||
      error
    ) return

    if (
      selectedDecision === 'approve' &&
      !reviewed
    ) return

    if (
      selectedDecision === 'rework' &&
      !notes.trim()
    ) return

    submissionLock.current = true

    setSaving(true)

    setError('')

    try {

      const { data, error: requestError } =
        await supabase.rpc(

          'review_job_quality',

          {

            p_company_id: companyId,

            p_job_id: jobId,

            p_decision: selectedDecision,

            p_notes: notes.trim() || null

          }

        )

      if (requestError) {

        throw new Error(requestError.message)

      }

      const expectedStatus =
        selectedDecision === 'approve'

          ? 'completed'

          : 'in_progress'

      if (

        !data ||

        data.jobId !== jobId ||

        data.status !== expectedStatus

      ) {

        throw new Error(
          'Unable to verify the quality control decision.'
        )

      }

      onUpdated()

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to save the quality control review.'

      )

      setSaving(false)

      submissionLock.current = false

    }

  }

  // ==========================================
  // QUALITY CONTROL INTERFACE
  // ==========================================

  return (
    <section className="space-y-5 rounded-xl border border-purple-200 bg-white p-5 sm:p-6">

      {/* HEADER */}

      <div className="flex flex-wrap items-start justify-between gap-4">

        <div className="flex items-start gap-3">

          <div className="rounded-xl bg-purple-50 p-3 text-purple-700">

            <ClipboardCheck size={26} />

          </div>

          <div>

            <h2 className="text-xl font-bold text-app-text">

              Quality Control Review

            </h2>

            <p className="mt-1 text-sm text-app-muted">

              The service crew has submitted this
              appointment for management approval.

            </p>

          </div>

        </div>

        <span className="rounded-full bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700">

          Awaiting Review

        </span>

      </div>

      {/* ERROR HANDLING */}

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

            Refresh the appointment to verify its current
            status before trying again.

          </p>

          <button
            type="button"
            onClick={onUpdated}
            className={secondary}
          >

            Refresh Appointment

          </button>

        </div>

      )}

      {/* MANUAL REVIEW */}

      <div className="rounded-xl border border-app-border bg-app-background p-4">

        <h3 className="font-semibold text-app-text">

          Management Inspection

        </h3>

        <p className="mt-2 text-sm leading-relaxed text-app-muted">

          Review the completed work and confirm that it
          meets the company's service standards before
          releasing the appointment to the customer.

        </p>

        <label className="mt-4 flex cursor-pointer items-start gap-3">

          <input
            type="checkbox"
            checked={reviewed}
            disabled={saving || decision !== null}
            onChange={event =>
              setReviewed(event.target.checked)
            }
            className="mt-1 h-5 w-5 shrink-0 accent-brand-secondary"
          />

          <span className="text-sm font-medium leading-relaxed text-app-text">

            I have reviewed the completed service and
            approve releasing this appointment to the customer.

          </span>

        </label>

      </div>

      {/* PRIVATE NOTES */}

      <label className="block">

        <span className="text-sm font-semibold text-app-text">

          Internal Quality Control Notes

        </span>

        <textarea
          rows={5}
          maxLength={4000}
          value={notes}
          disabled={saving || decision !== null}
          onChange={event =>
            setNotes(event.target.value)
          }
          placeholder="Record inspection findings, concerns or required corrections..."
          className="mt-2 w-full rounded-lg border border-app-border bg-white px-4 py-3 text-sm text-app-text outline-none focus:border-brand-secondary"
        />

        <span className="mt-2 block text-xs text-app-muted">

          These notes are for management records.
          They are not included in the customer report.

        </span>

      </label>

      {/* APPROVAL / REWORK OPTIONS */}

      {!decision && (

        <div className="grid gap-3 sm:grid-cols-2">

          <button
            type="button"
            disabled={
              !reviewed ||
              saving ||
              Boolean(error)
            }
            onClick={() =>
              setDecision('approve')
            }
            className={primary}
          >

            <CheckCircle2 size={20} />

            Approve & Complete

          </button>

          <button
            type="button"
            disabled={
              !notes.trim() ||
              saving ||
              Boolean(error)
            }
            onClick={() =>
              setDecision('rework')
            }
            className={secondary}
          >

            <RotateCcw size={19} />

            Request Corrections

          </button>

        </div>

      )}

      {!notes.trim() && !decision && (

        <p className="text-xs text-app-muted">

          Enter inspection notes to request corrections.

        </p>

      )}

      {/* CONFIRM DECISION */}

      {decision && (

        <div className={`space-y-4 rounded-xl border p-4 ${

          decision === 'approve'

            ? 'border-green-200 bg-green-50'

            : 'border-amber-200 bg-amber-50'

        }`}>

          <h3 className="font-semibold text-app-text">

            {decision === 'approve'

              ? 'Complete this appointment?'

              : 'Return this appointment for corrections?'}

          </h3>

          <p className="text-sm leading-relaxed text-app-muted">

            {decision === 'approve'

              ? 'The customer will see their service marked complete after the next portal refresh.'

              : 'The appointment will return to In Progress. Management should communicate the required corrections to the service crew.'}

          </p>

          <div className="flex flex-wrap gap-3">

            <button
              type="button"
              disabled={saving || Boolean(error)}
              onClick={() =>
                void submitReview(decision)
              }
              className={primary}
            >

              {saving

                ? <LoaderCircle
                    size={19}
                    className="animate-spin"
                  />

                : <CheckCircle2 size={19} />}

              {saving

                ? 'Saving Review...'

                : 'Confirm Decision'}

            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() =>
                setDecision(null)
              }
              className={secondary}
            >

              Cancel

            </button>

          </div>

        </div>

      )}

      <p className="text-xs leading-relaxed text-app-muted">

        This is a manual management approval.
        Automated checklist validation, photography review
        and formal quality grading are not yet connected.

      </p>

    </section>
  )

}