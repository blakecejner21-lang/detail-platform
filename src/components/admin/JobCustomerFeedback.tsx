import { useEffect, useState } from 'react'

import {
  Star,
  Heart,
  RefreshCw
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

type Props = {
  companyId: string
  jobId: string
}

type Feedback = {
  service_rating: number | null
  crew_rating: number | null
  comments: string | null
  tip_intent_cents: number | null
  feedback_submitted_at: string | null
  tip_selected_at: string | null
}

type Result = {
  key: string
  data: Feedback | null
  error: string
}

function money(cents: number) {

  return (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD'
  })

}

export default function JobCustomerFeedback({
  companyId,
  jobId
}: Props) {

  const [revision, setRevision] = useState(0)

  const [result, setResult] =
    useState<Result | null>(null)

  const key = `${companyId}:${jobId}:${revision}`

  useEffect(() => {

    let active = true

    async function load() {

      try {

        const { data, error } = await supabase

          .from('job_customer_feedback')

          .select(`
            service_rating,
            crew_rating,
            comments,
            tip_intent_cents,
            feedback_submitted_at,
            tip_selected_at
          `)

          .eq('company_id', companyId)

          .eq('job_id', jobId)

          .maybeSingle()

        if (error) throw error

        if (active) {

          setResult({
            key,
            data: data as Feedback | null,
            error: ''
          })

        }

      } catch (error) {

        if (active) {

          setResult({
            key,
            data: null,
            error: String(
              (error as { message?: string })?.message ||
              'Unable to load customer feedback.'
            )
          })

        }

      }

    }

    void load()

    return () => {
      active = false
    }

  }, [companyId, jobId, key])

  const current =
    result?.key === key ? result : null

  const feedback = current?.data

  const tip = feedback?.tip_intent_cents

  return (
    <section className="space-y-5 rounded-xl border border-app-border bg-white p-5">

      <div className="flex items-center justify-between gap-3">

        <h2 className="text-lg font-bold text-app-text">

          Customer Feedback & Tips

        </h2>

        <button
          type="button"
          onClick={() => setRevision(value => value + 1)}
          className="flex items-center gap-2 text-sm text-brand-secondary"
        >

          <RefreshCw size={17} />

          Refresh

        </button>

      </div>

      {!current ? (

        <p className="text-sm text-app-muted">

          Loading feedback...

        </p>

      ) : current.error ? (

        <p className="text-sm text-red-700">

          {current.error}

        </p>

      ) : (

        <>

          <div className="grid gap-3 sm:grid-cols-2">

            <div className="rounded-xl bg-app-background p-4">

              <Star
                size={22}
                className="text-amber-500"
              />

              <p className="mt-2 text-xs text-app-muted">

                Overall Service

              </p>

              <p className="mt-2 text-xl font-bold text-app-text">

                {feedback?.service_rating == null

                  ? 'Awaiting Rating'

                  : `${feedback.service_rating} / 5`}

              </p>

            </div>

            <div className="rounded-xl bg-app-background p-4">

              <Star
                size={22}
                className="text-amber-500"
              />

              <p className="mt-2 text-xs text-app-muted">

                Crew Rating

              </p>

              <p className="mt-2 text-xl font-bold text-app-text">

                {feedback?.crew_rating == null

                  ? 'Not Rated'

                  : `${feedback.crew_rating} / 5`}

              </p>

            </div>

          </div>

          <div>

            <h3 className="text-sm font-semibold text-app-text">

              Customer Comments

            </h3>

            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-app-muted">

              {feedback?.comments || 'No comments submitted.'}

            </p>

          </div>

          {feedback?.feedback_submitted_at && (

            <p className="text-xs text-app-muted">

              Rating submitted: {
                new Date(
                  feedback.feedback_submitted_at
                ).toLocaleString('en-US', {
                  timeZone: 'America/New_York'
                })
              }

            </p>

          )}

          <div className="rounded-xl border border-app-border p-4">

            <h3 className="flex items-center gap-2 font-semibold text-app-text">

              <Heart
                size={20}
                className="text-brand-secondary"
              />

              Customer Tip

            </h3>

            <p className="mt-3 text-2xl font-bold text-brand-primary">

              {tip == null

                ? 'Not selected'

                : tip === 0

                  ? 'No tip selected'

                  : money(tip)}

            </p>

            <p className="mt-2 text-sm text-app-muted">

              {tip == null

                ? 'The customer has not made a tip selection.'

                : tip === 0

                  ? 'The customer chose not to tip.'

                  : 'Unpaid tip preference. No payment has been collected.'}

            </p>

          </div>

        </>

      )}

    </section>
  )

}