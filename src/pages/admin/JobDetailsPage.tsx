import { useEffect, useState } from 'react'

import { useParams } from 'react-router'

import {
  KeyRound,
  LoaderCircle,
  AlertCircle,
  RefreshCw
} from 'lucide-react'

import { supabase } from '../../lib/supabase'

import ExistingJobDetailsPage from './ExistingJobDetailsPage'

import JobQualityControl from '../../components/admin/JobQualityControl'

import JobCustomerFeedback from '../../components/admin/JobCustomerFeedback'

// ==========================================
// TYPES
// ==========================================

type Props = {

  companyId?: string

  demo?: boolean

}

type VisitAccess = {

  gate_code: string | null

  dock_access_code: string | null

  restricted_instructions: string | null

}

type LoadResult = {

  key: string

  status: string | null

  access: VisitAccess | null

  statusError: string

  accessError: string

}

// ==========================================
// JOB DETAILS WRAPPER
// ==========================================

export default function JobDetailsPage({
  companyId,
  demo = false
}: Props) {

  const { jobId } = useParams()

  const [revision, setRevision] =
    useState(0)

  const [result, setResult] =
    useState<LoadResult | null>(null)

  const [revealedKey, setRevealedKey] =
    useState<string | null>(null)

  const requestKey =
    `${companyId ?? ''}:${jobId ?? ''}:${revision}`

  const showAccess =
    revealedKey === requestKey

  // ==========================================
  // LOAD ADDITIONAL APPOINTMENT INFORMATION
  // ==========================================

  useEffect(() => {

    if (demo || !companyId || !jobId) return

    let active = true

    const currentCompanyId = companyId

    const currentJobId = jobId

    async function load() {

      try {

        const [jobResult, accessResult] =
          await Promise.all([

            supabase

              .from('jobs')

              .select('status')

              .eq(
                'company_id',
                currentCompanyId
              )

              .eq(
                'id',
                currentJobId
              )

              .maybeSingle(),

            supabase

              .from('job_visit_details')

              .select(`
                gate_code,
                dock_access_code,
                restricted_instructions
              `)

              .eq(
                'company_id',
                currentCompanyId
              )

              .eq(
                'job_id',
                currentJobId
              )

              .maybeSingle()

          ])

        if (!active) return

        setResult({

          key: requestKey,

          status:
            jobResult.data?.status ?? null,

          access:
            accessResult.data as VisitAccess | null,

          statusError:
            jobResult.error?.message ?? '',

          accessError:
            accessResult.error?.message ?? ''

        })

      } catch (error) {

        if (!active) return

        const message =

          error instanceof Error

            ? error.message

            : 'Unable to load appointment information.'

        setResult({

          key: requestKey,

          status: null,

          access: null,

          statusError: message,

          accessError: message

        })

      }

    }

    void load()

    return () => {

      active = false

    }

  }, [

    companyId,

    demo,

    jobId,

    requestKey

  ])

  const current =

    result?.key === requestKey

      ? result

      : null

  const loading =

    !demo &&

    Boolean(companyId) &&

    Boolean(jobId) &&

    !current

  const access = current?.access

  const hasAccess = Boolean(

    access?.gate_code ||

    access?.dock_access_code ||

    access?.restricted_instructions

  )

  function refreshJob() {

    setRevealedKey(null)

    setRevision(previous => previous + 1)

  }

  // ==========================================
  // PAGE CONTENT
  // ==========================================

  return (
    <div className="space-y-6">

      {/* MANAGEMENT QUALITY CONTROL */}

      {!demo &&

        companyId &&

        jobId &&

        current?.status === 'quality_control' && (

          <JobQualityControl

            key={requestKey}

            companyId={companyId}

            jobId={jobId}

            status={current.status}

            onUpdated={refreshJob}

          />

        )}

      {/* QUALITY CONTROL LOADING ERROR */}

      {!demo && current?.statusError && (

        <div className="space-y-3 rounded-xl border border-red-200 bg-red-50 p-4">

          <div className="flex items-center gap-2 text-sm text-red-700">

            <AlertCircle
              size={20}
              className="shrink-0"
            />

            {current.statusError}

          </div>

          <button
            type="button"
            onClick={refreshJob}
            className="inline-flex items-center gap-2 text-sm font-medium text-red-700"
          >

            <RefreshCw size={17} />

            Refresh Appointment

          </button>

        </div>

      )}

      {/* EXISTING STABLE JOB DETAILS PAGE */}

      <ExistingJobDetailsPage

        key={requestKey}

        companyId={companyId}

        demo={demo}

      />

      {/* CUSTOMER FEEDBACK AND TIP STATUS */}

      {!demo &&
        companyId &&
        jobId &&
        current?.status === 'completed' && (

          <JobCustomerFeedback
            key={`${companyId}:${jobId}`}
            companyId={companyId}
            jobId={jobId}
          />

        )}

      {/* RESTRICTED APPOINTMENT ACCESS */}

      {!demo && companyId && jobId && (

        <section className="space-y-4 rounded-xl border border-app-border bg-white p-5 sm:p-6">

          <div className="flex items-center gap-3">

            <KeyRound
              size={22}
              className="text-brand-secondary"
            />

            <h2 className="font-semibold text-app-text">

              Restricted Appointment Access

            </h2>

          </div>

          {loading ? (

            <div className="flex items-center gap-2 text-sm text-app-muted">

              <LoaderCircle
                size={18}
                className="animate-spin"
              />

              Loading appointment access...

            </div>

          ) : current?.accessError ? (

            <p className="text-sm text-red-700">

              {current.accessError}

            </p>

          ) : hasAccess && access ? (

            <>

              <button
                type="button"
                aria-expanded={showAccess}
                onClick={() =>
                  setRevealedKey(
                    showAccess ? null : requestKey
                  )
                }
                className="rounded-lg border border-app-border px-4 py-2 text-sm font-medium text-app-text"
              >

                {showAccess

                  ? 'Hide Access Information'

                  : 'Show Access Information'}

              </button>

              {showAccess && (

                <div className="space-y-4 rounded-lg bg-app-background p-4">

                  <div>

                    <p className="text-xs text-app-muted">

                      Gate Code

                    </p>

                    <p className="mt-1 break-words text-sm font-semibold text-app-text">

                      {access.gate_code || 'Not recorded'}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-app-muted">

                      Dock Access Code

                    </p>

                    <p className="mt-1 break-words text-sm font-semibold text-app-text">

                      {access.dock_access_code || 'Not recorded'}

                    </p>

                  </div>

                  <div>

                    <p className="text-xs text-app-muted">

                      Restricted Instructions

                    </p>

                    <p className="mt-1 whitespace-pre-wrap break-words text-sm text-app-text">

                      {access.restricted_instructions ||
                        'Not recorded'}

                    </p>

                  </div>

                </div>

              )}

            </>

          ) : (

            <p className="text-sm text-app-muted">

              No restricted appointment access information
              has been recorded.

            </p>

          )}

        </section>

      )}

    </div>
  )

}
