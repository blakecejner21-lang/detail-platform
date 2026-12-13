
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'

import {
  MapPin,
  LoaderCircle
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

import ExistingJobDetailsPage from './ExistingJobDetailsPage'

type Props = {
  companyId?: string
  demo?: boolean
}

type AccessRecord = {
  gate_code: string | null
  dock_access_code: string | null
  restricted_instructions: string | null
}

type Result = {
  key: string
  access: AccessRecord | null
  error?: string
}

export default function JobDetailsPage({
  companyId,
  demo = false
}: Props) {

  const { jobId } = useParams()

  const [result, setResult] =
    useState<Result | null>(null)

  const requestKey = `${companyId}:${jobId}`

  useEffect(() => {

    if (demo || !companyId || !jobId) return

    let active = true

    async function loadAccess() {

      try {

        const { data, error } = await supabase
          .from('job_visit_details')
          .select(`
            gate_code,
            dock_access_code,
            restricted_instructions
          `)
          .eq('company_id', companyId)
          .eq('job_id', jobId)
          .maybeSingle()

        if (error) throw error

        if (active) {
          setResult({
            key: requestKey,
            access: data
          })
        }

      } catch {

        if (active) {
          setResult({
            key: requestKey,
            access: null,
            error: 'Unable to load appointment access information.'
          })
        }

      }

    }

    void loadAccess()

    return () => {
      active = false
    }

  }, [
    companyId,
    jobId,
    demo,
    requestKey
  ])

  const current = result?.key === requestKey
    ? result
    : null

  return (
    <div className="space-y-6">

      <ExistingJobDetailsPage
        companyId={companyId}
        demo={demo}
      />

      {!demo && companyId && jobId && (

        <section className="rounded-xl border border-app-border bg-white p-6">

          <h2 className="flex items-center gap-3 text-lg font-semibold text-app-text">

            <MapPin
              size={22}
              className="text-brand-secondary"
            />

            Appointment Access Information

          </h2>

          {!current ? (

            <p className="mt-4 flex items-center gap-2 text-sm text-app-muted">
              <LoaderCircle
                size={18}
                className="animate-spin"
              />
              Loading access information...
            </p>

          ) : current.error ? (

            <p className="mt-4 text-sm text-red-700">
              {current.error}
            </p>

          ) : !current.access ? (

            <p className="mt-4 text-sm text-app-muted">
              No appointment-specific access information
              has been recorded for this job.
            </p>

          ) : (

            <div className="mt-5 space-y-5">

              <div className="grid gap-5 sm:grid-cols-2">

                <div>

                  <p className="text-xs text-app-muted">
                    Gate Code
                  </p>

                  <p className="mt-1 text-lg font-semibold text-app-text">
                    {current.access.gate_code ||
                      'Not recorded'}
                  </p>

                </div>

                <div>

                  <p className="text-xs text-app-muted">
                    Dock Access Code
                  </p>

                  <p className="mt-1 text-lg font-semibold text-app-text">
                    {current.access.dock_access_code ||
                      'Not recorded'}
                  </p>

                </div>

              </div>

              <div>

                <p className="text-xs text-app-muted">
                  Private Access Instructions
                </p>

                <p className="mt-1 whitespace-pre-wrap text-sm text-app-text">
                  {current.access.restricted_instructions ||
                    'None recorded'}
                </p>

              </div>

              <p className="text-xs text-app-muted">
                Access information recorded when this appointment
                was booked.
              </p>

            </div>

          )}

        </section>

      )}

    </div>
  )
}
