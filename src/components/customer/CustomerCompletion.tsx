import { useEffect, useRef, useState } from 'react'

import {
  Star,
  CheckCircle2,
  Heart,
  LoaderCircle,
  AlertCircle
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

import type {
  CustomerPortalJob
} from '../../services/customerPortalService'

// ==========================================
// TYPES
// ==========================================

type Props = {
  companyId?: string
  job: CustomerPortalJob
  demo?: boolean
}

type Feedback = {
  serviceRating: number | null
  crewRating: number | null
  comments: string | null
  tipCents: number | null
  feedbackSubmittedAt: string | null
  tipSelectedAt: string | null
}

type TipChoice =
  | '10'
  | '15'
  | '20'
  | 'custom'
  | 'none'
  | null

// ==========================================
// STYLING
// ==========================================

const panel =
  'rounded-2xl border border-app-border bg-white p-5'

const primary =
  'inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand-primary px-4 py-3 text-sm font-semibold text-white hover:bg-brand-secondary disabled:cursor-not-allowed disabled:opacity-50'

function money(cents: number) {

  return (cents / 100).toLocaleString(
    'en-US',
    {
      style: 'currency',
      currency: 'USD'
    }
  )

}

// ==========================================
// STAR RATING
// ==========================================

function StarRating({
  label,
  value,
  disabled,
  onChange
}: {
  label: string
  value: number
  disabled: boolean
  onChange: (value: number) => void
}) {

  return (
    <div className="space-y-3">

      <p className="text-sm font-semibold text-app-text">

        {label}

      </p>

      <div
        role="group"
        aria-label={label}
        className="flex justify-center gap-2"
      >

        {[1, 2, 3, 4, 5].map(rating => (

          <button
            key={rating}
            type="button"
            disabled={disabled}
            aria-label={`${label}: ${rating} out of 5`}
            aria-pressed={value === rating}
            onClick={() => onChange(rating)}
            className="rounded-lg p-2 transition hover:bg-amber-50 disabled:opacity-70"
          >

            <Star
              size={30}
              strokeWidth={1.5}
              className={

                rating <= value

                  ? 'fill-amber-400 text-amber-500'

                  : 'text-slate-300'

              }
            />

          </button>

        ))}

      </div>

      <p className="text-center text-xs text-app-muted">

        {value

          ? `${value} out of 5 stars`

          : 'Select a rating'}

      </p>

    </div>
  )

}

// ==========================================
// CUSTOMER COMPLETION
// ==========================================

export default function CustomerCompletion({
  companyId,
  job,
  demo = false
}: Props) {

  const [serviceRating, setServiceRating] =
    useState(0)

  const [crewRating, setCrewRating] =
    useState(0)

  const [comments, setComments] =
    useState('')

  const [tipChoice, setTipChoice] =
    useState<TipChoice>(null)

  const [customTip, setCustomTip] =
    useState('')

  const [saved, setSaved] =
    useState<Feedback | null>(null)

  const [loading, setLoading] =
    useState(!demo)

  const [busy, setBusy] =
    useState<'rating' | 'tip' | null>(null)

  const [error, setError] =
    useState('')

  const [message, setMessage] =
    useState('')

  const [revision, setRevision] =
    useState(0)

  const submissionLock = useRef(false)

  // ==========================================
  // LOAD EXISTING CUSTOMER FEEDBACK
  // ==========================================

  useEffect(() => {

    if (demo) return

    if (
      !companyId ||
      job.status !== 'completed'
    ) return

    let active = true

    const currentCompanyId = companyId

    async function load() {

      try {

        const { data, error: requestError } =
          await supabase.rpc(

            'customer_job_feedback',

            {

              p_company_id: currentCompanyId,

              p_job_id: job.id,

              p_action: 'read'

            }

          )

        if (requestError) {

          throw new Error(requestError.message)

        }

        if (!data) {

          throw new Error(
            'Unable to load feedback.'
          )

        }

        if (!active) return

        const feedback = data as Feedback

        setSaved(feedback)

        setServiceRating(
          feedback.serviceRating ?? 0
        )

        setCrewRating(
          feedback.crewRating ?? 0
        )

        setComments(
          feedback.comments ?? ''
        )

        if (feedback.tipCents === null) {

          setTipChoice(null)

          setCustomTip('')

        } else if (feedback.tipCents === 0) {

          setTipChoice('none')

          setCustomTip('')

        } else {

          setTipChoice('custom')

          setCustomTip(
            (feedback.tipCents / 100).toFixed(2)
          )

        }

        setError('')

      } catch (err) {

        if (active) {

          setError(

            err instanceof Error

              ? err.message

              : 'Unable to load feedback.'

          )

        }

      } finally {

        if (active) {

          setLoading(false)

        }

      }

    }

    void load()

    return () => {

      active = false

    }

  }, [

    companyId,

    demo,

    job.id,

    job.status,

    revision

  ])

  // ==========================================
  // TIP CALCULATION
  // ==========================================

  let tipCents: number | null = null

  if (tipChoice === 'none') {

    tipCents = 0

  } else if (tipChoice === 'custom') {

    if (/^\d+(\.\d{1,2})?$/.test(customTip.trim())) {

      tipCents = Math.round(
        Number(customTip) * 100
      )

    }

  } else if (tipChoice !== null) {

    tipCents = Math.round(

      job.priceCents * Number(tipChoice) / 100

    )

  }

  const validTip =

    tipCents !== null &&

    Number.isSafeInteger(tipCents) &&

    tipCents >= 0 &&

    tipCents <= 100000

  const disabled =

    loading ||

    busy !== null ||

    (!demo && !saved)

  // ==========================================
  // SAVE RATING OR TIP PREFERENCE
  // ==========================================

  async function save(
    action: 'rating' | 'tip'
  ) {

    if (

      demo ||

      !companyId ||

      !saved ||

      job.status !== 'completed' ||

      submissionLock.current

    ) return

    if (
      action === 'rating' &&
      serviceRating < 1
    ) return

    if (
      action === 'tip' &&
      !validTip
    ) return

    submissionLock.current = true

    setBusy(action)

    setError('')

    setMessage('')

    try {

      const { data, error: requestError } =
        await supabase.rpc(

          'customer_job_feedback',

          action === 'rating'

            ? {

                p_company_id: companyId,

                p_job_id: job.id,

                p_action: 'save_rating',

                p_service_rating: serviceRating,

                p_crew_rating: crewRating || null,

                p_comments: comments.trim()

              }

            : {

                p_company_id: companyId,

                p_job_id: job.id,

                p_action: 'save_tip',

                p_tip_cents: tipCents

              }

        )

      if (requestError) {

        throw new Error(requestError.message)

      }

      if (!data) {

        throw new Error(
          'Unable to verify the saved feedback.'
        )

      }

      setSaved(data as Feedback)

      setMessage(

        action === 'rating'

          ? 'Thank you! Your feedback has been saved.'

          : tipCents === 0

            ? 'Your no-tip selection has been saved.'

            : 'Tip preference saved. No payment has been collected.'

      )

    } catch (err) {

      setError(

        err instanceof Error

          ? err.message

          : 'Unable to save your selection.'

      )

    } finally {

      submissionLock.current = false

      setBusy(null)

    }

  }

  function retry() {

    setLoading(true)

    setError('')

    setRevision(previous => previous + 1)

  }

  // Only completed appointments can display feedback.

  if (job.status !== 'completed') {

    return null

  }

  // ==========================================
  // COMPLETION EXPERIENCE
  // ==========================================

  return (
    <div className="space-y-5">

      {/* SERVICE COMPLETION */}

      <section className={`${panel} text-center`}>

        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-700">

          <CheckCircle2 size={44} />

        </div>

        <h2 className="mt-5 text-2xl font-bold text-brand-primary">

          Your boat is ready!

        </h2>

        <p className="mt-2 text-sm text-app-muted">

          {job.vesselName}

          {' · '}

          {job.serviceName}

        </p>

        <p className="mt-4 text-sm font-semibold text-green-700">

          Service Complete

        </p>

      </section>

      {/* LOADING / SAVED MESSAGE */}

      {loading && (

        <div className={`${panel} flex items-center gap-3 text-sm text-app-muted`}>

          <LoaderCircle
            size={20}
            className="animate-spin"
          />

          Loading your feedback...

        </div>

      )}

      {error && (

        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">

          <div className="flex items-start gap-3">

            <AlertCircle
              size={20}
              className="shrink-0"
            />

            {error}

          </div>

          {!saved && !loading && (

            <button
              type="button"
              onClick={retry}
              className="font-semibold underline"
            >

              Try Again

            </button>

          )}

        </div>

      )}

      {message && (

        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >

          {message}

        </div>

      )}

      {/* CUSTOMER RATINGS */}

      <section className={`${panel} space-y-5`}>

        <div>

          <h2 className="text-xl font-bold text-app-text">

            How did we do?

          </h2>

          <p className="mt-1 text-sm text-app-muted">

            Help us improve your detailing experience.

          </p>

        </div>

        <StarRating
          label="Overall Service"
          value={serviceRating}
          disabled={disabled}
          onChange={setServiceRating}
        />

        <div className="border-t border-app-border" />

        <StarRating
          label="Detailing Crew (Optional)"
          value={crewRating}
          disabled={disabled}
          onChange={setCrewRating}
        />

        {crewRating > 0 && (

          <button
            type="button"
            disabled={disabled}
            onClick={() => setCrewRating(0)}
            className="text-xs text-app-muted underline"
          >

            Clear crew rating

          </button>

        )}

        <label className="block">

          <span className="text-sm font-semibold text-app-text">

            Additional Feedback

          </span>

          <textarea
            rows={4}
            maxLength={2000}
            value={comments}
            disabled={disabled}
            onChange={event =>
              setComments(event.target.value)
            }
            placeholder="Tell us about your experience..."
            className="mt-2 w-full rounded-xl border border-app-border px-4 py-3 text-sm text-app-text outline-none focus:border-brand-secondary"
          />

          <span className="mt-1 block text-xs text-app-muted">

            Optional. Shared with company management.

          </span>

        </label>

        <button
          type="button"
          disabled={

            demo ||

            disabled ||

            serviceRating === 0

          }
          onClick={() => void save('rating')}
          className={primary}
        >

          {busy === 'rating'

            ? <LoaderCircle
                size={19}
                className="animate-spin"
              />

            : <Star size={19} />}

          {saved?.feedbackSubmittedAt

            ? 'Update Feedback'

            : 'Submit Feedback'}

        </button>

        {saved?.feedbackSubmittedAt && (

          <p className="text-center text-xs text-green-700">

            Your feedback has been recorded.

          </p>

        )}

      </section>

      {/* OPTIONAL TIPPING */}

      <section className={`${panel} space-y-5`}>

        <div className="flex items-start gap-3">

          <Heart
            size={25}
            className="mt-1 shrink-0 text-brand-secondary"
          />

          <div>

            <h2 className="text-xl font-bold text-app-text">

              Thank Your Crew

            </h2>

            <p className="mt-1 text-sm text-app-muted">

              Tips are completely optional and are
              not required to submit feedback.

            </p>

          </div>

        </div>

        <div className="flex items-center justify-between rounded-lg bg-app-background p-4">

          <span className="text-sm text-app-muted">

            Booked Service Price

          </span>

          <span className="font-semibold text-app-text">

            {money(job.priceCents)}

          </span>

        </div>

        <div className="grid grid-cols-3 gap-3">

          {(['10', '15', '20'] as const).map(percent => (

            <button
              key={percent}
              type="button"
              disabled={disabled}
              aria-pressed={tipChoice === percent}
              onClick={() => setTipChoice(percent)}
              className={`rounded-xl border p-3 text-center ${

                tipChoice === percent

                  ? 'border-brand-secondary bg-blue-50'

                  : 'border-app-border bg-white'

              }`}
            >

              <p className="text-lg font-bold text-brand-primary">

                {percent}%

              </p>

              <p className="mt-1 text-xs text-app-muted">

                {money(

                  Math.round(

                    job.priceCents *

                    Number(percent) / 100

                  )

                )}

              </p>

            </button>

          ))}

        </div>

        <div className="grid grid-cols-2 gap-3">

          <button
            type="button"
            disabled={disabled}
            aria-pressed={tipChoice === 'custom'}
            onClick={() => setTipChoice('custom')}
            className={`rounded-xl border p-3 text-sm font-semibold ${

              tipChoice === 'custom'

                ? 'border-brand-secondary bg-blue-50 text-brand-primary'

                : 'border-app-border text-app-text'

            }`}
          >

            Custom Amount

          </button>

          <button
            type="button"
            disabled={disabled}
            aria-pressed={tipChoice === 'none'}
            onClick={() => setTipChoice('none')}
            className={`rounded-xl border p-3 text-sm font-semibold ${

              tipChoice === 'none'

                ? 'border-brand-secondary bg-blue-50 text-brand-primary'

                : 'border-app-border text-app-text'

            }`}
          >

            No Tip

          </button>

        </div>

        {tipChoice === 'custom' && (

          <label className="block">

            <span className="text-sm font-semibold text-app-text">

              Custom Tip ($)

            </span>

            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="1000"
              step="0.01"
              value={customTip}
              disabled={disabled}
              onChange={event =>
                setCustomTip(event.target.value)
              }
              placeholder="0.00"
              className="mt-2 w-full rounded-xl border border-app-border px-4 py-3 text-sm outline-none focus:border-brand-secondary"
            />

          </label>

        )}

        <div className="flex items-center justify-between border-t border-app-border pt-4">

          <p className="text-sm text-app-muted">

            Selected Tip

          </p>

          <p className="text-xl font-bold text-brand-primary">

            {validTip && tipCents !== null

              ? money(tipCents)

              : 'Not selected'}

          </p>

        </div>

        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-800">

          Prototype only. Payment processing is not
          connected. Saving a tip preference does not
          charge you, authorize a future payment or
          transfer money to employees.

        </div>

        <button
          type="button"
          disabled={

            demo ||

            disabled ||

            !validTip

          }
          onClick={() => void save('tip')}
          className={primary}
        >

          {busy === 'tip'

            ? <LoaderCircle
                size={19}
                className="animate-spin"
              />

            : <Heart size={19} />}

          Save Tip Preference

        </button>

        {saved?.tipCents !== null &&
          saved?.tipCents !== undefined && (

            <p className="text-center text-xs text-app-muted">

              Saved preference: {money(saved.tipCents)}

              {saved.tipCents > 0
                ? ' (unpaid)'
                : ' (no tip)'}

            </p>

          )}

      </section>

      {demo && (

        <p className="text-center text-xs text-app-muted">

          Demonstration only. Feedback and tip
          selections cannot be saved.

        </p>

      )}

    </div>
  )

}